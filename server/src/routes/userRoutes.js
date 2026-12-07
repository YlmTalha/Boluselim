// userRoutes.js — the signed-in user's own profile: name and bank details
// (giriş yapmış kullanıcının kendi profili: ad ve banka bilgileri)
import { Router } from 'express';
import { query } from '../db.js';
import { requireAuth } from '../auth.js';
import { publicUser } from '../users.js';
import { normalizeIban, isValidTrIban } from '../iban.js';

const router = Router();

// Every route here needs a signed-in user (buradaki her route giriş yapmış kullanıcı ister)
router.use(requireAuth);

// GET /api/users/me — the profile (profil)
router.get('/me', async (req, res) => {
  const { rows } = await query('SELECT * FROM users WHERE id = $1', [req.userId]);
  if (!rows[0]) return res.status(404).json({ error: 'User not found' });
  res.json(publicUser(rows[0]));
});

// Checks a text field that must be 1 to 100 characters after trimming
// (Boşluklar kırpıldıktan sonra 1–100 karakter olması gereken bir metin alanını kontrol eder)
const isName = (value) => typeof value === 'string' && value.trim().length >= 1 && value.trim().length <= 100;

// PATCH /api/users/me — change only the fields that are sent: name, accountHolder, iban
// Sending null (or "") for accountHolder and iban removes the bank details.
// (Sadece gönderilen alanları değiştirir. accountHolder ve iban için null ya da "" göndermek banka bilgisini siler.)
router.patch('/me', async (req, res) => {
  const body = req.body ?? {};
  const details = [];
  const changes = {}; // column → new value (sütun → yeni değer)

  if ('name' in body) {
    if (isName(body.name)) changes.name = body.name.trim();
    else details.push('name must be 1 to 100 characters');
  }

  if ('accountHolder' in body) {
    if (body.accountHolder === null || body.accountHolder === '') changes.account_holder = null;
    else if (isName(body.accountHolder)) changes.account_holder = body.accountHolder.trim();
    else details.push('accountHolder must be 1 to 100 characters');
  }

  if ('iban' in body) {
    if (body.iban === null || body.iban === '') changes.iban = null;
    else if (typeof body.iban === 'string' && isValidTrIban(normalizeIban(body.iban))) {
      changes.iban = normalizeIban(body.iban);
    } else details.push('iban must be a valid Turkish IBAN (TR + 24 digits)');
  }

  if (details.length > 0) return res.status(400).json({ error: 'Validation failed', details });
  if (Object.keys(changes).length === 0) {
    return res.status(400).json({ error: 'Send at least one of name, accountHolder, iban' });
  }

  // An IBAN is useless without the name on the account, so the two must be saved together
  // (Hesap sahibinin adı olmadan IBAN işe yaramaz; ikisi birlikte kaydedilmeli)
  const { rows: current } = await query('SELECT * FROM users WHERE id = $1', [req.userId]);
  if (!current[0]) return res.status(404).json({ error: 'User not found' });
  const after = { ...current[0], ...changes };
  if ((after.iban === null) !== (after.account_holder === null)) {
    return res.status(400).json({
      error: 'Validation failed',
      details: ['accountHolder and iban must be saved or removed together'],
    });
  }

  // Build "SET name = $1, iban = $2" from the changed columns only. Column names come from our own
  // code, never from the request; values still go as $ parameters.
  // (SET kısmı sadece değişen sütunlardan oluşur. Sütun adları istekten değil bizim kodumuzdan gelir;
  //  değerler yine $ parametresi olarak gider.)
  const columns = Object.keys(changes);
  const setSql = columns.map((col, i) => `${col} = $${i + 1}`).join(', ');
  const { rows } = await query(
    `UPDATE users SET ${setSql} WHERE id = $${columns.length + 1} RETURNING *`,
    [...columns.map((col) => changes[col]), req.userId]
  );
  res.json(publicUser(rows[0]));
});

export default router;
