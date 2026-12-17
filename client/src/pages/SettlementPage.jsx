// SettlementPage.jsx — who owes whom in a group: balances, transfers, settling a period and marking payments
// (bir grupta kim kime borçlu: bakiyeler, transferler, dönemi kapatma ve ödemeleri işaretleme)
import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { api } from '../api.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { formatIban } from '../iban.js';
import EmptyState from '../components/EmptyState.jsx';
import Avatar from '../components/Avatar.jsx';
import { formatTL } from '../money.js';
import { addMonths, isMonth, monthName, thisMonth } from '../months.js';
import { getLocale } from '../i18n/locale.js';
import { useLanguage } from '../i18n/LanguageContext.jsx';

// "2026-12-13T10:07:43Z" → "13 Aralık 2026" / "13 December 2026" in Türkiye (Türkiye saatiyle)
const longDate = (time) =>
  new Intl.DateTimeFormat(getLocale(), {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Europe/Istanbul',
  }).format(new Date(time));

export default function SettlementPage() {
  const { groupId } = useParams();
  const { user } = useAuth();
  const { t } = useLanguage();
  // The month lives in the address (?period=2026-12), so the page can be bookmarked and Back works
  // (Ay adreste durur — ?period=2026-12 — böylece sayfa kaydedilebilir ve Geri tuşu çalışır)
  const [searchParams, setSearchParams] = useSearchParams();
  const requested = searchParams.get('period');
  const period = isMonth(requested) && requested <= thisMonth() ? requested : thisMonth();

  const [group, setGroup] = useState(undefined); // undefined = loading, null = not found (yükleniyor / bulunamadı)
  const [settlement, setSettlement] = useState(undefined);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [changes, setChanges] = useState(0); // counts saved changes, so the data loads again (kayıtları sayar; veri tekrar yüklenir)

  // The group (names, IBANs, type) (grup: isimler, IBAN'lar, tür)
  useEffect(() => {
    let ignore = false;
    api(`/groups/${groupId}`)
      .then((found) => !ignore && setGroup(found))
      .catch((err) => {
        if (ignore) return;
        if (err.status === 404) setGroup(null);
        else setError(err.message);
      });
    return () => {
      ignore = true;
    };
  }, [groupId, changes]);

  // The settlement of the chosen period (seçilen dönemin hesaplaşması)
  const isHouse = group?.type === 'house';
  useEffect(() => {
    if (!group) return;
    let ignore = false;
    api(`/groups/${group.id}/settlement${isHouse ? `?period=${period}` : ''}`)
      .then((found) => !ignore && setSettlement(found))
      .catch((err) => !ignore && setError(err.message));
    return () => {
      ignore = true;
    };
  }, [group, isHouse, period]);

  function changeMonth(count) {
    setSettlement(undefined);
    setNotice('');
    setError('');
    setSearchParams({ period: addMonths(period, count) });
  }

  // After settling or marking a payment, load everything again (kapatma ya da ödeme sonrası her şeyi tekrar yükle)
  function reload(message) {
    setNotice(message);
    setError('');
    setChanges((count) => count + 1);
  }

  if (group === null) {
    return (
      <section className="card narrow">
        <h1>{t('group.notFoundTitle')}</h1>
        <p className="muted">{t('group.notFoundText')}</p>
        <Link to="/">{t('group.backToGroups')}</Link>
      </section>
    );
  }
  if (group === undefined)
    return error ? <p className="error">{error}</p> : <p className="muted">{t('common.loading')}</p>;

  // Former members are not in group.members any more (eski üyeler artık group.members'ta yok)
  const memberOf = (id) => group.members.find((m) => m.id === id);
  const nameOf = (id) => (id === user.id ? t('settle.you') : (memberOf(id)?.name ?? t('common.formerMember')));

  return (
    <section className="group-page settlement-page">
      <Link to={`/groups/${group.id}`} className="back-link">
        ← {group.name}
      </Link>
      <header className="group-header">
        <div>
          <h1>{t('settle.title')}</h1>
          <p className="muted">{isHouse ? t('settle.houseNote') : t('settle.otherNote')}</p>
        </div>
        {group.isClosed && <span className="badge">{t('common.closed')}</span>}
      </header>

      {isHouse && (
        <div className="card month-bar">
          <button
            type="button"
            className="secondary"
            onClick={() => changeMonth(-1)}
            aria-label={t('common.prevMonth')}
          >
            ←
          </button>
          <h2>{monthName(period)}</h2>
          <button
            type="button"
            className="secondary"
            onClick={() => changeMonth(1)}
            disabled={period >= thisMonth()}
            aria-label={t('common.nextMonth')}
          >
            →
          </button>
        </div>
      )}

      {notice && <p className="notice">{notice}</p>}
      {error && <p className="error">{error}</p>}
      {!error && settlement === undefined && <p className="muted">{t('common.loading')}</p>}

      {settlement && (
        <>
          <p className="settle-status">
            {t('settle.count', { n: settlement.expenseCount })} <strong>{formatTL(settlement.totalCents)}</strong>
            <br />
            {settlement.settled ? (
              <span>
                {settlement.settledBy === user.id
                  ? t('settle.settledByMe', { date: longDate(settlement.settledAt) })
                  : t('settle.settledBy', {
                      date: longDate(settlement.settledAt),
                      name: nameOf(settlement.settledBy),
                    })}{' '}
                {t('settle.saved')}
              </span>
            ) : (
              <span className="muted">{t('settle.notSettled')}</span>
            )}
          </p>

          <h2>{t('settle.balances')}</h2>
          <ul className="card balance-list">
            {settlement.balances.map((b) => (
              <li key={b.userId}>
                <Avatar id={b.userId} name={memberOf(b.userId)?.name ?? '?'} />
                <div className="balance-who">
                  <p className="member-name">{nameOf(b.userId)}</p>
                  <p className="muted small">
                    {t('settle.paidShare', { paid: formatTL(b.paidCents), share: formatTL(b.shareCents) })}
                  </p>
                </div>
                <Balance cents={b.balanceCents} />
              </li>
            ))}
          </ul>

          <h2>{t('settle.whoPays')}</h2>
          {settlement.transfers.length === 0 ? (
            <EmptyState picture="even" title={t('settle.emptyTitle')}>
              <p>{t('settle.emptyText')}</p>
            </EmptyState>
          ) : (
            <ul className="transfer-list">
              {settlement.transfers.map((t) => (
                <Transfer
                  key={t.id ?? `${t.fromUser}-${t.toUser}`}
                  transfer={t}
                  group={group}
                  me={user.id}
                  nameOf={nameOf}
                  receiver={memberOf(t.toUser)}
                  onChanged={reload}
                />
              ))}
            </ul>
          )}

          {!settlement.settled && !group.isClosed && settlement.expenseCount > 0 && (
            <SettleButton group={group} period={isHouse ? period : null} onSettled={reload} />
          )}
        </>
      )}
    </section>
  );
}

