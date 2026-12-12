import { z } from 'zod';
import { ERROR_CODES } from '@/shared/lib/errors';
import { ApiHttpError, isProblemBody } from './problem';

export async function fetchJson<T>(
  url: string,
  schema: z.ZodType<T>,
  init?: RequestInit,
): Promise<T> {
  const isFormData = typeof FormData !== 'undefined' && init?.body instanceof FormData;
  const response = await fetch(url, {
    ...init,
    headers: {
      ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
      ...init?.headers,
    },
  });

  if (response.status === 204) {
    return schema.parse(undefined);
  }

  let body: unknown = null;
  try {
    body = await response.json();
  } catch {
    body = null;
  }

  if (!response.ok) {
    if (isProblemBody(body)) {
      throw new ApiHttpError(
        body.error.code,
        body.error.message,
        response.status,
        body.error.details,
      );
    }
    throw new ApiHttpError(
      ERROR_CODES.INTERNAL_ERROR,
      `HTTP ${response.status}`,
      response.status,
    );
  }

  return schema.parse(body);
}
