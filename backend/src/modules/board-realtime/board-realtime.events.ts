import { IssueStatus } from '@flowdesk/shared';

export const BOARD_ISSUE_STATUS_CHANGED = 'board.issue.statusChanged';

export interface BoardIssueStatusChanged {
  projectId: number;
  issueId: number;
  status: IssueStatus;
  updatedBy: number;
}

export interface BoardMemberRemoved {
  projectId: number;
  userId: number;
}
