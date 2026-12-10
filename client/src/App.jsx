// App.jsx — the page layout and which page is shown for which address
// (sayfa düzeni ve hangi adreste hangi sayfanın gösterildiği)
import { Routes, Route, Link } from 'react-router';
import GroupsPage from './pages/GroupsPage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import RegisterPage from './pages/RegisterPage.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';
import { useAuth } from './auth/AuthContext.jsx';

export default function App() {
  const { user } = useAuth();
  return (
    <div className="app">
      <header className="topbar">
        <Link to="/" className="brand">
          Bölüşelim
        </Link>
        {/* Who is signed in; nothing while it is still being checked (kim giriş yaptı; kontrol sürerken boş) */}
        {user === undefined ? null : user ? (
          <span className="muted">{user.name}</span>
        ) : (
          <Link to="/login">Giriş yap</Link>
        )}
      </header>
      <main className="content">
        <Routes>
          <Route path="/" element={<GroupsPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          {/* "*" matches every other address (diğer tüm adreslerle eşleşir) */}
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>
    </div>
  );
}
