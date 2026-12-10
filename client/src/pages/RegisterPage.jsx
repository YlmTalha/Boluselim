// RegisterPage.jsx — create an account; the form comes in a later step (kayıt — form sonraki adımda gelecek)
import { Link } from 'react-router';

export default function RegisterPage() {
  return (
    <section className="card narrow">
      <h1>Kayıt ol</h1>
      <p className="muted">Kayıt formu burada olacak.</p>
      <p>
        Zaten hesabın var mı? <Link to="/login">Giriş yap</Link>
      </p>
    </section>
  );
}
