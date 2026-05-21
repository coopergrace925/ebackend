import { StatusCodes } from 'http-status-codes';

interface ErrorCode {
  code: number;
  message: string;
}

export const ErrorCodes: Record<string, ErrorCode> = {
  // Auth errors
  USER_EXISTS: { code: StatusCodes.CONFLICT, message: 'Account already exists' },
  INVALID_CREDENTIALS: { code: StatusCodes.UNAUTHORIZED, message: 'Invalid email or password' },
  TOKEN_MISSING: { code: StatusCodes.UNAUTHORIZED, message: 'Token was not provided' },
  INVALID_TOKEN: { code: StatusCodes.UNAUTHORIZED, message: 'Invalid token' },
  UNAUTHORIZED: { code: StatusCodes.UNAUTHORIZED, message: 'You are not authorized to access this route' },
  
  // Resource errors
  NOT_FOUND: { code: StatusCodes.NOT_FOUND, message: 'Resource not found' },
  ALREADY_EXISTS: { code: StatusCodes.CONFLICT, message: 'Resource already exists' },
  
  // Validation errors
  VALIDATION_ERROR: { code: StatusCodes.BAD_REQUEST, message: 'Validation error' },
  INVALID_INPUT: { code: StatusCodes.BAD_REQUEST, message: 'Invalid input' },
  
  // File upload errors
  INVALID_FILE_TYPE: { code: StatusCodes.BAD_REQUEST, message: 'Invalid file type' },
  FILE_TOO_LARGE: { code: StatusCodes.BAD_REQUEST, message: 'File size exceeds limit' },
  
  // Server errors
  INTERNAL_ERROR: { code: StatusCodes.INTERNAL_SERVER_ERROR, message: 'Internal server error' },
};
