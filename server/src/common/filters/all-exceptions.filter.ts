import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { Error as MongooseError, mongo } from 'mongoose';

/** The one error shape every endpoint returns. */
export interface ErrorBody {
  statusCode: number;
  error: string; // e.g. "Bad Request"
  message: string; // human readable, safe to show in the UI
  details?: string[]; // per-field validation messages
  path: string;
  timestamp: string;
}

/**
 * Turns every thrown error into ErrorBody, so the client can rely on one
 * format. Database errors are mapped to sensible HTTP codes; anything
 * unexpected becomes a generic 500 (the real error is only logged).
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('Exceptions');

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const req = ctx.getRequest<Request>();
    const res = ctx.getResponse<Response>();

    const { status, message, details } = this.resolve(exception);

    if (status >= 500) {
      this.logger.error(
        `${req.method} ${req.url} -> ${status}`,
        exception instanceof Error ? exception.stack : String(exception),
      );
    }

    const body: ErrorBody = {
      statusCode: status,
      error: HttpStatus[status]
        ? HttpStatus[status]
            .split('_')
            .map((w) => w[0] + w.slice(1).toLowerCase())
            .join(' ')
        : 'Error',
      message,
      ...(details && { details }),
      path: req.url,
      timestamp: new Date().toISOString(),
    };
    res.status(status).json(body);
  }

  private resolve(exception: unknown): {
    status: number;
    message: string;
    details?: string[];
  } {
    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const response = exception.getResponse();
      const raw =
        typeof response === 'string'
          ? response
          : (response as { message?: string | string[] }).message;

      // ValidationPipe sends an array of messages: keep them as details.
      if (Array.isArray(raw)) {
        return { status, message: 'Validation failed', details: raw };
      }
      return { status, message: raw ?? exception.message };
    }

    // Duplicate key (e.g. a unique email)
    if (
      exception instanceof mongo.MongoServerError &&
      exception.code === 11000
    ) {
      return {
        status: HttpStatus.CONFLICT,
        message: 'Resource already exists',
      };
    }

    // Schema validation or a bad ObjectId that slipped past the DTOs
    if (
      exception instanceof MongooseError.ValidationError ||
      exception instanceof MongooseError.CastError
    ) {
      return { status: HttpStatus.BAD_REQUEST, message: exception.message };
    }

    return {
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      message: 'Something went wrong',
    };
  }
}
