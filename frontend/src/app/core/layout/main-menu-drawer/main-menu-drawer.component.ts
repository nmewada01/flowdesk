import { Component, input, output } from '@angular/core';
import { RouterModule } from '@angular/router';
import { IProjectSummary } from '@flowdesk/shared';

@Component({
  selector: 'app-main-menu-drawer',
  imports: [RouterModule],
  templateUrl: './main-menu-drawer.component.html',
  styleUrl: './main-menu-drawer.component.scss',
  host: { '(document:keydown.escape)': 'onEscapePressed()' },
})
export class MainMenuDrawerComponent {
  isOpen = input(false);
  projects = input.required<IProjectSummary[]>();

  closed = output<void>();
  createProjectClicked = output<void>();
  canCreateProject = input(false);

  onEscapePressed(): void {
    if (this.isOpen()) {
      this.closed.emit();
    }
  }
}
