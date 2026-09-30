import { Component, inject, input } from '@angular/core';
import { Router } from '@angular/router';
import { IProjectSummary } from '@flowdesk/shared';
import { CreateProjectDrawerService } from '../../../projects/services/create-project-drawer.service';
import { BadgeComponent } from '../../../../shared/atoms/badge/badge.component';
import { ButtonComponent } from '../../../../shared/atoms/button/button.component';
import { CardComponent } from '../../../../shared/atoms/card/card.component';
import { EmptyStateComponent } from '../../../../shared/atoms/empty-state/empty-state.component';

@Component({
  selector: 'app-my-projects',
  imports: [CardComponent, BadgeComponent, ButtonComponent, EmptyStateComponent],
  templateUrl: './my-projects.component.html',
  styleUrl: './my-projects.component.scss',
})
export class MyProjectsComponent {
  projects = input.required<IProjectSummary[]>();
  canCreate = input<boolean>(false);

  private readonly router = inject(Router);
  private readonly createProjectDrawer = inject(CreateProjectDrawerService);

  openProject(projectId: number): void {
    this.router.navigate(['/projects', projectId]);
  }

  onCreateProject(): void {
    this.createProjectDrawer.open();
  }
}
