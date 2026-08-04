/**
 * @fileoverview GoogleAuthError – standardized error class for the Google Auth SDK.
 *
 * Every error thrown by this SDK is an instance of `GoogleAuthError` and
 * conforms to the `GoogleAuthErrorShape` interface. Use the static factory
 * methods to create typed errors with messages that match the Error Handling
 * table in the google-auth spec.
 */

import {
  GoogleAuthErrorCode,
  GoogleAuthErrorShape,
} from '../../types/google-auth';

/**
 * Typed SDK error that normalizes Google OAuth failures into a consistent shape.
 *
 * @example
 * throw GoogleAuthError.missingConfigField('clientId');
 */
export class GoogleAuthError extends Error implements GoogleAuthErrorShape {
  /** Standardized error code. */
  readonly code: GoogleAuthErrorCode;

  /** Always `"google-auth"` to identify the originating platform. */
  readonly platform: 'google-auth' = 'google-auth';

  /** Raw underlying error or API response — present only when available. */
  readonly raw?: unknown;

  /**
   * Creates a new `GoogleAuthError`.
   *
   * @param code    - One of the standardized Google Auth error codes.
   * @param message - Human-readable description (must match the spec table when applicable).
   * @param raw     - Optional raw error / API response for debugging.
   */
  constructor(code: GoogleAuthErrorCode, message: string, raw?: unknown) {
    super(message);
    this.name = 'GoogleAuthError';
    this.code = code;
    this.raw = raw;

    // Preserve prototype chain in transpiled environments (TypeScript → ES5).
    Object.setPrototypeOf(this, new.target.prototype);
  }

  // ---------------------------------------------------------------------------
  // Static factory methods — messages match the Error Handling table in the spec
  // ---------------------------------------------------------------------------

  /**
   * A required OAuth config field was null, undefined, or empty.
   *
   * Spec message: `"Missing required config field: {field}"`
   *
   * @param field - Name of the missing config field.
   * @returns A new `GoogleAuthError` with code `MISSING_CONFIG_FIELD`.
   */
  static missingConfigField(field: string): GoogleAuthError {
    return new GoogleAuthError(
      'MISSING_CONFIG_FIELD',
      `Missing required config field: ${field}`
    );
  }

  /**
   * Token exchange succeeded but `access_token` or `refresh_token` was absent.
   *
   * Spec message: `"Google OAuth did not return required tokens"`
   *
   * @param raw - Optional raw token response for debugging.
   * @returns A new `GoogleAuthError` with code `MISSING_TOKENS`.
   */
  static missingTokens(raw?: unknown): GoogleAuthError {
    return new GoogleAuthError(
      'MISSING_TOKENS',
      'Google OAuth did not return required tokens',
      raw
    );
  }

  /**
   * An error occurred on Google's server side or the OAuth library returned an API failure.
   *
   * @param raw - Optional raw API response.
   * @returns A new `GoogleAuthError` with code `API_ERROR`.
   */
  static apiError(raw?: unknown): GoogleAuthError {
    return new GoogleAuthError(
      'API_ERROR',
      'An error occurred while calling the Google OAuth API. Retry after a delay.',
      raw
    );
  }

  /**
   * A network connectivity failure occurred before a response was received.
   *
   * @param raw - Optional raw underlying error.
   * @returns A new `GoogleAuthError` with code `NETWORK_ERROR`.
   */
  static networkError(raw?: unknown): GoogleAuthError {
    return new GoogleAuthError(
      'NETWORK_ERROR',
      'Network connectivity failure. Check the connection and retry.',
      raw
    );
  }
}
