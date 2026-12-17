// GoogleButton.jsx — the official "Sign in with Google" button (Google Identity Services)
// (resmi "Google ile giriş" butonu)
import { useEffect, useRef } from 'react';
import { useLanguage } from '../i18n/LanguageContext.jsx';

const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID;
const SCRIPT_URL = 'https://accounts.google.com/gsi/client';

// Load Google's script only once, even if several pages show the button
// (Google'ın script'ini sadece bir kez yükle; butonu birden çok sayfa gösterse bile)
let scriptPromise;
function loadGoogleScript() {
  scriptPromise ??= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = SCRIPT_URL;
    script.async = true;
    script.onload = resolve;
    script.onerror = () => {
      scriptPromise = undefined; // allow another try later (sonra tekrar denemeye izin ver)
      reject(new Error('Google script could not be loaded'));
    };
    document.head.appendChild(script);
  });
  return scriptPromise;
}

// onCredential gets Google's ID token; the server checks it, not the browser
// (onCredential Google'ın ID token'ını alır; onu tarayıcı değil server kontrol eder)
export default function GoogleButton({ onCredential, onError }) {
  const { t, lang } = useLanguage();
  const boxRef = useRef(null);
  // Keep the newest callbacks in a ref, so the button does not have to be drawn again on every render
  // (En yeni callback'leri ref'te tut; böylece buton her render'da yeniden çizilmek zorunda kalmaz)
  const handlers = useRef({ onCredential, onError });
  handlers.current = { onCredential, onError };

  useEffect(() => {
    if (!CLIENT_ID) return;
    let cancelled = false;
    loadGoogleScript()
      .then(() => {
        if (cancelled || !boxRef.current) return;
        window.google.accounts.id.initialize({
          client_id: CLIENT_ID,
          callback: (response) => handlers.current.onCredential(response.credential),
        });
        window.google.accounts.id.renderButton(boxRef.current, {
          theme: 'outline',
          size: 'large',
          text: 'continue_with',
          locale: lang, // Google writes its button in the chosen language (Google düğmesini seçilen dilde yazar)
          width: 320,
        });
      })
      .catch(() => handlers.current.onError?.(t('auth.googleLoadFailed')));
    return () => {
      cancelled = true;
    };
  }, [lang, t]); // drawn again when the language changes (dil değişince yeniden çizilir)

  // No Client ID in client/.env: show nothing instead of a broken button
  // (client/.env'de Client ID yok: bozuk buton yerine hiçbir şey gösterme)
  if (!CLIENT_ID) return null;
  return <div ref={boxRef} className="google-button" />;
}
