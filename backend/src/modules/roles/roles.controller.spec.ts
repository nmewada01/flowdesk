jest.mock('./roles.service', () => ({ RolesService: class RolesService {} }));
jest.mock('../auth/guards/jwt-auth.guard', () => ({
  JwtAuthGuard: class JwtAuthGuard {},
}));
jest.mock('../auth/guards/permissions.guard', () => ({
  PermissionsGuard: class PermissionsGuard {},
}));

import { RolesController } from './roles.controller';
import { RolesService } from './roles.service';

describe('RolesController', () => {
  it('passes the acting user ID and requested permissions to the service', () => {
    const rolesService = { updateRolePermissions: jest.fn() };
    const controller = new RolesController(
      rolesService as unknown as RolesService,
    );
    const dto = { permissionIds: [2, 4] };
    rolesService.updateRolePermissions.mockReturnValue({ roleId: 3 });

    expect(controller.updatePermissions(3, dto, { sub: 9 } as never)).toEqual({
      roleId: 3,
    });
    expect(rolesService.updateRolePermissions).toHaveBeenCalledWith(
      3,
      [2, 4],
      9,
    );
  });
});
