import { Component, inject, input } from '@angular/core';
import { Router } from '@angular/router';
import { IIssueSummary } from '@flowdesk/shared';
import { BadgeComponent } from '../../../../shared/atoms/badge/badge.component';
import { CardComponent } from '../../../../shared/atoms/card/card.component';

@Component({
  selector: 'app-my-work',
  imports: [CardComponent, BadgeComponent],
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
