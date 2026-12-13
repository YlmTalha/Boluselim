// settlementRoutes.js — who owes whom in a group, under /api/groups/:groupId/settlement
// (bir grupta kimin kime borçlu olduğu — /api/groups/:groupId/settlement altında)
import { Router } from 'express';
import { pool, withTransaction } from '../db.js';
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

// Everything about one period's settlement, the same shape for GET and POST: everyone's balance and
// the transfers. Before the period is settled the transfers are only a suggestion, worked out fresh from
// the expenses; after it is settled they are the saved ones, with their paid status.
// (Bir dönemin hesaplaşması, GET ve POST için aynı biçimde: herkesin bakiyesi ve transferler. Dönem
//  hesaplaşılmadan önce transferler sadece bir öneridir ve harcamalardan yeniden hesaplanır;
//  hesaplaşıldıktan sonra kayıtlı transferler, ödendi bilgisiyle gelir.)
async function settlementView(db, groupId, period) {
  const expenses = await periodExpenses(db, groupId, period);
  const balances = computeBalances(expenses, await memberIds(db, groupId));
  const { rows: locks } = await db.query('SELECT locked_by, locked_at FROM period_locks WHERE group_id = $1 AND period = $2', [
    groupId,
    period,
  ]);
  const lock = locks[0];
  let transfers;
  if (lock) {
    const { rows } = await db.query('SELECT * FROM settlements WHERE group_id = $1 AND period = $2 ORDER BY id', [groupId, period]);
    transfers = rows.map(publicTransfer);
  } else {
    // Not saved yet: no id and nobody has paid (henüz kaydedilmedi: id yok, kimse ödemedi)
    transfers = planTransfers(balances).map((t) => ({ id: null, ...t, isPaid: false, paidAt: null }));
  }
  return {
    period,
    settled: Boolean(lock),
    settledBy: lock?.locked_by ?? null,
    settledAt: lock?.locked_at ?? null,
    totalCents: expenses.reduce((sum, e) => sum + e.amountCents, 0),
    expenseCount: expenses.length,
    balances,
    transfers,
  };
}

// GET /api/groups/:groupId/settlement?period=2026-12 — see a period's balances and transfers
// (bir dönemin bakiyelerini ve transferlerini gör)
router.get('/', async (req, res) => {
  const { period, error } = choosePeriod(req.group, req.query.period);
  if (error) return res.status(400).json({ error: 'Validation failed', details: [error] });
  res.json(await settlementView(pool, req.group.id, period));
});

// POST /api/groups/:groupId/settlement — settle a period. Body: { period: "2026-12" } (houses only)
// The transfers are saved and the period is locked, so its expenses can no longer be added, changed
// or deleted. A trip, an event or another group is closed at the same time (it settles only once).
// (Bir dönemi hesaplaş. Transferler kaydedilir ve dönem kilitlenir; artık o döneme harcama eklenemez,
//  değiştirilemez, silinemez. Seyahat, etkinlik ya da diğer gruplar aynı anda kapanır — tek sefer hesaplaşırlar.)
router.post('/', async (req, res) => {
  const { period, error } = choosePeriod(req.group, req.body?.period);
  if (error) return res.status(400).json({ error: 'Validation failed', details: [error] });

  const result = await withTransaction(async (client) => {
    // FOR UPDATE on the group row: expense changes take a FOR SHARE lock on the same row, so they wait
    // until we finish, and then they see the new lock. No expense can slip in while we calculate.
    // (Grup satırında FOR UPDATE: harcama değişiklikleri aynı satırda FOR SHARE kilidi alır; bizim işimiz
    //  bitene kadar beklerler, sonra yeni kilidi görürler. Biz hesaplarken araya harcama giremez.)
    const { rows } = await client.query('SELECT is_closed FROM groups WHERE id = $1 FOR UPDATE', [req.group.id]);
    if (rows[0].is_closed) return { error: [409, 'This group is closed'] };
    const { rowCount: locked } = await client.query('SELECT 1 FROM period_locks WHERE group_id = $1 AND period = $2', [
      req.group.id,
      period,
    ]);
    if (locked > 0) return { error: [409, 'This period is already settled'] };

    const expenses = await periodExpenses(client, req.group.id, period);
    if (expenses.length === 0) return { error: [409, 'There are no expenses to settle in this period'] };
    const transfers = planTransfers(computeBalances(expenses));

    await client.query('INSERT INTO period_locks (group_id, period, locked_by) VALUES ($1, $2, $3)', [
      req.group.id,
      period,
      req.userId,
    ]);
    for (const t of transfers) {
      await client.query(
        'INSERT INTO settlements (group_id, period, from_user, to_user, amount_cents) VALUES ($1, $2, $3, $4, $5)',
        [req.group.id, period, t.fromUser, t.toUser, t.amountCents]
      );
    }
    if (period === 'all') await client.query('UPDATE groups SET is_closed = TRUE WHERE id = $1', [req.group.id]);
    return { view: await settlementView(client, req.group.id, period) };
  });

  if (result.error) {
    const [status, message] = result.error;
    return res.status(status).json({ error: message });
  }
  res.status(201).json(result.view);
});

// PATCH /api/groups/:groupId/settlement/transfers/:transferId — mark a saved transfer as paid or not.
// Body: { isPaid: true | false }. Only the two people in the transfer may change it: the sender or the
// receiver can say it is paid, but only the receiver can take that back ("the money did not arrive").
// (Kayıtlı bir transferi ödendi ya da ödenmedi olarak işaretle. Sadece transferdeki iki kişi değiştirebilir:
//  gönderen de alan da "ödendi" diyebilir, ama bunu sadece alan geri alabilir — "para gelmedi".)
router.patch('/transfers/:transferId', async (req, res) => {
  const isPaid = req.body?.isPaid;
  if (typeof isPaid !== 'boolean') {
    return res.status(400).json({ error: 'Validation failed', details: ['isPaid must be true or false'] });
  }
  const transferId = Number(req.params.transferId);
  if (!Number.isInteger(transferId) || transferId < 1 || transferId > 2147483647) {
    return res.status(404).json({ error: 'Transfer not found' });
  }

  const { rows } = await pool.query('SELECT * FROM settlements WHERE id = $1 AND group_id = $2', [transferId, req.group.id]);
  const transfer = rows[0];
  if (!transfer) return res.status(404).json({ error: 'Transfer not found' });
  const isSender = transfer.from_user === req.userId;
  const isReceiver = transfer.to_user === req.userId;
  if (!isSender && !isReceiver) return res.status(403).json({ error: 'Only the sender or the receiver can change this transfer' });
  if (!isPaid && !isReceiver) return res.status(403).json({ error: 'Only the receiver can mark a transfer as not paid' });

  // paid_at is set when it becomes paid and cleared when that is taken back; CASE keeps the first time
  // if it is marked paid twice
  // (paid_at ödendi olunca yazılır, geri alınınca silinir; iki kez ödendi denirse CASE ilk zamanı korur)
  const { rows: updated } = await pool.query(
    `UPDATE settlements
        SET is_paid = $1,
            paid_at = CASE WHEN $1 THEN COALESCE(paid_at, NOW()) ELSE NULL END
      WHERE id = $2
      RETURNING *`,
    [isPaid, transfer.id]
  );
  res.json(publicTransfer(updated[0]));
});

export default router;
