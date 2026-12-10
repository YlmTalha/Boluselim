// expenseRoutes.js — expenses of one group, under /api/groups/:groupId/expenses
// (bir grubun harcamaları — /api/groups/:groupId/expenses altında)
import { Router } from 'express';
import { query, withTransaction } from '../db.js';
import { requireAuth } from '../auth.js';
import { splitEqually, toCents } from '../split.js';
import { CATEGORIES, todayInTurkey, isRealDate, publicExpense } from '../expenses.js';

// mergeParams: true lets this router read :groupId from the path it is mounted on
// (mergeParams: true, bu router'ın bağlandığı yoldaki :groupId'yi okumasını sağlar)
const router = Router({ mergeParams: true });
router.use(requireAuth);

// Every route here first checks that the group exists and that you are a member; otherwise 404,
// like the group routes. The group row is kept in req.group for the route.
// (Buradaki her route önce grubun var olduğunu ve üye olduğunu kontrol eder; değilse grup route'larındaki
//  gibi 404. Grup satırı route için req.group'ta tutulur.)
router.use(async (req, res, next) => {
  const id = Number(req.params.groupId);
  if (!Number.isInteger(id) || id < 1 || id > 2147483647) return res.status(404).json({ error: 'Group not found' });
  const { rows } = await query(
    `SELECT g.* FROM groups g
       JOIN group_members me ON me.group_id = g.id AND me.user_id = $2
      WHERE g.id = $1`,
    [id, req.userId]
  );
  if (!rows[0]) return res.status(404).json({ error: 'Group not found' });
  req.group = rows[0];
  next();
});

// POST /api/groups/:groupId/expenses — add an expense and split it equally
// Body: { description, amount: "1250,50", category, expenseDate: "2026-12-09",
//         paidBy?: userId (default: you), participantIds?: [userId, …] (default: every member) }
// (Harcama ekle ve eşit paylaştır. paidBy verilmezse sen, participantIds verilmezse tüm üyeler.)
router.post('/', async (req, res) => {
  const group = req.group;
  if (group.is_closed) return res.status(409).json({ error: 'This group is closed' });

  const body = req.body ?? {};
  const details = [];
  const description = typeof body.description === 'string' ? body.description.trim() : '';
  if (description.length < 1 || description.length > 100) details.push('description must be 1 to 100 characters');
  const amountCents = toCents(body.amount);
  if (amountCents === null) details.push('amount must be a positive TL amount with at most 2 decimals');
  if (!CATEGORIES.includes(body.category)) details.push(`category must be one of ${CATEGORIES.join(', ')}`);
  const today = todayInTurkey();
  if (!isRealDate(body.expenseDate)) details.push('expenseDate must be a date like 2026-12-09');
  else if (body.expenseDate > today) details.push('expenseDate cannot be in the future');

  // Only members of this group can pay for or share an expense
  // (Sadece bu grubun üyeleri bir harcamayı ödeyebilir ya da paylaşabilir)
  const { rows: memberRows } = await query('SELECT user_id FROM group_members WHERE group_id = $1', [group.id]);
  const memberIds = new Set(memberRows.map((m) => m.user_id));
  const paidBy = body.paidBy ?? req.userId;
  if (!memberIds.has(paidBy)) details.push('paidBy must be a member of the group');
  const participantIds = body.participantIds ?? [...memberIds];
  if (!Array.isArray(participantIds) || participantIds.length === 0) {
    details.push('participantIds must be a non-empty list of members');
  } else if (!participantIds.every((id) => memberIds.has(id))) {
    details.push('every participant must be a member of the group');
  }
  if (details.length > 0) return res.status(400).json({ error: 'Validation failed', details });

  const result = await withTransaction(async (client) => {
    // The expense counts in the month of its date. If that month is already settled (locked),
    // a forgotten expense counts in the current month instead, so settled transfers never change.
    // (Harcama tarihinin ayında sayılır. O ay hesaplaşılıp kilitlendiyse, unutulmuş harcama bu aya
    //  sayılır; böylece hesaplaşılmış transferler hiç değişmez.)
    const isLocked = async (period) =>
      (await client.query('SELECT 1 FROM period_locks WHERE group_id = $1 AND period = $2', [group.id, period]))
        .rowCount > 0;
    let period = body.expenseDate.slice(0, 7);
    if (await isLocked(period)) period = today.slice(0, 7);
    if (await isLocked(period)) return null;

    const { rows } = await client.query(
      `INSERT INTO expenses (group_id, description, amount_cents, category, expense_date, period, paid_by, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING *, TO_CHAR(expense_date, 'YYYY-MM-DD') AS expense_date`,
      [group.id, description, amountCents, body.category, body.expenseDate, period, paidBy, req.userId]
    );
    const shares = splitEqually(amountCents, participantIds).map((s) => ({ user_id: s.userId, share_cents: s.shareCents }));
    for (const s of shares) {
      await client.query(
        'INSERT INTO expense_participants (expense_id, user_id, share_cents) VALUES ($1, $2, $3)',
        [rows[0].id, s.user_id, s.share_cents]
      );
    }
    return publicExpense(rows[0], shares);
  });

  if (result === null) return res.status(409).json({ error: 'This period is already settled' });
  res.status(201).json(result);
});

// GET /api/groups/:groupId/expenses?period=2026-12 — the group's expenses with everyone's share,
// newest first. Without ?period all expenses are returned.
// (Grubun harcamaları ve herkesin payı, en yenisi önce. ?period verilmezse tüm harcamalar gelir.)
router.get('/', async (req, res) => {
  const { period } = req.query;
  if (period !== undefined && !/^\d{4}-(0[1-9]|1[0-2])$/.test(period)) {
    return res.status(400).json({ error: 'Validation failed', details: ['period must look like 2026-12'] });
  }

  // json_agg collects the shares of each expense into one JSON list, so one query is enough
  // instead of one more query per expense (the "N+1 queries" problem)
  // (json_agg her harcamanın paylarını tek bir JSON listesinde toplar; böylece her harcama için ayrı
  //  bir sorgu yerine tek sorgu yeter — "N+1 sorgu" problemi)
  const { rows } = await query(
    `SELECT e.*, TO_CHAR(e.expense_date, 'YYYY-MM-DD') AS expense_date,
            json_agg(json_build_object('user_id', p.user_id, 'share_cents', p.share_cents) ORDER BY p.user_id) AS shares
       FROM expenses e
       JOIN expense_participants p ON p.expense_id = e.id
      WHERE e.group_id = $1 AND ($2::text IS NULL OR e.period = $2)
      GROUP BY e.id
      ORDER BY e.expense_date DESC, e.id DESC`,
    [req.group.id, period ?? null]
  );
  res.json(rows.map((row) => publicExpense(row, row.shares)));
});

export default router;
