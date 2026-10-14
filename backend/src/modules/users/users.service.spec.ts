jest.mock('@nestjs/sequelize', () => ({
  InjectModel: () => () => undefined,
}));

import { BadRequestException, ConflictException } from '@nestjs/common';
import { AuthProvider } from '@flowdesk/shared';
import { UsersService } from './users.service';
import { UserModel } from './models/user.model';
import { Role } from '../roles/models/role.model';

describe('UsersService', () => {
  const userModel = {
    findAll: jest.fn(),
    findByPk: jest.fn(),
    findOne: jest.fn(),
    create: jest.fn(),
  };
  const roleModel = { findAll: jest.fn() };
  let service: UsersService;

  beforeEach(() => {
    jest.resetAllMocks();
    service = new UsersService(
      userModel as unknown as typeof UserModel,
      roleModel as unknown as typeof Role,
    );
  });

  it('normalizes email lookup to lowercase', async () => {
    const user = { userId: 9 };
    userModel.findOne.mockResolvedValue(user);

    await expect(service.findByEmail('JANE@EXAMPLE.COM')).resolves.toBe(user);
    expect(userModel.findOne).toHaveBeenCalledWith(
      expect.objectContaining({ where: { email: 'jane@example.com' } }),
    );
  });

  it('rejects a duplicate local account before checking usernames', async () => {
    userModel.findOne.mockResolvedValue({ userId: 1 });

    await expect(
      service.createLocalUser(
        'JANE@example.com',
        'hash',
        'Jane',
        'jane',
        {} as Role,
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(userModel.findOne).toHaveBeenCalledTimes(1);
    expect(userModel.create).not.toHaveBeenCalled();
  });

  it('prevents an admin from changing their own role or active state', async () => {
    userModel.findByPk.mockResolvedValue({
      userId: 7,
      isActive: true,
      roles: [{ roleId: 2 }],
    });

    await expect(
      service.updateAdminUser(7, { isActive: false }, 7),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(roleModel.findAll).not.toHaveBeenCalled();
  });

  it('rejects role IDs that do not all exist', async () => {
    userModel.findByPk.mockResolvedValue({
      userId: 8,
      isActive: true,
      roles: [],
    });
    roleModel.findAll.mockResolvedValue([{ roleId: 1 }]);

    await expect(
      service.updateAdminUser(8, { roleIds: [1, 2] }, 7),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('creates a normalized local user and assigns the default role', async () => {
    userModel.findOne.mockResolvedValue(null);
    const createdUser = {
      userId: 3,
      $add: jest.fn().mockResolvedValue(undefined),
    };
    const withRoles = { userId: 3, provider: AuthProvider.LOCAL };
    userModel.create.mockResolvedValue(createdUser);
    userModel.findByPk.mockResolvedValue(withRoles);
    const defaultRole = { roleId: 4 } as Role;

    await expect(
      service.createLocalUser(
        'Jane@Example.com',
        'password-hash',
        'Jane',
        'Jane_Doe',
        defaultRole,
      ),
    ).resolves.toBe(withRoles);
    expect(userModel.create).toHaveBeenCalledWith(
      expect.objectContaining({
        email: 'jane@example.com',
        username: 'jane_doe',
        provider: AuthProvider.LOCAL,
      }),
    );
    expect(createdUser.$add).toHaveBeenCalledWith('roles', defaultRole);
  });

  it('lists admin users with numeric role IDs and deduplicated permissions', async () => {
    userModel.findAll.mockResolvedValue([
      {
        userId: 8,
        name: 'Taylor',
        email: 'taylor@example.com',
        username: 'taylor',
        provider: AuthProvider.LOCAL,
        isActive: true,
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
        roles: [
          {
            roleId: '2',
            name: 'member',
            permissions: [{ name: 'issues:view' }],
          },
          {
            roleId: 3,
            name: 'reviewer',
            permissions: [{ name: 'issues:view' }, { name: 'issues:manage' }],
          },
        ],
      },
    ]);

    await expect(service.listUsersForAdmin()).resolves.toMatchObject([
      {
        userId: 8,
        roleIds: [2, 3],
        roles: ['member', 'reviewer'],
        permissions: ['issues:view', 'issues:manage'],
      },
    ]);
  });

  it('updates another user role assignments and active state', async () => {
    const target = {
      userId: 8,
      isActive: true,
      roles: [{ roleId: 1 }],
      $set: jest.fn().mockResolvedValue(undefined),
      save: jest.fn().mockResolvedValue(undefined),
    };
    const newRoles = [{ roleId: 2 }];
    userModel.findByPk.mockResolvedValue(target);
    roleModel.findAll.mockResolvedValue(newRoles);
    userModel.findAll.mockResolvedValue([{ userId: 8, roles: [] }]);

    await service.updateAdminUser(8, { roleIds: [2], isActive: false }, 7);

    expect(target.$set).toHaveBeenCalledWith('roles', newRoles);
    expect(target.isActive).toBe(false);
    expect(target.save).toHaveBeenCalledTimes(1);
    expect(userModel.findAll).toHaveBeenCalledTimes(1);
  });

  it('rejects a duplicate username when creating a local account', async () => {
    userModel.findOne
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ userId: 9 });

    await expect(
      service.createLocalUser(
        'new@example.com',
        'hash',
        'New',
        'taken',
        {} as Role,
      ),
    ).rejects.toThrow('This username is already taken');
    expect(userModel.create).not.toHaveBeenCalled();
  });

  it('generates a collision-free normalized username for a Google account', async () => {
    userModel.findOne
      .mockResolvedValueOnce({ userId: 1 })
      .mockResolvedValueOnce(null);
    const created = {
      userId: 10,
      $add: jest.fn().mockResolvedValue(undefined),
    };
    const withRoles = { userId: 10, provider: AuthProvider.GOOGLE };
    userModel.create.mockResolvedValue(created);
    userModel.findByPk.mockResolvedValue(withRoles);
    const defaultRole = { roleId: 2 } as Role;

    await expect(
      service.createGoogleUser(
        '__Jo.Hn__@example.com',
        'google-10',
        'John',
        defaultRole,
      ),
    ).resolves.toBe(withRoles);

    expect(userModel.findOne).toHaveBeenNthCalledWith(1, {
      where: { username: 'jo_hn' },
    });
    expect(userModel.findOne).toHaveBeenNthCalledWith(2, {
      where: { username: 'jo_hn_1' },
    });
    expect(userModel.create).toHaveBeenCalledWith(
      expect.objectContaining({
        email: '__jo.hn__@example.com',
        username: 'jo_hn_1',
        provider: AuthProvider.GOOGLE,
      }),
    );
    expect(created.$add).toHaveBeenCalledWith('roles', defaultRole);
  });
});
