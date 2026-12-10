// main.jsx — starts the React app (React uygulamasını başlatır)
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import App from './App.jsx';
import './index.css';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {/* BrowserRouter keeps the page in sync with the address bar (sayfayı adres çubuğuyla senkron tutar) */}
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>
);
