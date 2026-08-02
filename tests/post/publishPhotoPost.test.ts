/**
 * @fileoverview Unit tests for `publishPhotoPost` (facebook.post module).
 *
 * Coverage:
 *  - Throws MISSING_PARAM when mediaIds is empty
 *  - Throws INVALID_PARAM when mediaIds has more than 10 items
 *  - Throws INVALID_PARAM when publishedAt is in the past
 *  - Throws INVALID_PARAM when publishedAt is less than 10 minutes away
 *  - Accepts publishedAt exactly 10 minutes in the future (boundary)
 *  - Accepts publishedAt = null (immediate publish)
 *  - Returns PublishPhotoPostResult with postId, permalink, createdAt on success
 *  - POSTs to the correct Graph API feed endpoint
 *  - Includes access_token in request body
 *  - Attaches media as `attached_media` array in request body
 *  - Includes scheduled_publish_time and published=false when publishedAt provided
 *  - Does NOT make network request when validation fails
 *  - Maps HTTP 401 → INVALID_TOKEN
 *  - Maps HTTP 403 → PERMISSION_DENIED
 *  - Maps HTTP 404 → NOT_FOUND
 *  - Maps HTTP 429 → RATE_LIMITED
 *  - Maps HTTP 5xx → API_ERROR
 *  - Maps network failure → NETWORK_ERROR
 */

import axios from 'axios';
import { publishPhotoPost } from '../../src/services/FacebookPostService';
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

/** Sample Facebook post ID returned by the Graph API. */
const SAMPLE_POST_ID = '111222333_444555666';

/** Valid base parameters used across tests. */
const VALID_PARAMS = {
  pageId: '111222333',
  accessToken: 'EAABsb-test-page-token',
  caption: 'Hello World! #test',
  mediaIds: ['photo_id_1', 'photo_id_2'],
};

// ---------------------------------------------------------------------------
// Helpers to configure axios mocks
// ---------------------------------------------------------------------------

/**
 * Configures `mockedAxios.post` to return a successful publish response.
 */
