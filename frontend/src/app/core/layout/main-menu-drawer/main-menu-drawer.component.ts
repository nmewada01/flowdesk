import { Component, inject, input, output } from '@angular/core';
import { Router, RouterModule } from '@angular/router';
import { IProjectSummary } from '@flowdesk/shared';
import { ProjectContextService } from '../../services/project-context.service';
import { ButtonComponent } from '../../../shared/atoms/button/button.component';

@Component({
  selector: 'app-main-menu-drawer',
  imports: [RouterModule, ButtonComponent],
  templateUrl: './main-menu-drawer.component.html',
  styleUrl: './main-menu-drawer.component.scss',
  host: { '(document:keydown.escape)': 'onEscapePressed()' },
})
export class MainMenuDrawerComponent {
  private readonly router = inject(Router);
  private readonly projectContext = inject(ProjectContextService);

  isOpen = input(false);
  projects = input.required<IProjectSummary[]>();

  closed = output<void>();
  createProjectClicked = output<void>();

  selectedProjectId = this.projectContext.selectedProjectId;

  onEscapePressed(): void {
    if (this.isOpen()) {
      this.closed.emit();
    }
  }

  selectAllProjects(): void {
    this.projectContext.selectProject(null);
    this.goToDashboardAndClose();
  }

  selectProject(projectId: number): void {
    this.projectContext.selectProject(projectId);
    this.goToDashboardAndClose();
  }

  private goToDashboardAndClose(): void {
    this.closed.emit();
    void this.router.navigate(['/dashboard']);
  }
}
