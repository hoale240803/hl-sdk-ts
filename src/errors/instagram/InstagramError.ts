/**
 * @fileoverview InstagramError – standardized error class for the Instagram SDK.
 *
 * Every error thrown by this SDK is an instance of `InstagramError` and
 * conforms to the `InstagramApiErrorShape` interface defined in Section 3
 * of the spec.  Use the static factory methods to create typed errors
 * with consistent messages and codes.
 */

import {
  InstagramApiErrorShape,
  InstagramErrorCode,
} from '../../types/instagram';

/**
 * Typed SDK error that normalizes all Instagram Graph API errors into a
 * consistent shape.
 *
 * @example
 * throw InstagramError.missingParam('pageId');
 */
export class InstagramError extends Error implements InstagramApiErrorShape {
  /** Standardized error code (see Section 3 of the spec). */
  readonly code: InstagramErrorCode;

  /** Always `"instagram"` to identify the originating platform. */
  readonly platform: 'instagram' = 'instagram';

  /** Raw Graph API response body — present only when available. */
  readonly raw?: unknown;

  /**
   * Creates a new `InstagramError`.
   *
   * @param code    - One of the standardized error codes from Section 3.
   * @param message - Human-readable description.
   * @param raw     - Optional raw API response for debugging.
   */
  constructor(code: InstagramErrorCode, message: string, raw?: unknown) {
    super(message);
    this.name = 'InstagramError';
    this.code = code;
    this.raw = raw;

    // Preserve prototype chain in transpiled environments (TypeScript → ES5).
    Object.setPrototypeOf(this, new.target.prototype);
  }

  // ---------------------------------------------------------------------------
  // Static factory methods — one per error code in Section 3
  // ---------------------------------------------------------------------------

  /**
   * A required parameter was not provided.
   *
   * @param paramName - Name of the missing parameter.
   * @returns A new `InstagramError` with code `MISSING_PARAM`.
   */
  static missingParam(paramName: string): InstagramError {
    return new InstagramError(
      'MISSING_PARAM',
      `Required parameter is missing: "${paramName}". Validate input before calling.`
    );
  }

  /**
   * A parameter has the wrong format or an out-of-range value.
   *
   * @param detail - Description of why the parameter is invalid.
   * @param raw    - Optional raw API response.
   * @returns A new `InstagramError` with code `INVALID_PARAM`.
   */
  static invalidParam(detail: string, raw?: unknown): InstagramError {
    return new InstagramError(
      'INVALID_PARAM',
      `Parameter has wrong format or value: ${detail}. Check parameter value.`,
      raw
    );
  }

  /**
   * The access token is expired or invalid.
   *
   * @param raw - Optional raw API response.
   * @returns A new `InstagramError` with code `INVALID_TOKEN`.
   */
  static invalidToken(raw?: unknown): InstagramError {
    return new InstagramError(
      'INVALID_TOKEN',
      'Access token is expired or invalid. Refresh the token or trigger re-authentication.',
      raw
    );
  }

  /**
   * The token lacks the required permissions, or the account is not a Business/Creator Account.
   *
   * @param raw - Optional raw API response.
   * @returns A new `InstagramError` with code `PERMISSION_DENIED`.
   */
  static permissionDenied(raw?: unknown): InstagramError {
    return new InstagramError(
      'PERMISSION_DENIED',
      'Token lacks required scope, or account is not a Business/Creator Account. Check scopes and account type.',
      raw
    );
  }

  /**
   * The requested post or account ID does not exist.
   *
   * @param raw - Optional raw API response.
   * @returns A new `InstagramError` with code `NOT_FOUND`.
   */
  static notFound(raw?: unknown): InstagramError {
    return new InstagramError(
      'NOT_FOUND',
      'The requested resource does not exist. Verify the ID.',
      raw
    );
  }

  /**
   * The Facebook Page is not linked to an Instagram Business Account.
   *
   * @param raw - Optional raw API response.
   * @returns A new `InstagramError` with code `NOT_CONNECTED`.
   */
  static notConnected(raw?: unknown): InstagramError {
    return new InstagramError(
      'NOT_CONNECTED',
      'Facebook Page is not linked to an Instagram Business Account. Ask the user to connect via Meta Business Suite.',
      raw
    );
  }

  /**
   * The image URL is not publicly accessible.
   *
   * @param raw - Optional raw API response.
   * @returns A new `InstagramError` with code `MEDIA_NOT_ACCESSIBLE`.
   */
  static mediaNotAccessible(raw?: unknown): InstagramError {
    return new InstagramError(
      'MEDIA_NOT_ACCESSIBLE',
      'Image URL is not publicly accessible. Verify the URL is public and uses HTTPS.',
      raw
    );
  }

  /**
   * A carousel container item was not created with `isCarouselItem = true`.
   *
   * @param raw - Optional raw API response.
   * @returns A new `InstagramError` with code `INVALID_CAROUSEL_ITEM`.
   */
  static invalidCarouselItem(raw?: unknown): InstagramError {
    return new InstagramError(
      'INVALID_CAROUSEL_ITEM',
      'A container was not created with isCarouselItem = true. Recreate the container with the correct parameter.',
      raw
    );
  }

  /**
   * The media container is older than 24 hours and can no longer be published.
   *
   * @param raw - Optional raw API response.
   * @returns A new `InstagramError` with code `CONTAINER_EXPIRED`.
   */
  static containerExpired(raw?: unknown): InstagramError {
    return new InstagramError(
      'CONTAINER_EXPIRED',
      'Container is older than 24 hours. Create a new container and publish immediately.',
      raw
    );
  }

  /**
   * The media container has already been published and cannot be reused.
   *
   * @param raw - Optional raw API response.
   * @returns A new `InstagramError` with code `ALREADY_PUBLISHED`.
   */
  static alreadyPublished(raw?: unknown): InstagramError {
    return new InstagramError(
      'ALREADY_PUBLISHED',
      'Container has already been published. Do not reuse a previously published container.',
      raw
    );
  }

  /**
   * The API call or publish limit has been exceeded.
   *
   * @param raw - Optional raw API response.
   * @returns A new `InstagramError` with code `RATE_LIMITED`.
   */
  static rateLimited(raw?: unknown): InstagramError {
    return new InstagramError(
      'RATE_LIMITED',
      'Exceeded 25 publishes per 24 hours, or API rate limit. Wait for the time window to reset, then retry.',
      raw
    );
  }

  /**
   * An error occurred on Meta's server side (5xx).
   *
   * @param raw - Optional raw API response.
   * @returns A new `InstagramError` with code `API_ERROR`.
   */
  static apiError(raw?: unknown): InstagramError {
    return new InstagramError(
      'API_ERROR',
      "An error occurred on Meta's server side. Retry after a delay.",
      raw
    );
  }

  /**
   * A network connectivity failure occurred before a response was received.
   *
   * @param raw - Optional raw underlying error.
   * @returns A new `InstagramError` with code `NETWORK_ERROR`.
   */
  static networkError(raw?: unknown): InstagramError {
    return new InstagramError(
      'NETWORK_ERROR',
      'Network connectivity failure. Check the connection and retry.',
      raw
    );
  }
}
