// RegisterPage.jsx — create an account with name, e-mail and password
// (ad, e-posta ve şifre ile hesap oluşturma)
import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router';
import Logo from '../components/Logo.jsx';
import { useAuth } from '../auth/AuthContext.jsx';
import GoogleButton from '../auth/GoogleButton.jsx';
import { useLanguage } from '../i18n/LanguageContext.jsx';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// The same rules as the server, checked first in the browser so the user gets an answer at once.
// The server still checks everything again: the browser can never be trusted.
// (Server'la aynı kurallar; kullanıcı hemen cevap alsın diye önce tarayıcıda kontrol edilir.
//  Server yine her şeyi tekrar kontrol eder: tarayıcıya asla güvenilmez.)
function validate({ name, email, password }) {
  const errors = {};
  if (name.trim().length < 1 || name.trim().length > 100) errors.name = 'common.nameLength';
  if (!EMAIL_RE.test(email.trim())) errors.email = 'auth.emailInvalid';
  if (password.length < 8 || password.length > 72) errors.password = 'auth.passwordLength';
  return errors;
}

// The server's messages start with the field name ("email must be …"); show each under its field
// (Server'ın mesajları alan adıyla başlar; her birini kendi alanının altında göster)
const SERVER_FIELD_MESSAGES = {
  name: 'common.nameLength',
  email: 'auth.emailInvalid',
  password: 'auth.passwordLength',
};

export default function RegisterPage() {
  const { user, register, loginWithGoogle } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [sending, setSending] = useState(false);

  // Already signed in: nothing to do here (zaten giriş yapılmış: burada yapacak bir şey yok)
  if (user) return <Navigate to="/" replace />;

  // One handler for every input; the input's name says which field changes
  // (Tüm input'lar için tek handler; input'un name'i hangi alanın değiştiğini söyler)
  const handleChange = (event) => setForm({ ...form, [event.target.name]: event.target.value });

  // Same for new and existing users: the server signs in, links or creates the account
  // (Yeni ve eski kullanıcı için aynı: server giriş yapar, hesabı bağlar ya da oluşturur)
  async function handleGoogle(credential) {
    try {
      await loginWithGoogle(credential);
      navigate('/', { replace: true });
    } catch (err) {
      setErrors({ form: err.status === 401 ? t('auth.googleFailed') : err.message });
    }
  }

  async function handleSubmit(event) {
    event.preventDefault(); // stop the browser from reloading the page (tarayıcının sayfayı yenilemesini engelle)
    // validate() gives text keys; t() turns them into the chosen language (validate() anahtar verir; t() seçilen dile çevirir)
    const found = Object.fromEntries(Object.entries(validate(form)).map(([field, key]) => [field, t(key)]));
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setSending(true);
    try {
      await register(form.name.trim(), form.email.trim(), form.password);
      navigate('/', { replace: true });
    } catch (err) {
      if (err.status === 409) setErrors({ email: t('auth.emailTaken') });
      else if (err.status === 400 && err.details.length > 0) {
        const fieldErrors = {};
        for (const detail of err.details) {
          const field = detail.split(' ')[0];
          fieldErrors[field] = SERVER_FIELD_MESSAGES[field] ? t(SERVER_FIELD_MESSAGES[field]) : detail;
        }
        setErrors(fieldErrors);
      } else setErrors({ form: err.message });
    } finally {
      setSending(false);
    }
  }

  return (
    <section className="narrow">
      {/* Short intro above the form (formun üstünde kısa tanıtım) */}
      <div className="auth-hero">
        <Logo size={48} />
        <p className="auth-title">Bölüşelim</p>
        <p className="muted">{t('auth.tagline')}</p>
      </div>
      <div className="card">
        <h1>{t('auth.registerTitle')}</h1>
        {/* noValidate: we show our own messages instead of the browser's (tarayıcının değil kendi mesajlarımızı gösteririz) */}
        <form onSubmit={handleSubmit} noValidate className="form">
          <label>
            {t('common.fullName')}
            <input name="name" value={form.name} onChange={handleChange} autoComplete="name" />
            {errors.name && <span className="error">{errors.name}</span>}
          </label>
          <label>
            {t('auth.email')}
            <input name="email" type="email" value={form.email} onChange={handleChange} autoComplete="email" />
            {errors.email && <span className="error">{errors.email}</span>}
          </label>
          <label>
            {t('auth.password')}
            <input
              name="password"
              type="password"
              value={form.password}
              onChange={handleChange}
              autoComplete="new-password"
            />
            {errors.password && <span className="error">{errors.password}</span>}
          </label>
          {errors.form && <p className="error">{errors.form}</p>}
          <button type="submit" disabled={sending}>
            {sending ? t('auth.registering') : t('auth.registerTitle')}
          </button>
        </form>
        <div className="divider">{t('common.or')}</div>
        <GoogleButton onCredential={handleGoogle} onError={(message) => setErrors({ form: message })} />
        <p>
          {t('auth.haveAccount')} <Link to="/login">{t('auth.loginTitle')}</Link>
        </p>
      </div>
    </section>
  );
}
