// ExpenseForm.jsx — add an expense to a group, or edit one; it is split equally among the chosen members
// (gruba harcama ekle ya da birini düzenle; seçilen üyeler arasında eşit bölünür)
import { useState } from 'react';
import { api } from '../api.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { CATEGORIES } from '../categories.js';
import { useLanguage } from '../i18n/LanguageContext.jsx';
import { getLang } from '../i18n/locale.js';
import { formatTL, splitEqually, toCents } from '../money.js';

// Today in Türkiye as "YYYY-MM-DD", the format of <input type="date">
// (Türkiye'de bugünün tarihi; <input type="date"> bu biçimi kullanır)
const todayInTurkey = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul' }).format(new Date());

// 15050 → "150,50" in Turkish, "150.50" in English, the way the user types an amount
// (Türkçede "150,50", İngilizcede "150.50"; kullanıcının tutarı yazdığı biçim)
const centsToText = (cents) => {
  const text = (cents / 100).toFixed(2);
  return getLang() === 'tr' ? text.replace('.', ',') : text;
};

// Without `expense` it adds a new one; with `expense` it edits that one.
// onSaved(expense) is called after the server saved it; onCancel closes the edit form;
// onDeleted(expense) is called after the server deleted it.
// (`expense` yoksa yeni harcama ekler, varsa onu düzenler. onSaved server kaydettikten sonra
//  çağrılır; onCancel düzenleme formunu kapatır; onDeleted server sildikten sonra çağrılır.)
export default function ExpenseForm({ group, expense, onSaved, onCancel, onDeleted }) {
  const { user } = useAuth();
  const { t } = useLanguage();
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
    if (description.length < 1 || description.length > 100) found.description = t('form.descLength');
    if (amountCents === null) found.amount = t('form.amountFormat');
    if (!form.expenseDate || form.expenseDate > todayInTurkey()) found.expenseDate = t('form.futureDate');
    if (form.participantIds.length === 0) found.participantIds = t('form.needPerson');
    return found;
  }

  // Messages for the answers the server can give (server'ın verebileceği cevaplar için mesajlar)
  // action is 'add', 'edit' or 'delete' (action 'add', 'edit' ya da 'delete')
  function errorText(err, action) {
    if (err.status === 409)
      return t(action === 'add' ? 'form.settledAdd' : action === 'edit' ? 'form.settledEdit' : 'form.settledDelete');
    if (err.status === 403) return t('form.onlyCreator');
    if (err.status === 404) return t('form.gone');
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
      setErrors({ form: errorText(err, 'delete') });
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
      setErrors({ form: errorText(err, editing ? 'edit' : 'add') });
    } finally {
      setSending(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="form card">
      <h2>{editing ? t('form.editTitle') : t('form.addTitle')}</h2>
      <div className="form-row">
        <label>
          {t('form.description')}
          <input
            name="description"
            value={form.description}
            onChange={handleChange}
            placeholder={t('form.descPlaceholder')}
          />
          {errors.description && <span className="error">{errors.description}</span>}
        </label>
        <label>
          {t('form.amount')}
          <input
            name="amount"
            value={form.amount}
            onChange={handleChange}
            placeholder={centsToText(15050)}
            inputMode="decimal"
          />
          {errors.amount && <span className="error">{errors.amount}</span>}
        </label>
      </div>
      <div className="form-row">
        <label>
          {t('form.category')}
          <select name="category" value={form.category} onChange={handleChange}>
            {CATEGORIES.map((value) => (
              <option key={value} value={value}>
                {t(`category.${value}`)}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t('form.date')}
          <input
            name="expenseDate"
            type="date"
            value={form.expenseDate}
            max={todayInTurkey()}
            onChange={handleChange}
          />
          {errors.expenseDate && <span className="error">{errors.expenseDate}</span>}
        </label>
        <label>
          {t('form.paidBy')}
          <select name="paidBy" value={form.paidBy} onChange={handleChange}>
            {group.members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.id === user.id ? t('form.you', { name: m.name }) : m.name}
              </option>
            ))}
          </select>
        </label>
      </div>

      <fieldset className="participants">
        <legend>{t('form.who')}</legend>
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
          <p>{t('form.deleteConfirm')}</p>
          <div className="button-row">
            <button type="button" className="danger" onClick={handleDelete} disabled={sending}>
              {sending ? t('form.deleting') : t('form.yesDelete')}
            </button>
            <button type="button" className="secondary" onClick={() => setConfirmingDelete(false)} disabled={sending}>
              {t('common.cancel')}
            </button>
          </div>
        </div>
      )}
      {editing && !confirmingDelete && (
        <div className="button-row">
          <button type="submit" disabled={sending}>
            {sending ? t('common.saving') : t('form.saveChanges')}
          </button>
          <button type="button" className="secondary" onClick={onCancel} disabled={sending}>
            {t('common.cancel')}
          </button>
          <button
            type="button"
            className="link-button danger-text push-right"
            onClick={() => setConfirmingDelete(true)}
            disabled={sending}
          >
            {t('form.delete')}
          </button>
        </div>
      )}
      {!editing && (
        <div className="button-row">
          <button type="submit" disabled={sending}>
            {sending ? t('form.adding') : t('form.submitAdd')}
          </button>
          {/* the add form can be closed too when the page gives onCancel (sayfa onCancel verirse ekleme formu da kapatılabilir) */}
          {onCancel && (
            <button type="button" className="secondary" onClick={onCancel} disabled={sending}>
              {t('common.cancel')}
            </button>
          )}
        </div>
      )}
      {preview.length > 0 && (
        <p className="muted small-note">
          {t('form.preview', { amount: formatTL(amountCents), n: preview.length, name: nameOf(Number(form.paidBy)) })}
        </p>
      )}
    </form>
  );
}
