export type ProjectStatus = "active" | "on-hold" | "completed";

export interface IProjectSummary {
  projectId: number;
  name: string;
  key: string;
  description: string;
  status: ProjectStatus;
  openIssues: number;
  completedIssues: number;
  memberCount: number;
  lastActivityAt: string;
}

export type IssuePriority = "low" | "medium" | "high" | "urgent";
export type IssueStatus = "todo" | "in-progress" | "qa" | "done";

export interface IIssueSummary {
  issueId: number;
  key: string;
  title: string;
  projectId: number;
  projectKey: string;
  status: IssueStatus;
  priority: IssuePriority;
  dueDate?: string;
  isOverdue?: boolean;
}

export interface IDashboardStats {
  totalProjects: number;
  openIssues: number;
  inProgressIssues: number;
  inQaIssues: number;
  completedIssues: number;
  assignedToMe: number;
  overdueIssues: number;
}

export type ActivityType =
  | "issue_created"
  | "issue_assigned"
  | "issue_status_changed"
  | "comment_added"
  | "member_added"
  | "member_removed"
  | "issue_moved_qa"
  | "issue_completed"
  | "project_created";

export interface IActivityItem {
  activityId: number;
  type: ActivityType;
  actorName: string;
  message: string;
  projectKey: string;
  timestamp: string;
}

export interface IActivityPage {
  items: IActivityItem[];
  nextCursor: string | null;
}

export interface IIssueActivityTrendPoint {
  date: string;
  projectId: number;
  created: number;
  completed: number;
}

export interface INotificationItem {
  notificationId: number;
  message: string;
  type: "activity" | "comment_created" | "comment_replied" | "user_mentioned";
  actorName?: string;
  isRead: boolean;
  timestamp: string;
  projectId?: number;
  issueId?: number;
  commentId?: number;
}

export interface IDashboardOverview {
  stats: IDashboardStats;
  projects: IProjectSummary[];
  myWork: IIssueSummary[];
  activityTrend: IIssueActivityTrendPoint[];
  notifications: INotificationItem[];
}

export type IIssueStats = Omit<IDashboardStats, "totalProjects">;
