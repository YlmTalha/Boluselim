// users.js — how a user row is shown to the client (kullanıcı satırının client'a nasıl gösterildiği)

// Never send password_hash or google_id to the browser (password_hash ve google_id asla tarayıcıya gönderilmez)
export function publicUser(row) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    accountHolder: row.account_holder,
    iban: row.iban,
    hasPassword: row.password_hash !== null,
    createdAt: row.created_at,
  };
}
