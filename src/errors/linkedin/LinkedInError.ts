/**
 * @fileoverview LinkedInError – standardized error class for the LinkedIn SDK.
 */

import { LinkedInApiErrorShape, LinkedInErrorCode } from '../../types/linkedin';

/**
 * Typed SDK error used by all LinkedIn auth calls.
 */
export class LinkedInError extends Error implements LinkedInApiErrorShape {
  readonly code: LinkedInErrorCode;
  readonly platform: 'linkedin' = 'linkedin';
  readonly raw?: unknown;

  constructor(code: LinkedInErrorCode, message: string, raw?: unknown) {
    super(message);
    this.name = 'LinkedInError';
    this.code = code;
    this.raw = raw;
    Object.setPrototypeOf(this, new.target.prototype);
  }

  static missingParam(paramName: string): LinkedInError {
    return new LinkedInError(
      'MISSING_PARAM',
      `Required parameter is missing: "${paramName}". Validate input before calling.`
    );
  }

  static invalidParam(detail: string, raw?: unknown): LinkedInError {
    return new LinkedInError(
      'INVALID_PARAM',
      `Parameter has wrong format or value: ${detail}. Check parameter value.`,
      raw
    );
  }

  static invalidAuthCode(raw?: unknown): LinkedInError {
    return new LinkedInError(
      'INVALID_AUTH_CODE',
      'Authorization code is invalid, expired, or already used. Ask the user to re-authenticate.',
      raw
    );
  }

  static invalidToken(raw?: unknown): LinkedInError {
    return new LinkedInError(
      'INVALID_TOKEN',
      'Access token is expired or invalid. Ask the user to re-authenticate.',
      raw
    );
  }

  static permissionDenied(raw?: unknown): LinkedInError {
    return new LinkedInError(
      'PERMISSION_DENIED',
      'Token lacks required scope or account does not have the needed permission.',
      raw
    );
  }

  static notFound(raw?: unknown): LinkedInError {
    return new LinkedInError(
      'NOT_FOUND',
      'The requested resource does not exist. Verify the ID or path.',
      raw
    );
  }

  static rateLimited(raw?: unknown): LinkedInError {
    return new LinkedInError(
      'RATE_LIMITED',
      'LinkedIn API rate limit exceeded. Retry after a delay.',
      raw
    );
  }

  static apiError(raw?: unknown): LinkedInError {
    return new LinkedInError(
      'API_ERROR',
      'An API error occurred while calling the LinkedIn platform.',
      raw
    );
  }

  static networkError(raw?: unknown): LinkedInError {
    return new LinkedInError(
      'NETWORK_ERROR',
      'A network failure occurred while communicating with LinkedIn.',
      raw
    );
  }
}
