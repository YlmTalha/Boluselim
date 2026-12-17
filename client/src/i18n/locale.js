// locale.js — the chosen language, kept outside React so that money and date helpers can read it too
// (seçilen dil; para ve tarih yardımcıları da okuyabilsin diye React'in dışında tutulur)

import { STRINGS } from './strings.js';

const KEY = 'lang'; // where the choice is saved in the browser (seçimin tarayıcıda kaydedildiği yer)

// The saved choice, Turkish by default (kayıtlı seçim; varsayılan Türkçe)
function saved() {
  try {
    return localStorage.getItem(KEY) === 'en' ? 'en' : 'tr';
  } catch {
    return 'tr'; // storage may be blocked (depolama engellenmiş olabilir)
  }
}

let current = saved();
document.documentElement.lang = current; // the page starts in the saved language (sayfa kayıtlı dilde açılır)

export const getLang = () => current;

// 'tr' → 'tr-TR', 'en' → 'en-GB' for Intl number and date formats (Intl sayı ve tarih biçimleri için)
export const getLocale = () => (current === 'en' ? 'en-GB' : 'tr-TR');

export function saveLang(lang) {
  current = lang;
  document.documentElement.lang = lang; // screen readers and the browser see the language (ekran okuyucular ve tarayıcı dili görür)
  try {
    localStorage.setItem(KEY, lang);
  } catch {
    // not saved, but it still works until the page is closed (kaydedilmedi ama sayfa kapanana kadar çalışır)
  }
}

// translate('en', 'group.added', { description: 'Market' }) → the text with {description} filled in
// (→ {description} yeri doldurulmuş yazı)
export function translate(lang, key, values = {}) {
  const text = STRINGS[lang][key] ?? STRINGS.tr[key] ?? key;
  if (typeof text === 'function') return text(values); // e.g. English plurals (örn. İngilizce çoğullar)
  return text.replace(/\{(\w+)\}/g, (match, name) => (name in values ? values[name] : match));
}
