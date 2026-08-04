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
    error_subcode?: number;
    message?: string;
  };
}

/** Graph API error code commonly returned when media download fails. */
const GRAPH_MEDIA_DOWNLOAD_ERROR_CODE = 9004;

/**
 * Returns true when the Graph API error indicates the image URL is not accessible.
 *
 * Matches known Instagram Content Publishing failure signals:
 *  - Graph error code `9004` (media download failed)
 *  - Message containing "not accessible", "media download", or "cannot be downloaded"
 *
 * @param graphError - Parsed Graph API error object (may be undefined).
 * @returns `true` when the error should map to `MEDIA_NOT_ACCESSIBLE`.
 */
function isMediaNotAccessibleError(
  graphError: GraphApiErrorBody['error'] | undefined
): boolean {
  if (!graphError) {
    return false;
  }

  if (graphError.code === GRAPH_MEDIA_DOWNLOAD_ERROR_CODE) {
    return true;
  }

  const message = (graphError.message ?? '').toLowerCase();
  return (
    message.includes('not accessible') ||
    message.includes('media download') ||
    message.includes('cannot be downloaded') ||
    message.includes('failed to fetch the file')
  );
}

/**
 * Returns true when the Graph API error indicates a child container was not
 * created with `is_carousel_item = true`.
 *
 * @param graphError - Parsed Graph API error object (may be undefined).
 * @returns `true` when the error should map to `INVALID_CAROUSEL_ITEM`.
 */
function isInvalidCarouselItemError(
  graphError: GraphApiErrorBody['error'] | undefined
): boolean {
  if (!graphError) {
    return false;
  }

  const message = (graphError.message ?? '').toLowerCase();
  return (
    message.includes('carousel') &&
    (message.includes('is_carousel_item') ||
      message.includes('carousel item') ||
      message.includes('not a valid media') ||
      message.includes('invalid media id'))
  );
}

/**
 * Returns true when the Graph API error indicates an invalid parameter value
 * (e.g. bad locationId) that should surface as `INVALID_PARAM`.
 *
 * @param graphError - Parsed Graph API error object (may be undefined).
 * @returns `true` when the error should map to `INVALID_PARAM`.
 */
function isInvalidParamError(
  graphError: GraphApiErrorBody['error'] | undefined
): boolean {
  if (!graphError) {
    return false;
  }

  const message = (graphError.message ?? '').toLowerCase();
  return (
    message.includes('invalid parameter') ||
    message.includes('location') ||
    message.includes('(#100)')
  );
}

// ---------------------------------------------------------------------------
// Error mapper
// ---------------------------------------------------------------------------

/**
 * Maps an unknown Axios or network error to a typed `InstagramError`.
 *
 * Mapping rules (applied in order):
 *  1. No response received                  → `NETWORK_ERROR`
 *  2. Media URL not accessible              → `MEDIA_NOT_ACCESSIBLE`
 *  3. Invalid carousel child container      → `INVALID_CAROUSEL_ITEM`
 *  4. HTTP 401 / OAuthException             → `INVALID_TOKEN`
 *  5. HTTP 403 / Graph error code 200       → `PERMISSION_DENIED`
 *  6. HTTP 404                              → `NOT_FOUND`
 *  7. HTTP 429                              → `RATE_LIMITED`
 *  8. Invalid parameter (e.g. locationId)   → `INVALID_PARAM`
 *  9. HTTP 5xx                              → `API_ERROR`
 * 10. Anything else                         → `API_ERROR`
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

  // Media / carousel-specific Graph API failures (checked before generic status maps).
  if (isMediaNotAccessibleError(graphError)) {
    return InstagramError.mediaNotAccessible(response.data);
  }

  if (isInvalidCarouselItemError(graphError)) {
    return InstagramError.invalidCarouselItem(response.data);
  }

  // HTTP 401 or Graph code 190 → invalid / expired token.
  if (status === 401 || graphError?.code === 190) {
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

  // Invalid parameter values (e.g. bad locationId) — often Graph code 100.
  if (isInvalidParamError(graphError)) {
    return InstagramError.invalidParam(
      graphError?.message ?? 'Invalid parameter',
      response.data
    );
  }

  // Remaining OAuthException cases (e.g. expired session without code 190).
  if (graphError?.type === 'OAuthException') {
    return InstagramError.invalidToken(response.data);
  }

  if (status >= 500 && status < 600) {
    return InstagramError.apiError(response.data);
  }

  // Catch-all for any unmapped error codes.
  return InstagramError.apiError(response.data);
}
