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
      {
        label: 'My Projects',
        value: s.totalProjects,
        icon: 'fa-solid fa-diagram-project',
        tone: 'primary',
      },
      {
        label: 'Open Issues',
        value: s.openIssues,
        icon: 'fa-solid fa-list-check',
        tone: 'info',
      },
      {
        label: 'In Progress',
        value: s.inProgressIssues,
        icon: 'fa-solid fa-spinner',
        tone: 'info',
      },
      { label: 'In QA', value: s.inQaIssues, icon: 'fa-solid fa-vial', tone: 'warning' },
      {
        label: 'Completed',
        value: s.completedIssues,
        icon: 'fa-solid fa-circle-check',
        tone: 'success',
      },
      {
        label: 'Assigned to Me',
        value: s.assignedToMe,
        icon: 'fa-solid fa-user-check',
        tone: 'primary',
      },
      {
        label: 'Overdue',
        value: s.overdueIssues,
        icon: 'fa-solid fa-triangle-exclamation',
        tone: 'danger',
      },
    ];
  });
}
