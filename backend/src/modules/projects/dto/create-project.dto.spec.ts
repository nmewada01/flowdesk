import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateProjectDto } from './create-project.dto';
import { UpdateProjectDto } from './update-project.dto';

describe('CreateProjectDto validation', () => {
  it('accepts a valid project and optional description', async () => {
    const dto = plainToInstance(CreateProjectDto, {
      name: 'FlowDesk Core',
      key: 'FD2',
      description: 'Core product work',
    });

    await expect(validate(dto)).resolves.toHaveLength(0);
  });

  it('rejects keys outside the 2-10 alphanumeric format', async () => {
    const dto = plainToInstance(CreateProjectDto, {
      name: 'FlowDesk',
      key: 'F D',
    });
    const errors = await validate(dto);

    expect(errors.map((error) => error.property)).toContain('key');
  });

  it('rejects names or descriptions beyond their configured limits', async () => {
    const errors = await validate(
      plainToInstance(CreateProjectDto, {
        name: 'n'.repeat(151),
        key: 'FD',
        description: 'd'.repeat(501),
      }),
    );

    expect(errors.map((error) => error.property)).toEqual(
      expect.arrayContaining(['name', 'description']),
    );
  });

  it('allows optional project updates but restricts status values', async () => {
    await expect(
      validate(plainToInstance(UpdateProjectDto, { status: 'on-hold' })),
    ).resolves.toHaveLength(0);
    const errors = await validate(
      plainToInstance(UpdateProjectDto, { status: 'archived' }),
    );
    expect(errors.map((error) => error.property)).toContain('status');
  });
});
