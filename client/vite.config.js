// vite.config.js — settings of the Vite dev server (Vite geliştirme sunucusunun ayarları)
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173, // the address the API's CORS setting allows (API'nin CORS ayarının izin verdiği adres)
    // Requests to /api are passed on to the Express server, so the browser sees one address
    // and the login cookie works without cross-site rules.
    // (/api istekleri Express server'a aktarılır; tarayıcı tek bir adres görür ve giriş cookie'si
    //  siteler arası kurallara takılmadan çalışır.)
    proxy: {
      '/api': 'http://localhost:3000',
    },
  },
});
