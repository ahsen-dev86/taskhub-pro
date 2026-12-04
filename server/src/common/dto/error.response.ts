import { applyDecorators } from '@nestjs/common';
import { ApiResponse } from '@nestjs/swagger';

/** Documentation twin of ErrorBody (the exception filter's output). */
export class ErrorResponseDto {
  /** @example 403 */
  statusCode!: number;
  /** @example "Forbidden" */
  error!: string;
  /** @example "Your role can't use scope \"org\". Allowed: mine" */
  message!: string;
  /** Per-field messages, only for validation errors. */
  details?: string[];
  /** @example "/tasks?scope=org" */
  path!: string;
  timestamp!: string;
}

const DESCRIPTIONS: Record<number, string> = {
  400: 'Validation failed',
  401: 'Missing, invalid or expired token',
  403: 'Not allowed for your role',
  404: 'Not found (or outside your scope)',
  429: 'Too many requests',
};

/** @ApiErrors(400, 401) documents those error responses with the shared shape. */
export const ApiErrors = (...codes: number[]) =>
  applyDecorators(
    ...codes.map((status) =>
      ApiResponse({
        status,
        description: DESCRIPTIONS[status],
        type: ErrorResponseDto,
      }),
    ),
  );
