// split.js — splits an amount between people exactly to the kuruş
// (bir tutarı kişiler arasında kuruşu kuruşuna paylaştırır)

// Splits amountCents equally between userIds. When it does not divide evenly, the leftover
// kuruş go one each to the first people (smallest user id first), so the shares always add up
// to exactly the amount and nobody pays more than 1 kuruş extra.
// Example: 100.00 TL between 3 people → 33.34 + 33.33 + 33.33
// (amountCents'i userIds arasında eşit böler. Tam bölünmezse artan kuruşlar ilk kişilere — en küçük
//  kullanıcı id'sinden başlayarak — birer birer verilir. Böylece paylar her zaman tutara tam eşit olur
//  ve kimse 1 kuruştan fazla fazladan ödemez. Örnek: 100,00 TL 3 kişiye → 33,34 + 33,33 + 33,33)
export function splitEqually(amountCents, userIds) {
  if (!Number.isInteger(amountCents) || amountCents <= 0) {
    throw new Error('amountCents must be a positive whole number');
  }
  const ids = [...new Set(userIds)].sort((a, b) => a - b); // no duplicates, fixed order (tekrarsız, sabit sıra)
  if (ids.length === 0) throw new Error('at least one participant is needed');

  const base = Math.floor(amountCents / ids.length); // everyone's share without the leftover (artansız pay)
  const leftover = amountCents % ids.length; // kuruş that are left over (artan kuruşlar)
  return ids.map((userId, i) => ({ userId, shareCents: base + (i < leftover ? 1 : 0) }));
}

// "1250,50" / "1250.50" / 1250.5 → 125050 kuruş; null when it is not a valid TL amount
// Only up to 2 decimals are allowed; no floating point maths is used for strings.
// ("1250,50" / "1250.50" / 1250.5 → 125050 kuruş; geçerli bir TL tutarı değilse null.
//  En fazla 2 ondalık basamak; metinlerde ondalıklı sayı hesabı yapılmaz.)
export function toCents(value) {
  const text = typeof value === 'number' ? String(value) : typeof value === 'string' ? value.trim() : '';
  const match = /^(\d{1,9})(?:[.,](\d{1,2}))?$/.exec(text);
  if (!match) return null;
  const cents = Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'));
  return cents > 0 && cents <= 2147483647 ? cents : null; // must fit in an INTEGER column (INTEGER sütununa sığmalı)
}
