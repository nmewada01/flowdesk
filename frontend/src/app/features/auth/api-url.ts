import { apiUrl } from '../../core/api-url';

const BASE_URL = apiUrl('/api/auth');

export const AUTH_API = {
  REGISTER_URL: BASE_URL + '/register',
  LOGIN_URL: BASE_URL + '/login',
  REFRESH_TOKEN: BASE_URL + '/refresh',
  LOGOUT_URL: BASE_URL + '/logout',
  GOOGLE_AUTH_URL: BASE_URL + '/google',
  GOOGLE_CLIENT_ID_URL: BASE_URL + '/google-client-id',
  FORGOT_PASSWORD_URL: BASE_URL + '/forgot-password',
  RESET_PASSWORD_URL: BASE_URL + '/reset-password',
};
