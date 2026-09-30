import { apiUrl } from '../../core/api-url';

export const NOTIFICATIONS_API = {
  MY: apiUrl('/api/notifications/my'),
  UNREAD_COUNT: apiUrl('/api/notifications/unread-count'),
  MARK_READ: (id: number) => apiUrl(`/api/notifications/${id}/read`),
  MARK_ALL_READ: apiUrl('/api/notifications/read-all'),
};
