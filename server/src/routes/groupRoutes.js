// groupRoutes.js — create groups and list the groups you are in
// (grup oluşturma ve üyesi olduğun grupları listeleme)
import { Router } from 'express';
import { query, withTransaction } from '../db.js';
import { requireAuth } from '../auth.js';
import { GROUP_TYPES, newInviteCode, publicGroup } from '../groups.js';

const router = Router();
router.use(requireAuth); // every group route needs a signed-in user (her grup route'u giriş ister)

// POST /api/groups — create a group; the creator becomes its first member
// (grup oluştur; oluşturan kişi ilk üye olur)
router.post('/', async (req, res) => {
  const { name, type } = req.body ?? {};
  const details = [];
  if (typeof name !== 'string' || name.trim().length < 1 || name.trim().length > 100) {
    details.push('name must be 1 to 100 characters');
  }
  if (!GROUP_TYPES.includes(type)) details.push(`type must be one of ${GROUP_TYPES.join(', ')}`);
  if (details.length > 0) return res.status(400).json({ error: 'Validation failed', details });

  // The group and its first member are saved together in one transaction: if adding the member
  // failed, a group without members would be left behind.
  // (Grup ve ilk üyesi tek transaction'da birlikte kaydedilir; üye eklenemezse üyesiz bir grup kalırdı.)
  const group = await withTransaction(async (client) => {
    // A new code is tried again in the (very rare) case that it is already used
    // (Kod zaten kullanılıyorsa — çok nadir — yeni bir kod denenir)
    for (let attempt = 1; ; attempt++) {
      try {
        await client.query('SAVEPOINT new_code');
        const { rows } = await client.query(
          'INSERT INTO groups (name, type, invite_code, created_by) VALUES ($1, $2, $3, $4) RETURNING *',
          [name.trim(), type, newInviteCode(), req.userId]
        );
        await client.query('INSERT INTO group_members (group_id, user_id) VALUES ($1, $2)', [rows[0].id, req.userId]);
        return { ...rows[0], member_count: 1 };
      } catch (err) {
        if (err.code !== '23505' || attempt >= 5) throw err; // 23505 = unique_violation
        await client.query('ROLLBACK TO SAVEPOINT new_code');
      }
    }
  });
  res.status(201).json(publicGroup(group));
});

// GET /api/groups — the groups the signed-in user is a member of, newest first
// (giriş yapmış kullanıcının üyesi olduğu gruplar, en yenisi önce)
router.get('/', async (req, res) => {
  const { rows } = await query(
    `SELECT g.*, (SELECT COUNT(*) FROM group_members m WHERE m.group_id = g.id) AS member_count
       FROM groups g
       JOIN group_members me ON me.group_id = g.id AND me.user_id = $1
      ORDER BY g.created_at DESC, g.id DESC`,
    [req.userId]
  );
  res.json(rows.map(publicGroup));
});

export default router;
