export const NOTIFICATIONS_API = {
  MY: '/api/notifications/my',
  MARK_READ: (id: number) => `/api/notifications/${id}/read`,
  MARK_ALL_READ: '/api/notifications/read-all',
};