// +120,00 ₺ alacaklı / −80,00 ₺ borçlu / ödeşti (alacaklı = others owe them, borçlu = they owe others)
function Balance({ cents }) {
  const { t } = useLanguage();
  if (cents > 0) return <span className="balance plus">{t('settle.creditor', { amount: formatTL(cents) })}</span>;
  if (cents < 0) return <span className="balance minus">{t('settle.debtor', { amount: formatTL(-cents) })}</span>;
  return <span className="balance muted">{t('settle.even')}</span>;
}

// One transfer: who pays whom, the receiver's IBAN and the paid status
// (Tek transfer: kim kime öder, alanın IBAN'ı ve ödendi durumu)
function Transfer({ transfer, group, me, nameOf, receiver, onChanged }) {
  const { t } = useLanguage();
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const isSender = transfer.fromUser === me;
  const isReceiver = transfer.toUser === me;
  const saved = transfer.id !== null; // only saved transfers can be marked (sadece kayıtlı transfer işaretlenebilir)

  async function setPaid(isPaid) {
    setSending(true);
    setError('');
    try {
      await api(`/groups/${group.id}/settlement/transfers/${transfer.id}`, { method: 'PATCH', body: { isPaid } });
      onChanged(isPaid ? t('settle.markedPaid') : t('settle.unmarked'));
    } catch (err) {
      setError(err.status === 403 ? t('settle.noPermission') : err.message);
    } finally {
      setSending(false);
    }
  }

  async function copyIban() {
    try {
      await navigator.clipboard.writeText(receiver.iban);
      setCopied(true);
    } catch {
      setCopied(false); // the IBAN is still on the screen (IBAN hâlâ ekranda)
    }
  }

  return (
    <li className={`card transfer${isSender || isReceiver ? ' mine' : ''}`}>
      <div className="transfer-main">
        <p className="transfer-people">
          <Avatar
            id={transfer.fromUser}
            name={group.members.find((m) => m.id === transfer.fromUser)?.name ?? '?'}
            size={28}
          />
          <strong>{nameOf(transfer.fromUser)}</strong>
          <span className="muted">→</span>
          <Avatar id={transfer.toUser} name={receiver?.name ?? '?'} size={28} />
          <strong>{nameOf(transfer.toUser)}</strong>
        </p>
        <p className="transfer-amount">{formatTL(transfer.amountCents)}</p>
      </div>

      {receiver?.iban ? (
        <p className="member-bank">
          {receiver.accountHolder} · {receiver.bank ?? t('common.bankUnknown')}
          <br />
          <span className="iban">{formatIban(receiver.iban)}</span>
          {isSender && !transfer.isPaid && (
            <button type="button" className="link-button copy-iban" onClick={copyIban}>
              {copied ? t('common.copied') : t('settle.copyIban')}
            </button>
          )}
        </p>
      ) : (
        <p className="muted small">{t('settle.noIban', { name: nameOf(transfer.toUser) })}</p>
      )}

      {saved && (
        <div className="transfer-status">
          {transfer.isPaid ? (
            <span className="badge paid">{t('settle.paidOn', { date: longDate(transfer.paidAt) })}</span>
          ) : (
            <span className="badge">{t('settle.waiting')}</span>
          )}
          {/* The sender or the receiver says it is paid; only the receiver can take it back
              (gönderen ya da alan "ödendi" der; sadece alan geri alabilir) */}
          {!transfer.isPaid && (isSender || isReceiver) && (
            <button type="button" onClick={() => setPaid(true)} disabled={sending}>
              {isSender ? t('settle.iPaid') : t('settle.iReceived')}
            </button>
          )}
          {transfer.isPaid && isReceiver && (
            <button type="button" className="secondary" onClick={() => setPaid(false)} disabled={sending}>
              {t('settle.undo')}
            </button>
          )}
        </div>
      )}
      {error && <p className="error">{error}</p>}
    </li>
  );
}

