// ExpenseList.jsx — the group's expenses month by month, with the month's total and your share
// (grubun harcamaları ay ay; ayın toplamı ve senin payınla)
import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { CATEGORY_LABELS } from '../categories.js';
import { formatTL } from '../money.js';

// "2026-12" for this month in Türkiye (Türkiye'de bu ay)
const thisMonth = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul' }).format(new Date()).slice(0, 7);

// "2026-12" + 1 → "2027-01" (works across years) (yıl geçişinde de çalışır)
function addMonths(period, count) {
  const [year, month] = period.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1 + count, 1));
  return date.toISOString().slice(0, 7);
}

// "2026-12" → "Aralık 2026"
const monthName = (period) =>
  new Intl.DateTimeFormat('tr-TR', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${period}-01T00:00:00Z`));

// "2026-12-09" → "9 Ara" (short date) (kısa tarih)
const shortDate = (day) =>
  new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${day}T00:00:00Z`));

// reloadKey changes when the page added an expense, so the list loads again
// (sayfa harcama eklediğinde reloadKey değişir; liste tekrar yüklenir)
export default function ExpenseList({ group, reloadKey }) {
  const { user } = useAuth();
  const [period, setPeriod] = useState(thisMonth);
  const [expenses, setExpenses] = useState(undefined);
  const [error, setError] = useState('');

  useEffect(() => {
    let ignore = false;
    setExpenses(undefined);
    setError('');
    api(`/groups/${group.id}/expenses?period=${period}`)
      .then((list) => {
        if (!ignore) setExpenses(list);
      })
      .catch((err) => {
        if (!ignore) setError(err.message);
      });
    return () => {
      ignore = true;
    };
  }, [group.id, period, reloadKey]);

  const nameOf = (id) => group.members.find((m) => m.id === id)?.name ?? 'Eski üye';
  // reduce adds up the list (reduce listeyi toplar)
  const total = expenses?.reduce((sum, e) => sum + e.amountCents, 0) ?? 0;
  const myTotal =
    expenses?.reduce((sum, e) => sum + (e.shares.find((s) => s.userId === user.id)?.shareCents ?? 0), 0) ?? 0;

  return (
    <section className="card expenses">
      <header className="month-bar">
        <button type="button" className="secondary" onClick={() => setPeriod(addMonths(period, -1))} aria-label="Önceki ay">
          ←
        </button>
        <h2>{monthName(period)}</h2>
        <button
          type="button"
          className="secondary"
          onClick={() => setPeriod(addMonths(period, 1))}
          disabled={period >= thisMonth()} // no expenses in the future (gelecekte harcama olmaz)
          aria-label="Sonraki ay"
        >
          →
        </button>
      </header>

      {error && <p className="error">{error}</p>}
      {!error && expenses === undefined && <p className="muted">Yükleniyor…</p>}
      {expenses?.length === 0 && <p className="muted">Bu ay harcama yok.</p>}
      {expenses?.length > 0 && (
        <>
          <p className="month-total">
            Toplam <strong>{formatTL(total)}</strong> · Senin payın <strong>{formatTL(myTotal)}</strong>
          </p>
          <ul className="expense-list">
            {expenses.map((e) => {
              const myShare = e.shares.find((s) => s.userId === user.id);
              return (
                <li key={e.id} className="expense">
                  <div>
                    <p className="expense-title">{e.description}</p>
                    <p className="muted">
                      {shortDate(e.expenseDate)} · {CATEGORY_LABELS[e.category]} · {nameOf(e.paidBy)} ödedi ·{' '}
                      {e.shares.length} kişi
                      {/* a locked month's expense counted in this month (kapalı ayın harcaması bu aya sayıldı) */}
                      {e.expenseDate.slice(0, 7) !== e.period && ' · bu aya sayıldı'}
                    </p>
                  </div>
                  <div className="expense-amounts">
                    <p className="expense-amount">{formatTL(e.amountCents)}</p>
                    <p className="muted">{myShare ? `payın ${formatTL(myShare.shareCents)}` : 'sana düşmüyor'}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}
