import client from './client';

/** API calls for books (sheets). Each maps to a BookController endpoint. */
export const booksApi = {
  list: () => client.get('/books').then((r) => r.data),

  get: (id) => client.get(`/books/${id}`).then((r) => r.data),

  create: (name, gridData) =>
    client.post('/books', { name, gridData }).then((r) => r.data),

  update: (id, name, gridData) =>
    client.put(`/books/${id}`, { name, gridData }).then((r) => r.data),

  remove: (id) => client.delete(`/books/${id}`),

  import: (id, file) => {
    const form = new FormData();
    form.append('file', file);
    return client
      .post(`/books/${id}/import`, form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      .then((r) => r.data);
  },

  // Export downloads a file in the chosen format (xlsx | xls | csv);
  // fetched as a blob so we can trigger a save dialog.
  export: (id, format = 'xlsx') =>
    client
      .get(`/books/${id}/export`, { params: { format }, responseType: 'blob' })
      .then((r) => r.data),

  // Sharing / access control.
  members: () => client.get('/books/members').then((r) => r.data),

  listAccess: (id) => client.get(`/books/${id}/access`).then((r) => r.data),

  setAccess: (id, userId, level) =>
    client.put(`/books/${id}/access`, null, { params: { userId, level } }),
};
