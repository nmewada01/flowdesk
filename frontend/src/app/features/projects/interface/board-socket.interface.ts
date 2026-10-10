import { IssueStatus } from '@flowdesk/shared';

export interface IssueStatusChangedEvent {
  issueId: number;
  status: IssueStatus;
  updatedBy: number;
}
