import { Component, input, output } from '@angular/core';
import { AppIconName } from '../../icons/app-icons';
import { IconComponent } from '../icon/icon.component';
import { LoadingSpinnerComponent } from '../loading-spinner/loading-spinner.component';

@Component({
  selector: 'app-button',
  standalone: true,
  imports: [IconComponent, LoadingSpinnerComponent],
  templateUrl: './button.component.html',
  styleUrl: './button.component.scss',
  host: { '[class.is-full-width]': 'fullWidth() || size() === "block"' },
})
export class ButtonComponent {
  type = input<'button' | 'submit' | 'reset'>('button');
  disabled = input(false);
  loading = input(false);
  label = input<string | null>(null);
  title = input<string | null>(null);
  ariaLabel = input.required<string>();
  icon = input<AppIconName | null>(null);
  iconPosition = input<'start' | 'end'>('start');
  iconOnly = input(false);
  fullWidth = input(false);
  size = input<'block' | 'compact' | 'sm' | 'md' | 'lg'>('block');
  variant = input<'form' | 'primary' | 'secondary' | 'ghost' | 'danger'>('form');

  clicked = output<void>();

  onClick(): void {
    if (!this.disabled() && !this.loading()) this.clicked.emit();
  }
}
