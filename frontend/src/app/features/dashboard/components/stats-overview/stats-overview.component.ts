import { Component, computed, input } from '@angular/core';
import { IDashboardStats } from '@flowdesk/shared';
import { CardComponent } from '../../../../shared/atoms/card/card.component';

@Component({
  selector: 'app-stats-overview',
  imports: [CardComponent],
  templateUrl: './stats-overview.component.html',
  styleUrl: './stats-overview.component.scss',
})
export class StatsOverviewComponent {
  stats = input.required<IDashboardStats>();

  statList = computed(() => {
    const s = this.stats();
    return [
      { label: 'My Projects', value: s.totalProjects, icon: '▰', tone: 'primary' },
      { label: 'Open Issues', value: s.openIssues, icon: '◉', tone: 'info' },
      { label: 'In Progress', value: s.inProgressIssues, icon: '↗', tone: 'info' },
      { label: 'In QA', value: s.inQaIssues, icon: '⌕', tone: 'warning' },
      { label: 'Completed', value: s.completedIssues, icon: '✓', tone: 'success' },
      { label: 'Assigned to Me', value: s.assignedToMe, icon: '●', tone: 'primary' },
      { label: 'Overdue', value: s.overdueIssues, icon: '!', tone: 'danger' },
    ];
  });
}
