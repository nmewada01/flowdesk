jest.mock('./notifications.service', () => ({
  NotificationsService: class NotificationsService {},
}));
jest.mock('../auth/guards/jwt-auth.guard', () => ({
  JwtAuthGuard: class JwtAuthGuard {},
}));

import { MyNotificationsController } from './my-notifications.controller';
import { NotificationsService } from './notifications.service';

describe('MyNotificationsController', () => {
  it('scopes reads and read mutations to the authenticated user', async () => {
    const notificationsService = {
      findRecentForUser: jest.fn(),
      getUnreadCount: jest.fn(),
      markAsRead: jest.fn(),
      markAllAsRead: jest.fn(),
    };
    const controller = new MyNotificationsController(
      notificationsService as unknown as NotificationsService,
    );
    const user = { sub: 7 } as never;

    void controller.findMine(user);
    void controller.getUnreadCount(user);
    await controller.markAsRead(9, user);
    await controller.markAllAsRead(user);

    expect(notificationsService.findRecentForUser).toHaveBeenCalledWith(7);
    expect(notificationsService.getUnreadCount).toHaveBeenCalledWith(7);
    expect(notificationsService.markAsRead).toHaveBeenCalledWith(9, 7);
    expect(notificationsService.markAllAsRead).toHaveBeenCalledWith(7);
  });
});
