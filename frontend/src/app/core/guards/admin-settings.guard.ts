import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Permission } from '@flowdesk/shared';
import { AuthService } from '../auth/auth.service';

export const adminSettingsGuard: CanActivateFn = async () => {
  const authService = inject(AuthService);
  const router = inject(Router);

  if (authService.hasPermission(Permission.ADMIN_MANAGE)) return true;

  await router.navigate(['/admin/access']);
  return false;
};
