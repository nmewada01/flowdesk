import { Component, input } from '@angular/core';

@Component({
  selector: 'app-badge',
  standalone: true,
  template: '<ng-content />',
  styleUrl: './badge.component.scss',
  host: {
    '[attr.data-variant]': 'variant()',
  },
})
export class BadgeComponent {
  variant = input.required<string>();
}
