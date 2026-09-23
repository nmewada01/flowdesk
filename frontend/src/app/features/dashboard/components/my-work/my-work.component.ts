import { CommonModule } from '@angular/common';
import { Component, inject, input } from '@angular/core';
import { Router } from '@angular/router';
import { IIssueSummary } from '@flowdesk/shared';

@Component({
  selector: 'app-my-work',
  imports: [CommonModule],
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
