// groupRoutes.js — create groups, join them with an invite code, list them and see one group with its members
// (grup oluşturma, davet koduyla katılma, listeleme ve bir grubu üyeleriyle görme)
import { Router } from 'express';
import { query, withTransaction } from '../db.js';
import { requireAuth } from '../auth.js';
import { GROUP_TYPES, newInviteCode, publicGroup } from '../groups.js';
import { bankFromIban } from '../iban.js';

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

// GET /api/groups/:id — one group with its members; only members may see it
// (tek bir grup ve üyeleri; sadece üyeler görebilir)
router.get('/:id', async (req, res) => {
  const id = Number(req.params.id);
  // Only positive whole numbers are valid ids ("abc" or "1.5" would make PostgreSQL throw)
  // (Sadece pozitif tam sayılar geçerli id'dir; "abc" ya da "1.5" PostgreSQL'de hata verirdi)
  if (!Number.isInteger(id) || id < 1 || id > 2147483647) return res.status(404).json({ error: 'Group not found' });

  // The JOIN with group_members keeps the group only when the signed-in user is a member.
  // Non-members get the same 404 as a group that does not exist, so they cannot even tell it exists.
  // (group_members ile JOIN, grubu sadece giriş yapan kullanıcı üyeyse getirir. Üye olmayanlar,
  //  var olmayan bir grupla aynı 404'ü alır; böylece grubun var olduğunu bile anlayamazlar.)
  const { rows: found } = await query(
    `SELECT g.* FROM groups g
       JOIN group_members me ON me.group_id = g.id AND me.user_id = $2
      WHERE g.id = $1`,
    [id, req.userId]
  );
  if (!found[0]) return res.status(404).json({ error: 'Group not found' });

  // Members with the bank details others need to send them money at settle-up time
  // (Hesaplaşmada diğerlerinin para gönderebilmesi için banka bilgileriyle üyeler)
  const { rows: members } = await query(
    `SELECT u.id, u.name, u.email, u.account_holder, u.iban, m.joined_at
       FROM group_members m
       JOIN users u ON u.id = m.user_id
      WHERE m.group_id = $1
      ORDER BY m.joined_at, u.id`,
    [id]
  );
  res.json({
    ...publicGroup({ ...found[0], member_count: members.length }),
    members: members.map((m) => ({
      id: m.id,
      name: m.name,
      email: m.email,
      accountHolder: m.account_holder,
      iban: m.iban,
      bank: bankFromIban(m.iban),
      joinedAt: m.joined_at,
    })),
  });
});

export default router;
