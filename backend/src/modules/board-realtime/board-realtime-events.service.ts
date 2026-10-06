import { Injectable } from '@nestjs/common';
import { Subject } from 'rxjs';
import { BoardIssueStatusChanged } from './board-realtime.events';

@Injectable()
export class BoardRealtimeEvents {
  private readonly statusChanges = new Subject<BoardIssueStatusChanged>();
  readonly issueStatusChanged$ = this.statusChanges.asObservable();

  publishStatusChanged(event: BoardIssueStatusChanged): void {
    this.statusChanges.next(event);
  }
}
