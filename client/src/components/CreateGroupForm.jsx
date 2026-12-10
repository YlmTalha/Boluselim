// CreateGroupForm.jsx — a small form for a new group: name and type
// (yeni grup için küçük form: ad ve tür)
import { useState } from 'react';
import { api } from '../api.js';
import { GROUP_TYPE_LABELS } from '../groupTypes.js';

// onCreated(group) is called with the new group, so the page can add it to its list
// (onCreated(group) yeni grupla çağrılır; sayfa onu listesine ekleyebilir)
export default function CreateGroupForm({ onCreated }) {
  const [name, setName] = useState('');
  const [type, setType] = useState('house');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault(); // stop the browser from reloading the page (tarayıcının sayfayı yenilemesini engelle)
    const trimmed = name.trim();
    if (trimmed.length < 1 || trimmed.length > 100) {
      setError('Grup adı 1–100 karakter olmalı.');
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
      <h2>Yeni grup</h2>
      <label>
        Grup adı
        <input value={name} onChange={(event) => setName(event.target.value)} placeholder="Örn. Ev arkadaşları" />
      </label>
      <label>
        Tür
        {/* A controlled select: React keeps its value in state (kontrollü select: değerini React state'te tutar) */}
        <select value={type} onChange={(event) => setType(event.target.value)}>
          {Object.entries(GROUP_TYPE_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>
      {error && <p className="error">{error}</p>}
      <button type="submit" disabled={sending}>
        {sending ? 'Oluşturuluyor…' : 'Grup oluştur'}
      </button>
    </form>
  );
}
