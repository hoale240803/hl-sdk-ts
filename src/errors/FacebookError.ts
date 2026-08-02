/**
 * @fileoverview FacebookError – standardized error class for the Facebook SDK.
 *
 * Every error thrown by this SDK is an instance of `FacebookError` and
 * conforms to the `FacebookApiErrorShape` interface defined in Section 3
 * of the spec.  Use the static factory methods to create typed errors
 * with consistent messages and codes.
 */

import {
  FacebookApiErrorShape,
  FacebookErrorCode,
} from '../types/facebook.types';

/**
 * Typed SDK error that normalizes all Facebook Graph API errors into a
 * consistent shape.
 *
 * @example
 * throw FacebookError.missingParam('code');
 */
export class FacebookError extends Error implements FacebookApiErrorShape {
  /** Standardized error code (see Section 3 of the spec). */
  readonly code: FacebookErrorCode;

  /** Always `"facebook"` to identify the originating platform. */
  readonly platform: 'facebook' = 'facebook';

  /** Raw Graph API response body — present only when available. */
  readonly raw?: unknown;

  /**
   * Creates a new `FacebookError`.
   *
   * @param code    - One of the standardized error codes from Section 3.
   * @param message - Human-readable description.
   * @param raw     - Optional raw API response for debugging.
   */
  constructor(code: FacebookErrorCode, message: string, raw?: unknown) {
    super(message);
    this.name = 'FacebookError';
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
   * @returns A new `FacebookError` with code `MISSING_PARAM`.
   */
  static missingParam(paramName: string): FacebookError {
    return new FacebookError(
      'MISSING_PARAM',
      `Required parameter is missing: "${paramName}". Validate input before calling.`
    );
  }

  /**
   * A parameter has the wrong format or an out-of-range value.
   *
   * @param detail - Description of why the parameter is invalid.
   * @param raw    - Optional raw API response.
   * @returns A new `FacebookError` with code `INVALID_PARAM`.
   */
  static invalidParam(detail: string, raw?: unknown): FacebookError {
    return new FacebookError(
      'INVALID_PARAM',
      `Parameter has wrong format or value: ${detail}. Check parameter value.`,
      raw
    );
  }

  /**
   * The authorization code is invalid or has already been used.
   * Maps from a Graph API `OAuthException`.
   *
   * @param raw - Optional raw API response.
   * @returns A new `FacebookError` with code `INVALID_AUTH_CODE`.
   */
  static invalidAuthCode(raw?: unknown): FacebookError {
    return new FacebookError(
      'INVALID_AUTH_CODE',
      'The authorization_code is invalid or has already been used. Ask the user to re-authenticate.',
      raw
    );
  }

  /**
   * The access token is expired or invalid.
   *
   * @param raw - Optional raw API response.
   * @returns A new `FacebookError` with code `INVALID_TOKEN`.
   */
  static invalidToken(raw?: unknown): FacebookError {
    return new FacebookError(
      'INVALID_TOKEN',
      'Access token is expired or invalid. Refresh the token or trigger re-authentication.',
      raw
    );
  }

  /**
   * The token lacks the required permissions for the requested operation.
   *
   * @param raw - Optional raw API response.
   * @returns A new `FacebookError` with code `PERMISSION_DENIED`.
   */
  static permissionDenied(raw?: unknown): FacebookError {
    return new FacebookError(
      'PERMISSION_DENIED',
      'Token lacks required permissions. Check scopes and request re-authorization.',
      raw
    );
  }

  /**
   * The requested post or page ID does not exist.
   *
   * @param raw - Optional raw API response.
   * @returns A new `FacebookError` with code `NOT_FOUND`.
   */
  static notFound(raw?: unknown): FacebookError {
    return new FacebookError(
      'NOT_FOUND',
      'The requested resource does not exist. Verify the ID.',
      raw
    );
  }

  /**
   * The API call limit has been exceeded (200 calls/hour/user).
   *
   * @param raw - Optional raw API response.
   * @returns A new `FacebookError` with code `RATE_LIMITED`.
   */
  static rateLimited(raw?: unknown): FacebookError {
    return new FacebookError(
      'RATE_LIMITED',
      'API call limit exceeded (200 calls/hour/user). Retry with exponential backoff.',
      raw
    );
  }

  /**
   * The uploaded file has an unsupported MIME type.
   * Only `image/jpeg`, `image/png`, and `image/webp` are accepted.
   *
   * @param raw - Optional raw API response.
   * @returns A new `FacebookError` with code `UNSUPPORTED_MEDIA_TYPE`.
   */
  static unsupportedMediaType(raw?: unknown): FacebookError {
    return new FacebookError(
      'UNSUPPORTED_MEDIA_TYPE',
      'File format is not supported. Convert to JPEG, PNG, or WebP.',
      raw
    );
  }

  /**
   * The uploaded file exceeds the 4 MB size limit.
   *
   * @param raw - Optional raw API response.
   * @returns A new `FacebookError` with code `FILE_TOO_LARGE`.
   */
  static fileTooLarge(raw?: unknown): FacebookError {
    return new FacebookError(
      'FILE_TOO_LARGE',
      'Image file exceeds 4 MB. Compress the image before uploading.',
      raw
    );
  }

  /**
   * The pagination cursor is invalid or has expired.
   *
   * @param raw - Optional raw API response.
   * @returns A new `FacebookError` with code `INVALID_CURSOR`.
   */
  static invalidCursor(raw?: unknown): FacebookError {
    return new FacebookError(
      'INVALID_CURSOR',
      'Pagination cursor is invalid or expired. Reset pagination from the beginning.',
      raw
    );
  }

  /**
   * An error occurred on Facebook's server side (5xx).
   *
   * @param raw - Optional raw API response.
   * @returns A new `FacebookError` with code `API_ERROR`.
   */
  static apiError(raw?: unknown): FacebookError {
    return new FacebookError(
      'API_ERROR',
      'An error occurred on Facebook\'s server side. Retry after a delay.',
      raw
    );
  }

  /**
   * A network connectivity failure occurred before a response was received.
   *
   * @param raw - Optional raw underlying error.
   * @returns A new `FacebookError` with code `NETWORK_ERROR`.
   */
  static networkError(raw?: unknown): FacebookError {
    return new FacebookError(
      'NETWORK_ERROR',
      'Network connectivity failure. Check the connection and retry.',
      raw
    );
  }
}
