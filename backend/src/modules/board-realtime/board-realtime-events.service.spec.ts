import { BoardRealtimeEvents } from './board-realtime-events.service';

describe('BoardRealtimeEvents', () => {
  it('publishes issue status changes to current subscribers', () => {
    const events = new BoardRealtimeEvents();
    const received: unknown[] = [];
    const subscription = events.issueStatusChanged$.subscribe((event) =>
      received.push(event),
    );
    const change = {
      projectId: 3,
      issueId: 8,
      status: 'done' as const,
      updatedBy: 5,
    };

    events.publishStatusChanged(change);

    expect(received).toEqual([change]);
    subscription.unsubscribe();
  });

  it('publishes member removals independently from status events', () => {
    const events = new BoardRealtimeEvents();
    const received: unknown[] = [];
    const subscription = events.memberRemoved$.subscribe((event) =>
      received.push(event),
    );
    const removal = { projectId: 3, userId: 5 };

    events.publishMemberRemoved(removal);

    expect(received).toEqual([removal]);
    subscription.unsubscribe();
  });
});
