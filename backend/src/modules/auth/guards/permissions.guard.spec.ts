jest.mock('../../roles/roles.service', () => ({
  RolesService: class RolesService {},
}));

import { ForbiddenException } from '@nestjs/common';
import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RolesService } from '../../roles/roles.service';
import { PERMISSIONS_KEY } from '../decorators/permissions.decorator';
import { PermissionsGuard } from './permissions.guard';

describe('PermissionsGuard', () => {
  const reflector = { getAllAndOverride: jest.fn() };
  const rolesService = { getPermissionNamesForUser: jest.fn() };
  let guard: PermissionsGuard;

  function makeContext(permissions?: string[]) {
    const request = { user: { sub: 17, permissions } };
    const context = {
      getHandler: jest.fn(),
      getClass: jest.fn(),
      switchToHttp: () => ({ getRequest: () => request }),
    } as unknown as ExecutionContext;
    return { context, request };
  }

  beforeEach(() => {
    jest.resetAllMocks();
    guard = new PermissionsGuard(
      reflector as unknown as Reflector,
      rolesService as unknown as RolesService,
    );
  });

  it('allows a route with no required permissions', async () => {
    reflector.getAllAndOverride.mockReturnValue(undefined);
    const { context } = makeContext();

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(rolesService.getPermissionNamesForUser).not.toHaveBeenCalled();
  });

  it('uses permissions already present in the authenticated user', async () => {
    reflector.getAllAndOverride.mockReturnValue([
      'issues:view',
      'issues:manage',
    ]);
    const { context } = makeContext(['issues:view', 'issues:manage']);

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(rolesService.getPermissionNamesForUser).not.toHaveBeenCalled();
    expect(reflector.getAllAndOverride).toHaveBeenCalledWith(PERMISSIONS_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
  });

  it('loads permissions from roles when the user has no permission claim', async () => {
    reflector.getAllAndOverride.mockReturnValue(['projects:manage']);
    rolesService.getPermissionNamesForUser.mockResolvedValue([
      'projects:manage',
    ]);
    const { context } = makeContext();

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(rolesService.getPermissionNamesForUser).toHaveBeenCalledWith(17);
  });

  it('requires every permission and rejects an insufficient grant', async () => {
    reflector.getAllAndOverride.mockReturnValue([
      'issues:view',
      'issues:manage',
    ]);
    const { context } = makeContext(['issues:view']);

    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(rolesService.getPermissionNamesForUser).not.toHaveBeenCalled();
  });

  it('allows an explicitly empty permission list', async () => {
    reflector.getAllAndOverride.mockReturnValue([]);
    const { context } = makeContext();

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(rolesService.getPermissionNamesForUser).not.toHaveBeenCalled();
  });
});
