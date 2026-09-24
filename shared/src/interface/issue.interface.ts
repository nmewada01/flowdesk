import { IssuePriority, IssueStatus } from "./dashboard.interface";

export interface ICreateIssueRequest {
  title: string;
  description?: string;
  priority?: IssuePriority;
  assigneeId?: number;
  dueDate?: string;
}

export interface IUpdateIssueRequest {
  title?: string;
  description?: string;
  status?: IssueStatus;
  priority?: IssuePriority;
  assigneeId?: number | null;
  dueDate?: string | null;
}

export interface IIssueDetail {
  issueId: number;
  key: string;
  projectId: number;
  projectKey: string;
  title: string;
  description: string | null;
  status: IssueStatus;
  priority: IssuePriority;
  assigneeId: number | null;
  assigneeName: string | null;
  reporterId: number;
  reporterName: string;
  dueDate: string | null;
  isOverdue: boolean;
  createdAt: string;
  updatedAt: string;
}
