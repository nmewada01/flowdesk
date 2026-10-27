import { IssuePriority, IssueStatus } from '@flowdesk/shared';

export type ThemeColorToken =
  | '--fd-primary'
  | '--fd-surface'
  | '--fd-surface-muted'
  | '--fd-border'
  | '--fd-text'
  | '--fd-text-muted'
  | '--fd-status-todo'
  | '--fd-status-progress'
  | '--fd-status-review'
  | '--fd-status-done'
  | '--fd-priority-low'
  | '--fd-priority-medium'
  | '--fd-priority-high'
  | '--fd-priority-urgent'
  | `--fd-chart-user-${number}`;

export const ISSUE_STATUS_COLOR_TOKENS: Record<IssueStatus, ThemeColorToken> = {
  todo: '--fd-status-todo',
  'in-progress': '--fd-status-progress',
  qa: '--fd-status-review',
  done: '--fd-status-done',
};

export const ISSUE_PRIORITY_COLOR_TOKENS: Record<IssuePriority, ThemeColorToken> = {
  low: '--fd-priority-low',
  medium: '--fd-priority-medium',
  high: '--fd-priority-high',
  urgent: '--fd-priority-urgent',
};

export const TEAM_WORKLOAD_COLOR_TOKENS: ThemeColorToken[] = Array.from(
  { length: 12 },
  (_, index): ThemeColorToken => `--fd-chart-user-${index}`,
);

export function readThemeColor(document: Document, token: ThemeColorToken): string {
  const color = document.defaultView
    ?.getComputedStyle(document.documentElement)
    .getPropertyValue(token)
    .trim();
  if (!color) throw new Error(`Missing color token: ${token}`);
  return color;
}
