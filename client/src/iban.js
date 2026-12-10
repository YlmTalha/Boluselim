// iban.js — IBAN helpers for the browser: clean up, check and show in groups of four
// (tarayıcı için IBAN yardımcıları: temizleme, kontrol ve dörtlü gruplar halinde gösterme)
// The server checks the IBAN again; this only gives the user an answer at once.
// (Server IBAN'ı tekrar kontrol eder; bu sadece kullanıcıya hemen cevap vermek için.)

// "tr33 0006 ..." → "TR330006..." (spaces removed, upper case) (boşluklar silinir, harfler büyütülür)
export const normalizeIban = (value) => value.replace(/\s+/g, '').toUpperCase();

// The ISO 13616 mod-97 check: first 4 characters to the end, letters to numbers (T = 29, R = 27),
// the remainder of dividing by 97 must be 1. The number is too long for a JavaScript number,
// so it is divided digit by digit.
// (İlk 4 karakter sona alınır, harfler sayıya çevrilir; 97'ye bölümünden kalan 1 olmalı.
//  Sayı JavaScript number'a sığmayacak kadar uzun, bu yüzden hane hane bölünür.)
export function isValidTrIban(iban) {
  if (!/^TR\d{24}$/.test(iban)) return false;
  const digits = (iban.slice(4) + iban.slice(0, 4)).replace(/[A-Z]/g, (ch) => String(ch.charCodeAt(0) - 55));
  let remainder = 0;
  for (const digit of digits) remainder = (remainder * 10 + Number(digit)) % 97;
  return remainder === 1;
}

// "TR330006100519786457841326" → "TR33 0006 1005 1978 6457 8413 26" (easier to read) (okunması kolay)
export const formatIban = (iban) => iban.replace(/(.{4})(?=.)/g, '$1 ');
