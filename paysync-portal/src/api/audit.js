import client from './client';

/** Admin-only audit-trail calls (map to AuditController). */
export const auditApi = {
  recent: () => client.get('/audit').then((r) => r.data),
};
