/**
 * @fileoverview Unit tests for `updatePost` (facebook.post module).
 *
 * Coverage:
 *  - Throws MISSING_PARAM when caption is empty string
 *  - Throws MISSING_PARAM when caption is whitespace-only
 *  - Does NOT make network request when caption is empty
 *  - Returns { success: true } on successful update
 *  - POSTs to the correct Graph API post endpoint
 *  - Includes the new caption as "message" in the request body
 *  - Includes access_token in the request body
 *  - Makes exactly one POST request on success
 *  - Maps HTTP 401 → INVALID_TOKEN
 *  - Maps HTTP 403 → PERMISSION_DENIED
 *  - Maps HTTP 404 → NOT_FOUND
 *  - Maps HTTP 429 → RATE_LIMITED
 *  - Maps HTTP 5xx → API_ERROR
 *  - Maps network failure → NETWORK_ERROR
 */

import axios from 'axios';
import { updatePost } from '../../src/services/FacebookPostService';
import { FacebookConfig } from '../../src/types/facebook.types';
import { FacebookError } from '../../src/errors/FacebookError';

// ---------------------------------------------------------------------------
// Mock axios globally for this test suite
// ---------------------------------------------------------------------------

jest.mock('axios');
const mockedAxios = axios as jest.Mocked<typeof axios>;

// ---------------------------------------------------------------------------
// Test fixtures
// ---------------------------------------------------------------------------

/** Minimal valid config used across all tests. */
const BASE_CONFIG: FacebookConfig = {
  appId: 'test-app-id',
  appSecret: 'test-app-secret',
  redirectUri: 'https://example.com/callback',
  apiVersion: 'v19.0',
  defaultScopes: ['pages_manage_posts', 'pages_read_engagement'],
  timeout: 10_000,
};

/** Valid base parameters used across tests. */
const VALID_PARAMS = {
  postId: '111222333_444555666',
  accessToken: 'EAABsb-test-page-token',
  caption: 'Updated caption text',
};

// ---------------------------------------------------------------------------
// Helpers to configure axios mocks
// ---------------------------------------------------------------------------

/**
 * Configures `mockedAxios.post` to return a successful update response.
 */
function mockSuccessfulUpdate(): void {
  mockedAxios.post.mockResolvedValueOnce({
    data: { success: true },
  });
}

/**
 * Configures `mockedAxios.post` to reject with an HTTP error response.
 *
 * @param status    - HTTP status code to simulate.
 * @param errorBody - Error body to include in the response.
 */
function mockHttpError(status: number, errorBody: object = {}): void {
  const axiosError = {
    response: { status, data: errorBody },
    request: {},
    message: `Request failed with status code ${status}`,
  };
  mockedAxios.post.mockRejectedValueOnce(axiosError);
}

/**
 * Configures `mockedAxios.post` to reject with a network error (no response).
 */
