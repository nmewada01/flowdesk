import { Component, input, output } from '@angular/core';
import { ButtonComponent } from '../button/button.component';

@Component({
  selector: 'app-empty-state',
  standalone: true,
  imports: [ButtonComponent],
  templateUrl: './empty-state.component.html',
  styleUrl: './empty-state.component.scss',
})
export class EmptyStateComponent {
  icon = input('◇');
  title = input.required<string>();
  description = input<string | null>(null);
  actionLabel = input<string | null>(null);
  compact = input(false);
  actionClicked = output<void>();
}
