// ProfilePage.jsx — the user's own name and bank details (IBAN), so group members know where to send money
// (kullanıcının kendi adı ve banka bilgisi; grup üyeleri parayı nereye göndereceğini bilsin)
import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { api } from '../api.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { formatIban, isValidTrIban, normalizeIban } from '../iban.js';

const isName = (text) => text.trim().length >= 1 && text.trim().length <= 100;

export default function ProfilePage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, setUser } = useAuth();
  // The form starts with the saved values (form kayıtlı değerlerle başlar)
  const [form, setForm] = useState({
    name: user.name,
    accountHolder: user.accountHolder ?? '',
    iban: user.iban ? formatIban(user.iban) : '',
  });
  const [errors, setErrors] = useState({});
  const [notice, setNotice] = useState('');
  const [sending, setSending] = useState(false);

  const handleChange = (event) => setForm({ ...form, [event.target.name]: event.target.value });

  // Same rules as the server (server'la aynı kurallar)
  function validate() {
    const found = {};
    const iban = normalizeIban(form.iban);
    const holder = form.accountHolder.trim();
    if (!isName(form.name)) found.name = 'Ad 1–100 karakter olmalı.';
    if (iban && !isValidTrIban(iban)) found.iban = 'Geçerli bir TR IBAN yaz (TR + 24 rakam).';
    if (holder.length > 100) found.accountHolder = 'Hesap sahibi en fazla 100 karakter olabilir.';
    // An IBAN is useless without the name on the account (hesap sahibinin adı olmadan IBAN işe yaramaz)
    if (iban && !holder) found.accountHolder = 'IBAN için hesap sahibinin adını da yaz.';
    if (holder && !iban) found.iban = 'Hesap sahibi için IBAN da yaz.';
    return found;
  }

  async function save(body, message) {
    setSending(true);
    setNotice('');
    try {
      const updated = await api('/users/me', { method: 'PATCH', body });
      setUser(updated); // the name in the top bar changes at once (üst bardaki ad hemen değişir)
      setForm({
        name: updated.name,
        accountHolder: updated.accountHolder ?? '',
        iban: updated.iban ? formatIban(updated.iban) : '',
      });
      setNotice(message);
    } catch (err) {
      setErrors({ form: err.message });
    } finally {
      setSending(false);
    }
  }

  function handleSubmit(event) {
    event.preventDefault(); // stop the browser from reloading the page (tarayıcının sayfayı yenilemesini engelle)
    const found = validate();
    setErrors(found);
    setNotice('');
    if (Object.keys(found).length > 0) return;
    const iban = normalizeIban(form.iban);
    // "" removes the bank details on the server ("" server'da banka bilgisini siler)
    save({ name: form.name.trim(), accountHolder: form.accountHolder.trim(), iban }, 'Profil kaydedildi.');
  }

  function handleRemoveBank() {
    setErrors({});
    save({ accountHolder: null, iban: null }, 'Banka bilgisi silindi.');
  }

  return (
    <section className="narrow profile-page">
      {/* Back to where you came from; to the groups if the page was opened directly
          (Geldiğin sayfaya dön; sayfa doğrudan açıldıysa gruplara) */}
      <Link
        to="/"
        className="back-link"
        onClick={(event) => {
          if (location.key !== 'default') {
            event.preventDefault();
            navigate(-1);
          }
        }}
      >
        ← Geri
      </Link>
      <div className="card">
        <h1>Profilim</h1>
        <p className="muted">{user.email}</p>
        <form onSubmit={handleSubmit} noValidate className="form">
          <label>
            Ad soyad
            <input name="name" value={form.name} onChange={handleChange} autoComplete="name" />
            {errors.name && <span className="error">{errors.name}</span>}
          </label>

          <h2>Banka bilgisi</h2>
          <p className="muted small">Grup arkadaşların sana borcunu bu IBAN'a gönderir.</p>
          <label>
            Hesap sahibi
            <input name="accountHolder" value={form.accountHolder} onChange={handleChange} placeholder="Ad Soyad" />
            {errors.accountHolder && <span className="error">{errors.accountHolder}</span>}
          </label>
          <label>
            IBAN
            <input
              name="iban"
              value={form.iban}
              onChange={handleChange}
              placeholder="TR00 0000 0000 0000 0000 0000 00"
              autoComplete="off"
              className="iban-input"
            />
            {errors.iban && <span className="error">{errors.iban}</span>}
          </label>
          {/* The bank is found from the IBAN by the server (banka, IBAN'dan server tarafından bulunur) */}
          {user.iban && <p className="muted small">Banka: {user.bank ?? 'bilinmiyor'}</p>}

          {errors.form && <p className="error">{errors.form}</p>}
          {notice && <p className="notice">{notice}</p>}
          <button type="submit" disabled={sending}>
            {sending ? 'Kaydediliyor…' : 'Kaydet'}
          </button>
          {user.iban && (
            <button type="button" className="link-button" onClick={handleRemoveBank} disabled={sending}>
              Banka bilgisini sil
            </button>
          )}
        </form>
      </div>
    </section>
  );
}
