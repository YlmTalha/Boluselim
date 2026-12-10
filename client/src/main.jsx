// main.jsx — starts the React app (React uygulamasını başlatır)
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import App from './App.jsx';
import { AuthProvider } from './auth/AuthContext.jsx';
import './index.css';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {/* BrowserRouter keeps the page in sync with the address bar (sayfayı adres çubuğuyla senkron tutar) */}
    <BrowserRouter>
      {/* AuthProvider shares the signed-in user with every page (giriş yapan kullanıcıyı her sayfayla paylaşır) */}
      <AuthProvider>
        <App />
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>
);
