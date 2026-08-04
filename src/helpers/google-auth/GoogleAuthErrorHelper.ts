/**
 * @fileoverview GoogleAuthErrorHelper – shared error-mapping utility for Google Auth.
 *
 * This helper is consumed by service modules. It is stateless, performs no
 * network requests, and holds no mutable state.
 */

import { GoogleAuthError } from '../../errors/google-auth';

/**
 * Maps an unknown error from `googleapis` / `google-auth-library` to a typed
 * `GoogleAuthError`.
 *
 * Mapping rules (applied in order):
 *  1. Already a `GoogleAuthError`           → returned as-is
 *  2. Error with no response / fetch failed → `NETWORK_ERROR`
 *  3. Anything else                         → `API_ERROR`
 *
 * @param error - The raw error thrown by the OAuth client.
 * @returns A `GoogleAuthError` with the appropriate standardized code.
 */
export function mapApiErrorToGoogleAuthError(error: unknown): GoogleAuthError {
  if (error instanceof GoogleAuthError) {
    return error;
  }

  const maybeHttpError = error as {
    response?: unknown;
    code?: string;
    message?: string;
  };

  // Node/network-style failures often set `code` to ECONNREFUSED / ENOTFOUND / ETIMEDOUT.
  const networkCodes = new Set([
    'ECONNREFUSED',
    'ENOTFOUND',
    'ETIMEDOUT',
    'ECONNRESET',
    'EAI_AGAIN',
  ]);

  if (
    maybeHttpError.code !== undefined &&
    networkCodes.has(maybeHttpError.code)
  ) {
    return GoogleAuthError.networkError(error);
  }

  // Gaxios / google-auth-library attach HTTP details under `.response`.
  if (maybeHttpError.response === undefined && error instanceof Error) {
    const message = error.message.toLowerCase();
    if (
      message.includes('network') ||
      message.includes('fetch failed') ||
      message.includes('socket')
    ) {
      return GoogleAuthError.networkError(error);
    }
  }

  return GoogleAuthError.apiError(error);
}
