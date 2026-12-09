// expenses.js — helpers shared by the expense routes (harcama route'larının ortak yardımcıları)

export const CATEGORIES = ['bills', 'groceries', 'food', 'transport', 'accommodation', 'tickets', 'other'];

// Today's date in Türkiye as 'YYYY-MM-DD' (the server itself may run in another time zone)
// (Türkiye'deki bugünün tarihi — server başka bir saat diliminde çalışıyor olabilir)
export function todayInTurkey() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul' }).format(new Date());
}

// true for a real calendar date like '2026-12-09' ('2026-02-30' is false)
// (gerçek bir takvim tarihi için true — '2026-02-30' false)
export function isRealDate(text) {
  if (typeof text !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  const date = new Date(`${text}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === text;
}

// How an expense row and its shares are shown to the client
// (harcama satırının ve paylarının client'a nasıl gösterildiği)
export function publicExpense(row, shares) {
  return {
    id: row.id,
    groupId: row.group_id,
    description: row.description,
    amountCents: row.amount_cents,
    category: row.category,
    expenseDate: row.expense_date, // 'YYYY-MM-DD'
    period: row.period, // the month it counts in (sayıldığı ay)
    paidBy: row.paid_by,
    createdBy: row.created_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    shares: shares.map((s) => ({ userId: s.user_id, shareCents: s.share_cents })),
  };
}
