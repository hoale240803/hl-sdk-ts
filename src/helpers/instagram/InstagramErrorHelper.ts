/**
 * @fileoverview InstagramErrorHelper – shared error-mapping utility for the Instagram SDK.
 *
 * This helper is consumed by service modules (auth, and later media/post/analytics).
 * It is stateless, performs no network requests, and holds no mutable state.
 */

import { InstagramError } from '../../errors/instagram';

// ---------------------------------------------------------------------------
// Internal types
// ---------------------------------------------------------------------------

/**
 * Shape of a raw Graph API error response body.
 * Typed loosely because the Facebook/Instagram API does not always return all fields.
 */
interface GraphApiErrorBody {
  error?: {
    type?: string;
    code?: number;
    message?: string;
  };
}

// ---------------------------------------------------------------------------
// Error mapper
// ---------------------------------------------------------------------------

/**
 * Maps an unknown Axios or network error to a typed `InstagramError`.
 *
 * Mapping rules (applied in order):
 *  1. No response received                  → `NETWORK_ERROR`
 *  2. HTTP 401 / OAuthException             → `INVALID_TOKEN`
 *  3. HTTP 403 / Graph error code 200       → `PERMISSION_DENIED`
 *  4. HTTP 404                              → `NOT_FOUND`
 *  5. HTTP 429                              → `RATE_LIMITED`
 *  6. HTTP 5xx                              → `API_ERROR`
 *  7. Anything else                         → `API_ERROR`
 *
 * @param error - The raw error thrown by Axios or a native fetch call.
 * @returns An `InstagramError` with the appropriate standardized code.
 */
export function mapApiErrorToInstagramError(error: unknown): InstagramError {
  // Axios errors attach the response under `.response`.
  const axiosError = error as {
    response?: { status: number; data: GraphApiErrorBody };
    request?: unknown;
    message?: string;
  };

  // No response received — connection-level failure.
  if (!axiosError.response && axiosError.request !== undefined) {
    return InstagramError.networkError(error);
  }

  const response = axiosError.response;

  // Non-HTTP error (e.g. axios setup error with no request).
  if (!response) {
    return InstagramError.networkError(error);
  }

  const status = response.status;
  const graphError = response.data?.error;

  // OAuthException or HTTP 401 → invalid / expired token.
  if (status === 401 || graphError?.type === 'OAuthException') {
    return InstagramError.invalidToken(response.data);
  }

  if (status === 403 || graphError?.code === 200) {
    return InstagramError.permissionDenied(response.data);
  }

  if (status === 404) {
    return InstagramError.notFound(response.data);
  }

  if (status === 429) {
    return InstagramError.rateLimited(response.data);
  }

  if (status >= 500 && status < 600) {
    return InstagramError.apiError(response.data);
  }

  // Catch-all for any unmapped error codes.
  return InstagramError.apiError(response.data);
}
