export const SETTINGS_API = {
  BASE: '/api/settings',
  BY_CATEGORY: (category: string) => `/api/settings/${category}`,
};

export const ADMIN_ACCESS_API = {
  USERS: '/api/users/admin',
  USER: (userId: number) => `/api/users/${userId}/admin`,
  ROLES: '/api/roles/admin',
  PERMISSIONS: '/api/roles/admin/permissions',
  ROLE_PERMISSIONS: (roleId: number) => `/api/roles/${roleId}/permissions`,
};
