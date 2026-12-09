import client from './client';

/** Admin-only user management calls (map to UserController endpoints). */
export const usersApi = {
  list: () => client.get('/users').then((r) => r.data),

  create: (email, password, role) =>
    client.post('/users', { email, password, role }).then((r) => r.data),

  setEnabled: (id, enabled) =>
    client.patch(`/users/${id}/enabled`, null, { params: { enabled } }).then((r) => r.data),

  remove: (id) => client.delete(`/users/${id}`),
};
