import { Component, input } from '@angular/core';
import { APP_ICONS, AppIconName } from '../../icons/app-icons';

@Component({
  selector: 'app-icon',
  standalone: true,
  templateUrl: './icon.component.html',
  styleUrl: './icon.component.scss',
})
export class IconComponent {
  readonly APP_ICONS = APP_ICONS;
  name = input.required<AppIconName>();
  size = input<number | null>(null);
}
