import { Injectable } from '@nestjs/common';
import { Subject } from 'rxjs';
import {
  BoardIssueStatusChanged,
  BoardMemberRemoved,
} from './board-realtime.events';

@Injectable()
export class BoardRealtimeEvents {
  private readonly statusChanges = new Subject<BoardIssueStatusChanged>();
  private readonly memberRemovals = new Subject<BoardMemberRemoved>();
  readonly issueStatusChanged$ = this.statusChanges.asObservable();
  readonly memberRemoved$ = this.memberRemovals.asObservable();

  publishStatusChanged(event: BoardIssueStatusChanged): void {
    this.statusChanges.next(event);
  }

  publishMemberRemoved(event: BoardMemberRemoved): void {
    this.memberRemovals.next(event);
  }
}
