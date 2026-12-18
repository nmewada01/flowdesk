jest.mock('@nestjs/jwt', () => ({
  JwtService: class JwtService {},
}));
jest.mock('../projects/projects.service', () => ({
  ProjectsService: class ProjectsService {},
}));
jest.mock('@nestjs/config', () => ({
  ConfigService: class ConfigService {},
}));

import { WsException } from '@nestjs/websockets';
import { JwtService } from '@nestjs/jwt';
import { ProjectsService } from '../projects/projects.service';
import { BoardGateway } from './board.gateway';
import type { BoardIssueStatusChanged } from './board-realtime.events';
import type { BoardSocketData } from './interface/board-gateway.interface';
import { Subject } from 'rxjs';

type BoardNamespace = Parameters<BoardGateway['afterInit']>[0];
type BoardMiddleware = Parameters<BoardNamespace['use']>[0];

describe('BoardGateway', () => {
  const jwtService = { verifyAsync: jest.fn() };
  const projectsService = { assertMembership: jest.fn() };
  const issueStatusChanged = new Subject<BoardIssueStatusChanged>();
  const memberRemoved = new Subject<{ projectId: number; userId: number }>();
  const gateway = new BoardGateway(
    jwtService as unknown as JwtService,
    projectsService as unknown as ProjectsService,
    {
      issueStatusChanged$: issueStatusChanged.asObservable(),
      memberRemoved$: memberRemoved.asObservable(),
    } as never,
    { get: jest.fn().mockReturnValue('http://localhost:4200') } as never,
  );

  beforeEach(() => {
    jest.clearAllMocks();
  });

  function registerMiddleware(): BoardMiddleware {
    let middleware: BoardMiddleware | undefined;
    const namespace = {
      use: (registeredMiddleware: BoardMiddleware) => {
        middleware = registeredMiddleware;
      },
    } as BoardNamespace;
    gateway.afterInit(namespace);
    if (!middleware) throw new Error('Board middleware was not registered');
    return middleware;
  }

  it('rejects a connection when handshake token verification fails', async () => {
    jwtService.verifyAsync.mockRejectedValue(new Error('Invalid token'));
    const next = jest.fn((error?: Error): void => {
      if (error) return;
    });
    const client = {
      handshake: { auth: { token: 'invalid-token' } },
      data: {},
    };

    registerMiddleware()(client as never, next);
    await new Promise((resolve) => setImmediate(resolve));

    expect(jwtService.verifyAsync).toHaveBeenCalledWith('invalid-token');
    expect(next).toHaveBeenCalledWith(new Error('Unauthorized'));
    expect(client.data).not.toHaveProperty('user');
  });

  it('rejects a connection when the handshake token is missing', () => {
    const next = jest.fn((error?: Error): void => {
      if (error) return;
    });
    const client = { handshake: { auth: {} }, data: {} };

    registerMiddleware()(client as never, next);

    expect(jwtService.verifyAsync).not.toHaveBeenCalled();
    expect(next).toHaveBeenCalledWith(new Error('Unauthorized'));
  });

  it('sets the authenticated user before accepting a valid connection', async () => {
    jwtService.verifyAsync.mockResolvedValue({
      sub: 7,
      email: 'member@example.com',
      roles: ['member'],
    });
    const next = jest.fn((error?: Error): void => {
      if (error) return;
    });
    const client: {
      handshake: { auth: { token: string } };
      data: BoardSocketData;
    } = { handshake: { auth: { token: 'valid-token' } }, data: {} };

    registerMiddleware()(client as never, next);
    await new Promise((resolve) => setImmediate(resolve));

    expect(client.data.user).toEqual({
      sub: 7,
      email: 'member@example.com',
      roles: ['member'],
    });
    expect(next).toHaveBeenCalledWith();
  });

  it('rejects a project room join when membership is not confirmed', async () => {
    projectsService.assertMembership.mockRejectedValue(
      new Error('Not a member'),
    );
    const join = jest.fn();
    const client = {
      data: { user: { sub: 7, email: 'member@example.com', roles: [] } },
      join,
    } as unknown as Parameters<BoardGateway['joinProject']>[0];

    await expect(
      gateway.joinProject(client, { projectId: 42 }),
    ).rejects.toBeInstanceOf(WsException);

    expect(projectsService.assertMembership).toHaveBeenCalledWith(42, 7);
    expect(join).not.toHaveBeenCalled();
  });

  it('joins authorized users to the project room', async () => {
    projectsService.assertMembership.mockResolvedValue(undefined);
    const join = jest.fn();
    const client = {
      data: { user: { sub: 7, email: 'member@example.com', roles: [] } },
      join,
    } as unknown as Parameters<BoardGateway['joinProject']>[0];

    await gateway.joinProject(client, { projectId: 42 });

    expect(join).toHaveBeenCalledWith('project:42');
  });

  it('broadcasts the status payload without internal room metadata', () => {
    const emit = jest.fn();
    const server = { to: jest.fn(() => ({ emit })) };
    Object.defineProperty(gateway, 'server', { value: server });
    const event: BoardIssueStatusChanged = {
      projectId: 42,
      issueId: 13,
      status: 'in-progress',
      updatedBy: 7,
    };

    gateway.broadcastIssueStatusChanged(event);

    expect(server.to).toHaveBeenCalledWith('project:42');
    expect(emit).toHaveBeenCalledWith('issue:statusChanged', {
      issueId: 13,
      status: 'in-progress',
      updatedBy: 7,
    });
  });

  it('removes all sockets for a removed member from the project room', async () => {
    const leave = jest.fn();
    const fetchSockets = jest.fn().mockResolvedValue([
      { data: { user: { sub: 7 } }, leave },
      { data: { user: { sub: 8 } }, leave: jest.fn() },
    ]);
    const inRoom = { fetchSockets };
    const server = { in: jest.fn(() => inRoom) };
    Object.defineProperty(gateway, 'server', { value: server });

    await gateway.removeMemberSocketsFromProject({ projectId: 42, userId: 7 });

    expect(server.in).toHaveBeenCalledWith('project:42');
    expect(leave).toHaveBeenCalledWith('project:42');
  });
});
