// NotFoundPage.jsx — shown for an address that does not exist (var olmayan bir adres için gösterilir)
import { Link } from 'react-router';

export default function NotFoundPage() {
  return (
    <section className="card narrow">
      <h1>Sayfa bulunamadı</h1>
      <p>
        <Link to="/">Ana sayfaya dön</Link>
      </p>
    </section>
  );
}
