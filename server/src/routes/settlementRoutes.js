// settlementRoutes.js — who owes whom in a group, under /api/groups/:groupId/settlement
// (bir grupta kimin kime borçlu olduğu — /api/groups/:groupId/settlement altında)
import { Router } from 'express';
import { pool, query } from '../db.js';
import { requireAuth } from '../auth.js';
import { requireMember } from '../groups.js';
import { todayInTurkey } from '../expenses.js';
import { computeBalances, planTransfers } from '../settle.js';

const router = Router({ mergeParams: true });
router.use(requireAuth);
router.use(requireMember);

// A house settles month by month ('2026-12'); a trip, an event or another group settles once,
// for all of its expenses ('all'). Returns { period } or { error }.
// (Ev ay ay hesaplaşır; seyahat, etkinlik ya da diğer gruplar tüm harcamaları için bir kez hesaplaşır.)
export function choosePeriod(group, requested) {
  if (group.type !== 'house') return { period: 'all' };
  if (typeof requested !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])$/.test(requested)) {
    return { error: 'period must look like 2026-12' };
  }
  if (requested > todayInTurkey().slice(0, 7)) return { error: 'period cannot be in the future' };
  return { period: requested };
}

// The expenses of a period with their shares, in the shape settle.js needs. db is the pool, or a
// transaction's client when the caller needs the reads inside its transaction.
// (Bir dönemin harcamaları ve payları — settle.js'nin istediği biçimde. db havuzdur (pool) ya da
//  okumaların transaction içinde olması gerekiyorsa o transaction'ın client'ıdır.)
export async function periodExpenses(db, groupId, period) {
  const { rows } = await db.query(
    `SELECT e.paid_by, e.amount_cents,
            json_agg(json_build_object('userId', p.user_id, 'shareCents', p.share_cents)) AS shares
       FROM expenses e
       JOIN expense_participants p ON p.expense_id = e.id
      WHERE e.group_id = $1 AND ($2 = 'all' OR e.period = $2)
      GROUP BY e.id`,
    [groupId, period]
  );
  return rows.map((r) => ({ paidBy: r.paid_by, amountCents: r.amount_cents, shares: r.shares }));
}

// Ids of the current members, so members with no expense are listed with 0
// (Şu anki üyelerin id'leri — harcaması olmayan üyeler de 0 ile listelenir)
export async function memberIds(db, groupId) {
  const { rows } = await db.query('SELECT user_id FROM group_members WHERE group_id = $1', [groupId]);
  return rows.map((r) => r.user_id);
}

// How a saved transfer is shown to the client (kayıtlı transferin client'a nasıl gösterildiği)
export function publicTransfer(row) {
  return {
    id: row.id,
    fromUser: row.from_user,
    toUser: row.to_user,
    amountCents: row.amount_cents,
    isPaid: row.is_paid,
    paidAt: row.paid_at,
  };
}

// GET /api/groups/:groupId/settlement?period=2026-12 — everyone's balance and the transfers.
// Before the period is settled the transfers are only a suggestion, worked out fresh from the expenses;
// after it is settled they are the saved ones, with their paid status.
// (Herkesin bakiyesi ve transferler. Dönem hesaplaşılmadan önce transferler sadece bir öneridir ve
//  harcamalardan yeniden hesaplanır; hesaplaşıldıktan sonra kayıtlı transferler, ödendi bilgisiyle gelir.)
router.get('/', async (req, res) => {
  const { period, error } = choosePeriod(req.group, req.query.period);
  if (error) return res.status(400).json({ error: 'Validation failed', details: [error] });

  const expenses = await periodExpenses(pool, req.group.id, period);
  const balances = computeBalances(expenses, await memberIds(pool, req.group.id));

  const { rows: locks } = await query('SELECT locked_by, locked_at FROM period_locks WHERE group_id = $1 AND period = $2', [
    req.group.id,
    period,
  ]);
  const lock = locks[0];
  let transfers;
  if (lock) {
    const { rows } = await query('SELECT * FROM settlements WHERE group_id = $1 AND period = $2 ORDER BY id', [
      req.group.id,
      period,
    ]);
    transfers = rows.map(publicTransfer);
  } else {
    // Not saved yet: no id and nobody has paid (henüz kaydedilmedi: id yok, kimse ödemedi)
    transfers = planTransfers(balances).map((t) => ({ id: null, ...t, isPaid: false, paidAt: null }));
  }

  res.json({
    period,
    settled: Boolean(lock),
    settledBy: lock?.locked_by ?? null,
    settledAt: lock?.locked_at ?? null,
    totalCents: expenses.reduce((sum, e) => sum + e.amountCents, 0),
    expenseCount: expenses.length,
    balances,
    transfers,
  });
});

export default router;
