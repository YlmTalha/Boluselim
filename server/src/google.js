// google.js — checks the ID token that "Sign in with Google" gives the browser (or a mobile app)
// ("Google ile giriş"in tarayıcıya (ya da mobil uygulamaya) verdiği ID token'ı doğrular)
import { OAuth2Client } from 'google-auth-library';

const client = new OAuth2Client();

// GOOGLE_CLIENT_ID can hold several IDs separated by commas: web now, iOS and Android later
// (GOOGLE_CLIENT_ID virgülle ayrılmış birden fazla ID tutabilir: şimdi web, ileride iOS ve Android)
function clientIds() {
  const ids = (process.env.GOOGLE_CLIENT_ID ?? '').split(',').map((id) => id.trim()).filter(Boolean);
  if (ids.length === 0) throw new Error('GOOGLE_CLIENT_ID is not set in .env');
  return ids;
}

// Returns { googleId, email, emailVerified, name } or throws when the token is not valid.
// Google signs the token; verifyIdToken checks the signature with Google's public keys, the expiry
// and that the token was made for one of OUR client IDs (audience).
// (Geçerliyse kullanıcı bilgisini döner, değilse hata fırlatır. Token'ı Google imzalar; verifyIdToken
//  imzayı Google'ın açık anahtarlarıyla, süresini ve token'ın BİZİM client ID'lerimizden biri için
//  üretildiğini (audience) kontrol eder.)
export async function verifyGoogleCredential(credential) {
  const ticket = await client.verifyIdToken({ idToken: credential, audience: clientIds() });
  const payload = ticket.getPayload();
  return {
    googleId: payload.sub, // Google's permanent id for this person (Google'ın bu kişi için kalıcı id'si)
    email: payload.email,
    emailVerified: payload.email_verified === true,
    name: payload.name || payload.email.split('@')[0],
  };
}
