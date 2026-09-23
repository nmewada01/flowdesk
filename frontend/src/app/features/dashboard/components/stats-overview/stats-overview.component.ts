import { CommonModule } from '@angular/common';
import { Component, computed, input } from '@angular/core';
import { IDashboardStats } from '@flowdesk/shared';

@Component({
  selector: 'app-stats-overview',
  imports: [CommonModule],
  templateUrl: './stats-overview.component.html',
  styleUrl: './stats-overview.component.scss',
})
export class StatsOverviewComponent {
  stats = input.required<IDashboardStats>();

  statList = computed(() => {
    const s = this.stats();
    return [
      { label: 'My Projects', value: s.totalProjects },
      { label: 'Open Issues', value: s.openIssues },
      { label: 'In Progress', value: s.inProgressIssues },
      { label: 'In QA', value: s.inQaIssues },
      { label: 'Completed', value: s.completedIssues },
      { label: 'Assigned to Me', value: s.assignedToMe },
      { label: 'Overdue', value: s.overdueIssues },
    ];
  });
}
