import { Routes } from '@angular/router';

export const ISSUES_ROUTES: Routes = [
  {
    path: ':issueId',
    loadComponent: () =>
      import('./pages/issue-detail/issue-detail.component').then((m) => m.IssueDetailComponent),
  },
];
