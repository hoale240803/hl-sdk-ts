/**
 * @fileoverview GeminiErrorHelper – maps raw Google API errors to typed
 * Gemini SDK errors.
 *
 * This helper centralizes all error-classification logic so that the
 * service layer (`GeminiService.ts`) stays focused on business flow
 * and never contains raw HTTP status checks.
 */

import {
  GeminiAuthError,
  GeminiRateLimitError,
  GeminiApiError,
} from '../../errors/gemini';

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

/**
 * Extracts the HTTP status code embedded in a `@google/generative-ai` error.
 *
 * The SDK surfaces the status as a numeric `status` property on the error
 * object, or encodes it in the message string (e.g. "Got status: 429").
 *
 * @param error - The unknown error thrown by the Google SDK.
 * @returns The HTTP status number, or `null` if it cannot be determined.
 */
function extractHttpStatus(error: unknown): number | null {
  if (error !== null && typeof error === 'object') {
    const raw = error as Record<string, unknown>;

    // Prefer an explicit numeric `status` property.
    if (typeof raw['status'] === 'number') {
      return raw['status'];
    }

    // Fall back to parsing the message string for "Got status: NNN".
    if (typeof raw['message'] === 'string') {
      const match = raw['message'].match(/\bstatus[:\s]+(\d{3})\b/i);
      if (match) {
        return Number(match[1]);
      }
    }
  }
  return null;
}

// ---------------------------------------------------------------------------
// Public helper
// ---------------------------------------------------------------------------

/**
 * Converts a raw error thrown by `@google/generative-ai` into the appropriate
 * typed Gemini SDK error.
 *
 * Mapping table (spec Section 3):
 *   - HTTP 401 / 403 → `GeminiAuthError`   (GEMINI_AUTH_ERROR)
 *   - HTTP 429       → `GeminiRateLimitError` (GEMINI_RATE_LIMITED)
 *   - All others     → `GeminiApiError`    (GEMINI_API_ERROR)
 *
 * @param error - The raw error caught from the Google Generative AI SDK.
 * @returns A typed `GeminiSdkError` subclass with the correct code.
 */
export function mapGeminiApiError(
  error: unknown
): GeminiAuthError | GeminiRateLimitError | GeminiApiError {
  const status = extractHttpStatus(error);

  if (status === 401 || status === 403) {
    return new GeminiAuthError(
      'Gemini API key is invalid or does not have access to the requested resource. ' +
        'Verify GEMINI_API_KEY is correct and the model is enabled for your project.',
      error
    );
  }

  if (status === 429) {
    return new GeminiRateLimitError(
      'Gemini API rate limit exceeded. Wait before retrying or reduce request frequency.',
      error
    );
  }

  return new GeminiApiError(
    'An unexpected error occurred while calling the Gemini API. ' +
      'Check the `cause` property for the underlying error details.',
    error
  );
}
