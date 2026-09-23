import { CommonModule } from '@angular/common';
import { Component, inject, input } from '@angular/core';
import { Router } from '@angular/router';
import { IProjectSummary } from '@flowdesk/shared';

@Component({
  selector: 'app-my-projects',
  imports: [CommonModule],
  templateUrl: './my-projects.component.html',
  styleUrl: './my-projects.component.scss',
})
export class MyProjectsComponent {
  projects = input.required<IProjectSummary[]>();
  canCreate = input<boolean>(false);

  private router = inject(Router);

  openProject(projectId: number): void {
    this.router.navigate(['/projects', projectId]);
  }

  onCreateProject(): void {
    this.router.navigate(['/projects/new']);
  }
}
