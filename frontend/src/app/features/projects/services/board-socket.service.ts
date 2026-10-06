import { Injectable, inject } from '@angular/core';
import { IssueStatus } from '@flowdesk/shared';
import { Observable, Subject } from 'rxjs';
import { io, Socket } from 'socket.io-client';
import { TokenStorageService } from '../../../core/auth/token-storage.service';
import { environment } from '../../../../environments/environment';

export interface IssueStatusChangedEvent {
  issueId: number;
  status: IssueStatus;
  updatedBy: number;
}

@Injectable({ providedIn: 'root' })
export class BoardSocketService {
  private readonly tokenStorage = inject(TokenStorageService);
  private readonly statusChanges = new Subject<IssueStatusChangedEvent>();
  private readonly activeProjects = new Set<number>();
  private socket: Socket | null = null;

  readonly statusChanged$: Observable<IssueStatusChangedEvent> = this.statusChanges.asObservable();

  joinProject(projectId: number): void {
    this.activeProjects.add(projectId);
    this.connectIfNeeded();
  }

  leaveProject(projectId: number): void {
    this.activeProjects.delete(projectId);
    if (this.socket?.connected) {
      this.socket.emit('leaveProject', { projectId });
    }
    if (this.activeProjects.size === 0) this.socket?.disconnect();
  }

  private connectIfNeeded(): void {
    if (!this.tokenStorage.accessToken()) return;

    if (!this.socket) {
      const endpoint = environment.API_BASE_URL ? `${environment.API_BASE_URL}/board` : '/board';
      this.socket = io(endpoint, {
        autoConnect: false,
        path: '/api/socket.io',
        auth: (callback) => {
          const token = this.tokenStorage.accessToken();
          callback(token ? { token } : {});
        },
      });
      this.socket.on('connect', () => {
        for (const activeProjectId of this.activeProjects) {
          this.socket?.emit('joinProject', { projectId: activeProjectId });
        }
      });
      this.socket.on('issue:statusChanged', (event: IssueStatusChangedEvent) => {
        this.statusChanges.next(event);
      });
    }

    if (!this.socket.connected) this.socket.connect();
  }
}
