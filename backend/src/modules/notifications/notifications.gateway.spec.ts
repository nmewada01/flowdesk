jest.mock('@nestjs/jwt', () => ({
  JwtService: class JwtService {},
}));
jest.mock('@nestjs/config', () => ({
  ConfigService: class ConfigService {},
}));

import { JwtService } from '@nestjs/jwt';
import { NotificationsGateway } from './notifications.gateway';
import { NotificationRealtimeEvents } from './notification-realtime-events.service';
import { Subject } from 'rxjs';

type NotificationsNamespace = Parameters<NotificationsGateway['afterInit']>[0];
type GatewayMiddleware = Parameters<NotificationsNamespace['use']>[0];

describe('NotificationsGateway', () => {
  const jwtService = { verifyAsync: jest.fn() };
  const unreadCountChanges = new Subject<number>();
  const events = {
    unreadCountChanged$: unreadCountChanges.asObservable(),
  };
  const gateway = new NotificationsGateway(
    jwtService as unknown as JwtService,
    events as NotificationRealtimeEvents,
    { get: jest.fn().mockReturnValue('http://localhost:4200') } as never,
  );

  beforeEach(() => {
    jest.clearAllMocks();
  });

  function registerMiddleware(): GatewayMiddleware {
    let middleware: GatewayMiddleware | undefined;
    const namespace = {
      use: (registered: GatewayMiddleware) => {
        middleware = registered;
      },
    } as NotificationsNamespace;
    gateway.afterInit(namespace);
    if (!middleware)
      throw new Error('Notification middleware was not registered');
    return middleware;
  }

  it('rejects unauthenticated connections', () => {
    const next = jest.fn();
    registerMiddleware()({ handshake: { auth: {} }, data: {} } as never, next);

    expect(jwtService.verifyAsync).not.toHaveBeenCalled();
    expect(next).toHaveBeenCalledWith(new Error('Unauthorized'));
  });

  it('verifies the token and stores the authenticated user', async () => {
    jwtService.verifyAsync.mockResolvedValue({
      sub: 17,
      email: 'member@example.com',
      roles: ['member'],
    });
    const next = jest.fn();
    const client = {
      handshake: { auth: { token: 'valid-token' } },
      data: {},
    };

    registerMiddleware()(client as never, next);
    await new Promise((resolve) => setImmediate(resolve));

    expect(client.data).toEqual({
      user: {
        sub: 17,
        email: 'member@example.com',
        roles: ['member'],
      },
    });
    expect(next).toHaveBeenCalledWith();
  });

  it('joins authenticated sockets to their private user room', () => {
    const join = jest.fn();
    const client = {
      data: { user: { sub: 17 } },
      join,
    } as never;

    gateway.handleConnection(client);

    expect(join).toHaveBeenCalledWith('user:17');
  });

  it('publishes only a count-changed event to the recipient user room', () => {
    const emit = jest.fn();
    const server = { to: jest.fn(() => ({ emit })) };
    Object.defineProperty(gateway, 'server', { value: server });
    gateway.onModuleInit();

    unreadCountChanges.next(17);

    expect(server.to).toHaveBeenCalledWith('user:17');
    expect(emit).toHaveBeenCalledWith('notifications:unreadCountChanged');
    gateway.onModuleDestroy();
  });
});
