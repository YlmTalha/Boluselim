// LanguageContext.jsx — shares the language (Turkish / English) and t(), the function that looks up a text
// (dili — Türkçe / İngilizce — ve bir yazıyı bulan t() fonksiyonunu paylaşır)
import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { getLang, saveLang, translate } from './locale.js';

const LanguageContext = createContext(null);

export function LanguageProvider({ children }) {
  const [lang, setLangState] = useState(getLang);

  const setLang = useCallback((next) => {
    saveLang(next); // first the helpers, then React draws the pages again (önce yardımcılar, sonra React sayfaları yeniden çizer)
    setLangState(next);
  }, []);

  const value = useMemo(() => ({ lang, setLang, t: (key, values) => translate(lang, key, values) }), [lang, setLang]);
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

// Any component: const { t, lang, setLang } = useLanguage(); (herhangi bir bileşen)
export const useLanguage = () => useContext(LanguageContext);
