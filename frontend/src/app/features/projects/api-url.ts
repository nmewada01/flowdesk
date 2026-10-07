import { apiUrl } from '../../core/api-url';

const BASE_URL = apiUrl('/api/projects');

export const PROJECTS_API = {
  BASE: BASE_URL,
  GET_PROJECT_BY_ID: (id: number) => `${BASE_URL}/${id}`,
  MEMBERS: (id: number) => `${BASE_URL}/${id}/members`,
  SEARCH_MEMBERS: (id: number) => `${BASE_URL}/${id}/members/search`,
  MEMBER_BY_ID: (id: number, userId: number) => `${BASE_URL}/${id}/members/${userId}`,
};
