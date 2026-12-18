import { validateEnvironment } from './env.validation';

describe('validateEnvironment', () => {
  const validConfig = {
    DB_SERVER: 'localhost',
    DB_PORT: '5432',
    DB_USERNAME: 'flowdesk_local',
    DB_PASSWORD: 'local-password',
    DB_NAME: 'flowdesk',
    JWT_SECRET: 'local-development-jwt-secret-change-me',
    GOOGLE_CLIENT_ID: 'dummy-google-client-id.apps.googleusercontent.com',
  };

  it('accepts the required local configuration', () => {
    expect(validateEnvironment(validConfig)).toMatchObject(validConfig);
  });

  it('rejects missing required configuration', () => {
    expect(() =>
      validateEnvironment({ ...validConfig, JWT_SECRET: undefined }),
    ).toThrow('Environment validation failed');
  });
});
