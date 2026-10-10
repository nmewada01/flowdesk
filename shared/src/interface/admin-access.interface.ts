import { AuthProvider } from "../enums/auth-provider.enum";

export interface IAdminPermission {
  permissionId: number;
  name: string;
  description: string | null;
}

export interface IAdminRole {
  roleId: number;
  name: string;
  description: string | null;
  permissionIds: number[];
  permissions: IAdminPermission[];
}

export interface IAdminUser {
  userId: number;
  name: string;
  email: string;
  username: string;
  provider: AuthProvider;
  isActive: boolean;
  createdAt: Date;
  roleIds: number[];
  roles: string[];
  permissions: string[];
}

export interface IUpdateAdminUserRequest {
  roleIds?: number[];
  isActive?: boolean;
}

export interface IUpdateRolePermissionsRequest {
  permissionIds: number[];
}
