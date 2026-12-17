// ExpenseForm.jsx — add an expense to a group, or edit one; it is split equally among the chosen members
// (gruba harcama ekle ya da birini düzenle; seçilen üyeler arasında eşit bölünür)
import { useState } from 'react';
import { api } from '../api.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { CATEGORY_LABELS } from '../categories.js';
import { formatTL, splitEqually, toCents } from '../money.js';

// Today in Türkiye as "YYYY-MM-DD", the format of <input type="date">
// (Türkiye'de bugünün tarihi; <input type="date"> bu biçimi kullanır)
const todayInTurkey = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul' }).format(new Date());

// 15050 → "150,50", the way the user types an amount (kullanıcının tutarı yazdığı biçim)
const centsToText = (cents) => (cents / 100).toFixed(2).replace('.', ',');

// Without `expense` it adds a new one; with `expense` it edits that one.
// onSaved(expense) is called after the server saved it; onCancel closes the edit form;
// onDeleted(expense) is called after the server deleted it.
// (`expense` yoksa yeni harcama ekler, varsa onu düzenler. onSaved server kaydettikten sonra
//  çağrılır; onCancel düzenleme formunu kapatır; onDeleted server sildikten sonra çağrılır.)
export default function ExpenseForm({ group, expense, onSaved, onCancel, onDeleted }) {
  const { user } = useAuth();
  const editing = Boolean(expense);
  // The form starts with the saved values when editing (düzenlerken form kayıtlı değerlerle başlar)
  const savedForm = () => ({
    description: expense.description,
    amount: centsToText(expense.amountCents),
    category: expense.category,
    expenseDate: expense.expenseDate,
    paidBy: expense.paidBy,
    participantIds: expense.shares.map((s) => s.userId),
  });
  const emptyForm = () => ({
    description: '',
    amount: '',
    category: 'groceries',
    expenseDate: todayInTurkey(),
    paidBy: user.id, // you, unless you pick someone else (başkasını seçmezsen sen)
    participantIds: group.members.map((m) => m.id), // everyone shares it by default (varsayılan: herkes paylaşır)
  });
  const [form, setForm] = useState(editing ? savedForm : emptyForm);
  const [errors, setErrors] = useState({});
  const [sending, setSending] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const handleChange = (event) => setForm({ ...form, [event.target.name]: event.target.value });

  // Ticks or unticks one member (bir üyeyi işaretler ya da işareti kaldırır)
  function toggleParticipant(memberId) {
    const ids = form.participantIds.includes(memberId)
      ? form.participantIds.filter((id) => id !== memberId)
      : [...form.participantIds, memberId];
    setForm({ ...form, participantIds: ids });
  }

  // Live preview of each share while typing (yazarken her payın canlı önizlemesi)
  const amountCents = toCents(form.amount);
  const preview = amountCents && form.participantIds.length > 0 ? splitEqually(amountCents, form.participantIds) : [];
  const nameOf = (id) => group.members.find((m) => m.id === id)?.name ?? '?';

  function validate() {
    const found = {};
    const description = form.description.trim();
    if (description.length < 1 || description.length > 100) found.description = 'Açıklama 1–100 karakter olmalı.';
    if (amountCents === null) found.amount = 'Tutarı 150 ya da 150,50 gibi yaz.';
    if (!form.expenseDate || form.expenseDate > todayInTurkey()) found.expenseDate = 'Gelecek bir tarih seçilemez.';
    if (form.participantIds.length === 0) found.participantIds = 'En az bir kişi seçmelisin.';
    return found;
  }

  // Turkish messages for the answers the server can give (server'ın verebileceği cevaplar için Türkçe mesajlar)
  function errorText(err) {
    if (err.status === 409) return `Bu ay hesaplaşılıp kapatılmış, harcama ${editing ? 'değiştirilemez' : 'eklenemez'}.`;
    if (err.status === 403) return 'Bu harcamayı sadece ekleyen kişi değiştirebilir.';
    if (err.status === 404) return 'Bu harcama artık yok; sayfayı yenile.';
    return err.message;
  }

  // Deletes the expense after a second click; its shares go with it on the server
  // (İkinci tıklamadan sonra harcamayı siler; payları da server'da onunla silinir)
  async function handleDelete() {
    setSending(true);
    setErrors({});
    try {
      await api(`/groups/${group.id}/expenses/${expense.id}`, { method: 'DELETE' }); // 204, no body (gövde yok)
      onDeleted(expense);
    } catch (err) {
      setErrors({ form: errorText(err).replace('değiştirilemez', 'silinemez') });
      setConfirmingDelete(false);
      setSending(false);
    }
  }

  async function handleSubmit(event) {
    event.preventDefault(); // stop the browser from reloading the page (tarayıcının sayfayı yenilemesini engelle)
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    setSending(true);
    try {
      // POST creates, PATCH changes the saved one (POST oluşturur, PATCH kayıtlıyı değiştirir)
      const saved = await api(editing ? `/groups/${group.id}/expenses/${expense.id}` : `/groups/${group.id}/expenses`, {
        method: editing ? 'PATCH' : 'POST',
        body: {
          description: form.description.trim(),
          amount: form.amount.trim(), // the server turns it into kuruş itself (server kuruşa kendisi çevirir)
          category: form.category,
          expenseDate: form.expenseDate,
          paidBy: Number(form.paidBy), // <select> values are strings (select değerleri string'dir)
          participantIds: form.participantIds,
        },
      });
      if (!editing) setForm(emptyForm());
      onSaved(saved);
    } catch (err) {
      setErrors({ form: errorText(err) });
    } finally {
      setSending(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="form card">
      <h2>{editing ? 'Harcamayı düzenle' : 'Harcama ekle'}</h2>
      <div className="form-row">
        <label>
          Açıklama
          <input name="description" value={form.description} onChange={handleChange} placeholder="Örn. Market alışverişi" />
          {errors.description && <span className="error">{errors.description}</span>}
        </label>
        <label>
          Tutar (₺)
          <input name="amount" value={form.amount} onChange={handleChange} placeholder="150,50" inputMode="decimal" />
          {errors.amount && <span className="error">{errors.amount}</span>}
        </label>
      </div>
      <div className="form-row">
        <label>
          Kategori
          <select name="category" value={form.category} onChange={handleChange}>
            {Object.entries(CATEGORY_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Tarih
          <input name="expenseDate" type="date" value={form.expenseDate} max={todayInTurkey()} onChange={handleChange} />
          {errors.expenseDate && <span className="error">{errors.expenseDate}</span>}
        </label>
        <label>
          Ödeyen
          <select name="paidBy" value={form.paidBy} onChange={handleChange}>
            {group.members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.id === user.id ? `${m.name} (sen)` : m.name}
              </option>
            ))}
          </select>
        </label>
      </div>

      <fieldset className="participants">
        <legend>Kimler paylaşıyor?</legend>
        {group.members.map((m) => {
          const share = preview.find((s) => s.userId === m.id);
          return (
            <label key={m.id} className="checkbox">
              <input
                type="checkbox"
                checked={form.participantIds.includes(m.id)}
                onChange={() => toggleParticipant(m.id)}
              />
              {m.name}
              {share && <span className="muted">{formatTL(share.shareCents)}</span>}
            </label>
          );
        })}
        {errors.participantIds && <span className="error">{errors.participantIds}</span>}
      </fieldset>

      {errors.form && <p className="error">{errors.form}</p>}
      {editing && confirmingDelete && (
        // Two steps instead of a browser pop-up (tarayıcı penceresi yerine iki adım)
        <div className="delete-confirm">
          <p>Bu harcama herkesin hesabından silinecek. Emin misin?</p>
          <div className="button-row">
            <button type="button" className="danger" onClick={handleDelete} disabled={sending}>
              {sending ? 'Siliniyor…' : 'Evet, sil'}
            </button>
            <button type="button" className="secondary" onClick={() => setConfirmingDelete(false)} disabled={sending}>
              Vazgeç
            </button>
          </div>
        </div>
      )}
      {editing && !confirmingDelete && (
        <div className="button-row">
          <button type="submit" disabled={sending}>
            {sending ? 'Kaydediliyor…' : 'Değişiklikleri kaydet'}
          </button>
          <button type="button" className="secondary" onClick={onCancel} disabled={sending}>
            Vazgeç
          </button>
          <button type="button" className="link-button danger-text push-right" onClick={() => setConfirmingDelete(true)} disabled={sending}>
            Harcamayı sil
          </button>
        </div>
      )}
      {!editing && (
        <div className="button-row">
          <button type="submit" disabled={sending}>
            {sending ? 'Ekleniyor…' : 'Harcamayı ekle'}
          </button>
          {/* the add form can be closed too when the page gives onCancel (sayfa onCancel verirse ekleme formu da kapatılabilir) */}
          {onCancel && (
            <button type="button" className="secondary" onClick={onCancel} disabled={sending}>
              Vazgeç
            </button>
          )}
        </div>
      )}
      {preview.length > 0 && (
        <p className="muted small-note">
          {formatTL(amountCents)} · {preview.length} kişiye bölünecek, ödeyen: {nameOf(Number(form.paidBy))}
        </p>
      )}
    </form>
  );
}
