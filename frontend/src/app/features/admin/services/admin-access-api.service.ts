import { inject, Injectable } from '@angular/core';
import {
  getError,
  IAdminPermission,
  IAdminRole,
  IAdminUser,
  IResponse,
  IUpdateAdminUserRequest,
  IUpdateRolePermissionsRequest,
} from '@flowdesk/shared';
import { HttpService } from '../../../core/services/http.service';
import { ADMIN_ACCESS_API } from '../api-url';

@Injectable({ providedIn: 'root' })
export class AdminAccessApiService {
  private readonly httpService = inject(HttpService);

  async findUsers(): Promise<IAdminUser[]> {
    try {
      const response = await this.httpService.getRequest<IResponse<IAdminUser[]>>(
        ADMIN_ACCESS_API.USERS,
      );
      return response.data;
    } catch (error) {
      throw getError(error);
    }
  }

  async updateUser(userId: number, request: IUpdateAdminUserRequest): Promise<IAdminUser> {
    try {
      const response = await this.httpService.patchRequest<IResponse<IAdminUser>>(
        ADMIN_ACCESS_API.USER(userId),
        request,
      );
      return response.data;
    } catch (error) {
      throw getError(error);
    }
  }

  async findRoles(): Promise<IAdminRole[]> {
    try {
      const response = await this.httpService.getRequest<IResponse<IAdminRole[]>>(
        ADMIN_ACCESS_API.ROLES,
      );
      return response.data;
    } catch (error) {
      throw getError(error);
    }
  }

  async findPermissions(): Promise<IAdminPermission[]> {
    try {
      const response = await this.httpService.getRequest<IResponse<IAdminPermission[]>>(
        ADMIN_ACCESS_API.PERMISSIONS,
      );
      return response.data;
    } catch (error) {
      throw getError(error);
    }
  }

  async updateRolePermissions(
    roleId: number,
    request: IUpdateRolePermissionsRequest,
  ): Promise<IAdminRole> {
    try {
      const response = await this.httpService.patchRequest<IResponse<IAdminRole>>(
        ADMIN_ACCESS_API.ROLE_PERMISSIONS(roleId),
        request,
      );
      return response.data;
    } catch (error) {
      throw getError(error);
    }
  }
}
