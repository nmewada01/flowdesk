import { Component, input } from '@angular/core';
import { IActivityItem } from '@flowdesk/shared';
import { CardComponent } from '../../../../shared/atoms/card/card.component';
import { EmptyStateComponent } from '../../../../shared/atoms/empty-state/empty-state.component';

@Component({
  selector: 'app-recent-activity',
  imports: [CardComponent, EmptyStateComponent],
  templateUrl: './recent-activity.component.html',
  styleUrl: './recent-activity.component.scss',
})
export class RecentActivityComponent {
  activities = input.required<IActivityItem[]>();

  timeAgo(iso: string): string {
    const minutes = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.round(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    return `${Math.round(hours / 24)}d ago`;
  }
}
