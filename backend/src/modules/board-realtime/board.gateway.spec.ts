jest.mock('@nestjs/jwt', () => ({
  JwtService: class JwtService {},
}));
jest.mock('../projects/projects.service', () => ({
  ProjectsService: class ProjectsService {},
}));

import { WsException } from '@nestjs/websockets';
import { JwtService } from '@nestjs/jwt';
import { ProjectsService } from '../projects/projects.service';
import { BoardGateway } from './board.gateway';
import type { BoardIssueStatusChanged } from './board-realtime.events';

describe('BoardGateway', () => {
  const jwtService = { verifyAsync: jest.fn() };
  const projectsService = { assertMembership: jest.fn() };
  const gateway = new BoardGateway(
    jwtService as unknown as JwtService,
    projectsService as unknown as ProjectsService,
  );

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('disconnects when handshake token verification fails', async () => {
    jwtService.verifyAsync.mockRejectedValue(new Error('Invalid token'));
    const disconnect = jest.fn();
    const client = {
      handshake: { auth: { token: 'invalid-token' } },
      data: {},
      disconnect,
    } as unknown as Parameters<BoardGateway['handleConnection']>[0];

    await gateway.handleConnection(client);

    expect(jwtService.verifyAsync).toHaveBeenCalledWith('invalid-token');
    expect(disconnect).toHaveBeenCalledWith(true);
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
});
