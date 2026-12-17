// GroupPage.jsx — one group: its invite code and its members with their bank details
// (tek bir grup: davet kodu ve banka bilgileriyle üyeleri)
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { api } from '../api.js';
import { useLanguage } from '../i18n/LanguageContext.jsx';
import { formatIban } from '../iban.js';
import GroupIcon from '../components/GroupIcon.jsx';
import Avatar from '../components/Avatar.jsx';
import LeaveGroup from '../components/LeaveGroup.jsx';
import ExpenseForm from '../components/ExpenseForm.jsx';
import ExpenseList from '../components/ExpenseList.jsx';
import { formatTL } from '../money.js';
import { monthName } from '../months.js';

export default function GroupPage() {
  // The id comes from the address: /groups/12 → "12" (id adresten gelir)
  const { groupId } = useParams();
  const { t } = useLanguage();
  // undefined = loading, null = not found, object = the group (undefined = yükleniyor, null = bulunamadı)
  const [group, setGroup] = useState(undefined);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [notice, setNotice] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [adding, setAdding] = useState(false); // is the add form open? (ekleme formu açık mı?)

  useEffect(() => {
    let ignore = false;
    setGroup(undefined);
    setError('');
    api(`/groups/${groupId}`)
      .then((found) => {
        if (!ignore) setGroup(found);
      })
      .catch((err) => {
        if (ignore) return;
        // 404 for a group that does not exist AND for one you are not a member of
        // (404 hem olmayan grup hem de üyesi olmadığın grup için gelir)
        if (err.status === 404) setGroup(null);
        else setError(err.message);
      });
    return () => {
      ignore = true;
    };
  }, [groupId]); // load again when the address changes (adres değişince tekrar yükle)

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(group.inviteCode);
      setCopied(true);
    } catch {
      setCopied(false); // the browser did not allow it; the code is still on the screen (tarayıcı izin vermedi)
    }
  }

  // A short message confirms the save, and the list below loads again
  // (Kısa bir mesaj kaydı doğrular ve aşağıdaki liste tekrar yüklenir)
  function handleAdded(expense) {
    setReloadKey((key) => key + 1);
    setAdding(false);
    const moved = expense.period !== expense.expenseDate.slice(0, 7);
    setNotice(
      t('group.added', { description: expense.description, amount: formatTL(expense.amountCents) }) +
        (moved ? t('group.addedMoved', { month: monthName(expense.period) }) : ''),
    );
  }

  if (error) return <p className="error">{error}</p>;
  if (group === undefined) return <p className="muted">{t('common.loading')}</p>;
  if (group === null) {
    return (
      <section className="card narrow">
        <h1>{t('group.notFoundTitle')}</h1>
        <p className="muted">{t('group.notFoundText')}</p>
        <Link to="/">{t('group.backToGroups')}</Link>
      </section>
    );
  }

  return (
    <section className="group-page">
      <Link to="/" className="back-link">
        ← {t('groups.title')}
      </Link>
      <header className="group-header">
        <GroupIcon type={group.type} size={52} />
        <div className="group-header-text">
          <h1>{group.name}</h1>
          <p className="muted">
            {t(`groupType.${group.type}`)} · {t('common.members', { n: group.memberCount })}
          </p>
        </div>
        {group.isClosed && <span className="badge">{t('common.closed')}</span>}
      </header>

      {!group.isClosed && (
        <div className="card invite">
          <div>
            <p className="muted small-label">{t('group.inviteCode')}</p>
            <p className="invite-code">{group.inviteCode}</p>
          </div>
          <button type="button" className="secondary" onClick={copyCode}>
            {copied ? t('common.copied') : t('group.copyCode')}
          </button>
        </div>
      )}

      {/* The list is what people look at most, so the form stays closed until they want it
          (En çok listeye bakılır; bu yüzden form istenene kadar kapalı durur) */}
      {!group.isClosed &&
        (adding ? (
          <ExpenseForm group={group} onSaved={handleAdded} onCancel={() => setAdding(false)} />
        ) : (
          <button
            type="button"
            className="add-expense"
            onClick={() => {
              setAdding(true);
              setNotice('');
            }}
          >
            {t('group.addExpense')}
          </button>
        ))}
      {notice && <p className="notice">{notice}</p>}

      <ExpenseList
        group={group}
        reloadKey={reloadKey}
        onAdd={() => {
          setAdding(true);
          setNotice('');
          window.scrollTo({ top: 0, behavior: 'smooth' }); // the form is above the list (form listenin üstünde)
        }}
      />

      <h2>{t('group.members')}</h2>
      <ul className="member-list">
        {group.members.map((member) => (
          <li key={member.id} className="card member">
            <div className="member-head">
              <Avatar id={member.id} name={member.name} size={40} />
              <div>
                <p className="member-name">{member.name}</p>
                <p className="muted small-email">{member.email}</p>
              </div>
            </div>
            {member.iban ? (
              <p className="member-bank">
                {member.accountHolder} · {member.bank ?? t('common.bankUnknown')}
                <br />
                <span className="iban">{formatIban(member.iban)}</span>
              </p>
            ) : (
              <p className="muted">{t('common.noIban')}</p>
            )}
          </li>
        ))}
      </ul>

      <LeaveGroup group={group} />
    </section>
  );
}
