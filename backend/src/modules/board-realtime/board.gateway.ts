// JWTs are verified at handshake time because a socket is an authenticated connection, unlike per-request HTTP authentication.
import { JwtService } from '@nestjs/jwt';
import { OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
  WsException,
} from '@nestjs/websockets';
import { DefaultEventsMap, Server, Socket } from 'socket.io';
import { Subscription } from 'rxjs';
import { JwtPayload } from '../../common/interface/identity.interface';
import { ProjectsService } from '../projects/projects.service';
import type { BoardIssueStatusChanged } from './board-realtime.events';
import { BoardRealtimeEvents } from './board-realtime-events.service';

interface BoardSocketData {
  user?: JwtPayload;
}

type BoardSocket = Socket<
  DefaultEventsMap,
  DefaultEventsMap,
  DefaultEventsMap,
  BoardSocketData
>;

const allowedOrigins = (process.env.CORS_ORIGINS ?? 'http://localhost:4200')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

@WebSocketGateway({
  namespace: '/board',
  path: '/api/socket.io',
  cors: { origin: allowedOrigins, credentials: true },
})
export class BoardGateway
  implements OnGatewayConnection, OnModuleInit, OnModuleDestroy
{
  @WebSocketServer()
  private readonly server!: Server;
  private statusChangeSubscription?: Subscription;

  constructor(
    private readonly jwtService: JwtService,
    private readonly projectsService: ProjectsService,
    private readonly boardRealtimeEvents: BoardRealtimeEvents,
  ) {}

  onModuleInit(): void {
    this.statusChangeSubscription =
      this.boardRealtimeEvents.issueStatusChanged$.subscribe((event) =>
        this.broadcastIssueStatusChanged(event),
      );
  }

  onModuleDestroy(): void {
    this.statusChangeSubscription?.unsubscribe();
  }

  async handleConnection(client: BoardSocket): Promise<void> {
    const token: unknown = client.handshake.auth?.token;
    if (typeof token !== 'string' || !token) {
      client.disconnect(true);
      return;
    }

    try {
      const payload = await this.jwtService.verifyAsync<JwtPayload>(token);
      if (
        typeof payload.sub !== 'number' ||
        typeof payload.email !== 'string' ||
        !Array.isArray(payload.roles)
      ) {
        client.disconnect(true);
        return;
      }
      client.data.user = {
        sub: payload.sub,
        email: payload.email,
        roles: payload.roles,
      } satisfies JwtPayload;
    } catch {
      client.disconnect(true);
    }
  }

  @SubscribeMessage('joinProject')
  async joinProject(
    @ConnectedSocket() client: BoardSocket,
    @MessageBody() payload: { projectId?: unknown },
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
    @MessageBody() payload: { projectId?: unknown },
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
