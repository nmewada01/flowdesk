import { Component, input, output } from '@angular/core';

@Component({
  selector: 'app-button',
  standalone: true,
  templateUrl: './button.component.html',
  styleUrl: './button.component.scss',
})
export class ButtonComponent {
  type = input<'button' | 'submit' | 'reset'>('button');
  disabled = input(false);
  size = input<'block' | 'compact'>('block');
  variant = input<'form' | 'primary'>('form');

  clicked = output<void>();

  onClick(): void {
    this.clicked.emit();
  }
}
