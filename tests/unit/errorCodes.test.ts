import { ErrorCodes } from '../../src/utils/errorCodes.js';
import { StatusCodes } from 'http-status-codes';

describe('ErrorCodes', () => {
  it('should have correct status codes', () => {
    expect(ErrorCodes.USER_EXISTS.code).toBe(StatusCodes.CONFLICT);
    expect(ErrorCodes.INVALID_CREDENTIALS.code).toBe(StatusCodes.UNAUTHORIZED);
    expect(ErrorCodes.NOT_FOUND.code).toBe(StatusCodes.NOT_FOUND);
  });

  it('should have error messages', () => {
    expect(ErrorCodes.USER_EXISTS.message).toBeDefined();
    expect(ErrorCodes.INVALID_CREDENTIALS.message).toBeDefined();
    expect(ErrorCodes.NOT_FOUND.message).toBeDefined();
  });

  it('should have all required error codes', () => {
    const requiredCodes: string[] = [
      'USER_EXISTS',
      'INVALID_CREDENTIALS',
      'TOKEN_MISSING',
      'INVALID_TOKEN',
      'NOT_FOUND',
      'VALIDATION_ERROR',
      'INVALID_FILE_TYPE',
    ];

    requiredCodes.forEach((code) => {
      expect(ErrorCodes[code]).toBeDefined();
      expect(ErrorCodes[code].code).toBeDefined();
      expect(ErrorCodes[code].message).toBeDefined();
    });
  });
});
