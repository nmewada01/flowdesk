import { apiUrl } from '../../core/api-url';

export const ISSUES_API = {
  MY: apiUrl('/api/issues/assigned-to-me'),
  BY_PROJECT: (projectId: number) => apiUrl(`/api/projects/${projectId}/issues`),
  MY_STATS: apiUrl('/api/issues/stats'),
  MY_TREND: apiUrl('/api/issues/trend'),
};
export const COMMENTS_API = {
  BY_ISSUE: (projectId: number, issueId: number) =>
    apiUrl(`/api/projects/${projectId}/issues/${issueId}/comments`),
  REPLY: (projectId: number, issueId: number, commentId: number) =>
    apiUrl(`/api/projects/${projectId}/issues/${issueId}/comments/${commentId}/replies`),
  DELETE: (projectId: number, issueId: number, commentId: number) =>
    apiUrl(`/api/projects/${projectId}/issues/${issueId}/comments/${commentId}`),
};
