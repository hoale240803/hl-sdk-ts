/**
 * @fileoverview GeminiError – standardized error classes for the Gemini SDK.
 *
 * Every error thrown by this SDK is an instance of `GeminiSdkError`.
 * Concrete subclasses map 1-to-1 with the error codes defined in
 * Section 3 of the Gemini spec.
 *
 * Error hierarchy:
 *   GeminiSdkError (base)
 *     ├── GeminiConfigError      (GEMINI_CONFIG_INVALID)
 *     ├── GeminiAuthError        (GEMINI_AUTH_ERROR)
 *     ├── GeminiRateLimitError   (GEMINI_RATE_LIMITED)
 *     ├── GeminiEmptyResponseError (GEMINI_EMPTY_RESPONSE)
 *     ├── GeminiJsonParseError   (GEMINI_JSON_PARSE_ERROR)
 *     └── GeminiApiError         (GEMINI_API_ERROR)
 */

import { GeminiErrorCode } from '../../types/gemini';

// ---------------------------------------------------------------------------
// Base class
// ---------------------------------------------------------------------------

/**
 * Base error class for all Gemini SDK errors.
 *
 * All errors carry a standardized `code` (see `GeminiErrorCode`) so that
 * callers can switch on the code without inspecting the message string.
 *
 * @example
 * try {
 *   await generateText(prompt);
 * } catch (err) {
 *   if (err instanceof GeminiSdkError) {
 *     console.error(err.code, err.message);
 *   }
 * }
 */
export class GeminiSdkError extends Error {
  /**
   * Standardized error code from Section 3 of the Gemini spec.
   * Use this to handle specific error types without parsing `message`.
   */
  readonly code: GeminiErrorCode;

  /**
   * Raw underlying error or raw response text — present only when available.
   * Useful for debugging; not intended for display to end-users.
   */
  readonly cause?: unknown;

  /**
   * Creates a new `GeminiSdkError`.
   *
   * @param code    - One of the standardized `GeminiErrorCode` values.
   * @param message - Human-readable description of the error.
   * @param cause   - Optional raw error or response text for debugging.
   */
  constructor(code: GeminiErrorCode, message: string, cause?: unknown) {
    super(message);
    this.name = 'GeminiSdkError';
    this.code = code;
    this.cause = cause;

    // Preserve prototype chain in transpiled environments (TypeScript → ES5).
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

// ---------------------------------------------------------------------------
// Concrete error classes — one per row in the spec's Section 3 table
// ---------------------------------------------------------------------------

/**
 * Thrown when `GeminiConfig.apiKey` is absent or empty.
 *
 * Trigger: `apiKey` not provided to config.
 * Code: `GEMINI_CONFIG_INVALID`
 */
export class GeminiConfigError extends GeminiSdkError {
  /**
   * @param message - Description of the configuration problem.
   * @param cause   - Optional raw error for debugging.
   */
  constructor(message: string, cause?: unknown) {
    super('GEMINI_CONFIG_INVALID', message, cause);
    this.name = 'GeminiConfigError';
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

/**
 * Thrown when Google API returns 401 or 403 — the API key is invalid
 * or does not have access to the requested resource.
 *
 * Trigger: 401/403 response from Google Gemini API.
 * Code: `GEMINI_AUTH_ERROR`
 */
export class GeminiAuthError extends GeminiSdkError {
  /**
   * @param message - Description of the auth failure.
   * @param cause   - Optional raw error for debugging.
   */
  constructor(message: string, cause?: unknown) {
    super('GEMINI_AUTH_ERROR', message, cause);
    this.name = 'GeminiAuthError';
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

/**
 * Thrown when Google API returns 429 — the request rate limit has
 * been exceeded for the current API key.
 *
 * Trigger: 429 response from Google Gemini API.
 * Code: `GEMINI_RATE_LIMITED`
 */
export class GeminiRateLimitError extends GeminiSdkError {
  /**
   * @param message - Description of the rate-limit condition.
   * @param cause   - Optional raw error for debugging.
   */
  constructor(message: string, cause?: unknown) {
    super('GEMINI_RATE_LIMITED', message, cause);
    this.name = 'GeminiRateLimitError';
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

/**
 * Thrown when the Gemini API response is valid but contains no text
 * content, or when calling `response.text()` throws an error.
 *
 * Trigger: Empty/missing text in a successful Gemini response.
 * Code: `GEMINI_EMPTY_RESPONSE`
 */
export class GeminiEmptyResponseError extends GeminiSdkError {
  /**
   * @param message - Description of why the response is considered empty.
   * @param cause   - Optional raw error or response for debugging.
   */
  constructor(message: string, cause?: unknown) {
    super('GEMINI_EMPTY_RESPONSE', message, cause);
    this.name = 'GeminiEmptyResponseError';
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

/**
 * Thrown when `generateJson` receives a response that cannot be parsed
 * as valid JSON. The raw response text is stored in `cause`.
 *
 * Trigger: `JSON.parse` fails on the raw text returned by Gemini.
 * Code: `GEMINI_JSON_PARSE_ERROR`
 */
export class GeminiJsonParseError extends GeminiSdkError {
  /**
   * @param message - Description of the parse failure.
   * @param cause   - The raw response text that failed to parse.
   */
  constructor(message: string, cause?: unknown) {
    super('GEMINI_JSON_PARSE_ERROR', message, cause);
    this.name = 'GeminiJsonParseError';
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

/**
 * Thrown for all unclassified Gemini API errors: 5xx responses,
 * network timeouts, or any error not covered by the specific classes above.
 *
 * Trigger: 5xx / network timeout / unknown error from Google API.
 * Code: `GEMINI_API_ERROR`
 */
export class GeminiApiError extends GeminiSdkError {
  /**
   * @param message - Description of the API failure.
   * @param cause   - Optional raw error for debugging.
   */
  constructor(message: string, cause?: unknown) {
    super('GEMINI_API_ERROR', message, cause);
    this.name = 'GeminiApiError';
    Object.setPrototypeOf(this, new.target.prototype);
  }
}
