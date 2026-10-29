import { ErrorHandler } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Socket, io } from 'socket.io-client';
import { vi } from 'vitest';
import { AuthService } from '../auth/auth.service';
import { TokenStorageService } from '../auth/token-storage.service';
import { NotificationsApiService } from '../../features/notifications/services/notification-api.service';
import { NotificationsStateService } from './notifications-state.service';

vi.mock('socket.io-client', () => ({ io: vi.fn() }));

describe('NotificationsStateService realtime count', () => {
  const notificationsApi = {
    getUnreadCount: vi.fn(),
    markAsRead: vi.fn(),
    markAllAsRead: vi.fn(),
  };
  const tokenStorage = { accessToken: vi.fn() };
  const authService = { refreshAccessToken: vi.fn() };
  const listeners = new Map<string, (...args: unknown[]) => void>();
  const socket = {
    on: vi.fn((event: string, callback: (...args: unknown[]) => void) => {
      listeners.set(event, callback);
      return socket;
    }),
    connect: vi.fn(),
    disconnect: vi.fn(),
  };
  let state: NotificationsStateService;

  beforeEach(() => {
    vi.clearAllMocks();
    listeners.clear();
    notificationsApi.getUnreadCount.mockResolvedValue(3);
    tokenStorage.accessToken.mockReturnValue('access-token');
    authService.refreshAccessToken.mockResolvedValue('new-access-token');
    vi.mocked(io).mockReturnValue(socket as unknown as Socket);
    TestBed.configureTestingModule({
      providers: [
        { provide: NotificationsApiService, useValue: notificationsApi },
        { provide: TokenStorageService, useValue: tokenStorage },
        { provide: AuthService, useValue: authService },
        {
          provide: ErrorHandler,
          useValue: { handleError: vi.fn() },
        },
      ],
    });
    state = TestBed.inject(NotificationsStateService);
  });

  it('connects to the authenticated notification namespace and refreshes only the count', async () => {
    state.startRealtimeUpdates();
    await Promise.resolve();

    expect(io).toHaveBeenCalledWith(
      expect.stringMatching(/\/notifications$/),
      expect.objectContaining({
        path: '/api/socket.io',
        autoConnect: false,
        auth: expect.any(Function),
      }),
    );
    expect(socket.connect).toHaveBeenCalledTimes(1);
    expect(state.unreadCount()).toBe(3);

    listeners.get('notifications:unreadCountChanged')?.();
    await new Promise((resolve) => setTimeout(resolve, 120));
    await Promise.resolve();

    expect(notificationsApi.getUnreadCount).toHaveBeenCalledTimes(2);
    expect(notificationsApi).not.toHaveProperty('findMine');
    state.stopRealtimeUpdates();
    expect(socket.disconnect).toHaveBeenCalledTimes(1);
  });

  it('refreshes the unread count after the socket reconnects', async () => {
    state.startRealtimeUpdates();
    await Promise.resolve();
    listeners.get('connect')?.();
    await Promise.resolve();

    expect(notificationsApi.getUnreadCount).toHaveBeenCalledTimes(2);
  });
});
