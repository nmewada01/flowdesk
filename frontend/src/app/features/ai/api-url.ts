import { apiUrl } from '../../core/api-url';

export const AI_API = {
  CAPABILITIES: apiUrl('/api/ai/capabilities'),
  ISSUE_DRAFTS: (projectId: number) => apiUrl(`/api/projects/${projectId}/ai/issue-drafts`),
};
