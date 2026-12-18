// JWTs are verified at handshake time because a socket is an authenticated connection, unlike per-request HTTP authentication.
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayInit,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
  WsException,
} from '@nestjs/websockets';
import { DefaultEventsMap, Namespace, Socket } from 'socket.io';
import { Subscription } from 'rxjs';
import { JwtPayload } from '../../common/interface/identity.interface';
import { ProjectsService } from '../projects/projects.service';
import type {
  BoardIssueStatusChanged,
  BoardMemberRemoved,
} from './board-realtime.events';
import { BoardRealtimeEvents } from './board-realtime-events.service';
import type {
  BoardSocketData,
  ProjectRoomPayload,
} from './interface/board-gateway.interface';
import {
  configureCorsOrigins,
  corsOrigin,
} from '../../common/config/cors-origin';

type BoardSocket = Socket<
  DefaultEventsMap,
  DefaultEventsMap,
  DefaultEventsMap,
  BoardSocketData
>;
type BoardNamespace = Namespace<
  DefaultEventsMap,
  DefaultEventsMap,
  DefaultEventsMap,
  BoardSocketData
>;

@WebSocketGateway({
  namespace: '/board',
  path: '/api/socket.io',
  cors: { origin: corsOrigin, credentials: true },
})
export class BoardGateway
  implements OnGatewayInit<BoardNamespace>, OnModuleInit, OnModuleDestroy
{
  @WebSocketServer()
  private readonly server!: BoardNamespace;
  private statusChangeSubscription?: Subscription;
  private memberRemovedSubscription?: Subscription;

  constructor(
    private readonly jwtService: JwtService,
    private readonly projectsService: ProjectsService,
    private readonly boardRealtimeEvents: BoardRealtimeEvents,
    configService: ConfigService,
  ) {
    configureCorsOrigins(configService);
  }

  afterInit(server: BoardNamespace): void {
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
          } satisfies JwtPayload;
          next();
        })
        .catch(() => next(new Error('Unauthorized')));
    });
  }

  onModuleInit(): void {
    this.statusChangeSubscription =
      this.boardRealtimeEvents.issueStatusChanged$.subscribe((event) =>
        this.broadcastIssueStatusChanged(event),
      );
    this.memberRemovedSubscription =
      this.boardRealtimeEvents.memberRemoved$.subscribe((event) => {
        void this.removeMemberSocketsFromProject(event);
      });
  }

  onModuleDestroy(): void {
    this.statusChangeSubscription?.unsubscribe();
    this.memberRemovedSubscription?.unsubscribe();
  }

  @SubscribeMessage('joinProject')
  async joinProject(
    @ConnectedSocket() client: BoardSocket,
    @MessageBody() payload: ProjectRoomPayload,
  ): Promise<void> {
    const user = this.authenticatedUser(client);
    const projectId = this.readProjectId(payload?.projectId);
    try {
      await this.projectsService.assertMembership(projectId, user.sub);
    } catch {
      throw new WsException('You are not a member of this project');
    }
    await client.join(this.projectRoom(projectId));
  }

  @SubscribeMessage('leaveProject')
  async leaveProject(
    @ConnectedSocket() client: BoardSocket,
    @MessageBody() payload: ProjectRoomPayload,
  ): Promise<void> {
    this.authenticatedUser(client);
    await client.leave(
      this.projectRoom(this.readProjectId(payload?.projectId)),
    );
  }

  broadcastIssueStatusChanged(event: BoardIssueStatusChanged): void {
    const { projectId, ...payload } = event;
    this.server
      .to(this.projectRoom(projectId))
      .emit('issue:statusChanged', payload);
  }

  async removeMemberSocketsFromProject(
    event: BoardMemberRemoved,
  ): Promise<void> {
    const sockets = await this.server
      .in(this.projectRoom(event.projectId))
      .fetchSockets();
    sockets.forEach((socket) => {
      if (socket.data.user?.sub === event.userId) {
        socket.leave(this.projectRoom(event.projectId));
      }
    });
  }

  private authenticatedUser(client: BoardSocket): JwtPayload {
    const user = client.data.user;
    if (!user) throw new WsException('Unauthorized');
    return user;
  }

  private readProjectId(value: unknown): number {
    const projectId = Number(value);
    if (!Number.isSafeInteger(projectId) || projectId < 1) {
      throw new WsException('Invalid projectId');
    }
    return projectId;
  }

  private projectRoom(projectId: number): string {
    return `project:${projectId}`;
  }
}
