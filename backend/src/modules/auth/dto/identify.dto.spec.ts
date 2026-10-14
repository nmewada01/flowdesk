import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  ForgotPasswordDto,
  RegisterDto,
  ResetPasswordDto,
} from './identify.dto';
import { RefreshTokenDto } from './refresh-token.dto';

describe('authentication DTO validation', () => {
  it('accepts a valid registration and rejects malformed identity fields', async () => {
    const valid = plainToInstance(RegisterDto, {
      email: 'jane@example.com',
      password: 'strong-pass-123',
      name: 'Jane Doe',
      username: 'jane_doe',
    });
    await expect(validate(valid)).resolves.toHaveLength(0);

    const invalid = plainToInstance(RegisterDto, {
      email: 'not-an-email',
      password: 'short',
      name: '',
      username: 'bad-name',
    });
    const errors = await validate(invalid);

    expect(errors.map((error) => error.property)).toEqual(
      expect.arrayContaining(['email', 'password', 'name', 'username']),
    );
  });

  it('requires an email for password recovery', async () => {
    const errors = await validate(
      plainToInstance(ForgotPasswordDto, { email: 'invalid' }),
    );

    expect(errors.map((error) => error.property)).toContain('email');
  });

  it('requires a non-empty reset token and a sufficiently long password', async () => {
    const errors = await validate(
      plainToInstance(ResetPasswordDto, { token: '', password: 'short' }),
    );

    expect(errors.map((error) => error.property)).toEqual(
      expect.arrayContaining(['token', 'password']),
    );
  });

  it('requires a non-empty string refresh token', async () => {
    const errors = await validate(
      plainToInstance(RefreshTokenDto, { refreshToken: '' }),
    );

    expect(errors.map((error) => error.property)).toContain('refreshToken');
  });
});