function mockNetworkError(): void {
  const axiosError = {
    request: {},
    response: undefined,
    message: 'Network Error',
  };
  mockedAxios.post.mockRejectedValueOnce(axiosError);
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('updatePost', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  // ── Caption validation ────────────────────────────────────────────────────

  describe('caption validation', () => {
    it('should throw MISSING_PARAM when caption is an empty string', async () => {
      await expect(
        updatePost(BASE_CONFIG, { ...VALID_PARAMS, caption: '' })
      ).rejects.toMatchObject({
        code: 'MISSING_PARAM',
        platform: 'facebook',
      });
    });

    it('should throw MISSING_PARAM when caption is whitespace-only', async () => {
      await expect(
        updatePost(BASE_CONFIG, { ...VALID_PARAMS, caption: '   ' })
      ).rejects.toMatchObject({
        code: 'MISSING_PARAM',
        platform: 'facebook',
      });
    });

    it('should throw a FacebookError instance for empty caption', async () => {
      try {
        await updatePost(BASE_CONFIG, { ...VALID_PARAMS, caption: '' });
        fail('expected updatePost to throw');
      } catch (err) {
        expect(err).toBeInstanceOf(FacebookError);
      }
    });

    it('should accept a non-empty caption without throwing', async () => {
      mockSuccessfulUpdate();

      await expect(
        updatePost(BASE_CONFIG, { ...VALID_PARAMS, caption: 'Valid caption' })
      ).resolves.toBeDefined();
    });
  });

  // ── Validation gate ───────────────────────────────────────────────────────

  describe('validation gate', () => {
    it('should NOT make any network request when caption is empty', async () => {
      await expect(
        updatePost(BASE_CONFIG, { ...VALID_PARAMS, caption: '' })
      ).rejects.toBeDefined();

      expect(mockedAxios.post).not.toHaveBeenCalled();
    });

    it('should NOT make any network request when caption is whitespace-only', async () => {
      await expect(
        updatePost(BASE_CONFIG, { ...VALID_PARAMS, caption: '\t\n  ' })
      ).rejects.toBeDefined();

      expect(mockedAxios.post).not.toHaveBeenCalled();
    });
  });

  // ── Success path ──────────────────────────────────────────────────────────

  describe('success path', () => {
    it('should return { success: true } on a successful update', async () => {
      mockSuccessfulUpdate();

      const result = await updatePost(BASE_CONFIG, VALID_PARAMS);

      expect(result.success).toBe(true);
    });

    it('should POST to the correct Graph API post endpoint', async () => {
      mockSuccessfulUpdate();

      await updatePost(BASE_CONFIG, VALID_PARAMS);

      const callUrl = mockedAxios.post.mock.calls[0][0] as string;
      expect(callUrl).toBe(
        `https://graph.facebook.com/${BASE_CONFIG.apiVersion}/${VALID_PARAMS.postId}`
      );
    });

    it('should include the new caption as "message" in the request body', async () => {
      mockSuccessfulUpdate();

      await updatePost(BASE_CONFIG, VALID_PARAMS);

      const body = mockedAxios.post.mock.calls[0][1] as Record<string, unknown>;
      expect(body.message).toBe(VALID_PARAMS.caption);
    });

    it('should include access_token in the request body', async () => {
      mockSuccessfulUpdate();

      await updatePost(BASE_CONFIG, VALID_PARAMS);

      const body = mockedAxios.post.mock.calls[0][1] as Record<string, unknown>;
      expect(body.access_token).toBe(VALID_PARAMS.accessToken);
    });

    it('should make exactly one POST request on success', async () => {
      mockSuccessfulUpdate();

      await updatePost(BASE_CONFIG, VALID_PARAMS);

      expect(mockedAxios.post).toHaveBeenCalledTimes(1);
    });
  });

  // ── Error mapping ─────────────────────────────────────────────────────────

  describe('error mapping', () => {
    it('should map HTTP 401 to INVALID_TOKEN', async () => {
      mockHttpError(401, { error: { code: 190, message: 'Invalid OAuth access token.' } });

      await expect(updatePost(BASE_CONFIG, VALID_PARAMS)).rejects.toMatchObject({
        code: 'INVALID_TOKEN',
        platform: 'facebook',
      });
    });

    it('should map HTTP 403 to PERMISSION_DENIED', async () => {
      mockHttpError(403, { error: { code: 200, message: 'Permissions error.' } });

      await expect(updatePost(BASE_CONFIG, VALID_PARAMS)).rejects.toMatchObject({
        code: 'PERMISSION_DENIED',
        platform: 'facebook',
      });
    });

    it('should map HTTP 404 to NOT_FOUND', async () => {
      mockHttpError(404, { error: { code: 100, message: 'Post not found.' } });

      await expect(updatePost(BASE_CONFIG, VALID_PARAMS)).rejects.toMatchObject({
        code: 'NOT_FOUND',
        platform: 'facebook',
      });
    });

    it('should map HTTP 429 to RATE_LIMITED', async () => {
      mockHttpError(429, { error: { code: 32, message: 'Request limit reached.' } });

      await expect(updatePost(BASE_CONFIG, VALID_PARAMS)).rejects.toMatchObject({
        code: 'RATE_LIMITED',
        platform: 'facebook',
      });
    });

    it('should map HTTP 500 to API_ERROR', async () => {
      mockHttpError(500, { error: { code: 2, message: 'Service temporarily unavailable.' } });

      await expect(updatePost(BASE_CONFIG, VALID_PARAMS)).rejects.toMatchObject({
        code: 'API_ERROR',
        platform: 'facebook',
      });
    });

    it('should map a network-level error (no response) to NETWORK_ERROR', async () => {
      mockNetworkError();

      await expect(updatePost(BASE_CONFIG, VALID_PARAMS)).rejects.toMatchObject({
        code: 'NETWORK_ERROR',
        platform: 'facebook',
      });
    });
  });
});
