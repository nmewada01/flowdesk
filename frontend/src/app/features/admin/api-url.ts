import { apiUrl } from '../../core/api-url';

export const SETTINGS_API = {
  BASE: apiUrl('/api/settings'),
  BY_CATEGORY: (category: string) => apiUrl(`/api/settings/${category}`),
};

export const ADMIN_ACCESS_API = {
  USERS: apiUrl('/api/users/admin'),
  USER: (userId: number) => apiUrl(`/api/users/${userId}/admin`),
  ROLES: apiUrl('/api/roles/admin'),
  PERMISSIONS: apiUrl('/api/roles/admin/permissions'),
  ROLE_PERMISSIONS: (roleId: number) => apiUrl(`/api/roles/${roleId}/permissions`),
};
