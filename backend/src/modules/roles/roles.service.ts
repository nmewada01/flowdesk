import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Permission as PermissionKey } from '@flowdesk/shared';
import { Role } from './models/role.model';
import { Permission } from './models/permission.model';
import { UserModel } from '../users/models/user.model';

@Injectable()
export class RolesService {
  constructor(
    @InjectModel(Role) private readonly roleModel: typeof Role,
    @InjectModel(Permission)
    private readonly permissionModel: typeof Permission,
    @InjectModel(UserModel) private readonly userModel: typeof UserModel,
  ) {}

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

  async getPermissionNamesForUser(userId: number): Promise<string[]> {
    const user = await this.userModel.findByPk(userId, {
      include: [{ model: Role, include: [Permission] }],
    });
    if (!user?.isActive) return [];

    return Array.from(
      new Set(
        (user.roles ?? []).flatMap((role) =>
          (role.permissions ?? []).map((permission) => permission.name),
        ),
      ),
    );
  }

  async listRolesForAdmin() {
    const roles = await this.roleModel.findAll({
      include: [Permission],
      order: [['name', 'ASC']],
    });
    return roles.map((role) => ({
      roleId: role.roleId,
      name: role.name,
      description: role.description,
      permissionIds: (role.permissions ?? []).map((permission) =>
        Number(permission.permissionId),
      ),
      permissions: role.permissions ?? [],
    }));
  }

  async listPermissionsForAdmin() {
    return this.permissionModel.findAll({ order: [['name', 'ASC']] });
  }

  async updateRolePermissions(
    roleId: number,
    permissionIds: number[],
    actorId: number,
  ) {
    const role = await this.roleModel.findByPk(roleId);
    if (!role) throw new NotFoundException('Role not found');

    const actor = await this.userModel.findByPk(actorId, {
      include: [{ model: Role, include: [Permission] }],
    });
    const actorRole = (actor?.roles ?? []).find(
      (assignedRole) => assignedRole.roleId === roleId,
    );
    const roleManagePermission = actorRole?.permissions?.find(
      (permission) => permission.name === String(PermissionKey.ROLES_MANAGE),
    );
    if (
      roleManagePermission &&
      !permissionIds.includes(Number(roleManagePermission.permissionId))
    ) {
      throw new BadRequestException(
        'You cannot remove role-management access from your own role',
      );
    }

    const permissions = await this.permissionModel.findAll({
      where: { permissionId: permissionIds },
    });
    if (permissions.length !== new Set(permissionIds).size) {
      throw new BadRequestException('One or more permissions do not exist');
    }

    await role.$set('permissions', permissions);
    return (await this.listRolesForAdmin()).find(
      (candidate) => candidate.roleId === roleId,
    );
  }
}
