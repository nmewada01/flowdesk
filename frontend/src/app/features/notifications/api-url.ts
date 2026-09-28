export const NOTIFICATIONS_API = {
  MY: '/api/notifications/my',
  UNREAD_COUNT: '/api/notifications/unread-count',
  MARK_READ: (id: number) => `/api/notifications/${id}/read`,
  MARK_ALL_READ: '/api/notifications/read-all',
};
