// LoginPage.jsx — sign in with e-mail and password (e-posta ve şifre ile giriş)
import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router';
import Logo from '../components/Logo.jsx';
import { useAuth } from '../auth/AuthContext.jsx';
import GoogleButton from '../auth/GoogleButton.jsx';

export default function LoginPage() {
  const { user, login, loginWithGoogle } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);

  // The page RequireAuth sent us away from, or the home page
  // (RequireAuth'un bizi gönderdiği sayfa, yoksa ana sayfa)
  const goTo = location.state?.from ?? '/';

  // Already signed in: nothing to do here (zaten giriş yapılmış: burada yapacak bir şey yok)
  if (user) return <Navigate to={goTo} replace />;

  const handleChange = (event) => setForm({ ...form, [event.target.name]: event.target.value });

  // Same for new and existing users: the server signs in, links or creates the account
  // (Yeni ve eski kullanıcı için aynı: server giriş yapar, hesabı bağlar ya da oluşturur)
  async function handleGoogle(credential) {
    try {
      await loginWithGoogle(credential);
      navigate(goTo, { replace: true });
    } catch (err) {
      setError(err.status === 401 ? 'Google girişi doğrulanamadı, tekrar dene.' : err.message);
    }
  }

  async function handleSubmit(event) {
    event.preventDefault(); // stop the browser from reloading the page (tarayıcının sayfayı yenilemesini engelle)
    if (!form.email.trim() || !form.password) {
      setError('E-posta ve şifreyi yaz.');
      return;
    }
    setError('');
    setSending(true);
    try {
      await login(form.email.trim(), form.password);
      navigate(goTo, { replace: true });
    } catch (err) {
      // The server does not say which one is wrong, so we do not either
      // (Server hangisinin yanlış olduğunu söylemez, biz de söylemeyiz)
      setError(err.status === 401 ? 'E-posta veya şifre yanlış.' : err.message);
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
        <p className="muted">Ev, gezi ve etkinlik harcamalarını kuruşu kuruşuna adil böl.</p>
      </div>
      <div className="card">
        <h1>Giriş yap</h1>
        <form onSubmit={handleSubmit} noValidate className="form">
          <label>
            E-posta
            <input name="email" type="email" value={form.email} onChange={handleChange} autoComplete="email" />
          </label>
          <label>
            Şifre
            <input
              name="password"
              type="password"
              value={form.password}
              onChange={handleChange}
              autoComplete="current-password"
            />
          </label>
          {error && <p className="error">{error}</p>}
          <button type="submit" disabled={sending}>
            {sending ? 'Giriş yapılıyor…' : 'Giriş yap'}
          </button>
        </form>
        <div className="divider">veya</div>
        <GoogleButton onCredential={handleGoogle} onError={setError} />
        <p>
          Hesabın yok mu? <Link to="/register">Kayıt ol</Link>
        </p>
      </div>
    </section>
  );
}
