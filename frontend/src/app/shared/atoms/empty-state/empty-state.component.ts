import { Component, input, output } from '@angular/core';
import { AppIconName } from '../../icons/app-icons';
import { ButtonComponent } from '../button/button.component';
import { IconComponent } from '../icon/icon.component';

@Component({
  selector: 'app-empty-state',
  standalone: true,
  imports: [ButtonComponent, IconComponent],
  templateUrl: './empty-state.component.html',
  styleUrl: './empty-state.component.scss',
})
export class EmptyStateComponent {
  icon = input<AppIconName>('list');
  imageSrc = input<string | null>(null);
  imageAlt = input('');
  title = input.required<string>();
  description = input<string | null>(null);
  actionLabel = input<string | null>(null);
  compact = input(false);
  actionClicked = output<void>();
}
