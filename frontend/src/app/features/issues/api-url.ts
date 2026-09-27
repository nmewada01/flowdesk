export const ISSUES_API = {
  MY: '/api/issues/my',
  BY_PROJECT: (projectId: number) => `/api/projects/${projectId}/issues`,
};
export const COMMENTS_API = {
  BY_ISSUE: (projectId: number, issueId: number) =>
    `/api/projects/${projectId}/issues/${issueId}/comments`,
};