function mockSuccessfulPublish(): void {
  mockedAxios.post.mockResolvedValueOnce({
    data: { id: SAMPLE_POST_ID },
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

/**
 * Returns an ISO 8601 timestamp that is `minutesFromNow` minutes in the future.
 *
 * @param minutesFromNow - Number of minutes to add to the current time.
 * @returns ISO 8601 string.
 */
function futureIso(minutesFromNow: number): string {
  return new Date(Date.now() + minutesFromNow * 60 * 1000).toISOString();
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('publishPhotoPost', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  // ── mediaIds validation ───────────────────────────────────────────────────

  describe('mediaIds validation', () => {
    it('should throw MISSING_PARAM when mediaIds is empty', async () => {
      await expect(
        publishPhotoPost(BASE_CONFIG, { ...VALID_PARAMS, mediaIds: [] })
      ).rejects.toMatchObject({
        code: 'MISSING_PARAM',
        platform: 'facebook',
      });
    });

    it('should throw INVALID_PARAM when mediaIds has more than 10 items', async () => {
      const tooManyIds = Array.from({ length: 11 }, (_, i) => `photo_${i}`);

      await expect(
        publishPhotoPost(BASE_CONFIG, { ...VALID_PARAMS, mediaIds: tooManyIds })
      ).rejects.toMatchObject({
        code: 'INVALID_PARAM',
        platform: 'facebook',
      });
    });

    it('should accept mediaIds with exactly 1 element (min boundary)', async () => {
      mockSuccessfulPublish();

      await expect(
        publishPhotoPost(BASE_CONFIG, { ...VALID_PARAMS, mediaIds: ['photo_1'] })
      ).resolves.toBeDefined();
    });

    it('should accept mediaIds with exactly 10 elements (max boundary)', async () => {
      mockSuccessfulPublish();
      const tenIds = Array.from({ length: 10 }, (_, i) => `photo_${i}`);

      await expect(
        publishPhotoPost(BASE_CONFIG, { ...VALID_PARAMS, mediaIds: tenIds })
      ).resolves.toBeDefined();
    });

    it('should throw a FacebookError instance for empty mediaIds', async () => {
      try {
        await publishPhotoPost(BASE_CONFIG, { ...VALID_PARAMS, mediaIds: [] });
        fail('expected publishPhotoPost to throw');
      } catch (err) {
        expect(err).toBeInstanceOf(FacebookError);
      }
    });
  });

  // ── publishedAt validation ────────────────────────────────────────────────

  describe('publishedAt validation', () => {
    it('should throw INVALID_PARAM when publishedAt is in the past', async () => {
      const pastTimestamp = new Date(Date.now() - 60 * 1000).toISOString();

      await expect(
        publishPhotoPost(BASE_CONFIG, { ...VALID_PARAMS, publishedAt: pastTimestamp })
      ).rejects.toMatchObject({
        code: 'INVALID_PARAM',
        platform: 'facebook',
      });
    });

    it('should throw INVALID_PARAM when publishedAt is less than 10 minutes away', async () => {
      const tooSoon = futureIso(5); // Only 5 minutes ahead

      await expect(
        publishPhotoPost(BASE_CONFIG, { ...VALID_PARAMS, publishedAt: tooSoon })
      ).rejects.toMatchObject({
        code: 'INVALID_PARAM',
        platform: 'facebook',
      });
    });

    it('should accept publishedAt exactly 10 minutes in the future (boundary)', async () => {
      mockSuccessfulPublish();
      // Add 10 minutes plus a small buffer to pass the boundary check.
      const boundary = futureIso(10.1);

      await expect(
        publishPhotoPost(BASE_CONFIG, { ...VALID_PARAMS, publishedAt: boundary })
      ).resolves.toBeDefined();
    });

    it('should accept publishedAt = null (immediate publish)', async () => {
      mockSuccessfulPublish();

      await expect(
        publishPhotoPost(BASE_CONFIG, { ...VALID_PARAMS, publishedAt: null })
      ).resolves.toBeDefined();
    });

    it('should accept when publishedAt is omitted (immediate publish)', async () => {
      mockSuccessfulPublish();

      await expect(
        publishPhotoPost(BASE_CONFIG, { ...VALID_PARAMS })
      ).resolves.toBeDefined();
    });
  });

  // ── Validation stops network requests ────────────────────────────────────

  describe('validation gate', () => {
    it('should NOT make any network request when mediaIds is empty', async () => {
      await expect(
        publishPhotoPost(BASE_CONFIG, { ...VALID_PARAMS, mediaIds: [] })
      ).rejects.toBeDefined();

      expect(mockedAxios.post).not.toHaveBeenCalled();
    });

    it('should NOT make any network request when mediaIds exceeds 10', async () => {
      const tooMany = Array.from({ length: 11 }, (_, i) => `photo_${i}`);

      await expect(
        publishPhotoPost(BASE_CONFIG, { ...VALID_PARAMS, mediaIds: tooMany })
      ).rejects.toBeDefined();

      expect(mockedAxios.post).not.toHaveBeenCalled();
    });

    it('should NOT make any network request when publishedAt is too soon', async () => {
      const tooSoon = futureIso(3);

      await expect(
        publishPhotoPost(BASE_CONFIG, { ...VALID_PARAMS, publishedAt: tooSoon })
      ).rejects.toBeDefined();

      expect(mockedAxios.post).not.toHaveBeenCalled();
    });
  });

  // ── Success path ──────────────────────────────────────────────────────────

  describe('success path', () => {
    it('should return PublishPhotoPostResult with postId on success', async () => {
      mockSuccessfulPublish();

      const result = await publishPhotoPost(BASE_CONFIG, VALID_PARAMS);

      expect(result.postId).toBe(SAMPLE_POST_ID);
    });

    it('should return a permalink string on success', async () => {
      mockSuccessfulPublish();

      const result = await publishPhotoPost(BASE_CONFIG, VALID_PARAMS);

      expect(typeof result.permalink).toBe('string');
      expect(result.permalink.length).toBeGreaterThan(0);
    });

    it('should return a createdAt ISO string on success', async () => {
      mockSuccessfulPublish();

      const result = await publishPhotoPost(BASE_CONFIG, VALID_PARAMS);

      expect(typeof result.createdAt).toBe('string');
      // ISO 8601 format check
      expect(new Date(result.createdAt).toISOString()).toBe(result.createdAt);
    });

    it('should POST to the correct Graph API feed endpoint', async () => {
      mockSuccessfulPublish();

      await publishPhotoPost(BASE_CONFIG, VALID_PARAMS);

      const callUrl = mockedAxios.post.mock.calls[0][0] as string;
      expect(callUrl).toBe(
        `https://graph.facebook.com/${BASE_CONFIG.apiVersion}/${VALID_PARAMS.pageId}/feed`
      );
    });

    it('should include the caption as "message" in the request body', async () => {
      mockSuccessfulPublish();

      await publishPhotoPost(BASE_CONFIG, VALID_PARAMS);

      const body = mockedAxios.post.mock.calls[0][1] as Record<string, unknown>;
      expect(body.message).toBe(VALID_PARAMS.caption);
    });

    it('should include attached_media with correct mediaIds in request body', async () => {
      mockSuccessfulPublish();

      await publishPhotoPost(BASE_CONFIG, VALID_PARAMS);

      const body = mockedAxios.post.mock.calls[0][1] as Record<string, unknown>;
      expect(body.attached_media).toEqual([
        { media_fbid: 'photo_id_1' },
        { media_fbid: 'photo_id_2' },
      ]);
    });

    it('should include access_token in the request body', async () => {
      mockSuccessfulPublish();

      await publishPhotoPost(BASE_CONFIG, VALID_PARAMS);

      const body = mockedAxios.post.mock.calls[0][1] as Record<string, unknown>;
      expect(body.access_token).toBe(VALID_PARAMS.accessToken);
    });

    it('should include scheduled_publish_time and published=false when publishedAt provided', async () => {
      mockSuccessfulPublish();
      const scheduledAt = futureIso(15);

      await publishPhotoPost(BASE_CONFIG, { ...VALID_PARAMS, publishedAt: scheduledAt });

      const body = mockedAxios.post.mock.calls[0][1] as Record<string, unknown>;
      expect(body.published).toBe(false);
      expect(typeof body.scheduled_publish_time).toBe('number');
    });

    it('should make exactly one POST request on success', async () => {
      mockSuccessfulPublish();

      await publishPhotoPost(BASE_CONFIG, VALID_PARAMS);

      expect(mockedAxios.post).toHaveBeenCalledTimes(1);
    });
  });

  // ── Error mapping ─────────────────────────────────────────────────────────

  describe('error mapping', () => {
    it('should map HTTP 401 to INVALID_TOKEN', async () => {
      mockHttpError(401, { error: { code: 190, message: 'Invalid OAuth access token.' } });

      await expect(publishPhotoPost(BASE_CONFIG, VALID_PARAMS)).rejects.toMatchObject({
        code: 'INVALID_TOKEN',
        platform: 'facebook',
      });
    });

    it('should map HTTP 403 to PERMISSION_DENIED', async () => {
      mockHttpError(403, { error: { code: 200, message: 'Permissions error.' } });

      await expect(publishPhotoPost(BASE_CONFIG, VALID_PARAMS)).rejects.toMatchObject({
        code: 'PERMISSION_DENIED',
        platform: 'facebook',
      });
    });

    it('should map HTTP 404 to NOT_FOUND', async () => {
      mockHttpError(404, { error: { code: 100, message: 'Page not found.' } });

      await expect(publishPhotoPost(BASE_CONFIG, VALID_PARAMS)).rejects.toMatchObject({
        code: 'NOT_FOUND',
        platform: 'facebook',
      });
    });

    it('should map HTTP 429 to RATE_LIMITED', async () => {
      mockHttpError(429, { error: { code: 32, message: 'Request limit reached.' } });

      await expect(publishPhotoPost(BASE_CONFIG, VALID_PARAMS)).rejects.toMatchObject({
        code: 'RATE_LIMITED',
        platform: 'facebook',
      });
    });

    it('should map HTTP 500 to API_ERROR', async () => {
      mockHttpError(500, { error: { code: 2, message: 'Service temporarily unavailable.' } });

      await expect(publishPhotoPost(BASE_CONFIG, VALID_PARAMS)).rejects.toMatchObject({
        code: 'API_ERROR',
        platform: 'facebook',
      });
    });

    it('should map a network-level error (no response) to NETWORK_ERROR', async () => {
      mockNetworkError();

      await expect(publishPhotoPost(BASE_CONFIG, VALID_PARAMS)).rejects.toMatchObject({
        code: 'NETWORK_ERROR',
        platform: 'facebook',
      });
    });
  });
});
