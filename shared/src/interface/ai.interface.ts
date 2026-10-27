import type { IssuePriority } from "./dashboard.interface";

export interface IIssueDraftRequest {
  roughText: string;
}

export interface IIssueDraft {
  title: string;
  description: string;
  priority: IssuePriority;
  priorityReason: string;
}

export interface IAiCapabilities {
  issueDrafting: boolean;
}

export interface AiConfig {
  provider: string;
  apiKey: string;
  model: string;
  timeoutMs: number;
  maxOutputTokens: number;
  retryBackoffMs: number;
  thinkingLevel: string;
  timingLogEnabled: boolean;
  dailyLimitPerUser: number;
}

export const BOARD_COLUMN_DEFINITIONS = [
  { status: "todo", title: "To Do" },
  { status: "in-progress", title: "In Progress" },
  { status: "qa", title: "QA" },
  { status: "done", title: "Done" },
] as const;
