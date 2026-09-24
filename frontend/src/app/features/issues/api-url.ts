export const ISSUES_API = {
  MY: '/api/issues/my',
  BY_PROJECT: (projectId: number) => `/api/projects/${projectId}/issues`,
};
