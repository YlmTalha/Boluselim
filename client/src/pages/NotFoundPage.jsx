// NotFoundPage.jsx — shown for an address that does not exist (var olmayan bir adres için gösterilir)
import { Link } from 'react-router';
import { useLanguage } from '../i18n/LanguageContext.jsx';

export default function NotFoundPage() {
  const { t } = useLanguage();
  return (
    <section className="card narrow">
      <h1>{t('notFound.title')}</h1>
      <p>
        <Link to="/">{t('notFound.home')}</Link>
      </p>
    </section>
  );
}
