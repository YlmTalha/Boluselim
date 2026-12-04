// auth.js — login tokens (JWT), the login cookie and the requireAuth middleware
// (giriş token'ları (JWT), giriş cookie'si ve requireAuth middleware'i)
import jwt from 'jsonwebtoken';

const COOKIE_NAME = 'token';
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

// The secret must exist; without it anybody could forge tokens
// (Gizli anahtar olmak zorunda; olmasaydı herkes sahte token üretebilirdi)
function secret() {
  if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET is not set in .env');
  return process.env.JWT_SECRET;
}

// Cookie options (cookie ayarları):
// httpOnly  → JavaScript in the page cannot read it (sayfadaki JavaScript okuyamaz — XSS koruması)
// sameSite  → other sites cannot send requests with it (başka siteler bu cookie ile istek gönderemez — CSRF koruması)
// secure    → only sent over HTTPS; browsers also accept it on localhost (sadece HTTPS'te gönderilir; localhost istisna)
const cookieOptions = { httpOnly: true, sameSite: 'lax', secure: true, path: '/' };

// Creates a signed token for a user and puts it in the cookie
// (Kullanıcı için imzalı token üretir ve cookie'ye koyar)
export function setLoginCookie(res, userId) {
  const token = jwt.sign({ sub: String(userId) }, secret(), { expiresIn: '7d' });
  res.cookie(COOKIE_NAME, token, { ...cookieOptions, maxAge: SEVEN_DAYS_MS });
}

// Removes the cookie on logout (çıkışta cookie'yi siler)
export function clearLoginCookie(res) {
  res.clearCookie(COOKIE_NAME, cookieOptions);
}

// Middleware: lets the request continue only with a valid token; sets req.userId
// (Middleware: isteği sadece geçerli token varsa devam ettirir; req.userId'yi doldurur)
export function requireAuth(req, res, next) {
  const token = req.cookies?.[COOKIE_NAME];
  if (!token) return res.status(401).json({ error: 'Not signed in' });
  try {
    const payload = jwt.verify(token, secret()); // checks the signature and the expiry (imzayı ve süresini kontrol eder)
    req.userId = Number(payload.sub);
    next();
  } catch {
    clearLoginCookie(res);
    res.status(401).json({ error: 'Session expired, please sign in again' });
  }
}
