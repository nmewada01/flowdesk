import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../auth/auth.service';
import { Permission } from '@flowdesk/shared';

export const adminGuard: CanActivateFn = async () => {
  const authService = inject(AuthService);
  const router = inject(Router);

  if (authService.hasPermission(Permission.ADMIN_VIEW)) return true;

  await router.navigate(['/dashboard']);
  return false;
};
