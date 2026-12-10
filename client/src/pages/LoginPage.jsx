// LoginPage.jsx — sign in; the form comes in a later step (giriş — form sonraki adımda gelecek)
import { Link } from 'react-router';

export default function LoginPage() {
  return (
    <section className="card narrow">
      <h1>Giriş yap</h1>
      <p className="muted">Giriş formu burada olacak.</p>
      <p>
        Hesabın yok mu? <Link to="/register">Kayıt ol</Link>
      </p>
    </section>
  );
}
