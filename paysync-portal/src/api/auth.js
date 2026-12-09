import client from './client';

/** First-run setup calls (public). */
export const authApi = {
  // Returns { setupRequired: boolean }.
  setupStatus: () => client.get('/auth/setup-status').then((r) => r.data),

  // Creates the first ADMIN; only works while no users exist.
  setup: (username, email, password) =>
    client.post('/auth/setup', { username, email, password }).then((r) => r.data),
};
