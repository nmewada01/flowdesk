import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';
import { AuthService } from '../../../../core/auth/auth.service';

@Component({
  selector: 'app-dashboard',
  imports: [CommonModule],
  template: `
    <div style="padding: 40px;">
      <h2>Dashboard</h2>
      <p *ngIf="authService.currentUser() as user">
        Signed in as {{ user.email }} ({{ user.roles.join(', ') }})
      </p>
      <button (click)="authService.logout()">Log out</button>
    </div>
  `,
})
export class DashboardComponent {
  constructor(public readonly authService: AuthService) {}
}
