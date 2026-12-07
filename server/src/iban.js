// iban.js — Turkish IBAN helpers: clean up, check (mod-97) and find the bank
// (Türk IBAN yardımcıları: temizleme, kontrol (mod-97) ve bankayı bulma)

// A Turkish IBAN is 26 characters: TR + 2 check digits + 5-digit bank code + 1 reserved digit + 16-digit account
// (Türk IBAN'ı 26 karakterdir: TR + 2 kontrol hanesi + 5 haneli banka kodu + 1 rezerv hane + 16 haneli hesap)
const TR_IBAN_RE = /^TR\d{24}$/;

// Bank codes (characters 5–9 of the IBAN) of the most common banks in Türkiye
// (Türkiye'deki yaygın bankaların banka kodları — IBAN'ın 5.–9. karakterleri)
const BANKS = {
  '00010': 'Ziraat Bankası',
  '00012': 'Halkbank',
  '00015': 'VakıfBank',
  '00032': 'TEB',
  '00046': 'Akbank',
  '00059': 'Şekerbank',
  '00062': 'Garanti BBVA',
  '00064': 'İş Bankası',
  '00067': 'Yapı Kredi',
  '00099': 'ING',
  '00103': 'Fibabanka',
  '00111': 'QNB (Enpara)',
  '00123': 'HSBC',
  '00124': 'Alternatif Bank',
  '00134': 'DenizBank',
  '00135': 'Anadolubank',
  '00146': 'Odeabank',
  '00203': 'Albaraka Türk',
  '00205': 'Kuveyt Türk',
  '00206': 'Türkiye Finans',
  '00209': 'Ziraat Katılım',
  '00210': 'Vakıf Katılım',
};

// Removes spaces and makes letters upper case: "tr33 0006 1005 ..." → "TR330006 1005..." without spaces
// (Boşlukları siler ve harfleri büyütür)
export function normalizeIban(value) {
  return String(value).replace(/\s+/g, '').toUpperCase();
}

// The ISO 13616 mod-97 check: move the first 4 characters to the end, turn letters into numbers
// (A = 10, B = 11, … Z = 35) and the remainder of dividing by 97 must be 1. One typo always breaks it.
// (ISO 13616 mod-97 kontrolü: ilk 4 karakter sona taşınır, harfler sayıya çevrilir (A = 10 … Z = 35)
//  ve 97'ye bölümünden kalan 1 olmalıdır. Tek bir yazım hatası bile kontrolü bozar.)
export function isValidMod97(iban) {
  const rearranged = iban.slice(4) + iban.slice(0, 4);
  let remainder = 0;
  for (const ch of rearranged) {
    const digits = ch >= 'A' && ch <= 'Z' ? String(ch.charCodeAt(0) - 55) : ch;
    // Digit by digit, so the number never grows too large for JavaScript
    // (Hane hane ilerler; böylece sayı JavaScript için fazla büyümez)
    for (const d of digits) remainder = (remainder * 10 + Number(d)) % 97;
  }
  return remainder === 1;
}

// true for a correctly formed Turkish IBAN (doğru biçimli bir Türk IBAN'ı için true)
export function isValidTrIban(iban) {
  return TR_IBAN_RE.test(iban) && isValidMod97(iban);
}

// The bank's name from the bank code, or null when the code is not in the list
// (Banka kodundan bankanın adı; kod listede yoksa null)
export function bankFromIban(iban) {
  if (!iban) return null;
  return BANKS[iban.slice(4, 9)] ?? null;
}
