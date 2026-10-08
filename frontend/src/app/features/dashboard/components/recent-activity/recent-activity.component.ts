import { CommonModule } from '@angular/common';
import { Component, effect, inject, input, signal } from '@angular/core';
import { IActivityItem, IActivityPage } from '@flowdesk/shared';
import { CardComponent } from '../../../../shared/atoms/card/card.component';
import { EmptyStateComponent } from '../../../../shared/atoms/empty-state/empty-state.component';
import { ActivityApiService } from '../../../activity/services/activity-api.service';

@Component({
  selector: 'app-recent-activity',
  imports: [CommonModule, CardComponent, EmptyStateComponent],
  templateUrl: './recent-activity.component.html',
  styleUrl: './recent-activity.component.scss',
})
export class RecentActivityComponent {
  projectId = input<number | null>(null);
  activities = signal<IActivityItem[]>([]);
  nextCursor = signal<string | null>(null);
  isLoading = signal(true);
  isLoadingMore = signal(false);
  errorMessage = signal<string | null>(null);
  loadMoreError = signal<string | null>(null);
  searchText = signal('');
  typeFilter = signal('all');

  private readonly activityApi = inject(ActivityApiService);
  private requestVersion = 0;

  constructor() {
    effect((onCleanup) => {
      const options = this.currentOptions();
      const version = ++this.requestVersion;
      this.activities.set([]);
      this.nextCursor.set(null);
      this.errorMessage.set(null);
      this.loadMoreError.set(null);
      this.isLoading.set(true);
      this.isLoadingMore.set(false);
      const delay = options.query ? 250 : 0;
      const timer = setTimeout(() => void this.loadFirstPage(options, version), delay);
      onCleanup(() => clearTimeout(timer));
    });
  }

  onSearch(event: Event): void {
    this.searchText.set((event.target as HTMLInputElement).value);
  }

  onTypeChange(event: Event): void {
    this.typeFilter.set((event.target as HTMLSelectElement).value);
  }

  retry(): void {
    const version = ++this.requestVersion;
    this.activities.set([]);
    this.nextCursor.set(null);
    this.errorMessage.set(null);
    this.loadMoreError.set(null);
    this.isLoading.set(true);
    void this.loadFirstPage(this.currentOptions(), version);
  }

  async loadMore(): Promise<void> {
    const cursor = this.nextCursor();
    if (!cursor || this.isLoadingMore()) return;
    const version = this.requestVersion;
    this.isLoadingMore.set(true);
    this.loadMoreError.set(null);
    try {
      const page = await this.activityApi.findMine({ ...this.currentOptions(), cursor });
      if (version !== this.requestVersion) return;
      this.appendPage(page);
    } catch {
      if (version === this.requestVersion) {
        this.loadMoreError.set('Could not load more activity.');
      }
    } finally {
      if (version === this.requestVersion) this.isLoadingMore.set(false);
    }
  }

  hasActiveFilter(): boolean {
    return !!this.searchText().trim() || this.typeFilter() !== 'all';
  }

  private currentOptions(): {
    projectId: number | null;
    query: string;
    type: string;
  } {
    return {
      projectId: this.projectId(),
      query: this.searchText().trim(),
      type: this.typeFilter(),
    };
  }

  private async loadFirstPage(
    options: ReturnType<RecentActivityComponent['currentOptions']>,
    version: number,
  ): Promise<void> {
    try {
      const page = await this.activityApi.findMine(options);
      if (version !== this.requestVersion) return;
      this.appendPage(page);
    } catch {
      if (version === this.requestVersion) {
        this.errorMessage.set('Could not load recent activity.');
      }
    } finally {
      if (version === this.requestVersion) this.isLoading.set(false);
    }
  }
  private appendPage(page: IActivityPage): void {
    this.activities.update((items) => [...items, ...page.items]);
    this.nextCursor.set(page.nextCursor);
  }

  timeAgo(iso: string): string {
    const minutes = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.round(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    return `${Math.round(hours / 24)}d ago`;
  }
}
