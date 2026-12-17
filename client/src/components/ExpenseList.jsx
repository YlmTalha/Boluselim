// ExpenseList.jsx — the group's expenses month by month, with the month's total and your share
// (grubun harcamaları ay ay; ayın toplamı ve senin payınla)
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { api } from '../api.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { CATEGORY_LABELS } from '../categories.js';
import { formatTL } from '../money.js';
import ExpenseForm from './ExpenseForm.jsx';
import CategoryChart from './CategoryChart.jsx';
import CategoryIcon from './CategoryIcon.jsx';
import EmptyState from './EmptyState.jsx';
import { addMonths, monthName, thisMonth } from '../months.js';

// "2026-12-09" → "9 Ara" (short date) (kısa tarih)
const shortDate = (day) =>
  new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${day}T00:00:00Z`));

// reloadKey changes when the page added an expense, so the list loads again
// (sayfa harcama eklediğinde reloadKey değişir; liste tekrar yüklenir)
// onAdd opens the add form on the group page (onAdd grup sayfasındaki ekleme formunu açar)
export default function ExpenseList({ group, reloadKey, onAdd }) {
  const { user } = useAuth();
  const [period, setPeriod] = useState(thisMonth);
  const [expenses, setExpenses] = useState(undefined);
  const [settled, setSettled] = useState(false); // is this month already settled? (bu ay kapatıldı mı?)
  const [myBalance, setMyBalance] = useState(0); // paid − share, in kuruş (ödediğin − payın, kuruş)
  const [error, setError] = useState('');
  const [editingId, setEditingId] = useState(null); // the expense whose form is open (formu açık olan harcama)
  const [notice, setNotice] = useState('');
  const [changes, setChanges] = useState(0); // counts saved edits, so the month loads again (kayıtlı düzenlemeleri sayar; ay tekrar yüklenir)

  useEffect(() => {
    let ignore = false;
    setError('');
    // The settlement gives the balances: a house per month, other groups for everything
    // (Hesaplaşma bakiyeleri verir: ev için ay ay, diğer gruplar için tümü)
    const isHouse = group.type === 'house';
    Promise.all([
      api(`/groups/${group.id}/expenses?period=${period}`),
      api(`/groups/${group.id}/settlement${isHouse ? `?period=${period}` : ''}`),
    ])
      .then(([list, settlement]) => {
        if (ignore) return;
        setExpenses(list);
        // A house is settled month by month; other groups are settled when they are closed
        // (Ev ay ay kapanır; diğer gruplar kapandıklarında hesaplaşmıştır)
        setSettled(isHouse ? settlement.settled : group.isClosed);
        setMyBalance(settlement.balances.find((b) => b.userId === user.id)?.balanceCents ?? 0);
      })
      .catch((err) => {
        if (!ignore) setError(err.message);
      });
    return () => {
      ignore = true;
    };
  }, [group.id, group.type, group.isClosed, period, reloadKey, changes, user.id]);

  // Going to another month closes the form and clears the old list (başka aya geçince form kapanır, eski liste temizlenir)
  function changeMonth(count) {
    setPeriod(addMonths(period, count));
    setExpenses(undefined);
    setEditingId(null);
    setNotice('');
  }

  // After a delete the month loads again, so the totals are right
  // (Silmeden sonra ay tekrar yüklenir; toplamlar doğru olur)
  function handleDeleted(deleted) {
    setEditingId(null);
    setChanges((count) => count + 1);
    setNotice(`"${deleted.description}" silindi.`);
  }

  // After an edit the month loads again: a new date may move the expense to another month
  // (Düzenlemeden sonra ay tekrar yüklenir: yeni tarih harcamayı başka aya taşıyabilir)
  function handleSaved(saved) {
    setEditingId(null);
    setChanges((count) => count + 1);
    setNotice(
      `"${saved.description}" güncellendi.` + (saved.period !== period ? ` Artık ${monthName(saved.period)} ayında.` : ''),
    );
  }


  const nameOf = (id) => group.members.find((m) => m.id === id)?.name ?? 'Eski üye';
  // reduce adds up the list (reduce listeyi toplar)
  const total = expenses?.reduce((sum, e) => sum + e.amountCents, 0) ?? 0;
  const myTotal =
    expenses?.reduce((sum, e) => sum + (e.shares.find((s) => s.userId === user.id)?.shareCents ?? 0), 0) ?? 0;

  return (
    <section className="card expenses">
      <header className="month-bar">
        <button type="button" className="secondary" onClick={() => changeMonth(-1)} aria-label="Önceki ay">
          ←
        </button>
        <h2>{monthName(period)}</h2>
        <button
          type="button"
          className="secondary"
          onClick={() => changeMonth(1)}
          disabled={period >= thisMonth()} // no expenses in the future (gelecekte harcama olmaz)
          aria-label="Sonraki ay"
        >
          →
        </button>
      </header>

      {/* A house settles month by month, other groups once for everything (ev ay ay, diğer gruplar bir kez hesaplaşır) */}
      <p className="settle-link">
        <Link to={`/groups/${group.id}/settlement${group.type === 'house' ? `?period=${period}` : ''}`}>
          {group.type === 'house' ? 'Bu ayın hesaplaşması →' : 'Hesaplaşma →'}
        </Link>
      </p>
      {notice && <p className="notice">{notice}</p>}
      {error && <p className="error">{error}</p>}
      {!error && expenses === undefined && <p className="muted">Yükleniyor…</p>}
      {expenses?.length === 0 &&
        (group.isClosed || settled ? (
          <EmptyState picture="expenses" title={`${monthName(period)} ayında harcama yok`} />
        ) : (
          <EmptyState picture="expenses" title={`${monthName(period)} ayında henüz harcama yok`}>
            <p>Kira, market, fatura… Ödenen ilk harcamayı ekle, kimin ne kadar borçlu olduğunu biz hesaplayalım.</p>
            {onAdd && (
              <button type="button" onClick={onAdd}>
                + İlk harcamayı ekle
              </button>
            )}
          </EmptyState>
        ))}
      {expenses?.length > 0 && (
        <>
          {/* Summary card: the month's total, your share and where you stand (özet kartı: ayın toplamı, payın ve durumun) */}
          <div className="summary">
            <div className="summary-item">
              <p className="small-label">Toplam harcama</p>
              <p className="summary-value">{formatTL(total)}</p>
            </div>
            <div className="summary-item">
              <p className="small-label">Senin payın</p>
              <p className="summary-value">{formatTL(myTotal)}</p>
            </div>
            <div className={`summary-item balance ${myBalance > 0 ? 'plus' : myBalance < 0 ? 'minus' : 'even'}`}>
              <p className="small-label">
                {group.type === 'house' ? 'Bu ay durumun' : 'Genel durumun'}
                {settled && <span className="badge settled-badge">Hesaplaşıldı</span>}
              </p>
              <p className="summary-value">
                {myBalance > 0 ? `+${formatTL(myBalance)}` : myBalance < 0 ? `−${formatTL(-myBalance)}` : formatTL(0)}
              </p>
              <p className="summary-note">
                {myBalance > 0 ? 'Alacaklısın' : myBalance < 0 ? 'Borçlusun' : 'Ödeştin'}
              </p>
            </div>
          </div>
          <CategoryChart expenses={expenses} />
          <ul className="expense-list">
            {expenses.map((e) => {
              const myShare = e.shares.find((s) => s.userId === user.id);
              if (e.id === editingId) {
                return (
                  <li key={e.id} className="expense-editing">
                    <ExpenseForm
                      group={group}
                      expense={e}
                      onSaved={handleSaved}
                      onCancel={() => setEditingId(null)}
                      onDeleted={handleDeleted}
                    />
                  </li>
                );
              }
              // Only the person who added it may change it, and not in a closed group or a settled month
              // (Sadece ekleyen kişi değiştirebilir; kapalı grupta ya da kapatılmış ayda değiştirilemez)
              const canEdit = e.createdBy === user.id && !group.isClosed && !settled;
              return (
                <li key={e.id} className="expense">
                  <CategoryIcon category={e.category} />
                  <div className="expense-main">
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
                    {canEdit && (
                      <button
                        type="button"
                        className="link-button"
                        onClick={() => {
                          setEditingId(e.id);
                          setNotice('');
                        }}
                      >
                        Düzenle
                      </button>
                    )}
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
