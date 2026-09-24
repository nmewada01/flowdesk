import { Routes } from '@angular/router';

export const PROJECTS_ROUTES: Routes = [
  {
    path: 'new',
    loadComponent: () =>
      import('./pages/create-project/create-project.component').then(
        (m) => m.CreateProjectComponent,
      ),
  },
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
