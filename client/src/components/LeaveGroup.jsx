// LeaveGroup.jsx — the "leave this group" button, with a second click to confirm
// (gruptan ayrılma butonu; onay için ikinci bir tıklama ister)
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { api } from '../api.js';
import { useLanguage } from '../i18n/LanguageContext.jsx';

export default function LeaveGroup({ group }) {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const isLastMember = group.memberCount === 1;

  async function leave() {
    setSending(true);
    setError('');
    try {
      await api(`/groups/${group.id}/members/me`, { method: 'DELETE' }); // 204, no body (gövde yok)
      navigate('/', { replace: true }); // the group is no longer ours (grup artık bizim değil)
    } catch (err) {
      // 409: you still have expenses here, so the others' balances would not add up
      // (409: grupta hâlâ harcaman var; ayrılırsan diğerlerinin hesabı tutmaz)
      setError(err.status === 409 ? t('leave.hasExpenses') : err.message);
      setConfirming(false);
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="leave-group">
      {/* Two steps instead of a browser pop-up: first click asks, second click leaves
          (Tarayıcı penceresi yerine iki adım: ilk tıklama sorar, ikincisi ayrılır) */}
      {confirming ? (
        <>
          <p>{isLastMember ? t('leave.confirmLast') : t('leave.confirm')}</p>
          <div className="button-row">
            <button type="button" className="danger" onClick={leave} disabled={sending}>
              {sending ? t('leave.leaving') : t('leave.yes')}
            </button>
            <button type="button" className="secondary" onClick={() => setConfirming(false)} disabled={sending}>
              {t('common.cancel')}
            </button>
          </div>
        </>
      ) : (
        <button type="button" className="link-button danger-text" onClick={() => setConfirming(true)}>
          {t('leave.button')}
        </button>
      )}
      {error && <p className="error">{error}</p>}
    </div>
  );
}
