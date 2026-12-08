// groupRoutes.js — create groups, join them with an invite code and list the groups you are in
// (grup oluşturma, davet koduyla katılma ve üyesi olduğun grupları listeleme)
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

// POST /api/groups/join — join a group with its invite code
// 201 when you became a member now, 200 when you already were one (asking twice is harmless).
// (Davet koduyla gruba katıl. Yeni üye olduysan 201, zaten üyeysen 200 — iki kez istemek zarar vermez.)
router.post('/join', async (req, res) => {
  const { inviteCode } = req.body ?? {};
  // "ysp-pzy 64" → "YSPPZY64": spaces and dashes are removed, letters made upper case
  // (boşluk ve tireler silinir, harfler büyütülür)
  const code = typeof inviteCode === 'string' ? inviteCode.replace(/[\s-]+/g, '').toUpperCase() : '';
  if (!/^[A-Z0-9]{8}$/.test(code)) {
    return res.status(400).json({ error: 'Validation failed', details: ['inviteCode must be 8 letters or digits'] });
  }

  const { rows: found } = await query('SELECT * FROM groups WHERE invite_code = $1', [code]);
  const group = found[0];
  // The same 404 for every wrong code, so codes cannot be tested one by one for details
  // (Her yanlış kod için aynı 404; böylece kodlar tek tek denenip bilgi toplanamaz)
  if (!group) return res.status(404).json({ error: 'No group with this invite code' });
  if (group.is_closed) return res.status(409).json({ error: 'This group is closed and cannot be joined' });

  // ON CONFLICT DO NOTHING: when you are already a member nothing is inserted and rowCount is 0
  // (Zaten üyeysen hiçbir şey eklenmez ve rowCount 0 olur)
  const { rowCount } = await query(
    'INSERT INTO group_members (group_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
    [group.id, req.userId]
  );
  const { rows: counted } = await query('SELECT COUNT(*) AS member_count FROM group_members WHERE group_id = $1', [group.id]);
  res.status(rowCount === 1 ? 201 : 200).json(publicGroup({ ...group, member_count: counted[0].member_count }));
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
