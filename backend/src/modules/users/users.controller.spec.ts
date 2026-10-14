jest.mock('./users.service', () => ({ UsersService: class UsersService {} }));
jest.mock('../auth/guards/jwt-auth.guard', () => ({
  JwtAuthGuard: class JwtAuthGuard {},
}));
jest.mock('../auth/guards/permissions.guard', () => ({
  PermissionsGuard: class PermissionsGuard {},
}));

import { UsersController } from './users.controller';
import { UsersService } from './users.service';

describe('UsersController', () => {
  it('passes the target user, patch, and authenticated admin ID to the service', () => {
    const usersService = { updateAdminUser: jest.fn() };
    const controller = new UsersController(
      usersService as unknown as UsersService,
    );
    const dto = { isActive: false };

    void controller.updateForAdmin(12, dto, { sub: 4 } as never);

    expect(usersService.updateAdminUser).toHaveBeenCalledWith(12, dto, 4);
  });
});
