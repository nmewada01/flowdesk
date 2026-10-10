import { ActivityType } from '@flowdesk/shared';

export interface RecentActivityQuery {
  cursor?: string;
  limit: number;
  query?: string;
  type?: ActivityType;
  projectId?: string;
}

export interface ActivityCursor {
  createdAt: string;
  activityId: number;
}
