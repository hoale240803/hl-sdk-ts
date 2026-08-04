/**
 * @fileoverview Unit tests for `generateText` (gemini module).
 *
 * Coverage:
 *  - Throws `GeminiConfigError` when `apiKey` is absent or empty
 *  - Returns generated text on a happy-path response
 *  - Throws `GeminiEmptyResponseError` when `response.text()` returns empty string
 *  - Throws `GeminiEmptyResponseError` when `response.text()` throws
 *  - Throws `GeminiAuthError` on 401 from the Google SDK
 *  - Throws `GeminiAuthError` on 403 from the Google SDK
 *  - Throws `GeminiRateLimitError` on 429 from the Google SDK
 *  - Throws `GeminiApiError` on 500 from the Google SDK
 *  - Passes temperature override from call options
 *  - Passes maxOutputTokens override from call options
 *  - Passes model override from call options
 *  - Uses config defaults when no options supplied
 *  - Uses DEFAULT_MODEL when neither config.model nor options.model is set
 */

import { generateText } from '@/services/gemini';
import {
  GeminiConfigError,
  GeminiEmptyResponseError,
  GeminiAuthError,
  GeminiRateLimitError,
  GeminiApiError,
} from '@/errors/gemini';
import { GeminiConfig, GeminiCallOptions } from '@/types/gemini';

// ---------------------------------------------------------------------------
// Mock @google/generative-ai
// ---------------------------------------------------------------------------

/**
 * We mock the entire `@google/generative-ai` module so that no real network
 * calls are made.  Each test configures `mockGenerateContent` to simulate
 * a specific API response or error.
 */

const mockGenerateContent = jest.fn();
const mockGetGenerativeModel = jest.fn(() => ({
  generateContent: mockGenerateContent,
}));

jest.mock('@google/generative-ai', () => ({
  GoogleGenerativeAI: jest.fn().mockImplementation(() => ({
    getGenerativeModel: mockGetGenerativeModel,
  })),
}));

// ---------------------------------------------------------------------------
// Test fixtures
// ---------------------------------------------------------------------------

/** Minimal valid config for tests that should succeed config validation. */
const VALID_CONFIG: GeminiConfig = {
  apiKey: 'test-api-key',
  model: 'gemini-2.5-flash-lite',
};

/**
 * Builds a mock resolved value for `model.generateContent(prompt)` that
 * simulates a successful Gemini response with the given text.
 *
 * @param text - The text that `response.text()` should return.
 * @returns A mock resolved value matching the Gemini SDK response shape.
 */
function buildSuccessResponse(text: string) {
  return {
    response: {
      text: () => text,
    },
  };
}

/**
 * Builds a mock resolved value where `response.text()` throws an error,
 * simulating a blocked or malformed response.
 *
 * @param cause - The error that `response.text()` should throw.
 * @returns A mock resolved value with a throwing `text()` method.
 */
function buildThrowingTextResponse(cause: Error) {
  return {
    response: {
      text: () => {
        throw cause;
      },
    },
  };
}

/**
 * Builds a mock rejected error that carries the given HTTP status,
 * simulating the `@google/generative-ai` SDK error format.
 *
 * @param status  - HTTP status code to embed.
 * @param message - Human-readable error message.
 * @returns An Error with a `status` property matching the SDK format.
 */
function buildApiError(status: number, message: string): Error & { status: number } {
  const err = new Error(message) as Error & { status: number };
  err.status = status;
  return err;
}

// ---------------------------------------------------------------------------
// beforeEach: reset mocks between tests
// ---------------------------------------------------------------------------

beforeEach(() => {
  jest.clearAllMocks();
});

// ---------------------------------------------------------------------------
// Config validation tests
// ---------------------------------------------------------------------------

describe('generateText – config validation', () => {
  it('throws GeminiConfigError when apiKey is an empty string', async () => {
    const config: GeminiConfig = { apiKey: '' };

    await expect(generateText(config, 'hello')).rejects.toThrow(GeminiConfigError);
  });

  it('throws GeminiConfigError when apiKey is whitespace only', async () => {
    const config: GeminiConfig = { apiKey: '   ' };

    await expect(generateText(config, 'hello')).rejects.toThrow(GeminiConfigError);
  });

  it('GeminiConfigError has code GEMINI_CONFIG_INVALID', async () => {
    const config: GeminiConfig = { apiKey: '' };

    try {
      await generateText(config, 'hello');
      fail('expected GeminiConfigError to be thrown');
    } catch (err) {
      expect(err).toBeInstanceOf(GeminiConfigError);
      expect((err as GeminiConfigError).code).toBe('GEMINI_CONFIG_INVALID');
    }
  });

  it('does NOT call the Google SDK when apiKey is missing', async () => {
    const config: GeminiConfig = { apiKey: '' };

    await expect(generateText(config, 'hello')).rejects.toThrow();
    expect(mockGetGenerativeModel).not.toHaveBeenCalled();
    expect(mockGenerateContent).not.toHaveBeenCalled();
  });
});

