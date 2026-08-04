/**
 * @fileoverview GeminiService – core functions for the Gemini SDK.
 *
 * Functions:
 *   - `generateText` : Generates free-form text from a prompt.
 *
 * Design rules (AGENT RULES):
 *   - Credentials come exclusively from `GeminiConfig` (loaded via
 *     `config/settings.ts`), never hardcoded.
 *   - Linear flow: validate → build client → call API → map response.
 *   - No retry logic — callers decide their own retry strategy.
 *   - All errors are mapped to typed `GeminiSdkError` subclasses.
 *   - One exported function per concern.
 */

import { GoogleGenerativeAI } from '@google/generative-ai';

import { GeminiConfig, GeminiCallOptions } from '../../types/gemini';
import {
  GeminiConfigError,
  GeminiEmptyResponseError,
} from '../../errors/gemini';
import { mapGeminiApiError } from '../../helpers/gemini';

/** Model name used when neither `GeminiConfig.model` nor call options provide one. */
const DEFAULT_MODEL = 'gemini-2.5-flash-lite';

// ---------------------------------------------------------------------------
// generateText
// ---------------------------------------------------------------------------

/**
 * Generates free-form text from the given prompt using the Gemini API.
 *
 * Flow:
 *  1. Validate that `config.apiKey` is present — throws `GeminiConfigError`
 *     when missing.
 *  2. Resolve the effective model, temperature, and maxOutputTokens by
 *     merging `options` over `config` (options take precedence).
 *  3. Initialise a `GoogleGenerativeAI` client and create a `GenerativeModel`.
 *  4. Call `model.generateContent(prompt)`.
 *  5. Call `result.response.text()`.
 *     - If the returned string is empty, throw `GeminiEmptyResponseError`.
 *     - If `text()` itself throws, catch and throw `GeminiEmptyResponseError`
 *       with the underlying error as `cause`.
 *  6. Return the non-empty text string.
 *
 * No retry logic is applied — callers decide their own retry strategy.
 *
 * Error mapping (spec Section 3):
 *  - Missing `apiKey`          → `GeminiConfigError`   (GEMINI_CONFIG_INVALID)
 *  - 401/403 from Google       → `GeminiAuthError`     (GEMINI_AUTH_ERROR)
 *  - 429 from Google           → `GeminiRateLimitError`(GEMINI_RATE_LIMITED)
 *  - Empty / missing text      → `GeminiEmptyResponseError` (GEMINI_EMPTY_RESPONSE)
 *  - 5xx / network / other     → `GeminiApiError`      (GEMINI_API_ERROR)
 *
 * @param config  - SDK configuration loaded from `config/settings.ts`.
 * @param prompt  - The text prompt to send to Gemini.
 * @param options - Optional per-call overrides for model, temperature, and
 *                  maxOutputTokens.
 * @returns The generated text string (always non-empty).
 * @throws {GeminiConfigError}        When `config.apiKey` is absent or blank.
 * @throws {GeminiAuthError}          When the API key is rejected (401/403).
 * @throws {GeminiRateLimitError}     When the rate limit is exceeded (429).
 * @throws {GeminiEmptyResponseError} When the response contains no text.
 * @throws {GeminiApiError}           For all other API/network failures.
 *
 * @example
 * const config = loadGeminiConfig();
 * const text = await generateText(config, 'Explain quantum entanglement.');
 * console.log(text);
 */
export async function generateText(
  config: GeminiConfig,
  prompt: string,
  options?: GeminiCallOptions
): Promise<string> {
  // Step 1: Validate that an API key is present before making any network call.
  if (!config.apiKey || config.apiKey.trim() === '') {
    throw new GeminiConfigError(
      'GeminiConfig.apiKey is required but was not provided. ' +
        'Set the GEMINI_API_KEY environment variable.'
    );
  }

  // Step 2: Resolve effective generation parameters.
  // Per-call options take precedence over config-level defaults.
  const effectiveModel = options?.model ?? config.model ?? DEFAULT_MODEL;
  const generationConfig: Record<string, unknown> = {};

  const effectiveTemperature = options?.temperature ?? config.temperature;
  if (effectiveTemperature !== undefined) {
    generationConfig['temperature'] = effectiveTemperature;
  }

  const effectiveMaxOutputTokens =
    options?.maxOutputTokens ?? config.maxOutputTokens;
  if (effectiveMaxOutputTokens !== undefined) {
    generationConfig['maxOutputTokens'] = effectiveMaxOutputTokens;
  }

  // Step 3: Initialise the Google Generative AI client and model.
  const googleAI = new GoogleGenerativeAI(config.apiKey.trim());
  const model = googleAI.getGenerativeModel({
    model: effectiveModel,
    generationConfig,
  });

  // Step 4: Call the Gemini API.
  let result: Awaited<ReturnType<typeof model.generateContent>>;

  try {
    result = await model.generateContent(prompt);
  } catch (error) {
    throw mapGeminiApiError(error);
  }

  // Step 5: Extract the text from the response.
  // Both an empty string and a thrown exception from `text()` are treated
  // as an empty response per the spec (Section 2.1, rule 2).
  let text: string;

  try {
    text = result.response.text();
  } catch (error) {
    throw new GeminiEmptyResponseError(
      'Gemini returned a response but `response.text()` threw an error. ' +
        'The model may have returned an empty or blocked response.',
      error
    );
  }

  if (text.trim() === '') {
    throw new GeminiEmptyResponseError(
      'Gemini returned a valid response but the text content was empty. ' +
        'The model may have returned a blocked or zero-length response.'
    );
  }

  // Step 6: Return the non-empty generated text.
  return text;
}
