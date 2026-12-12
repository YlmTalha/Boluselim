// settle.test.js — tests for the settlement helpers; run with: npm test
// (hesaplaşma yardımcılarının testleri; çalıştırmak için: npm test)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeBalances, planTransfers } from '../src/settle.js';
import { splitEqually } from '../src/split.js';

// A test expense split equally (eşit bölünmüş bir test harcaması)
const expense = (paidBy, amountCents, userIds) => ({ paidBy, amountCents, shares: splitEqually(amountCents, userIds) });

test('balance is what you paid minus your share (bakiye = ödediğin − payın)', () => {
  const balances = computeBalances([expense(1, 30000, [1, 2, 3])]); // 1 paid 300 TL for three (1, üç kişi için 300 TL ödedi)
  assert.deepEqual(balances, [
    { userId: 1, paidCents: 30000, shareCents: 10000, balanceCents: 20000 },
    { userId: 2, paidCents: 0, shareCents: 10000, balanceCents: -10000 },
    { userId: 3, paidCents: 0, shareCents: 10000, balanceCents: -10000 },
  ]);
});

test('members without expenses get a zero balance (harcaması olmayan üyenin bakiyesi 0)', () => {
  const balances = computeBalances([expense(1, 1000, [1, 2])], [1, 2, 3]);
  assert.deepEqual(balances.find((b) => b.userId === 3), { userId: 3, paidCents: 0, shareCents: 0, balanceCents: 0 });
  assert.deepEqual(planTransfers(balances), [{ fromUser: 2, toUser: 1, amountCents: 500 }]);
});

test('the others pay the one who paid (ödeyene diğerleri öder)', () => {
  const transfers = planTransfers(computeBalances([expense(1, 30000, [1, 2, 3])]));
  assert.deepEqual(transfers, [
    { fromUser: 2, toUser: 1, amountCents: 10000 },
    { fromUser: 3, toUser: 1, amountCents: 10000 },
  ]);
});

test('debts in both directions cancel out (karşılıklı borçlar birbirini götürür)', () => {
  // 1 paid 100 for 1+2, 2 paid 60 for 1+2 → 2 owes 1 only 20 (2, 1'e sadece 20 borçlu)
  const transfers = planTransfers(computeBalances([expense(1, 10000, [1, 2]), expense(2, 6000, [1, 2])]));
  assert.deepEqual(transfers, [{ fromUser: 2, toUser: 1, amountCents: 2000 }]);
});

test('nobody owes anything when everyone paid their share (herkes payını ödediyse borç yok)', () => {
  const transfers = planTransfers(computeBalances([expense(1, 2000, [1, 2]), expense(2, 2000, [1, 2])]));
  assert.deepEqual(transfers, []);
  assert.deepEqual(planTransfers([]), []);
});

test('transfers settle every balance exactly, in at most n − 1 steps (transferler her bakiyeyi tam kapatır, en fazla n − 1 adım)', () => {
  // Pseudo-random but repeatable expenses (rastgele görünen ama her seferinde aynı harcamalar)
  let seed = 7;
  const next = (max) => (seed = (seed * 1103515245 + 12345) % 2147483648) % max;
  for (let round = 0; round < 200; round++) {
    const people = 2 + next(7);
    const ids = Array.from({ length: people }, (_, i) => i + 1);
    const expenses = Array.from({ length: 1 + next(10) }, () => {
      const sharers = ids.filter(() => next(3) > 0);
      return expense(1 + next(people), 1 + next(100000), sharers.length > 0 ? sharers : [1]);
    });
    const balances = computeBalances(expenses, ids);
    assert.equal(balances.reduce((sum, b) => sum + b.balanceCents, 0), 0); // they add up to 0 (toplamları 0)

    const transfers = planTransfers(balances);
    assert.ok(transfers.length <= people - 1);
    const left = new Map(balances.map((b) => [b.userId, b.balanceCents]));
    for (const t of transfers) {
      assert.ok(t.amountCents > 0 && t.fromUser !== t.toUser);
      left.set(t.fromUser, left.get(t.fromUser) + t.amountCents); // the debtor pays (borçlu öder)
      left.set(t.toUser, left.get(t.toUser) - t.amountCents); // the creditor receives (alacaklı alır)
    }
    assert.ok([...left.values()].every((cents) => cents === 0)); // all settled (hepsi kapandı)
  }
});
