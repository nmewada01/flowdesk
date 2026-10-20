import { Component, computed, input } from '@angular/core';
import { IDashboardStats } from '@flowdesk/shared';
import { CardComponent } from '../../../../shared/atoms/card/card.component';
import { IconComponent } from '../../../../shared/atoms/icon/icon.component';
import { AppIconName } from '../../../../shared/icons/app-icons';

@Component({
  selector: 'app-stats-overview',
  imports: [CardComponent, IconComponent],
  templateUrl: './stats-overview.component.html',
  styleUrl: './stats-overview.component.scss',
})
export class StatsOverviewComponent {
  stats = input.required<IDashboardStats>();

  statList = computed((): { label: string; value: number; icon: AppIconName; tone: string }[] => {
    const s = this.stats();
    return [
      {
        label: 'My Projects',
        value: s.totalProjects,
        icon: 'project',
        tone: 'primary',
      },
      {
        label: 'Open Issues',
        value: s.openIssues,
        icon: 'openIssues',
        tone: 'info',
      },
      {
        label: 'In Progress',
        value: s.inProgressIssues,
        icon: 'inProgress',
        tone: 'info',
      },
      { label: 'In QA', value: s.inQaIssues, icon: 'inQa', tone: 'warning' },
      {
        label: 'Completed',
        value: s.completedIssues,
        icon: 'completed',
        tone: 'success',
      },
      {
        label: 'Assigned to Me',
        value: s.assignedToMe,
        icon: 'assignedToMe',
        tone: 'primary',
      },
      {
        label: 'Overdue',
        value: s.overdueIssues,
        icon: 'overdue',
        tone: 'danger',
      },
    ];
  });
}
