import { Module } from '@nestjs/common';
import { RolesController } from './roles.controller';
import { RolesService } from './roles.service';
import { SequelizeModule } from '@nestjs/sequelize';
import { Role } from './models/role.model';
import { Permission } from './models/permission.model';
import { UserRole } from './models/user-role.model';
import { RolePermission } from './models/role-permission.model';
import { UserModel } from '../users/models/user.model';

@Module({
  imports: [
    SequelizeModule.forFeature([
      Role,
      Permission,
      UserRole,
      RolePermission,
      UserModel,
    ]),
  ],
  controllers: [RolesController],
  providers: [RolesService],
  exports: [RolesService],
})
export class RolesModule {}