// ---------------------------------------------------------------------------
// Happy path
// ---------------------------------------------------------------------------

describe('generateText – happy path', () => {
  it('returns the text from a successful Gemini response', async () => {
    mockGenerateContent.mockResolvedValueOnce(
      buildSuccessResponse('The sky is blue.')
    );

    const result = await generateText(VALID_CONFIG, 'Why is the sky blue?');

    expect(result).toBe('The sky is blue.');
  });

  it('passes the prompt string directly to generateContent', async () => {
    const prompt = 'Explain gravity in one sentence.';
    mockGenerateContent.mockResolvedValueOnce(buildSuccessResponse('Gravity pulls.'));

    await generateText(VALID_CONFIG, prompt);

    expect(mockGenerateContent).toHaveBeenCalledWith(prompt);
  });

  it('uses the model from config when no options are supplied', async () => {
    mockGenerateContent.mockResolvedValueOnce(buildSuccessResponse('ok'));

    await generateText(VALID_CONFIG, 'hi');

    expect(mockGetGenerativeModel).toHaveBeenCalledWith(
      expect.objectContaining({ model: 'gemini-2.5-flash-lite' })
    );
  });

  it('uses DEFAULT_MODEL when config.model is not set', async () => {
    const config: GeminiConfig = { apiKey: 'test-api-key' };
    mockGenerateContent.mockResolvedValueOnce(buildSuccessResponse('ok'));

    await generateText(config, 'hi');

    expect(mockGetGenerativeModel).toHaveBeenCalledWith(
      expect.objectContaining({ model: 'gemini-2.5-flash-lite' })
    );
  });
});

// ---------------------------------------------------------------------------
// Empty response
// ---------------------------------------------------------------------------

describe('generateText – empty response', () => {
  it('throws GeminiEmptyResponseError when response.text() returns empty string', async () => {
    mockGenerateContent.mockResolvedValueOnce(buildSuccessResponse(''));

    await expect(generateText(VALID_CONFIG, 'hello')).rejects.toThrow(
      GeminiEmptyResponseError
    );
  });

  it('throws GeminiEmptyResponseError when response.text() returns whitespace only', async () => {
    mockGenerateContent.mockResolvedValueOnce(buildSuccessResponse('   '));

    await expect(generateText(VALID_CONFIG, 'hello')).rejects.toThrow(
      GeminiEmptyResponseError
    );
  });

  it('GeminiEmptyResponseError has code GEMINI_EMPTY_RESPONSE', async () => {
    mockGenerateContent.mockResolvedValueOnce(buildSuccessResponse(''));

    try {
      await generateText(VALID_CONFIG, 'hello');
      fail('expected GeminiEmptyResponseError to be thrown');
    } catch (err) {
      expect((err as GeminiEmptyResponseError).code).toBe('GEMINI_EMPTY_RESPONSE');
    }
  });

  it('throws GeminiEmptyResponseError when response.text() throws', async () => {
    const textError = new Error('response.text() blocked');
    mockGenerateContent.mockResolvedValueOnce(buildThrowingTextResponse(textError));

    await expect(generateText(VALID_CONFIG, 'hello')).rejects.toThrow(
      GeminiEmptyResponseError
    );
  });

  it('stores the underlying text() error in cause when text() throws', async () => {
    const textError = new Error('blocked by safety filter');
    mockGenerateContent.mockResolvedValueOnce(buildThrowingTextResponse(textError));

    try {
      await generateText(VALID_CONFIG, 'hello');
      fail('expected GeminiEmptyResponseError to be thrown');
    } catch (err) {
      expect((err as GeminiEmptyResponseError).cause).toBe(textError);
    }
  });
});

// ---------------------------------------------------------------------------
// API error mapping
// ---------------------------------------------------------------------------