// Settles the period after a second click (ikinci tıklamadan sonra dönemi kapatır)
function SettleButton({ group, period, onSettled }) {
  const { t } = useLanguage();
  const [confirming, setConfirming] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  async function settle() {
    setSending(true);
    setError('');
    try {
      await api(`/groups/${group.id}/settlement`, { method: 'POST', body: period ? { period } : {} });
      onSettled(period ? t('settle.monthDone', { month: monthName(period) }) : t('settle.groupDone'));
    } catch (err) {
      setError(err.status === 409 ? t('settle.alreadySettled') : err.message);
      setConfirming(false);
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="card settle-box">
      {confirming ? (
        <>
          <p>
            {period
              ? `${t('settle.confirmMonth', { month: monthName(period) })} ` +
                (period === thisMonth() ? t('settle.currentMonth') : t('settle.lateExpense'))
              : t('settle.confirmGroup')}{' '}
            {t('common.sure')}
          </p>
          <div className="button-row">
            <button type="button" onClick={settle} disabled={sending}>
              {sending ? t('settle.settling') : t('settle.yes')}
            </button>
            <button type="button" className="secondary" onClick={() => setConfirming(false)} disabled={sending}>
              {t('common.cancel')}
            </button>
          </div>
        </>
      ) : (
        <button type="button" onClick={() => setConfirming(true)}>
          {period ? t('settle.month', { month: monthName(period) }) : t('settle.group')}
        </button>
      )}
      {error && <p className="error">{error}</p>}
    </div>
  );
}
