jest.mock('@nestjs/sequelize', () => ({
  InjectModel: () => () => undefined,
}));

import { BadRequestException } from '@nestjs/common';
import { Permission as PermissionKey } from '@flowdesk/shared';
import { RolesService } from './roles.service';
import { Role } from './models/role.model';
import { Permission } from './models/permission.model';
import { UserModel } from '../users/models/user.model';
import { UpdateRolePermissionsDto } from './dto/update-role-permissions.dto';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';

describe('RolesService', () => {
  const roleModel = {
    findOne: jest.fn(),
    findAll: jest.fn(),
    findByPk: jest.fn(),
  };
  const permissionModel = { findAll: jest.fn() };
  const userModel = { findByPk: jest.fn() };
  let service: RolesService;

  beforeEach(() => {
    jest.resetAllMocks();
    service = new RolesService(
      roleModel as unknown as typeof Role,
      permissionModel as unknown as typeof Permission,
      userModel as unknown as typeof UserModel,
    );
  });

  it('fails clearly when the seeded default role is missing', async () => {
    roleModel.findOne.mockResolvedValue(null);

    await expect(service.getDefaultRole()).rejects.toThrow(
      'Default role "member" is missing',
    );
  });

  it('returns a distinct permission list across roles', async () => {
    roleModel.findAll.mockResolvedValue([
      { permissions: [{ name: 'issues:view' }, { name: 'projects:view' }] },
      { permissions: [{ name: 'issues:view' }] },
    ]);

    await expect(
      service.getPermissionNamesForRoles(['member', 'manager']),
    ).resolves.toEqual(['issues:view', 'projects:view']);
    expect(roleModel.findAll).toHaveBeenCalledWith({
      where: { name: ['member', 'manager'] },
      include: [Permission],
    });
  });

  it('grants no permissions to a missing or inactive user', async () => {
    userModel.findByPk.mockResolvedValueOnce(null).mockResolvedValueOnce({
      isActive: false,
      roles: [{ permissions: [{ name: 'users:manage' }] }],
    });

    await expect(service.getPermissionNamesForUser(7)).resolves.toEqual([]);
    await expect(service.getPermissionNamesForUser(8)).resolves.toEqual([]);
  });

  it('prevents an actor from removing role-management access from their own role', async () => {
    const role = { roleId: 3, $set: jest.fn() };
    roleModel.findByPk.mockResolvedValue(role);
    userModel.findByPk.mockResolvedValue({
      roles: [
        {
          roleId: 3,
          permissions: [{ name: PermissionKey.ROLES_MANAGE, permissionId: 12 }],
        },
      ],
    });

    await expect(
      service.updateRolePermissions(3, [], 7),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(permissionModel.findAll).not.toHaveBeenCalled();
    expect(role.$set).not.toHaveBeenCalled();
  });

  it('rejects permission IDs that do not all exist', async () => {
    roleModel.findByPk.mockResolvedValue({ roleId: 4, $set: jest.fn() });
    userModel.findByPk.mockResolvedValue({ roles: [] });
    permissionModel.findAll.mockResolvedValue([{ permissionId: 1 }]);

    await expect(
      service.updateRolePermissions(4, [1, 2], 7),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('updates role permissions and returns the refreshed admin representation', async () => {
    const role = { roleId: 4, $set: jest.fn().mockResolvedValue(undefined) };
    const permissions = [{ permissionId: '5', name: 'issues:view' }];
    roleModel.findByPk.mockResolvedValue(role);
    userModel.findByPk.mockResolvedValue({ roles: [] });
    permissionModel.findAll.mockResolvedValue(permissions);
    roleModel.findAll.mockResolvedValue([
      {
        roleId: 4,
        name: 'reviewer',
        description: 'Reviews issues',
        permissions,
      },
    ]);

    await expect(service.updateRolePermissions(4, [5], 7)).resolves.toEqual({
      roleId: 4,
      name: 'reviewer',
      description: 'Reviews issues',
      permissionIds: [5],
      permissions,
    });
    expect(role.$set).toHaveBeenCalledWith('permissions', permissions);
  });

  it('returns roles and permissions in admin ordering', async () => {
    roleModel.findAll.mockResolvedValue([
      {
        roleId: 2,
        name: 'member',
        description: 'Default',
        permissions: [{ permissionId: '7', name: 'issues:view' }],
      },
    ]);
    permissionModel.findAll.mockResolvedValue([{ name: 'issues:view' }]);

    await expect(service.listRolesForAdmin()).resolves.toMatchObject([
      { roleId: 2, permissionIds: [7] },
    ]);
    await expect(service.listPermissionsForAdmin()).resolves.toEqual([
      { name: 'issues:view' },
    ]);
  });
});

describe('UpdateRolePermissionsDto validation', () => {
  it('requires unique positive integer permission IDs', async () => {
    await expect(
      validate(
        plainToInstance(UpdateRolePermissionsDto, { permissionIds: [1, 2] }),
      ),
    ).resolves.toHaveLength(0);

    const errors = await validate(
      plainToInstance(UpdateRolePermissionsDto, { permissionIds: [1, 1, 0.5] }),
    );
    expect(errors.map((error) => error.property)).toContain('permissionIds');
  });
});
