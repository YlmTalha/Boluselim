// LeaveGroup.jsx — the "leave this group" button, with a second click to confirm
// (gruptan ayrılma butonu; onay için ikinci bir tıklama ister)
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { api } from '../api.js';

export default function LeaveGroup({ group }) {
  const navigate = useNavigate();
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
      setError(err.status === 409 ? 'Bu grupta harcaman olduğu için ayrılamazsın.' : err.message);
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
          <p>
            {isLastMember
              ? 'Gruptaki son kişisin. Ayrılırsan grup tamamen silinir. Emin misin?'
              : 'Gruptan ayrılmak istediğine emin misin?'}
          </p>
          <div className="button-row">
            <button type="button" className="danger" onClick={leave} disabled={sending}>
              {sending ? 'Ayrılınıyor…' : 'Evet, ayrıl'}
            </button>
            <button type="button" className="secondary" onClick={() => setConfirming(false)} disabled={sending}>
              Vazgeç
            </button>
          </div>
        </>
      ) : (
        <button type="button" className="link-button danger-text" onClick={() => setConfirming(true)}>
          Gruptan ayrıl
        </button>
      )}
      {error && <p className="error">{error}</p>}
    </div>
  );
}
