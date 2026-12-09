import type { NextFunction, Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import { ZodError } from 'zod';
import type { ApiErrorResponse } from '@referralbridge/shared';
import { AppError } from '../utils/errors.js';

export function notFoundHandler(req: Request, res: Response): void {
  const payload: ApiErrorResponse = {
    error: {
      code: 'ROUTE_NOT_FOUND',
      message: `Route ${req.method} ${req.originalUrl} was not found.`,
    },
  };
  res.status(404).json(payload);
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (err instanceof AppError) {
    const payload: ApiErrorResponse = {
      error: {
        code: err.code,
        message: err.message,
        ...(err.details ? { details: err.details } : {}),
      },
    };
    res.status(err.statusCode).json(payload);
    return;
  }

  if (err instanceof ZodError) {
    const details = err.issues.map((issue) => ({
      field: issue.path.join('.') || undefined,
      message: issue.message,
    }));

    const payload: ApiErrorResponse = {
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Request validation failed. Check the highlighted fields.',
        details,
      },
    };
    res.status(400).json(payload);
    return;
  }

  if (err instanceof SyntaxError && 'body' in err) {
    const payload: ApiErrorResponse = {
      error: {
        code: 'INVALID_JSON',
        message: 'Request body contains malformed JSON.',
      },
    };
    res.status(400).json(payload);
    return;
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      const payload: ApiErrorResponse = {
        error: {
          code: 'CONFLICT',
          message: 'A record with that unique identifier already exists.',
        },
      };
      res.status(409).json(payload);
      return;
    }

    if (err.code === 'P2021' || err.code === 'P2022') {
      const payload: ApiErrorResponse = {
        error: {
          code: 'DATABASE_SCHEMA_MISSING',
          message:
            'Database schema is not initialized. Run Prisma migrations against your Neon database.',
        },
      };
      res.status(503).json(payload);
      return;
    }
  }

  if (
    err instanceof Prisma.PrismaClientInitializationError ||
    err instanceof Prisma.PrismaClientRustPanicError
  ) {
    const payload: ApiErrorResponse = {
      error: {
        code: 'DATABASE_UNAVAILABLE',
        message: 'Database connection could not be established.',
      },
    };
    res.status(503).json(payload);
    return;
  }

  console.error('Unhandled API error:', err);
  const payload: ApiErrorResponse = {
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: 'An unexpected server error occurred.',
    },
  };
  res.status(500).json(payload);
}
