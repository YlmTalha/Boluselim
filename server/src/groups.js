// groups.js — helpers shared by the group routes (grup route'larının ortak yardımcıları)
import { randomInt } from 'node:crypto';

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
