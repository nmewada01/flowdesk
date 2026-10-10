import { IIssueDetail, IssueStatus } from '@flowdesk/shared';

export interface BoardColumnDefinition {
  status: IssueStatus;
  title: string;
}

export interface BoardColumn extends BoardColumnDefinition {
  issues: IIssueDetail[];
}
