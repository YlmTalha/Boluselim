// authRoutes.js — register, login, logout and "who am I" (kayıt, giriş, çıkış ve "ben kimim")
import { Router } from 'express';
import bcrypt from 'bcrypt';
import { query } from '../db.js';
import { setLoginCookie, clearLoginCookie, requireAuth } from '../auth.js';
import { publicUser } from '../users.js';
import { verifyGoogleCredential } from '../google.js';

const router = Router();
const BCRYPT_ROUNDS = 10; // cost factor: higher = slower to crack (maliyet: büyüdükçe kırması zorlaşır)
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Checks the register body; returns a list of problems (kayıt gövdesini kontrol eder; hataların listesini döner)
function validateRegister({ name, email, password }) {
  const details = [];
  if (typeof name !== 'string' || name.trim().length < 1 || name.trim().length > 100) {
    details.push('name must be 1 to 100 characters');
  }
  if (typeof email !== 'string' || !EMAIL_RE.test(email.trim()) || email.length > 254) {
    details.push('email must be a valid e-mail address');
  }
  if (typeof password !== 'string' || password.length < 8 || password.length > 72) {
    details.push('password must be 8 to 72 characters'); // bcrypt uses at most 72 bytes (bcrypt en fazla 72 bayt kullanır)
  }
  return details;
}

// POST /api/auth/register — create an account and sign in (hesap oluştur ve giriş yap)
router.post('/register', async (req, res) => {
  const body = req.body ?? {};
  const details = validateRegister(body);
  if (details.length > 0) return res.status(400).json({ error: 'Validation failed', details });

  // Only the hash is stored, never the password itself (sadece hash saklanır, şifrenin kendisi asla)
  const passwordHash = await bcrypt.hash(body.password, BCRYPT_ROUNDS);
  try {
    const { rows } = await query(
      'INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3) RETURNING *',
      [body.name.trim(), body.email.trim().toLowerCase(), passwordHash]
    );
    setLoginCookie(res, rows[0].id);
    res.status(201).json(publicUser(rows[0]));
  } catch (err) {
    // 23505 = unique_violation: the e-mail is already used (e-posta zaten kullanılıyor)
    if (err.code === '23505') return res.status(409).json({ error: 'An account with this e-mail already exists' });
    throw err;
  }
});

// POST /api/auth/login — sign in with e-mail and password (e-posta ve şifre ile giriş)
router.post('/login', async (req, res) => {
  const { email, password } = req.body ?? {};
  if (typeof email !== 'string' || typeof password !== 'string') {
    return res.status(400).json({ error: 'email and password are required' });
  }
  const { rows } = await query('SELECT * FROM users WHERE LOWER(email) = LOWER($1)', [email.trim()]);
  const user = rows[0];

  // Same message for "no such user" and "wrong password", so nobody can find out which e-mails exist
  // ("kullanıcı yok" ve "şifre yanlış" için aynı mesaj; böylece hangi e-postaların kayıtlı olduğu anlaşılmaz)
  const ok = user?.password_hash && (await bcrypt.compare(password, user.password_hash));
  if (!ok) return res.status(401).json({ error: 'Invalid e-mail or password' });

  setLoginCookie(res, user.id);
  res.json(publicUser(user));
});

// POST /api/auth/google — sign in with the ID token from "Sign in with Google"
// The same route will also work for the iOS and Android apps later.
// (Google'ın verdiği ID token ile giriş. Aynı route ileride iOS ve Android uygulamaları için de çalışacak.)
router.post('/google', async (req, res) => {
  const { credential } = req.body ?? {};
  if (typeof credential !== 'string' || credential.length === 0) {
    return res.status(400).json({ error: 'credential is required' });
  }

  let google;
  try {
    google = await verifyGoogleCredential(credential);
  } catch (err) {
    if (err.message.includes('GOOGLE_CLIENT_ID')) throw err; // our own setup problem → 500 (bizim ayar hatamız → 500)
    return res.status(401).json({ error: 'Invalid Google sign-in' });
  }
  // Only trust e-mails that Google has verified (sadece Google'ın doğruladığı e-postalara güven)
  if (!google.emailVerified) return res.status(401).json({ error: 'Google e-mail is not verified' });

  // 1. Already signed in with Google before (daha önce Google ile giriş yapmış)
  let { rows } = await query('SELECT * FROM users WHERE google_id = $1', [google.googleId]);
  if (rows[0]) {
    setLoginCookie(res, rows[0].id);
    return res.json(publicUser(rows[0]));
  }

  // 2. Has a password account with the same e-mail: link Google to it, so both ways log in to one account
  // (Aynı e-postayla şifreli hesabı var: Google'ı o hesaba bağla; iki yol da aynı hesaba girer)
  ({ rows } = await query(
    'UPDATE users SET google_id = $1 WHERE LOWER(email) = LOWER($2) AND google_id IS NULL RETURNING *',
    [google.googleId, google.email]
  ));
  if (rows[0]) {
    setLoginCookie(res, rows[0].id);
    return res.json(publicUser(rows[0]));
  }

  // 3. New person: create an account without a password (yeni kişi: şifresiz hesap oluştur)
  try {
    ({ rows } = await query(
      'INSERT INTO users (name, email, google_id) VALUES ($1, $2, $3) RETURNING *',
      [google.name.slice(0, 100), google.email.toLowerCase(), google.googleId]
    ));
  } catch (err) {
    // The e-mail belongs to an account already linked to another Google account (e-posta başka bir Google hesabına bağlı bir hesaba ait)
    if (err.code === '23505') return res.status(409).json({ error: 'An account with this e-mail already exists' });
    throw err;
  }
  setLoginCookie(res, rows[0].id);
  res.status(201).json(publicUser(rows[0]));
});

// POST /api/auth/logout — remove the cookie (cookie'yi sil)
router.post('/logout', (req, res) => {
  clearLoginCookie(res);
  res.status(204).end();
});

// GET /api/auth/me — the signed-in user; the client calls it after a page reload
// (giriş yapmış kullanıcı; client sayfa yenilenince bunu çağırır)
router.get('/me', requireAuth, async (req, res) => {
  const { rows } = await query('SELECT * FROM users WHERE id = $1', [req.userId]);
  if (!rows[0]) {
    clearLoginCookie(res);
    return res.status(401).json({ error: 'Not signed in' });
  }
  res.json(publicUser(rows[0]));
});

export default router;
