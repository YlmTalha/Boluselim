// months.js — small helpers for 'YYYY-MM' months (‘YYYY-AA’ ayları için küçük yardımcılar)
import { getLocale } from './i18n/locale.js';

// "2026-12" for this month in Türkiye (Türkiye'de bu ay)
export const thisMonth = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul' }).format(new Date()).slice(0, 7);

// "2026-12" + 1 → "2027-01" (works across years) (yıl geçişinde de çalışır)
export function addMonths(period, count) {
  const [year, month] = period.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1 + count, 1));
  return date.toISOString().slice(0, 7);
}

// "2026-12" → "Aralık 2026" / "December 2026"
export const monthName = (period) =>
  new Intl.DateTimeFormat(getLocale(), { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(`${period}-01T00:00:00Z`),
  );

// true for a real month like "2026-12" (gerçek bir ay için true)
export const isMonth = (text) => typeof text === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(text);
