// App.jsx — the page layout and which page is shown for which address
// (sayfa düzeni ve hangi adreste hangi sayfanın gösterildiği)
import { Routes, Route, Link, useNavigate } from 'react-router';
import GroupsPage from './pages/GroupsPage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import RegisterPage from './pages/RegisterPage.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';
import ProfilePage from './pages/ProfilePage.jsx';
import GroupPage from './pages/GroupPage.jsx';
import SettlementPage from './pages/SettlementPage.jsx';
import RequireAuth from './auth/RequireAuth.jsx';
import { useAuth } from './auth/AuthContext.jsx';
import Logo from './components/Logo.jsx';
import Avatar from './components/Avatar.jsx';
import { useLanguage } from './i18n/LanguageContext.jsx';

export default function App() {
  const { user, logout } = useAuth();
  const { t, lang, setLang } = useLanguage();
  const navigate = useNavigate();

  async function handleLogout() {
    try {
      await logout();
      navigate('/login', { replace: true });
    } catch {
      // Server unreachable: the cookie is still there, so we stay signed in
      // (Server'a ulaşılamadı: cookie hâlâ duruyor, o yüzden giriş açık kalır)
    }
  }

  return (
    <div className="app">
      <header className="topbar">
        <Link to="/" className="brand">
          <Logo />
          Bölüşelim
        </Link>
        <div className="topbar-right">
          {/* The button shows the other language: EN on Turkish pages, TR on English pages
            (Düğme diğer dili gösterir: Türkçe sayfada EN, İngilizce sayfada TR) */}
          <button
            type="button"
            className="secondary small-button lang-button"
            onClick={() => setLang(lang === 'tr' ? 'en' : 'tr')}
            aria-label={t('nav.switchLang')}
            title={t('nav.switchLang')}
          >
            {lang === 'tr' ? 'EN' : 'TR'}
          </button>
          {/* Who is signed in; nothing while it is still being checked (kim giriş yaptı; kontrol sürerken boş) */}
          {user === undefined ? null : user ? (
            <div className="topbar-user">
              {/* The name opens the profile page (ada tıklayınca profil sayfası açılır) */}
              <Link to="/profile" className="topbar-name">
                <Avatar id={user.id} name={user.name} size={30} />
                <span className="topbar-name-text">{user.name}</span>
              </Link>
              <button type="button" className="secondary small-button" onClick={handleLogout}>
                {t('nav.logout')}
              </button>
            </div>
          ) : (
            <Link to="/login" className="topbar-name">
              {t('nav.login')}
            </Link>
          )}
        </div>
      </header>
      <main className="content">
        <Routes>
          {/* Only for signed-in users (sadece giriş yapmış kullanıcılar için) */}
          <Route
            path="/"
            element={
              <RequireAuth>
                <GroupsPage />
              </RequireAuth>
            }
          />
          {/* ":groupId" is a URL parameter, read with useParams() (URL parametresi, useParams() ile okunur) */}
          <Route
            path="/groups/:groupId"
            element={
              <RequireAuth>
                <GroupPage />
              </RequireAuth>
            }
          />
          <Route
            path="/groups/:groupId/settlement"
            element={
              <RequireAuth>
                <SettlementPage />
              </RequireAuth>
            }
          />
          <Route
            path="/profile"
            element={
              <RequireAuth>
                <ProfilePage />
              </RequireAuth>
            }
          />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          {/* "*" matches every other address (diğer tüm adreslerle eşleşir) */}
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>
    </div>
  );
}
