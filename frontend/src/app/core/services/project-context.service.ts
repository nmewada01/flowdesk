import { Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class ProjectContextService {
  // null means "All Projects" — this is the single source of truth for
  // which project the dashboard is scoped to. Both the drawer (writer) and
  // the dashboard (reader) point at this one signal, so there's no way for
  // them to disagree.
  readonly selectedProjectId = signal<number | null>(null);

  selectProject(projectId: number | null): void {
    this.selectedProjectId.set(projectId);
  }
}
