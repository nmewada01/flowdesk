import { Component, inject, OnInit, signal } from '@angular/core';
import { Router, RouterModule } from '@angular/router';
import { IProjectDetail, IProjectSummary, Permission } from '@flowdesk/shared';
import { AuthService } from '../../auth/auth.service';
import { ProjectsApiService } from '../../../features/projects/services/projects-api.service';
import { CreateProjectDrawerService } from '../../../features/projects/services/create-project-drawer.service';
import { CreateProjectComponent } from '../../../features/projects/pages/create-project/create-project.component';
import { NotificationBellComponent } from '../notification-bell/notification-bell.component';
import { MainMenuDrawerComponent } from '../main-menu-drawer/main-menu-drawer.component';
import { RightDrawerComponent } from '../../../shared/atoms/right-drawer/right-drawer.component';
import { DrawerContainerComponent } from '../../../shared/atoms/drawer-container/drawer-container.component';
import { ButtonComponent } from '../../../shared/atoms/button/button.component';
import { IconComponent } from '../../../shared/atoms/icon/icon.component';
import { ThemeToggleComponent } from '../../../shared/atoms/theme-toggle/theme-toggle.component';
import { ThemeService } from '../../services/theme.service';
import { AnchorTagComponent } from '../../../shared/atoms/anchor-tag/anchor-tag.component';

@Component({
  selector: 'app-shell',
  imports: [
    RouterModule,
    NotificationBellComponent,
    MainMenuDrawerComponent,
    RightDrawerComponent,
    DrawerContainerComponent,
    CreateProjectComponent,
    ButtonComponent,
    IconComponent,
    ThemeToggleComponent,
    AnchorTagComponent,
  ],
  templateUrl: './app-shell.component.html',
  styleUrl: './app-shell.component.scss',
})
export class AppShellComponent implements OnInit {
  projects = signal<IProjectSummary[]>([]);
  isMenuOpen = signal(false);
  isUserMenuOpen = signal(false);

  private readonly projectsApi = inject(ProjectsApiService);
  private readonly router = inject(Router);
  readonly authService = inject(AuthService);
  readonly createProjectDrawer = inject(CreateProjectDrawerService);
  readonly themeService = inject(ThemeService);

  hasAdminAccess(): boolean {
    return this.authService.hasPermission(Permission.ADMIN_VIEW);
  }

  async ngOnInit(): Promise<void> {
    await this.loadProjects();
  }

  openMenu(): void {
    this.isMenuOpen.set(true);
    // Re-fetch on open so projects you were added to since page load show up.
    void this.loadProjects();
  }

  closeMenu(): void {
    this.isMenuOpen.set(false);
  }

  onCreateProjectFromMenu(): void {
    this.closeMenu();
    this.createProjectDrawer.open();
  }

  async onProjectCreated(project: IProjectDetail): Promise<void> {
    this.projects.update((list) => [...list, project]);
    this.createProjectDrawer.close();
    await this.router.navigate(['/projects', project.projectId]);
  }

  toggleUserMenu(): void {
    this.isUserMenuOpen.update((open) => !open);
  }

  async onLogout(): Promise<void> {
    await this.authService.logout();
  }

  getInitials(name: string | undefined): string {
    if (!name) return '?';
    return name
      .split(' ')
      .map((part) => part[0])
      .slice(0, 2)
      .join('')
      .toUpperCase();
  }

  private async loadProjects(): Promise<void> {
    this.projects.set(await this.projectsApi.findAllProject());
  }
}
