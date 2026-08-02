/**
 * @fileoverview FacebookErrorHelper – shared error-mapping utility for the Facebook SDK.
 *
 * This helper is consumed by all service modules (auth, media, post, analytics).
 * It is stateless, performs no network requests, and holds no mutable state.
 */

import { FacebookError } from '../errors/FacebookError';

// ---------------------------------------------------------------------------
// Internal types
// ---------------------------------------------------------------------------

/**
 * Shape of a raw Graph API error response body.
 * Typed loosely because the Facebook API does not always return all fields.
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
 * Maps an unknown Axios or network error to a typed `FacebookError`.
 *
 * Mapping rules (applied in order):
 *  1. No response received                  → `NETWORK_ERROR`
 *  2. `error.type === "OAuthException"`     → `INVALID_AUTH_CODE`
 *  3. HTTP 401                              → `INVALID_TOKEN`
 *  4. HTTP 403 / Graph error code 200       → `PERMISSION_DENIED`
 *  5. HTTP 404                              → `NOT_FOUND`
 *  6. HTTP 429                              → `RATE_LIMITED`
 *  7. HTTP 5xx                              → `API_ERROR`
 *  8. Anything else                         → `API_ERROR`
 *
 * @param error - The raw error thrown by Axios or a native fetch call.
 * @returns A `FacebookError` with the appropriate standardized code.
 */
export function mapApiErrorToFacebookError(error: unknown): FacebookError {
  // Axios errors attach the response under `.response`.
  const axiosError = error as {
    response?: { status: number; data: GraphApiErrorBody };
    request?: unknown;
    message?: string;
  };

  // No response received — connection-level failure.
  if (!axiosError.response && axiosError.request !== undefined) {
    return FacebookError.networkError(error);
  }

  const response = axiosError.response;

  // Non-HTTP error (e.g. axios setup error with no request).
  if (!response) {
    return FacebookError.networkError(error);
  }

  const status = response.status;
  const graphError = response.data?.error;

  // OAuthException from the Graph API → authorization code is invalid.
  if (graphError?.type === 'OAuthException') {
    return FacebookError.invalidAuthCode(response.data);
  }

  // Map by HTTP status code.
  if (status === 401) {
    return FacebookError.invalidToken(response.data);
  }

  if (status === 403 || graphError?.code === 200) {
    return FacebookError.permissionDenied(response.data);
  }

  if (status === 404) {
    return FacebookError.notFound(response.data);
  }

  if (status === 429) {
    return FacebookError.rateLimited(response.data);
  }

  if (status >= 500 && status < 600) {
    return FacebookError.apiError(response.data);
  }

  // Catch-all for any unmapped error codes.
  return FacebookError.apiError(response.data);
}
