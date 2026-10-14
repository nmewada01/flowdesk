import { BadRequestException, HttpStatus, Logger } from '@nestjs/common';
import { AllExceptionsFilter } from './all-exceptions.filter';

describe('AllExceptionsFilter', () => {
  let filter: AllExceptionsFilter;
  let response: { status: jest.Mock; json: jest.Mock };
  let loggerError: jest.SpyInstance;

  function makeHost() {
    response = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
    };
    return {
      switchToHttp: () => ({ getResponse: () => response }),
    } as never;
  }

  beforeEach(() => {
    filter = new AllExceptionsFilter();
    loggerError = jest.spyOn(Logger.prototype, 'error').mockImplementation();
  });

  afterEach(() => loggerError.mockRestore());

  it('normalizes an HTTP validation error and joins multiple messages', () => {
    filter.catch(
      new BadRequestException({
        message: ['email is invalid', 'name is required'],
      }),
      makeHost(),
    );

    expect(response.status).toHaveBeenCalledWith(HttpStatus.BAD_REQUEST);
    expect(response.json).toHaveBeenCalledWith({
      status: HttpStatus.BAD_REQUEST,
      success: false,
      data: [],
      error: 'BadRequestException',
      message: 'email is invalid, name is required',
    });
    expect(loggerError).not.toHaveBeenCalled();
  });

  it('hides unexpected exception details and records the failure', () => {
    const error = new Error('database password leaked');
    filter.catch(error, makeHost());

    expect(response.status).toHaveBeenCalledWith(
      HttpStatus.INTERNAL_SERVER_ERROR,
    );
    expect(response.json).toHaveBeenCalledWith({
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      success: false,
      data: [],
      error: 'InternalServerError',
      message: 'Internal server error',
    });
    expect(loggerError).toHaveBeenCalledWith(
      'Unhandled exception',
      error.stack,
    );
  });

  it('supports string HTTP responses', () => {
    filter.catch(new BadRequestException('Invalid input'), makeHost());

    expect(response.json).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'Invalid input' }),
    );
  });
});
