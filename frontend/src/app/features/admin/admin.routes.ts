import { Routes } from '@angular/router';

export const ADMIN_ROUTES: Routes = [
  {
    path: 'settings',
    loadComponent: () =>
      import('./pages/admin-settings/admin-settings.component').then(
        (m) => m.AdminSettingsComponent,
      ),
  },
];
