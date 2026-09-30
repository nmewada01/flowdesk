import { Component, computed, input, signal } from '@angular/core';
import { ActivityType, IActivityItem } from '@flowdesk/shared';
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
  searchText = signal('');
  typeFilter = signal('all');

  filteredActivities = computed(() => {
    const query = this.searchText().trim().toLocaleLowerCase();
    const type = this.typeFilter();
    return this.activities().filter((activity) => {
      const matchesSearch =
        !query ||
        activity.actorName.toLocaleLowerCase().includes(query) ||
        activity.message.toLocaleLowerCase().includes(query);
      return matchesSearch && this.matchesType(activity.type, type);
    });
  });

  onSearch(event: Event): void {
    this.searchText.set((event.target as HTMLInputElement).value);
  }

  onTypeChange(event: Event): void {
    this.typeFilter.set((event.target as HTMLSelectElement).value);
  }

  private matchesType(activityType: ActivityType, filter: string): boolean {
    switch (filter) {
      case 'issue_created':
        return activityType === 'issue_created';
      case 'issue_updated':
        return [
          'issue_status_changed',
          'issue_moved_qa',
          'issue_completed',
          'issue_assigned',
        ].includes(activityType);
      case 'comment_added':
        return activityType === 'comment_added';
      case 'status_changed':
        return ['issue_status_changed', 'issue_moved_qa', 'issue_completed'].includes(activityType);
      case 'assignment_changed':
        return activityType === 'issue_assigned';
      default:
        return true;
    }
  }

  timeAgo(iso: string): string {
    const minutes = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.round(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    return `${Math.round(hours / 24)}d ago`;
  }
}
