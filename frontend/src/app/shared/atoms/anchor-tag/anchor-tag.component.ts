import { Component, input } from '@angular/core';
import { RouterModule } from '@angular/router';

@Component({
  selector: 'app-anchor',
  standalone: true,
  imports: [RouterModule],
  templateUrl: './anchor-tag.component.html',
  styleUrl: './anchor-tag.component.scss',
  host: { '[class.is-icon-only]': 'iconOnly()' },
})
export class AnchorTagComponent {
  routerLink = input<string | (string | number)[] | null>(null);
  routerLinkActive = input('');
  href = input<string | null>(null);
  target = input<string | null>(null);
  rel = input<string | null>(null);
  title = input<string | null>(null);
  ariaLabel = input<string | null>(null);
  iconOnly = input(false);
}
