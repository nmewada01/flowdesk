import { Component, input, output } from '@angular/core';
import { ButtonComponent } from '../button/button.component';

@Component({
  selector: 'app-right-drawer',
  imports: [ButtonComponent],
  templateUrl: './right-drawer.component.html',
  styleUrl: './right-drawer.component.scss',
  host: { '(document:keydown.escape)': 'onEscapePressed()' },
})
export class RightDrawerComponent {
  isOpen = input(false);
  headerTitle = input('Details');
  actionLabel = input('Save');
  actionLoadingLabel = input('Saving…');
  cancelLabel = input('Cancel');
  isActionLoading = input(false);
  isActionDisabled = input(false);
  showAction = input(true);

  closed = output<void>();
  actionClicked = output<void>();

  onEscapePressed(): void {
    if (this.isOpen()) {
      this.closed.emit();
    }
  }
}
