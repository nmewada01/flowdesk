import { CommonModule } from '@angular/common';
import { Component, inject, input } from '@angular/core';
import { Router } from '@angular/router';
import { IProjectSummary } from '@flowdesk/shared';
import { CreateProjectDrawerService } from '../../../projects/services/create-project-drawer.service';

@Component({
  selector: 'app-my-projects',
  imports: [CommonModule],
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
