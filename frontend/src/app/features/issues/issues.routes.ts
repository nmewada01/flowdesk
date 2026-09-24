import { Routes } from '@angular/router';

export const ISSUES_ROUTES: Routes = [
  {
    path: 'new',
    loadComponent: () =>
      import('./pages/create-issue/create-issue.component').then((m) => m.CreateIssueComponent),
  },
  {
    path: ':issueId',
    loadComponent: () =>
      import('./pages/issue-detail/issue-detail.component').then((m) => m.IssueDetailComponent),
  },
];
