import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  IAdminPermission,
  IAdminRole,
  IAdminUser,
  IUpdateAdminUserRequest,
  Permission,
} from '@flowdesk/shared';
import { AuthService } from '../../../../core/auth/auth.service';
import { AdminAccessApiService } from '../../services/admin-access-api.service';
import { IconComponent } from '../../../../shared/atoms/icon/icon.component';
import { AnchorTagComponent } from '../../../../shared/atoms/anchor-tag/anchor-tag.component';

@Component({
  selector: 'app-admin-access',
  imports: [RouterLink, IconComponent, AnchorTagComponent],
  templateUrl: './admin-access.component.html',
  styleUrl: './admin-access.component.scss',
})
export class AdminAccessComponent implements OnInit {
  readonly Permission = Permission;
  readonly authService = inject(AuthService);
  private readonly accessApi = inject(AdminAccessApiService);

  readonly users = signal<IAdminUser[]>([]);
  readonly roles = signal<IAdminRole[]>([]);
  readonly permissions = signal<IAdminPermission[]>([]);
  readonly activeSection = signal<'users' | 'roles'>('users');
  readonly search = signal('');
  readonly isLoading = signal(true);
  readonly saving = signal<string | null>(null);
  readonly errorMessage = signal('');
  readonly canManageUsers = computed(() => this.authService.hasPermission(Permission.USERS_MANAGE));
  readonly canManageRoles = computed(() => this.authService.hasPermission(Permission.ROLES_MANAGE));
  readonly canManageSettings = computed(() =>
    this.authService.hasPermission(Permission.ADMIN_MANAGE),
  );
  readonly filteredUsers = computed(() => {
    const query = this.search().trim().toLowerCase();
    if (!query) return this.users();
    return this.users().filter((user) =>
      [user.name, user.email, ...user.roles].some((value) => value.toLowerCase().includes(query)),
    );
  });

  ngOnInit(): void {
    void this.loadData();
  }

  private async loadData(): Promise<void> {
    const requests: Promise<void>[] = [];
    if (this.canManageUsers()) {
      requests.push(this.accessApi.findUsers().then((users) => this.users.set(users)));
    }
    if (this.canManageRoles()) {
      requests.push(
        this.accessApi.findRoles().then((roles) => this.roles.set(roles)),
        this.accessApi.findPermissions().then((permissions) => this.permissions.set(permissions)),
      );
    }

    if (!this.canManageUsers() && this.canManageRoles()) {
      this.activeSection.set('roles');
    }

    try {
      await Promise.all(requests);
    } catch (error) {
      this.errorMessage.set(this.getErrorMessage(error));
    } finally {
      this.isLoading.set(false);
    }
  }

  isCurrentUser(user: IAdminUser): boolean {
    return user.userId === this.authService.currentUser()?.userId;
  }

  hasRole(user: IAdminUser, roleId: number): boolean {
    return user.roleIds.includes(roleId);
  }

  hasPermission(role: IAdminRole, permissionId: number): boolean {
    return role.permissionIds.includes(permissionId);
  }

  onSearchInput(event: Event): void {
    if (event.target instanceof HTMLInputElement) {
      this.search.set(event.target.value);
    }
  }

  permissionLabel(name: string): string {
    return name.replaceAll('_', ' ');
  }

  onUserRoleChange(event: Event, user: IAdminUser, roleId: number): Promise<void> {
    if (event.target instanceof HTMLInputElement) {
      return this.toggleUserRole(user, roleId, event.target.checked);
    }
    return Promise.resolve();
  }

  onUserStatusChange(event: Event, user: IAdminUser): Promise<void> {
    if (event.target instanceof HTMLInputElement) {
      return this.toggleUserStatus(user, event.target.checked);
    }
    return Promise.resolve();
  }

  onRolePermissionChange(event: Event, role: IAdminRole, permissionId: number): Promise<void> {
    if (event.target instanceof HTMLInputElement) {
      return this.toggleRolePermission(role, permissionId, event.target.checked);
    }
    return Promise.resolve();
  }

  async toggleUserRole(user: IAdminUser, roleId: number, checked: boolean): Promise<void> {
    const roleIds = checked
      ? [...user.roleIds, roleId]
      : user.roleIds.filter((currentId) => currentId !== roleId);
    await this.saveUser(user, { roleIds });
  }

  async toggleUserStatus(user: IAdminUser, isActive: boolean): Promise<void> {
    await this.saveUser(user, { isActive });
  }

  async toggleRolePermission(
    role: IAdminRole,
    permissionId: number,
    checked: boolean,
  ): Promise<void> {
    const permissionIds = checked
      ? [...role.permissionIds, permissionId]
      : role.permissionIds.filter((currentId) => currentId !== permissionId);
    const key = `role-${role.roleId}`;
    this.saving.set(key);
    this.errorMessage.set('');
    try {
      const updated = await this.accessApi.updateRolePermissions(role.roleId, {
        permissionIds,
      });
      this.roles.update((roles) =>
        roles.map((current) => (current.roleId === updated.roleId ? updated : current)),
      );
    } catch (error) {
      this.errorMessage.set(this.getErrorMessage(error));
    } finally {
      this.saving.set(null);
    }
  }

  private async saveUser(user: IAdminUser, request: IUpdateAdminUserRequest): Promise<void> {
    const key = `user-${user.userId}`;
    this.saving.set(key);
    this.errorMessage.set('');
    try {
      const updated = await this.accessApi.updateUser(user.userId, request);
      this.users.update((users) =>
        users.map((current) => (current.userId === updated.userId ? updated : current)),
      );
    } catch (error) {
      this.errorMessage.set(this.getErrorMessage(error));
    } finally {
      this.saving.set(null);
    }
  }

  private getErrorMessage(error: unknown): string {
    return error instanceof Error
      ? error.message
      : 'The access change could not be saved. Please try again.';
  }
}
