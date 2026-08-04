/**
 * @fileoverview TypeScript type definitions for the Gemini SDK.
 *
 * Includes configuration, per-call options, service interface,
 * and error codes as defined in Section 4 of the Gemini spec.
 */

// ---------------------------------------------------------------------------
// Configuration
// ---------------------------------------------------------------------------

/**
 * Top-level configuration object for the Gemini SDK.
 * All credentials and defaults are loaded from environment variables
 * via `config/settings.ts` — never hardcoded.
 */
export interface GeminiConfig {
  /** Google Gemini API key (required). Loaded from GEMINI_API_KEY. */
  apiKey: string;

  /**
   * Gemini model name.
   * @default "gemini-2.5-flash-lite"
   */
  model?: string;

  /**
   * Maximum number of tokens in the generated output.
   * When omitted the model's own default is used.
   */
  maxOutputTokens?: number;

  /**
   * Sampling temperature controlling creativity.
   * Range: 0.0 (deterministic) → 2.0 (most creative).
   * When omitted the model's own default is used.
   */
  temperature?: number;
}

// ---------------------------------------------------------------------------
// Per-call Options
// ---------------------------------------------------------------------------

/**
 * Optional per-call overrides that shadow the top-level `GeminiConfig`
 * values for a single invocation.
 */
export interface GeminiCallOptions {
  /** Override the model for this call only. */
  model?: string;

  /** Override the temperature for this call only. */
  temperature?: number;

  /** Override the max output tokens for this call only. */
  maxOutputTokens?: number;
}

// ---------------------------------------------------------------------------
// Service Interface
// ---------------------------------------------------------------------------

/**
 * Contract that every Gemini service implementation must satisfy.
 *
 * Functions:
 *   - `generateText`   : Returns free-form text from a prompt.
 *   - `generateJson`   : Returns a parsed JSON object from a prompt.
 *   - `generateStream` : Returns an async iterable of text chunks.
 */
export interface IGeminiService {
  /**
   * Generates free-form text from a prompt.
   *
   * @param prompt  - The prompt to send to Gemini.
   * @param options - Optional per-call overrides.
   * @returns The generated text string.
   */
  generateText(prompt: string, options?: GeminiCallOptions): Promise<string>;

  /**
   * Generates and parses a JSON response from a prompt.
   *
   * @param prompt  - The prompt describing the desired JSON.
   * @param options - Optional per-call overrides.
   * @returns The parsed object cast to type `T`.
   */
  generateJson<T>(prompt: string, options?: GeminiCallOptions): Promise<T>;

  /**
   * Generates text as a streaming async iterable.
   *
   * @param prompt  - The prompt to send to Gemini.
   * @param options - Optional per-call overrides (no maxOutputTokens for streams).
   * @returns An `AsyncIterable<string>` of text chunks.
   */
  generateStream(prompt: string, options?: GeminiCallOptions): AsyncIterable<string>;
}

// ---------------------------------------------------------------------------
// Error Codes
// ---------------------------------------------------------------------------

/**
 * Union of all standardized Gemini SDK error codes.
 * Maps 1-to-1 with the error classes in `src/errors/gemini/`.
 * See Section 3 of the Gemini spec for the full mapping table.
 */
export type GeminiErrorCode =
  | 'GEMINI_CONFIG_INVALID'  // apiKey missing from config
  | 'GEMINI_AUTH_ERROR'      // 401/403 from Google API
  | 'GEMINI_RATE_LIMITED'    // 429 from Google API
  | 'GEMINI_EMPTY_RESPONSE'  // Valid response but no text content
  | 'GEMINI_JSON_PARSE_ERROR'// generateJson — raw response is not valid JSON
  | 'GEMINI_API_ERROR';      // 5xx / network timeout / unknown error
