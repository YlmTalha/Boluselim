// CreateGroupForm.jsx — a small form for a new group: name and type
// (yeni grup için küçük form: ad ve tür)
import { useState } from 'react';
import { api } from '../api.js';
import { GROUP_TYPES } from '../groupTypes.js';
import { useLanguage } from '../i18n/LanguageContext.jsx';

// onCreated(group) is called with the new group, so the page can add it to its list
// (onCreated(group) yeni grupla çağrılır; sayfa onu listesine ekleyebilir)
export default function CreateGroupForm({ onCreated }) {
  const { t } = useLanguage();
  const [name, setName] = useState('');
  const [type, setType] = useState('house');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault(); // stop the browser from reloading the page (tarayıcının sayfayı yenilemesini engelle)
    const trimmed = name.trim();
    if (trimmed.length < 1 || trimmed.length > 100) {
      setError(t('createGroup.nameLength'));
      return;
    }
    setError('');
    setSending(true);
    try {
      const group = await api('/groups', { method: 'POST', body: { name: trimmed, type } });
      setName(''); // empty the form for the next group (bir sonraki grup için formu boşalt)
      onCreated(group);
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="form card">
      <h2>{t('createGroup.title')}</h2>
      <label>
        {t('createGroup.name')}
        <input
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder={t('createGroup.placeholder')}
        />
      </label>
      <label>
        {t('createGroup.type')}
        {/* A controlled select: React keeps its value in state (kontrollü select: değerini React state'te tutar) */}
        <select value={type} onChange={(event) => setType(event.target.value)}>
          {GROUP_TYPES.map((value) => (
            <option key={value} value={value}>
              {t(`groupType.${value}`)}
            </option>
          ))}
        </select>
      </label>
      {error && <p className="error">{error}</p>}
      <button type="submit" disabled={sending}>
        {sending ? t('createGroup.creating') : t('createGroup.submit')}
      </button>
    </form>
  );
}
