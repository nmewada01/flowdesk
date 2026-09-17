import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Role } from './models/role.model';
import { Permission } from './models/permission.model';

@Injectable()
export class RolesService {
  constructor(@InjectModel(Role) private readonly roleModel: typeof Role) {}

  async getDefaultRole(): Promise<Role> {
    const role = await this.roleModel.findOne({ where: { name: 'member' } });
    if (!role)
      throw new Error(
        'Default role "member" is missing — did the seed migration run?',
      );
    return role;
  }

  // Used by the permissions guard: given the role names baked into a user's
  // JWT, return the flat list of permission names those roles grant.
  // We hit the DB on every check rather than trusting the JWT for permissions,
  // because permission assignments can change without the user logging out —
  // roles rarely change, so we accept baking those into the token, but
  // permissions-per-role should always be read fresh.
  async getPermissionNamesForRoles(roleNames: string[]): Promise<string[]> {
    const roles = await this.roleModel.findAll({
      where: { name: roleNames },
      include: [Permission],
    });
    const names = new Set<string>();
    for (const role of roles) {
      for (const permission of role.permissions ?? []) {
        names.add(permission.name);
      }
    }
    return Array.from(names);
  }
}
