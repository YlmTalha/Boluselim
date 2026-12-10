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

// Checks a full set of expense fields and returns { details, values }. Used by POST and by PATCH
// (where the unchanged fields are filled in from the saved expense first).
// (Harcama alanlarının tamamını kontrol eder; { details, values } döner. POST ve PATCH kullanır —
//  PATCH'te değişmeyen alanlar önce kayıtlı harcamadan doldurulur.)
async function checkExpense(fields, groupId) {
  const details = [];
  const description = typeof fields.description === 'string' ? fields.description.trim() : '';
  if (description.length < 1 || description.length > 100) details.push('description must be 1 to 100 characters');
  const amountCents = toCents(fields.amount);
  if (amountCents === null) details.push('amount must be a positive TL amount with at most 2 decimals');
  if (!CATEGORIES.includes(fields.category)) details.push(`category must be one of ${CATEGORIES.join(', ')}`);
  if (!isRealDate(fields.expenseDate)) details.push('expenseDate must be a date like 2026-12-09');
  else if (fields.expenseDate > todayInTurkey()) details.push('expenseDate cannot be in the future');

  // Only members of this group can pay for or share an expense
  // (Sadece bu grubun üyeleri bir harcamayı ödeyebilir ya da paylaşabilir)
  const { rows: memberRows } = await query('SELECT user_id FROM group_members WHERE group_id = $1', [groupId]);
  const memberIds = new Set(memberRows.map((m) => m.user_id));
  if (!memberIds.has(fields.paidBy)) details.push('paidBy must be a member of the group');
  const participantIds = fields.participantIds ?? [...memberIds];
  if (!Array.isArray(participantIds) || participantIds.length === 0) {
    details.push('participantIds must be a non-empty list of members');
  } else if (!participantIds.every((id) => memberIds.has(id))) {
    details.push('every participant must be a member of the group');
  }
  return {
    details,
    values: { description, amountCents, category: fields.category, expenseDate: fields.expenseDate, paidBy: fields.paidBy, participantIds },
  };
}

// true when the period of this group is already settled (bu grubun bu dönemi hesaplaşılmışsa true)
async function isLocked(client, groupId, period) {
  const { rowCount } = await client.query('SELECT 1 FROM period_locks WHERE group_id = $1 AND period = $2', [groupId, period]);
  return rowCount > 0;
}

// The expense counts in the month of its date. If that month is already settled (locked),
// a forgotten expense counts in the current month instead, so settled transfers never change.
// Returns null when the current month is locked too.
// (Harcama tarihinin ayında sayılır. O ay hesaplaşılıp kilitlendiyse, unutulmuş harcama bu aya
//  sayılır; böylece hesaplaşılmış transferler hiç değişmez. Bu ay da kilitliyse null döner.)
async function choosePeriod(client, groupId, expenseDate) {
  let period = expenseDate.slice(0, 7);
  if (await isLocked(client, groupId, period)) period = todayInTurkey().slice(0, 7);
  return (await isLocked(client, groupId, period)) ? null : period;
}

// Saves the shares of an expense: removes the old ones and writes the new equal split
// (Harcamanın paylarını kaydeder: eskileri siler ve yeni eşit paylaşımı yazar)
async function saveShares(client, expenseId, amountCents, participantIds) {
  await client.query('DELETE FROM expense_participants WHERE expense_id = $1', [expenseId]);
  const shares = splitEqually(amountCents, participantIds).map((s) => ({ user_id: s.userId, share_cents: s.shareCents }));
  for (const s of shares) {
    await client.query('INSERT INTO expense_participants (expense_id, user_id, share_cents) VALUES ($1, $2, $3)', [
      expenseId,
      s.user_id,
      s.share_cents,
    ]);
  }
  return shares;
}

