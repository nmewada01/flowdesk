jest.mock('@nestjs/sequelize', () => ({
  InjectConnection: () => () => undefined,
}));

import { HealthController } from './health.controller';

type QueryMock = ((sql: string) => Promise<unknown>) & {
  mockReset: () => unknown;
  mockImplementation: (
    implementation: (sql: string) => Promise<unknown>,
  ) => unknown;
};

describe('HealthController', () => {
  const sequelize = {
    query: jest.fn() as unknown as QueryMock,
  };

  let controller: HealthController;

  beforeEach(() => {
    sequelize.query.mockReset();
    controller = new HealthController(sequelize as never);
  });

  it('returns health without querying the database', () => {
    const health = controller.getHealth();

    expect(health.status).toBe('ok');
    expect(new Date(health.time).toISOString()).toBe(health.time);
    expect(sequelize.query).not.toHaveBeenCalled();
  });

  it('warms the database connection', async () => {
    sequelize.query.mockImplementation(() => Promise.resolve([[], []]));

    const health = await controller.warm();

    expect(health.status).toBe('ok');
    if (health.db !== 'ok') {
      throw new Error('Expected database warm-up to succeed');
    }
    expect(new Date(health.time).toISOString()).toBe(health.time);
    expect(sequelize.query).toHaveBeenCalledWith('SELECT 1');
  });

  it('returns a database error without throwing', async () => {
    sequelize.query.mockImplementation(() =>
      Promise.reject(new Error('database unavailable')),
    );

    await expect(controller.warm()).resolves.toEqual({
      status: 'ok',
      db: 'error',
    });
  });
});
