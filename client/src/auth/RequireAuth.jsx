// RequireAuth.jsx — wraps pages that need a signed-in user
// (giriş yapmış kullanıcı gerektiren sayfaları sarar)
import { Navigate, useLocation } from 'react-router';
import { useAuth } from './AuthContext.jsx';
import { useLanguage } from '../i18n/LanguageContext.jsx';

export default function RequireAuth({ children }) {
  const { user } = useAuth();
  const { t } = useLanguage();
  const location = useLocation();

  // Still asking the server; do not redirect yet, or a reload would always send us to /login
  // (Hâlâ server'a soruluyor; henüz yönlendirme, yoksa sayfa yenilenince hep /login'e atardı)
  if (user === undefined) return <p className="muted">{t('common.loading')}</p>;

  // Not signed in: go to /login and remember where we wanted to go
  // (Giriş yok: /login'e git ve nereye gitmek istediğimizi hatırla)
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;

  return children;
}
