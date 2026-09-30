import { Component, inject, input } from '@angular/core';
import { Router } from '@angular/router';
import { IIssueSummary } from '@flowdesk/shared';
import { BadgeComponent } from '../../../../shared/atoms/badge/badge.component';
import { CardComponent } from '../../../../shared/atoms/card/card.component';
import { EmptyStateComponent } from '../../../../shared/atoms/empty-state/empty-state.component';

@Component({
  selector: 'app-my-work',
  imports: [CardComponent, BadgeComponent, EmptyStateComponent],
  templateUrl: './my-work.component.html',
  styleUrl: './my-work.component.scss',
})
export class MyWorkComponent {
  issues = input.required<IIssueSummary[]>();
  private readonly router = inject(Router);

  openIssue(issue: IIssueSummary): void {
    this.router.navigate(['/projects', issue.projectId, 'issues', issue.issueId]);
  }
}
