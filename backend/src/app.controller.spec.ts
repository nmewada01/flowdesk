import { TaskStatus } from '@flowdesk/shared';
import { AppController } from './app.controller';
import { AppService } from './app.service';

describe('AppController', () => {
  it('delegates the health response to AppService', () => {
    const appService = { getHello: jest.fn().mockReturnValue(TaskStatus.TODO) };
    const controller = new AppController(appService);

    expect(controller.getHello()).toBe(TaskStatus.TODO);
    expect(appService.getHello).toHaveBeenCalledTimes(1);
  });
});

describe('AppService', () => {
  it('returns the initial task status', () => {
    expect(new AppService().getHello()).toBe(TaskStatus.TODO);
  });
});
