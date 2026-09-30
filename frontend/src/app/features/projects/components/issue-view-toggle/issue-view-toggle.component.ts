import { Component, input, output } from '@angular/core';

export type IssueView = 'board' | 'table';

@Component({
  selector: 'app-issue-view-toggle',
  templateUrl: './issue-view-toggle.component.html',
  styleUrl: './issue-view-toggle.component.scss',
})
export class IssueViewToggleComponent {
  value = input.required<IssueView>();
  valueChange = output<IssueView>();
}
