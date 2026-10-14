jest.mock('./settings.service', () => ({
  SettingsService: class SettingsService {},
}));
jest.mock('../auth/guards/jwt-auth.guard', () => ({
  JwtAuthGuard: class JwtAuthGuard {},
}));
jest.mock('../auth/guards/permissions.guard', () => ({
  PermissionsGuard: class PermissionsGuard {},
}));

import { SettingsController } from './settings.controller';
import { SettingsService } from './settings.service';

describe('SettingsController', () => {
  it('forwards the setting category, patch, and actor ID', () => {
    const settingsService = { updateSettingForCategory: jest.fn() };
    const controller = new SettingsController(
      settingsService as unknown as SettingsService,
    );
    const dto = { emailEnabled: false };

    void controller.update('issue', dto, { sub: 31 } as never);

    expect(settingsService.updateSettingForCategory).toHaveBeenCalledWith(
      'issue',
      dto,
      31,
    );
  });
});
