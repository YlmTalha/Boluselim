// split.test.js — tests for the split helpers; run with: npm test
// (paylaştırma yardımcılarının testleri; çalıştırmak için: npm test)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { splitEqually, toCents } from '../src/split.js';

const sum = (shares) => shares.reduce((total, s) => total + s.shareCents, 0);

test('divides evenly when it can (tam bölünebiliyorsa eşit böler)', () => {
  assert.deepEqual(splitEqually(9000, [1, 2, 3]), [
    { userId: 1, shareCents: 3000 },
    { userId: 2, shareCents: 3000 },
    { userId: 3, shareCents: 3000 },
  ]);
});

test('gives leftover kuruş to the smallest ids first (artan kuruşu en küçük id’lere verir)', () => {
  const shares = splitEqually(10000, [3, 1, 2]); // 100.00 TL / 3
  assert.deepEqual(shares.map((s) => s.shareCents), [3334, 3333, 3333]);
  assert.deepEqual(shares.map((s) => s.userId), [1, 2, 3]);
});

test('shares always add up to the amount (paylar her zaman tutara eşittir)', () => {
  for (let amount = 1; amount <= 2000; amount += 7) {
    for (let people = 1; people <= 9; people++) {
      const shares = splitEqually(amount, Array.from({ length: people }, (_, i) => i + 1));
      assert.equal(sum(shares), amount);
      const values = shares.map((s) => s.shareCents);
      assert.ok(Math.max(...values) - Math.min(...values) <= 1); // nobody pays over 1 kuruş more (kimse 1 kuruştan fazla fazla ödemez)
    }
  }
});

test('ignores duplicate participants (tekrar eden katılımcıları yok sayar)', () => {
  assert.equal(splitEqually(1000, [2, 2, 5]).length, 2);
});

test('rejects bad input (hatalı girdiyi reddeder)', () => {
  assert.throws(() => splitEqually(0, [1]));
  assert.throws(() => splitEqually(10.5, [1]));
  assert.throws(() => splitEqually(100, []));
});

test('toCents reads TL amounts exactly (toCents TL tutarlarını tam okur)', () => {
  assert.equal(toCents('1250,50'), 125050);
  assert.equal(toCents('1250.5'), 125050);
  assert.equal(toCents(19.99), 1999); // 19.99 * 100 would be 1998.9999… with float maths (ondalık hesapla 1998,9999… olurdu)
  assert.equal(toCents('7'), 700);
  for (const bad of ['', 'abc', '-5', '0', '0,00', '1,234', '1.2.3', '1 000', null, undefined]) {
    assert.equal(toCents(bad), null, `"${bad}" should be rejected`);
  }
});
