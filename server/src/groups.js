// groups.js — helpers shared by the group routes (grup route'larının ortak yardımcıları)
import { randomInt } from 'node:crypto';
import { query } from './db.js';

export const GROUP_TYPES = ['house', 'trip', 'event', 'other'];

// Letters and digits that are hard to confuse when read aloud or typed (no I, O, 0, 1)
// (Sesli okununca ya da yazılınca karıştırılması zor harf ve rakamlar — I, O, 0, 1 yok)
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

// A random 8-character invite code, e.g. "K7QM2XPA". randomInt comes from the crypto module,
// so codes cannot be guessed like Math.random() values could.
// (Rastgele 8 karakterli davet kodu. randomInt crypto modülünden geliyor; Math.random() gibi tahmin edilemez.)
export function newInviteCode() {
  let code = '';
  for (let i = 0; i < 8; i++) code += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  return code;
}

// How a group row is shown to the client (grup satırının client'a nasıl gösterildiği)
export function publicGroup(row) {
  return {
    id: row.id,
    name: row.name,
    type: row.type,
    inviteCode: row.invite_code,
    createdBy: row.created_by,
    isClosed: row.is_closed,
    createdAt: row.created_at,
    memberCount: row.member_count === undefined ? undefined : Number(row.member_count),
  };
}

// Middleware for routes under /api/groups/:groupId/…: checks that the group exists and that you are
// a member; otherwise 404, like the group routes. The group row is kept in req.group for the route.
// (/api/groups/:groupId/… altındaki route'lar için middleware: grubun var olduğunu ve üye olduğunu kontrol
//  eder; değilse grup route'larındaki gibi 404. Grup satırı route için req.group'ta tutulur.)
export async function requireMember(req, res, next) {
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
}
