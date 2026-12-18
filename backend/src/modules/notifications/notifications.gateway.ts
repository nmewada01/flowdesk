import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import {
  OnGatewayConnection,
  OnGatewayInit,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { DefaultEventsMap, Namespace, Socket } from 'socket.io';
import { Subscription } from 'rxjs';
import { JwtPayload } from '../../common/interface/identity.interface';
import { NotificationRealtimeEvents } from './notification-realtime-events.service';
import {
  configureCorsOrigins,
  corsOrigin,
} from '../../common/config/cors-origin';

type NotificationSocketData = { user?: JwtPayload };
type NotificationSocket = Socket<
  DefaultEventsMap,
  DefaultEventsMap,
  DefaultEventsMap,
  NotificationSocketData
>;
type NotificationsNamespace = Namespace<
  DefaultEventsMap,
  DefaultEventsMap,
  DefaultEventsMap,
  NotificationSocketData
>;

@WebSocketGateway({
  namespace: '/notifications',
  path: '/api/socket.io',
  cors: { origin: corsOrigin, credentials: true },
})
export class NotificationsGateway
  implements
    OnGatewayInit<NotificationsNamespace>,
    OnGatewayConnection<NotificationSocket>,
    OnModuleInit,
    OnModuleDestroy
{
  @WebSocketServer()
  private readonly server!: NotificationsNamespace;

  private unreadCountSubscription?: Subscription;

  constructor(
    private readonly jwtService: JwtService,
    private readonly notificationEvents: NotificationRealtimeEvents,
    configService: ConfigService,
  ) {
    configureCorsOrigins(configService);
  }

  afterInit(server: NotificationsNamespace): void {
    server.use((client, next) => {
      const token: unknown = client.handshake.auth?.token;
      if (typeof token !== 'string' || !token) {
        next(new Error('Unauthorized'));
        return;
      }

      void this.jwtService
        .verifyAsync<JwtPayload>(token)
        .then((payload) => {
          if (
            typeof payload.sub !== 'number' ||
            typeof payload.email !== 'string' ||
            !Array.isArray(payload.roles)
          ) {
            next(new Error('Unauthorized'));
            return;
          }
          client.data.user = {
            sub: payload.sub,
            email: payload.email,
            roles: payload.roles,
          };
          next();
        })
        .catch(() => next(new Error('Unauthorized')));
    });
  }

  handleConnection(client: NotificationSocket): void {
    const userId = client.data.user?.sub;
    if (userId === undefined) {
      client.disconnect(true);
      return;
    }
    void client.join(this.userRoom(userId));
  }

  onModuleInit(): void {
    this.unreadCountSubscription =
      this.notificationEvents.unreadCountChanged$.subscribe((userId) => {
        this.server
          .to(this.userRoom(userId))
          .emit('notifications:unreadCountChanged');
      });
  }

  onModuleDestroy(): void {
    this.unreadCountSubscription?.unsubscribe();
  }

  private userRoom(userId: number): string {
    return `user:${userId}`;
  }
}
