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

/** Graph API error subcodes indicating an expired media container. */
const GRAPH_CONTAINER_EXPIRED_SUBCODES = new Set([2_207_020, 2_207_008]);

/** Graph API error subcode for Content Publishing daily publish limit. */
const GRAPH_PUBLISH_LIMIT_SUBCODE = 2_207_042;

/**
 * Returns true when the Graph API error indicates the media container expired
 * (older than 24 hours / status EXPIRED).
 *
 * @param graphError - Parsed Graph API error object (may be undefined).
 * @returns `true` when the error should map to `CONTAINER_EXPIRED`.
 */
function isContainerExpiredError(
  graphError: GraphApiErrorBody['error'] | undefined
): boolean {
  if (!graphError) {
    return false;
  }

  if (
    typeof graphError.error_subcode === 'number' &&
    GRAPH_CONTAINER_EXPIRED_SUBCODES.has(graphError.error_subcode)
  ) {
    return true;
  }

  const message = (graphError.message ?? '').toLowerCase();
  return (
    message.includes('expired') &&
    (message.includes('container') ||
      message.includes('media') ||
      message.includes('creation id') ||
      message.includes('media builder'))
  );
}

/**
 * Returns true when the Graph API error indicates the container was already published.
 *
 * @param graphError - Parsed Graph API error object (may be undefined).
 * @returns `true` when the error should map to `ALREADY_PUBLISHED`.
 */
function isAlreadyPublishedError(
  graphError: GraphApiErrorBody['error'] | undefined
): boolean {
  if (!graphError) {
    return false;
  }

  const message = (graphError.message ?? '').toLowerCase();
  return (
    message.includes('already been published') ||
    message.includes('already published') ||
    message.includes('has been published')
  );
}

/**
 * Returns true when the Graph API error indicates the Content Publishing
 * daily limit (25 publishes / 24h per spec) was exceeded.
 *
 * Checked in addition to HTTP 429 so publish-limit responses that arrive
 * as HTTP 400 with subcode `2207042` still map to `RATE_LIMITED`.
 *
 * @param graphError - Parsed Graph API error object (may be undefined).
 * @returns `true` when the error should map to `RATE_LIMITED`.
 */
function isPublishRateLimitedError(
  graphError: GraphApiErrorBody['error'] | undefined
): boolean {
  if (!graphError) {
    return false;
  }

  if (graphError.error_subcode === GRAPH_PUBLISH_LIMIT_SUBCODE) {
    return true;
  }

  const message = (graphError.message ?? '').toLowerCase();
  return (
    message.includes('maximum number of posts') ||
    message.includes('content publishing') ||
    message.includes('publishing limit') ||
    message.includes('posts that is allowed to be published')
  );
}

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

  // Expired-container messages can also surface under code 9004 — exclude them.
  if (isContainerExpiredError(graphError)) {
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

/** Graph API error code commonly returned for missing permission / capability. */
const GRAPH_PERMISSION_ERROR_CODE = 10;

/**
 * Returns true when the Graph API error indicates the account cannot access
 * Insights (Personal account, missing Business/Creator capability, or missing
 * `instagram_manage_insights` scope).
 *
 * Must be checked before the OAuthException → INVALID_TOKEN catch-all, because
 * Meta often returns these as OAuthException with Graph code `10`.
 *
 * @param graphError - Parsed Graph API error object (may be undefined).
 * @returns `true` when the error should map to `PERMISSION_DENIED`.
 */
function isPersonalAccountOrInsightsPermissionError(
  graphError: GraphApiErrorBody['error'] | undefined
): boolean {
  if (!graphError) {
    return false;
  }

  if (graphError.code === GRAPH_PERMISSION_ERROR_CODE) {
    return true;
  }

  const message = (graphError.message ?? '').toLowerCase();
  return (
    message.includes('personal account') ||
    message.includes('instagram_manage_insights') ||
    (message.includes('insights') &&
      (message.includes('business') ||
        message.includes('creator') ||
        message.includes('permission') ||
        message.includes('not supported') ||
        message.includes('not available') ||
        message.includes('does not have')))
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
 *  2. Container expired (> 24h)             → `CONTAINER_EXPIRED`
 *  3. Container already published           → `ALREADY_PUBLISHED`
 *  4. Publish / API rate limit              → `RATE_LIMITED`
 *  5. Media URL not accessible              → `MEDIA_NOT_ACCESSIBLE`
 *  6. Invalid carousel child container      → `INVALID_CAROUSEL_ITEM`
 *  7. HTTP 401 / Graph code 190             → `INVALID_TOKEN`
 *  8. HTTP 403 / Graph code 200             → `PERMISSION_DENIED`
 *  9. Personal account / Insights denied    → `PERMISSION_DENIED`
 * 10. HTTP 404                              → `NOT_FOUND`
 * 11. HTTP 429                              → `RATE_LIMITED`
 * 12. Invalid parameter (e.g. locationId)   → `INVALID_PARAM`
 * 13. Remaining OAuthException              → `INVALID_TOKEN`
 * 14. HTTP 5xx                              → `API_ERROR`
 * 15. Anything else                         → `API_ERROR`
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

  // Publish-specific Graph API failures (checked before generic status maps).
  if (isContainerExpiredError(graphError)) {
    return InstagramError.containerExpired(response.data);
  }

  if (isAlreadyPublishedError(graphError)) {
    return InstagramError.alreadyPublished(response.data);
  }

  if (status === 429 || isPublishRateLimitedError(graphError)) {
    return InstagramError.rateLimited(response.data);
  }

  // Media / carousel-specific Graph API failures.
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

  // Personal / non-Business accounts cannot access Insights (spec §2.4).
  if (isPersonalAccountOrInsightsPermissionError(graphError)) {
    return InstagramError.permissionDenied(response.data);
  }

  if (status === 404) {
    return InstagramError.notFound(response.data);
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
