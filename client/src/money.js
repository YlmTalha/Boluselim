// money.js — money is kept as whole kuruş (integer) everywhere, like on the server
// (para her yerde server'daki gibi tam sayı kuruş olarak tutulur)
import { getLocale } from './i18n/locale.js';

// "150,50" or "150.5" → 15050; anything else → null (the same rule as the server)
// ("150,50" ya da "150.5" → 15050; diğer her şey → null — server'la aynı kural)
export function toCents(text) {
  const match = /^(\d{1,9})(?:[.,](\d{1,2}))?$/.exec(text.trim());
  if (!match) return null;
  const cents = Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'));
  return cents > 0 && cents <= 2147483647 ? cents : null;
}

// 15050 → "₺150,50" in Turkish, "₺150.50" in English (Türkçede "₺150,50", İngilizcede "₺150.50")
export const formatTL = (cents) =>
  new Intl.NumberFormat(getLocale(), { style: 'currency', currency: 'TRY', currencyDisplay: 'narrowSymbol' }).format(
    cents / 100,
  );

// Equal split preview: 10000 among 3 → [3334, 3333, 3333]. The server does the real split the same way:
// leftover kuruş go one each to the people with the smallest ids.
// (Eşit bölme önizlemesi. Gerçek bölmeyi server aynı şekilde yapar: artan kuruşlar en küçük id'li
//  kişilere birer birer verilir.)
export function splitEqually(totalCents, userIds) {
  const sorted = [...userIds].sort((a, b) => a - b);
  const base = Math.floor(totalCents / sorted.length);
  const leftover = totalCents - base * sorted.length;
  return sorted.map((userId, i) => ({ userId, shareCents: base + (i < leftover ? 1 : 0) }));
}
