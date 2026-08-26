import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { api, tokenStore, setOnUnauthorized, SESSION_TIMEOUT_MS } from './api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [usuario, setUsuario] = useState(null);
  const [cargando, setCargando] = useState(true);

  const logout = () => {
    tokenStore.clear();
    setUsuario(null);
  };

  const logoutRef = useRef(logout);
  logoutRef.current = logout;

  useEffect(() => {
    setOnUnauthorized(() => {
      tokenStore.clear();
      setUsuario(null);
    });
  }, []);

  // Cierra sesión tras 1 hora sin actividad del usuario.
  useEffect(() => {
    if (!usuario) return undefined;

    tokenStore.touchActivity();

    let timerId = null;

    const programarCierre = () => {
      if (timerId) clearTimeout(timerId);
      const restante = SESSION_TIMEOUT_MS - (Date.now() - tokenStore.getLastActivity());
      timerId = setTimeout(() => {
        if (tokenStore.isInactiveExpired()) {
          logoutRef.current();
        }
      }, Math.max(restante, 0));
    };

    const registrarActividad = () => {
      tokenStore.touchActivity();
      programarCierre();
    };

    const eventos = ['mousedown', 'keydown', 'scroll', 'touchstart', 'click'];
    eventos.forEach((ev) => window.addEventListener(ev, registrarActividad, { passive: true }));

    const onVisible = () => {
      if (document.visibilityState === 'visible' && tokenStore.isInactiveExpired()) {
        logoutRef.current();
      } else if (document.visibilityState === 'visible') {
        programarCierre();
      }
    };
    document.addEventListener('visibilitychange', onVisible);

    programarCierre();

    return () => {
      if (timerId) clearTimeout(timerId);
      eventos.forEach((ev) => window.removeEventListener(ev, registrarActividad));
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [usuario?.id]);

  // Al cargar, si hay token guardado intentamos recuperar el usuario.
  useEffect(() => {
    (async () => {
      if (!tokenStore.get()) {
        setCargando(false);
        return;
      }
      if (!tokenStore.getLastActivity()) {
        tokenStore.touchActivity();
      }
      if (tokenStore.isInactiveExpired()) {
        tokenStore.clear();
        setCargando(false);
        return;
      }
      try {
        const me = await api.me();
        setUsuario(me);
      } catch {
        tokenStore.clear();
      } finally {
        setCargando(false);
      }
    })();
  }, []);

  const login = async (username, password) => {
    const { token, usuario: u } = await api.login(username, password);
    tokenStore.set(token);
    setUsuario(u);
    return u;
  };

  const esAdmin = usuario?.rol === 'admin';

  return (
    <AuthContext.Provider value={{ usuario, esAdmin, cargando, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth debe usarse dentro de AuthProvider');
  return ctx;
}
