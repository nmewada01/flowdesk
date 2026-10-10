import { Routes } from '@angular/router';
import { adminSettingsGuard } from '../../core/guards/admin-settings.guard';

export const ADMIN_ROUTES: Routes = [
  {
    path: 'access',
    loadComponent: () =>
      import('./pages/admin-access/admin-access.component').then((m) => m.AdminAccessComponent),
  },
  {
    path: 'settings',
    canActivate: [adminSettingsGuard],
    loadComponent: () =>
      import('./pages/admin-settings/admin-settings.component').then(
        (m) => m.AdminSettingsComponent,
      ),
  },
];
