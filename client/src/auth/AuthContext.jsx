// AuthContext.jsx — keeps the signed-in user and shares it with every page
// (giriş yapmış kullanıcıyı tutar ve her sayfayla paylaşır)
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  // undefined = still checking, null = not signed in, object = the user
  // (undefined = hâlâ kontrol ediliyor, null = giriş yok, nesne = kullanıcı)
  const [user, setUser] = useState(undefined);

  // On page load ask the server who we are. The cookie is httpOnly, so JavaScript cannot read it;
  // only the server can tell whether it is valid.
  // (Sayfa açılınca server'a kim olduğumuzu sor. Cookie httpOnly olduğu için JavaScript onu okuyamaz;
  //  geçerli olup olmadığını sadece server söyleyebilir.)
  useEffect(() => {
    // 401 means no valid cookie; if the server cannot be reached we also treat it as signed out
    // (401 geçerli cookie yok demek; server'a ulaşılamazsa da çıkış yapmış sayarız)
    api('/auth/me')
      .then(setUser)
      .catch(() => setUser(null));
  }, []);

  const login = useCallback(async (email, password) => {
    const signedIn = await api('/auth/login', { method: 'POST', body: { email, password } });
    setUser(signedIn);
    return signedIn;
  }, []);

  const register = useCallback(async (name, email, password) => {
    const created = await api('/auth/register', { method: 'POST', body: { name, email, password } });
    setUser(created);
    return created;
  }, []);

  // Google gives the browser an ID token; the server verifies it and sets our own login cookie
  // (Google tarayıcıya bir ID token verir; server onu doğrular ve kendi giriş cookie'mizi koyar)
  const loginWithGoogle = useCallback(async (credential) => {
    const signedIn = await api('/auth/google', { method: 'POST', body: { credential } });
    setUser(signedIn);
    return signedIn;
  }, []);

  const logout = useCallback(async () => {
    await api('/auth/logout', { method: 'POST' });
    setUser(null);
  }, []);

  // useMemo: the value only changes when the user changes, so pages do not re-render for nothing
  // (değer sadece kullanıcı değişince değişir; sayfalar boşuna yeniden çizilmez)
  const value = useMemo(
    () => ({ user, setUser, login, loginWithGoogle, register, logout }),
    [user, login, loginWithGoogle, register, logout],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// useAuth() gives any component the user and the login/register/logout functions
// (useAuth() her component'e kullanıcıyı ve giriş/kayıt/çıkış fonksiyonlarını verir)
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>');
  return context;
}
