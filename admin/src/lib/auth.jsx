// -----------------------------------------------------------------------------
// src/lib/auth.jsx
// AuthContext + Provider.
//
// Au montage, tente un refresh silencieux pour ré-hydrater la session si
// l'utilisateur avait déjà un cookie refreshToken valide.
// -----------------------------------------------------------------------------

import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { api, authStore } from './api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  // Appelé par l'intercepteur axios quand un refresh échoue.
  const handleAuthFailure = useCallback(() => {
    setUser(null);
    authStore.setToken(null);
  }, []);

  useEffect(() => {
    authStore.onAuthFailure = handleAuthFailure;

    // Tentative de refresh silencieux au démarrage.
    // Si le cookie refreshToken est encore valide → on ré-hydrate.
    // Sinon → l'utilisateur reste non-authentifié (pas d'erreur visible).
    (async () => {
      try {
        const { data } = await api.post('/api/auth/refresh');
        authStore.setToken(data.accessToken);
        setUser(data.user);
      } catch {
        /* pas connecté, état attendu à la 1re visite */
      } finally {
        setIsLoading(false);
      }
    })();

    return () => {
      authStore.onAuthFailure = null;
    };
  }, [handleAuthFailure]);

  const login = useCallback(async (email, password) => {
    const { data } = await api.post('/api/auth/login', { email, password });
    authStore.setToken(data.accessToken);
    setUser(data.user);
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.post('/api/auth/logout');
    } catch {
      // peu importe si ça échoue — on nettoie le state local dans tous les cas
    }
    authStore.setToken(null);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, isLoading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth() doit être appelé dans un <AuthProvider>');
  }
  return ctx;
}
