import { Routes } from '@angular/router';

export const PROJECTS_ROUTES: Routes = [
  {
    path: ':projectId/issues',
    loadChildren: () => import('../issues/issues.routes').then((m) => m.ISSUES_ROUTES),
  },
  {
    path: ':projectId/board',
    loadComponent: () => import('./pages/board/board.component').then((m) => m.BoardComponent),
  },
  {
    path: ':projectId',
    loadComponent: () =>
      import('./pages/project-overview/project-overview.component').then(
        (m) => m.ProjectOverviewComponent,
      ),
  },
];
