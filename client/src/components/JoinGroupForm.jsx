// JoinGroupForm.jsx — join a group with the 8-character invite code a friend sent
// (arkadaşının gönderdiği 8 karakterli davet koduyla gruba katıl)
import { useState } from 'react';
import { api } from '../api.js';
import { useLanguage } from '../i18n/LanguageContext.jsx';

// The same clean-up as the server: "ysp-pzy 64" → "YSPPZY64"
// (Server'la aynı temizlik: boşluk ve tireler silinir, harfler büyütülür)
const normalizeCode = (text) => text.replace(/[\s-]+/g, '').toUpperCase();

// onJoined(group) is called with the group, so the page can add it to its list
// (onJoined(group) grupla çağrılır; sayfa onu listesine ekleyebilir)
export default function JoinGroupForm({ onJoined }) {
  const { t } = useLanguage();
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault(); // stop the browser from reloading the page (tarayıcının sayfayı yenilemesini engelle)
    const inviteCode = normalizeCode(code);
    if (!/^[A-Z0-9]{8}$/.test(inviteCode)) {
      setError(t('join.badCode'));
      return;
    }
    setError('');
    setSending(true);
    try {
      const group = await api('/groups/join', { method: 'POST', body: { inviteCode } });
      setCode('');
      onJoined(group);
    } catch (err) {
      // Turkish messages for the answers the server can give (server'ın verebileceği cevaplar için Türkçe mesajlar)
      if (err.status === 404) setError(t('join.notFound'));
      else if (err.status === 409) setError(t('join.closed'));
      else if (err.status === 400) setError(t('join.badCode'));
      else setError(err.message);
    } finally {
      setSending(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="form card">
      <h2>{t('join.title')}</h2>
      <label>
        {t('join.code')}
        <input
          value={code}
          onChange={(event) => setCode(event.target.value)}
          placeholder="K7QM2XPA"
          autoComplete="off"
          className="code-input"
        />
      </label>
      {error && <p className="error">{error}</p>}
      <button type="submit" disabled={sending}>
        {sending ? t('join.joining') : t('join.submit')}
      </button>
    </form>
  );
}
