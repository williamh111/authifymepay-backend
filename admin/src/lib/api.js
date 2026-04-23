// -----------------------------------------------------------------------------
// src/lib/api.js
// Client HTTP centralisé (axios) avec intercepteurs :
//   - REQUEST  : attache "Authorization: Bearer <accessToken>" s'il est connu.
//   - RESPONSE : sur 401, tente automatiquement /api/auth/refresh UNE FOIS,
//                puis rejoue la requête originale. Si le refresh échoue lui
//                aussi → on notifie l'AuthProvider (via authStore.onAuthFailure)
//                pour qu'il déconnecte l'utilisateur.
//
// Le accessToken n'est JAMAIS stocké dans localStorage (protection XSS).
// Il vit uniquement en mémoire (authStore.token) et dans le state React.
// Le refreshToken est en cookie HttpOnly géré par le backend, invisible au JS.
// -----------------------------------------------------------------------------

import axios from 'axios';

// Store module-level pour partager le token entre axios et le AuthProvider.
// Pas exporté en tant que React state — c'est volontaire : axios n'est pas
// un composant React, donc il ne peut pas consommer un Context.
export const authStore = {
  token: null,
  setToken(t) {
    this.token = t;
  },
  getToken() {
    return this.token;
  },
  // Callback enregistré par AuthProvider au montage.
  onAuthFailure: null,
};

// Instance axios. baseURL vide → toutes les URLs sont relatives à l'origine
// courante. En dev via Vite, /api et /uploads sont proxifiées vers :3000.
// En prod, tout est servi par Express sur :3000 donc same-origin natif.
export const api = axios.create({
  baseURL: '',
  withCredentials: true, // indispensable pour envoyer le cookie refreshToken
  timeout: 15000,
});

// --- REQUEST interceptor : attacher le Bearer ------------------------------
api.interceptors.request.use((config) => {
  const token = authStore.getToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// --- RESPONSE interceptor : refresh auto sur 401 ---------------------------
// Déduplication : si plusieurs requêtes reçoivent 401 en même temps, on
// ne lance qu'un seul refresh et toutes attendent son résultat.
let refreshInFlight = null;

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const config = error.config;
    const status = error.response?.status;

    // Pas d'auto-refresh sur les routes d'auth elles-mêmes (éviter la boucle).
    const isAuthRoute =
      config?.url?.includes('/api/auth/refresh') ||
      config?.url?.includes('/api/auth/login') ||
      config?.url?.includes('/api/auth/logout');

    if (status !== 401 || isAuthRoute || config?._retry) {
      return Promise.reject(error);
    }

    config._retry = true;
    try {
      if (!refreshInFlight) {
        refreshInFlight = axios
          .post('/api/auth/refresh', {}, { withCredentials: true })
          .finally(() => {
            // reset après résolution/échec (dans les deux cas)
            refreshInFlight = null;
          });
      }
      const { data } = await refreshInFlight;
      authStore.setToken(data.accessToken);
      config.headers.Authorization = `Bearer ${data.accessToken}`;
      return api(config);
    } catch (refreshError) {
      authStore.setToken(null);
      if (typeof authStore.onAuthFailure === 'function') {
        authStore.onAuthFailure();
      }
      return Promise.reject(refreshError);
    }
  }
);

export default api;
