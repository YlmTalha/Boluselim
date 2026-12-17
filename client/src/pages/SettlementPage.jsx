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

// "2026-12-13T10:07:43Z" → "13 Aralık 2026" in Türkiye (Türkiye saatiyle)
const longDate = (time) =>
  new Intl.DateTimeFormat('tr-TR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Europe/Istanbul',
  }).format(new Date(time));

export default function SettlementPage() {
  const { groupId } = useParams();
  const { user } = useAuth();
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
        <h1>Grup bulunamadı</h1>
        <p className="muted">Bu grup yok ya da üyesi değilsin.</p>
        <Link to="/">Gruplarıma dön</Link>
      </section>
    );
  }
  if (group === undefined) return error ? <p className="error">{error}</p> : <p className="muted">Yükleniyor…</p>;

  // Former members are not in group.members any more (eski üyeler artık group.members'ta yok)
  const memberOf = (id) => group.members.find((m) => m.id === id);
  const nameOf = (id) => (id === user.id ? 'Sen' : (memberOf(id)?.name ?? 'Eski üye'));

  return (
    <section className="group-page settlement-page">
      <Link to={`/groups/${group.id}`} className="back-link">
        ← {group.name}
      </Link>
      <header className="group-header">
        <div>
          <h1>Hesaplaşma</h1>
          <p className="muted">
            {isHouse ? 'Ev grupları ay ay hesaplaşır.' : 'Bu grup tüm harcamaları için bir kez hesaplaşır.'}
          </p>
        </div>
        {group.isClosed && <span className="badge">Kapalı</span>}
      </header>

      {isHouse && (
        <div className="card month-bar">
          <button type="button" className="secondary" onClick={() => changeMonth(-1)} aria-label="Önceki ay">
            ←
          </button>
          <h2>{monthName(period)}</h2>
          <button
            type="button"
            className="secondary"
            onClick={() => changeMonth(1)}
            disabled={period >= thisMonth()}
            aria-label="Sonraki ay"
          >
            →
          </button>
        </div>
      )}

      {notice && <p className="notice">{notice}</p>}
      {error && <p className="error">{error}</p>}
      {!error && settlement === undefined && <p className="muted">Yükleniyor…</p>}

      {settlement && (
        <>
          <p className="settle-status">
            {settlement.expenseCount} harcama · toplam <strong>{formatTL(settlement.totalCents)}</strong>
            <br />
            {settlement.settled ? (
              <span>
                {longDate(settlement.settledAt)} tarihinde{' '}
                {settlement.settledBy === user.id ? 'sen kapattın' : `${nameOf(settlement.settledBy)} kapattı`}.
                Transferler kayıtlı.
              </span>
            ) : (
              <span className="muted">Henüz kapatılmadı; aşağıdaki transferler bir öneri.</span>
            )}
          </p>

          <h2>Bakiyeler</h2>
          <ul className="card balance-list">
            {settlement.balances.map((b) => (
              <li key={b.userId}>
                <Avatar id={b.userId} name={memberOf(b.userId)?.name ?? '?'} />
                <div className="balance-who">
                  <p className="member-name">{nameOf(b.userId)}</p>
                  <p className="muted small">
                    ödedi {formatTL(b.paidCents)} · payı {formatTL(b.shareCents)}
                  </p>
                </div>
                <Balance cents={b.balanceCents} />
              </li>
            ))}
          </ul>

          <h2>Kim kime ödeyecek?</h2>
          {settlement.transfers.length === 0 ? (
            <EmptyState picture="even" title="Kimse kimseye borçlu değil">
              <p>Herkes kendi payı kadar ödemiş. Yapılacak bir transfer yok.</p>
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
  if (cents > 0) return <span className="balance plus">+{formatTL(cents)} alacaklı</span>;
  if (cents < 0) return <span className="balance minus">−{formatTL(-cents)} borçlu</span>;
  return <span className="balance muted">ödeşti</span>;
}

// One transfer: who pays whom, the receiver's IBAN and the paid status
// (Tek transfer: kim kime öder, alanın IBAN'ı ve ödendi durumu)
function Transfer({ transfer, group, me, nameOf, receiver, onChanged }) {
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
      onChanged(isPaid ? 'Ödeme işaretlendi.' : 'Ödeme geri alındı.');
    } catch (err) {
      setError(err.status === 403 ? 'Bunu değiştirme iznin yok.' : err.message);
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
          {receiver.accountHolder} · {receiver.bank ?? 'Banka bilinmiyor'}
          <br />
          <span className="iban">{formatIban(receiver.iban)}</span>
          {isSender && !transfer.isPaid && (
            <button type="button" className="link-button copy-iban" onClick={copyIban}>
              {copied ? 'Kopyalandı' : "IBAN'ı kopyala"}
            </button>
          )}
        </p>
      ) : (
        <p className="muted small">{nameOf(transfer.toUser)} IBAN eklememiş.</p>
      )}

      {saved && (
        <div className="transfer-status">
          {transfer.isPaid ? (
            <span className="badge paid">Ödendi · {longDate(transfer.paidAt)}</span>
          ) : (
            <span className="badge">Bekliyor</span>
          )}
          {/* The sender or the receiver says it is paid; only the receiver can take it back
              (gönderen ya da alan "ödendi" der; sadece alan geri alabilir) */}
          {!transfer.isPaid && (isSender || isReceiver) && (
            <button type="button" onClick={() => setPaid(true)} disabled={sending}>
              {isSender ? 'Ödedim' : 'Parayı aldım'}
            </button>
          )}
          {transfer.isPaid && isReceiver && (
            <button type="button" className="secondary" onClick={() => setPaid(false)} disabled={sending}>
              Geri al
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
  const [confirming, setConfirming] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  async function settle() {
    setSending(true);
    setError('');
    try {
      await api(`/groups/${group.id}/settlement`, { method: 'POST', body: period ? { period } : {} });
      onSettled(
        period ? `${monthName(period)} kapatıldı. Transferler kaydedildi.` : 'Hesaplaşma yapıldı ve grup kapatıldı.',
      );
    } catch (err) {
      setError(err.status === 409 ? 'Bu dönem zaten kapatılmış ya da harcaması yok. Sayfayı yenile.' : err.message);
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
              ? `${monthName(period)} kapatılınca bu ayın harcamaları eklenemez, değiştirilemez ve silinemez. ` +
                (period === thisMonth()
                  ? 'Ay henüz bitmedi: ay sonuna kadar gruba yeni harcama eklenemez.'
                  : 'Sonradan girilen bir harcama o günkü aya sayılır.')
              : 'Hesaplaşınca grup kapanır; yeni harcama eklenemez ve kimse katılamaz.'}{' '}
            Emin misin?
          </p>
          <div className="button-row">
            <button type="button" onClick={settle} disabled={sending}>
              {sending ? 'Kapatılıyor…' : 'Evet, kapat'}
            </button>
            <button type="button" className="secondary" onClick={() => setConfirming(false)} disabled={sending}>
              Vazgeç
            </button>
          </div>
        </>
      ) : (
        <button type="button" onClick={() => setConfirming(true)}>
          {period ? `${monthName(period)} ayını kapat ve hesaplaş` : 'Hesaplaş ve grubu kapat'}
        </button>
      )}
      {error && <p className="error">{error}</p>}
    </div>
  );
}
