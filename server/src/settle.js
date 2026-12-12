// settle.js — works out who owes whom at the end of a period
// (dönem sonunda kimin kime borçlu olduğunu hesaplar)

// Each person's balance from the expenses of a period. Every expense has paidBy, amountCents and
// shares [{ userId, shareCents }]. balance = what you paid − what you used:
// positive → the others owe you, negative → you owe the others. The balances always add up to 0.
// (Bir dönemin harcamalarından herkesin bakiyesi. bakiye = ödediğin − kullandığın:
//  pozitif → diğerleri sana borçlu, negatif → sen diğerlerine borçlusun. Bakiyelerin toplamı her zaman 0.)
export function computeBalances(expenses, memberIds = []) {
  const people = new Map(); // userId → { paidCents, shareCents } (kullanıcı → ödediği ve payı)
  const person = (userId) => {
    if (!people.has(userId)) people.set(userId, { userId, paidCents: 0, shareCents: 0 });
    return people.get(userId);
  };
  memberIds.forEach(person); // members with no expense show 0 (harcaması olmayan üye 0 görünür)
  for (const expense of expenses) {
    person(expense.paidBy).paidCents += expense.amountCents;
    for (const share of expense.shares) person(share.userId).shareCents += share.shareCents;
  }
  return [...people.values()]
    .map((p) => ({ ...p, balanceCents: p.paidCents - p.shareCents }))
    .sort((a, b) => a.userId - b.userId);
}

// Turns balances into a short list of transfers { fromUser, toUser, amountCents }.
// Greedy method: the person who owes the most pays the person who is owed the most, as much as
// possible; then repeat. With n people this needs at most n − 1 transfers.
// (Bakiyeleri kısa bir transfer listesine çevirir. Açgözlü yöntem: en çok borçlu olan, en çok alacaklı
//  olana yapabildiği kadar öder; sonra tekrar edilir. n kişide en fazla n − 1 transfer gerekir.)
export function planTransfers(balances) {
  // Copies, so the caller's list is not changed; ties are broken by user id so the result is always the same
  // (Kopyalar — çağıranın listesi değişmez; eşitlikte kullanıcı id'sine bakılır, sonuç hep aynı olur)
  const byAmount = (a, b) => b.cents - a.cents || a.userId - b.userId;
  const creditors = balances.filter((b) => b.balanceCents > 0).map((b) => ({ userId: b.userId, cents: b.balanceCents }));
  const debtors = balances.filter((b) => b.balanceCents < 0).map((b) => ({ userId: b.userId, cents: -b.balanceCents }));

  const transfers = [];
  while (creditors.length > 0 && debtors.length > 0) {
    creditors.sort(byAmount);
    debtors.sort(byAmount);
    const creditor = creditors[0];
    const debtor = debtors[0];
    const amountCents = Math.min(creditor.cents, debtor.cents);
    transfers.push({ fromUser: debtor.userId, toUser: creditor.userId, amountCents });
    creditor.cents -= amountCents;
    debtor.cents -= amountCents;
    if (creditor.cents === 0) creditors.shift(); // fully paid back (tamamen ödendi)
    if (debtor.cents === 0) debtors.shift(); // owes nothing more (artık borcu yok)
  }
  return transfers;
}