// POST /api/groups/:groupId/expenses — add an expense and split it equally
// Body: { description, amount: "1250,50", category, expenseDate: "2026-12-09",
//         paidBy?: userId (default: you), participantIds?: [userId, …] (default: every member) }
// (Harcama ekle ve eşit paylaştır. paidBy verilmezse sen, participantIds verilmezse tüm üyeler.)
router.post('/', async (req, res) => {
  const group = req.group;
  if (group.is_closed) return res.status(409).json({ error: 'This group is closed' });

  const body = req.body ?? {};
  const { details, values } = await checkExpense({ ...body, paidBy: body.paidBy ?? req.userId }, group.id);
  if (details.length > 0) return res.status(400).json({ error: 'Validation failed', details });

  // The expense and its shares are saved together (harcama ve payları birlikte kaydedilir)
  const result = await withTransaction(async (client) => {
    const period = await choosePeriod(client, group.id, values.expenseDate);
    if (period === null) return null;
    const { rows } = await client.query(
      `INSERT INTO expenses (group_id, description, amount_cents, category, expense_date, period, paid_by, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING *, TO_CHAR(expense_date, 'YYYY-MM-DD') AS expense_date`,
      [group.id, values.description, values.amountCents, values.category, values.expenseDate, period, values.paidBy, req.userId]
    );
    const shares = await saveShares(client, rows[0].id, values.amountCents, values.participantIds);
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

// Finds one expense of this group and checks that it may be changed:
// only the person who added it can change it, and not after its period is settled.
// Returns { error: [status, message] } or { expense }.
// (Bu grubun bir harcamasını bulur ve değiştirilebilir mi diye bakar: sadece ekleyen kişi değiştirebilir,
//  dönemi hesaplaşıldıktan sonra da değiştirilemez. { error } ya da { expense } döner.)
async function findChangeable(client, req) {
  const expenseId = Number(req.params.expenseId);
  if (!Number.isInteger(expenseId) || expenseId < 1 || expenseId > 2147483647) return { error: [404, 'Expense not found'] };
  // FOR UPDATE: nobody else can change this expense until our transaction ends
  // (FOR UPDATE: transaction'ımız bitene kadar bu harcamayı başka kimse değiştiremez)
  const { rows } = await client.query(
    `SELECT *, TO_CHAR(expense_date, 'YYYY-MM-DD') AS expense_date FROM expenses
      WHERE id = $1 AND group_id = $2 FOR UPDATE`,
    [expenseId, req.group.id]
  );
  const expense = rows[0];
  if (!expense) return { error: [404, 'Expense not found'] };
  if (expense.created_by !== req.userId) return { error: [403, 'Only the person who added this expense can change it'] };
  if (req.group.is_closed) return { error: [409, 'This group is closed'] };
  if (await isLocked(client, req.group.id, expense.period)) return { error: [409, 'This period is already settled'] };
  return { expense };
}

// PATCH /api/groups/:groupId/expenses/:expenseId — change any of the fields; the shares are split again
// (Alanlardan istediğini değiştir; paylar yeniden hesaplanır)
router.patch('/:expenseId', async (req, res) => {
  const body = req.body ?? {};
  const result = await withTransaction(async (client) => {
    const found = await findChangeable(client, req);
    if (found.error) return found;
    const old = found.expense;
    const { rows: oldShares } = await client.query('SELECT user_id FROM expense_participants WHERE expense_id = $1', [old.id]);

    // Fields that are not sent keep their saved value (gönderilmeyen alanlar kayıtlı değerini korur)
    const { details, values } = await checkExpense(
      {
        description: body.description ?? old.description,
        amount: 'amount' in body ? body.amount : (old.amount_cents / 100).toFixed(2),
        category: body.category ?? old.category,
        expenseDate: body.expenseDate ?? old.expense_date,
        paidBy: body.paidBy ?? old.paid_by,
        participantIds: body.participantIds ?? oldShares.map((s) => s.user_id),
      },
      req.group.id
    );
    if (details.length > 0) return { error: [400, 'Validation failed', details] };

    // A new date may move the expense to another month (yeni tarih harcamayı başka bir aya taşıyabilir)
    const period = values.expenseDate === old.expense_date ? old.period : await choosePeriod(client, req.group.id, values.expenseDate);
    if (period === null) return { error: [409, 'This period is already settled'] };

    const { rows } = await client.query(
      `UPDATE expenses SET description = $1, amount_cents = $2, category = $3, expense_date = $4, period = $5,
              paid_by = $6, updated_at = NOW()
        WHERE id = $7
       RETURNING *, TO_CHAR(expense_date, 'YYYY-MM-DD') AS expense_date`,
      [values.description, values.amountCents, values.category, values.expenseDate, period, values.paidBy, old.id]
    );
    const shares = await saveShares(client, old.id, values.amountCents, values.participantIds);
    return { expense: publicExpense(rows[0], shares) };
  });

  if (result.error) {
    const [status, error, details] = result.error;
    return res.status(status).json(details ? { error, details } : { error });
  }
  res.json(result.expense);
});

// DELETE /api/groups/:groupId/expenses/:expenseId — delete an expense (its shares go with it, ON DELETE CASCADE)
// (Harcamayı sil — payları da ON DELETE CASCADE ile silinir)
router.delete('/:expenseId', async (req, res) => {
  const result = await withTransaction(async (client) => {
    const found = await findChangeable(client, req);
    if (found.error) return found;
    await client.query('DELETE FROM expenses WHERE id = $1', [found.expense.id]);
    return {};
  });
  if (result.error) return res.status(result.error[0]).json({ error: result.error[1] });
  res.status(204).end();
});

export default router;
