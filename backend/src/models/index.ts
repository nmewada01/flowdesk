import { UserModel } from '../modules/users/models/user.model';
import { Role } from '../modules/roles/models/role.model';
import { Permission } from '../modules/roles/models/permission.model';
import { UserRole } from '../modules/roles/models/user-role.model';
import { RolePermission } from '../modules/roles/models/role-permission.model';
import { RefreshToken } from '../modules/auth/models/refresh-token.model';
import { PasswordResetToken } from '../modules/auth/models/password-reset-token.model';
import { ProjectMember } from '../modules/projects/models/project-member.model';
import { ProjectModel } from '../modules/projects/models/project.model';
import { IssueModel } from '../modules/issues/model/issue.model';
import { ActivityLogModel } from '../modules/activity/models/activity-log.model';
import { FeatureSettingModel } from '../modules/settings/models/feature-setting.model';
import { AiUsageLogModel } from '../modules/ai/models/ai-usage-log.model';

export const modelsList = [
  UserModel,
  Role,
  Permission,
  UserRole,
  RolePermission,
  RefreshToken,
  PasswordResetToken,
  ProjectMember,
  ProjectModel,
  IssueModel,
  ActivityLogModel,
  FeatureSettingModel,
  AiUsageLogModel,
];
