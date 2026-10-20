import { Component, inject, input } from '@angular/core';
import { Router } from '@angular/router';
import { IIssueSummary } from '@flowdesk/shared';
import { BadgeComponent } from '../../../../shared/atoms/badge/badge.component';
import { CardComponent } from '../../../../shared/atoms/card/card.component';
import { EmptyStateComponent } from '../../../../shared/atoms/empty-state/empty-state.component';
import { IconComponent } from '../../../../shared/atoms/icon/icon.component';
import { ISSUE_PRIORITY_ICONS, ISSUE_STATUS_ICONS } from '../../../../shared/icons/app-icons';

@Component({
  selector: 'app-my-work',
  imports: [CardComponent, BadgeComponent, EmptyStateComponent, IconComponent],
  templateUrl: './my-work.component.html',
  styleUrl: './my-work.component.scss',
})
export class MyWorkComponent {
  readonly ISSUE_PRIORITY_ICONS = ISSUE_PRIORITY_ICONS;
  readonly ISSUE_STATUS_ICONS = ISSUE_STATUS_ICONS;
  issues = input.required<IIssueSummary[]>();
  private readonly router = inject(Router);

  openIssue(issue: IIssueSummary): void {
    this.router.navigate(['/projects', issue.projectId, 'issues', issue.issueId]);
  }
}
