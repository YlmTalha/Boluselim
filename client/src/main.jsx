// main.jsx — starts the React app (React uygulamasını başlatır)
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import App from './App.jsx';
import { AuthProvider } from './auth/AuthContext.jsx';
import { LanguageProvider } from './i18n/LanguageContext.jsx';
import './index.css';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {/* BrowserRouter keeps the page in sync with the address bar (sayfayı adres çubuğuyla senkron tutar) */}
    <BrowserRouter>
      {/* LanguageProvider shares the chosen language (seçilen dili paylaşır) */}
      <LanguageProvider>
        {/* AuthProvider shares the signed-in user with every page (giriş yapan kullanıcıyı her sayfayla paylaşır) */}
        <AuthProvider>
          <App />
        </AuthProvider>
      </LanguageProvider>
    </BrowserRouter>
  </StrictMode>,
);
