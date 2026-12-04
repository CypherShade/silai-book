// AppError [A]
//
// Throw an AppError anywhere in a service or Route Handler; withHandler()
// turns it into the standard JSON error response:
//
//   throw AppError.conflict('DAY_FULL', 'No capacity left on 2026-12-18');
//   -> 409 { "error": { "code": "DAY_FULL", "message": "...", "requestId": "..." } }

import 'server-only';

export class AppError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    /** Extra data for the client, e.g. per-field validation issues. Never secrets. */
    readonly details?: unknown,
    /** Extra response headers, e.g. Retry-After. */
    readonly headers?: Record<string, string>,
  ) {
    super(message);
    this.name = 'AppError';
  }

  static badRequest(message: string, details?: unknown, code = 'VALIDATION_ERROR') {
    return new AppError(400, code, message, details);
  }

  static unauthorized(message = 'Please log in', code = 'UNAUTHORIZED') {
    return new AppError(401, code, message);
  }

  static forbidden(message = 'You are not allowed to do this', code = 'FORBIDDEN') {
    return new AppError(403, code, message);
  }

  static notFound(message = 'Not found', code = 'NOT_FOUND') {
    return new AppError(404, code, message);
  }

  static conflict(code: string, message: string, details?: unknown) {
    return new AppError(409, code, message, details);
  }

  /** 422: the request is valid but breaks a business rule (e.g. an invalid status transition). */
  static unprocessable(code: string, message: string, details?: unknown) {
    return new AppError(422, code, message, details);
  }

  static tooManyRequests(retryAfterSec: number) {
    return new AppError(429, 'RATE_LIMITED', `Too many requests. Try again in ${retryAfterSec} seconds.`, undefined, {
      'Retry-After': String(retryAfterSec),
    });
  }

  static notImplemented(message = 'This endpoint is not built yet') {
    return new AppError(501, 'NOT_IMPLEMENTED', message);
  }
}
