const BASE_URL = '/api/projects';

export const PROJECTS_API = {
  BASE: BASE_URL,
  GET_PROJECT_BY_ID: (id: number) => `${BASE_URL}/${id}`,
};
