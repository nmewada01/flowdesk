jest.mock('@nestjs/passport', () => ({
  PassportStrategy: () =>
    class PassportStrategy {
      constructor() {}
    },
}));
jest.mock('@nestjs/sequelize', () => ({
  InjectModel: () => () => undefined,
}));
jest.mock('@nestjs/config', () => ({
  ConfigService: class ConfigService {},
}));
jest.mock('../../users/models/user.model', () => ({
  UserModel: class UserModel {},
}));
jest.mock('../../roles/models/role.model', () => ({ Role: class Role {} }));
jest.mock('../../roles/models/permission.model', () => ({
  Permission: class Permission {},
}));

import { UnauthorizedException } from '@nestjs/common';
import { JwtPayload } from '../../../common/interface/identity.interface';
import { JwtStrategy } from './jwt.strategies';
import { Role } from '../../roles/models/role.model';
import { Permission } from '../../roles/models/permission.model';

describe('JwtStrategy', () => {
  const userModel = { findByPk: jest.fn() };
  let strategy: JwtStrategy;

  beforeEach(() => {
    jest.resetAllMocks();
    strategy = new JwtStrategy(
      userModel as never,
      {
        getOrThrow: jest.fn().mockReturnValue('test-jwt-secret'),
      } as never,
    );
  });

  it('rejects missing and disabled accounts', async () => {
    userModel.findByPk.mockResolvedValueOnce(null).mockResolvedValueOnce({
      isActive: false,
    });

    await expect(strategy.validate({ sub: 7 } as JwtPayload)).rejects.toThrow(
      UnauthorizedException,
    );
    await expect(strategy.validate({ sub: 8 } as JwtPayload)).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('maps active user roles and deduplicates their permissions into the JWT user', async () => {
    userModel.findByPk.mockResolvedValue({
      userId: 9,
      email: 'member@example.com',
      isActive: true,
      roles: [
        {
          name: 'member',
          permissions: [{ name: 'issues:view' }, { name: 'projects:view' }],
        },
        {
          name: 'reviewer',
          permissions: [{ name: 'issues:view' }],
        },
      ],
    });

    await expect(strategy.validate({ sub: 9 } as JwtPayload)).resolves.toEqual({
      sub: 9,
      email: 'member@example.com',
      roles: ['member', 'reviewer'],
      permissions: ['issues:view', 'projects:view'],
    });
    expect(userModel.findByPk).toHaveBeenCalledWith(9, {
      include: [{ model: Role, include: [Permission] }],
    });
  });
});
