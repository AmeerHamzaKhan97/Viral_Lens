import { Request, Response, NextFunction } from 'express';
import { AppError } from '../types/errors';
import { logger } from '../utils/logger';

export function errorMiddleware(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  const isDev = process.env.NODE_ENV === 'development';

  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      error: { message: err.message, code: err.code },
    });
    return;
  }

  const message = err instanceof Error ? err.message : 'An unexpected error occurred';
  if (isDev) {
    logger.error('Unhandled error', err);
    res.status(500).json({
      error: { message, code: 'INTERNAL_ERROR' },
    });
  } else {
    logger.error(message);
    res.status(500).json({
      error: { message: 'An unexpected error occurred', code: 'INTERNAL_ERROR' },
    });
  }
}
