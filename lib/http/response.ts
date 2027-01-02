import { NextResponse } from 'next/server';
import { ZodError } from 'zod';

export const ERROR_STATUS = {
  VALIDATION_ERROR: 400,
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  GATE_OUT_OF_ORDER: 409,
  APPROVAL_NOT_PENDING: 409,
  SNAPSHOT_MISMATCH: 409,
  GATE_NOT_APPROVED: 409,
  PLAN_NOT_EXECUTABLE: 409,
  INSUFFICIENT_STOCK: 409,
  SCENARIO_NOT_APPLICABLE: 409,
  INTERNAL_ERROR: 500,
} as const;

export type ErrorCode = keyof typeof ERROR_STATUS;

export class AppError extends Error {
  readonly code: ErrorCode;
  readonly status: number;
  readonly details?: unknown;

  constructor(code: ErrorCode, message: string, details?: unknown, status?: number) {
    super(message);
    this.name = 'AppError';
    this.code = code;
    this.status = status ?? ERROR_STATUS[code];
    this.details = details;
  }
}

export function jsonOk<T>(data: T, init?: ResponseInit): NextResponse {
  return NextResponse.json({ data }, init);
}

export function jsonError(
  code: ErrorCode,
  message: string,
  details?: unknown,
  status?: number,
  init?: ResponseInit,
): NextResponse {
  const body: { error: { code: ErrorCode; message: string; details?: unknown } } = {
    error: { code, message },
  };
  if (details !== undefined) body.error.details = details;
  return NextResponse.json(body, { ...init, status: status ?? ERROR_STATUS[code] });
}

export function handleRouteError(error: unknown): NextResponse {
  if (error instanceof AppError) {
    return jsonError(error.code, error.message, error.details, error.status);
  }
  if (error instanceof ZodError) {
    return jsonError(
      'VALIDATION_ERROR',
      'Input tidak valid.',
      error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      })),
    );
  }
  if (error instanceof SyntaxError) {
    return jsonError('VALIDATION_ERROR', 'Body JSON tidak valid.');
  }
  console.error('[api] unhandled error:', error);
  return jsonError('INTERNAL_ERROR', 'Terjadi kesalahan internal server.');
}