describe('generateText – API error mapping', () => {
  it('throws GeminiAuthError on 401 from the Google SDK', async () => {
    mockGenerateContent.mockRejectedValueOnce(buildApiError(401, 'Unauthorized'));

    await expect(generateText(VALID_CONFIG, 'hello')).rejects.toThrow(GeminiAuthError);
  });

  it('throws GeminiAuthError on 403 from the Google SDK', async () => {
    mockGenerateContent.mockRejectedValueOnce(buildApiError(403, 'Forbidden'));

    await expect(generateText(VALID_CONFIG, 'hello')).rejects.toThrow(GeminiAuthError);
  });

  it('GeminiAuthError has code GEMINI_AUTH_ERROR', async () => {
    mockGenerateContent.mockRejectedValueOnce(buildApiError(401, 'Unauthorized'));

    try {
      await generateText(VALID_CONFIG, 'hello');
      fail('expected GeminiAuthError to be thrown');
    } catch (err) {
      expect((err as GeminiAuthError).code).toBe('GEMINI_AUTH_ERROR');
    }
  });

  it('throws GeminiRateLimitError on 429 from the Google SDK', async () => {
    mockGenerateContent.mockRejectedValueOnce(buildApiError(429, 'Too Many Requests'));

    await expect(generateText(VALID_CONFIG, 'hello')).rejects.toThrow(
      GeminiRateLimitError
    );
  });

  it('GeminiRateLimitError has code GEMINI_RATE_LIMITED', async () => {
    mockGenerateContent.mockRejectedValueOnce(buildApiError(429, 'Rate limited'));

    try {
      await generateText(VALID_CONFIG, 'hello');
      fail('expected GeminiRateLimitError to be thrown');
    } catch (err) {
      expect((err as GeminiRateLimitError).code).toBe('GEMINI_RATE_LIMITED');
    }
  });

  it('throws GeminiApiError on 500 from the Google SDK', async () => {
    mockGenerateContent.mockRejectedValueOnce(buildApiError(500, 'Internal Server Error'));

    await expect(generateText(VALID_CONFIG, 'hello')).rejects.toThrow(GeminiApiError);
  });

  it('GeminiApiError has code GEMINI_API_ERROR', async () => {
    mockGenerateContent.mockRejectedValueOnce(buildApiError(500, 'Internal Server Error'));

    try {
      await generateText(VALID_CONFIG, 'hello');
      fail('expected GeminiApiError to be thrown');
    } catch (err) {
      expect((err as GeminiApiError).code).toBe('GEMINI_API_ERROR');
    }
  });

  it('throws GeminiApiError for unknown errors without an HTTP status', async () => {
    mockGenerateContent.mockRejectedValueOnce(new Error('unexpected network failure'));

    await expect(generateText(VALID_CONFIG, 'hello')).rejects.toThrow(GeminiApiError);
  });
});

// ---------------------------------------------------------------------------
// Per-call options override
// ---------------------------------------------------------------------------

describe('generateText – options override', () => {
  it('uses model from options instead of config model', async () => {
    mockGenerateContent.mockResolvedValueOnce(buildSuccessResponse('ok'));
    const options: GeminiCallOptions = { model: 'gemini-ultra' };

    await generateText(VALID_CONFIG, 'hello', options);

    expect(mockGetGenerativeModel).toHaveBeenCalledWith(
      expect.objectContaining({ model: 'gemini-ultra' })
    );
  });

  it('passes temperature from options in generationConfig', async () => {
    mockGenerateContent.mockResolvedValueOnce(buildSuccessResponse('ok'));
    const options: GeminiCallOptions = { temperature: 1.5 };

    await generateText(VALID_CONFIG, 'hello', options);

    expect(mockGetGenerativeModel).toHaveBeenCalledWith(
      expect.objectContaining({
        generationConfig: expect.objectContaining({ temperature: 1.5 }),
      })
    );
  });

  it('passes maxOutputTokens from options in generationConfig', async () => {
    mockGenerateContent.mockResolvedValueOnce(buildSuccessResponse('ok'));
    const options: GeminiCallOptions = { maxOutputTokens: 512 };

    await generateText(VALID_CONFIG, 'hello', options);

    expect(mockGetGenerativeModel).toHaveBeenCalledWith(
      expect.objectContaining({
        generationConfig: expect.objectContaining({ maxOutputTokens: 512 }),
      })
    );
  });

  it('uses temperature from config when options does not set it', async () => {
    const config: GeminiConfig = { apiKey: 'test-api-key', temperature: 0.3 };
    mockGenerateContent.mockResolvedValueOnce(buildSuccessResponse('ok'));

    await generateText(config, 'hello');

    expect(mockGetGenerativeModel).toHaveBeenCalledWith(
      expect.objectContaining({
        generationConfig: expect.objectContaining({ temperature: 0.3 }),
      })
    );
  });

  it('omits temperature from generationConfig when not set in config or options', async () => {
    const config: GeminiConfig = { apiKey: 'test-api-key' };
    mockGenerateContent.mockResolvedValueOnce(buildSuccessResponse('ok'));

    await generateText(config, 'hello');

    const calls = mockGetGenerativeModel.mock.calls as unknown as Array<[Record<string, unknown>]>;
    const call = calls[0]?.[0];
    expect(call?.['generationConfig']).not.toHaveProperty('temperature');
  });

  it('options temperature overrides config temperature', async () => {
    const config: GeminiConfig = { apiKey: 'test-api-key', temperature: 0.2 };
    mockGenerateContent.mockResolvedValueOnce(buildSuccessResponse('ok'));
    const options: GeminiCallOptions = { temperature: 1.8 };

    await generateText(config, 'hello', options);

    expect(mockGetGenerativeModel).toHaveBeenCalledWith(
      expect.objectContaining({
        generationConfig: expect.objectContaining({ temperature: 1.8 }),
      })
    );
  });
});
