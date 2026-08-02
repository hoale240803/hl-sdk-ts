/**
 * @fileoverview Unit tests for `getPostList` (facebook.post module).
 *
 * Coverage:
 *  - Returns paginated list of posts with correct shape
 *  - Defaults limit to 20 when not provided
 *  - Clamps limit below 1 to 1 with a WARNING log
 *  - Clamps limit above 100 to 100 with a WARNING log
 *  - Does NOT throw when limit is out of range (clamp behavior)
 *  - Sends the `after` cursor in query params when provided
 *  - Omits `after` from query params when not provided
 *  - GETs from the correct Graph API posts endpoint
 *  - Includes access_token in query params
 *  - Maps raw Graph API posts to the normalized Post shape
 *  - Returns empty posts array when data is empty
 *  - Returns paging.after cursor from the response
 *  - Returns paging.next as null when absent from the response
 *  - Maps HTTP 401 → INVALID_TOKEN
 *  - Maps HTTP 403 → PERMISSION_DENIED
 *  - Maps HTTP 404 → NOT_FOUND
 *  - Maps HTTP 429 → RATE_LIMITED
 *  - Maps HTTP 5xx → API_ERROR
 *  - Maps network failure → NETWORK_ERROR
 */

import axios from 'axios';
import { getPostList } from '../../src/services/FacebookPostService';
import { FacebookConfig } from '../../src/types/facebook.types';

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
  pageId: '111222333',
  accessToken: 'EAABsb-test-page-token',
};

/** A sample raw Graph API post item. */
const SAMPLE_RAW_POST = {
  id: '111222333_444555666',
  message: 'Hello world!',
  attachments: {
    data: [
      {
        media: { image: { src: 'https://example.com/photo1.jpg' } },
      },
    ],
  },
  created_time: '2024-01-01T10:00:00+0000',
  permalink_url: 'https://www.facebook.com/111222333/posts/444555666',
};

/** A sample raw Graph API post with multiple photos (album). */
const SAMPLE_RAW_MULTI_PHOTO_POST = {
  id: '111222333_777888999',
  message: 'Multi photo post',
  attachments: {
    data: [
      {
        subattachments: {
          data: [
            { media: { image: { src: 'https://example.com/photo1.jpg' } } },
            { media: { image: { src: 'https://example.com/photo2.jpg' } } },
          ],
        },
      },
    ],
  },
  created_time: '2024-01-02T10:00:00+0000',
  permalink_url: 'https://www.facebook.com/111222333/posts/777888999',
};

// ---------------------------------------------------------------------------
// Helpers to configure axios mocks
// ---------------------------------------------------------------------------

/**
 * Configures `mockedAxios.get` to return a successful post list response.
 *
 * @param posts       - Array of raw post items to return.
 * @param afterCursor - Optional pagination cursor.
 * @param nextUrl     - Optional URL to the next page.
 */
function mockSuccessfulList(
  posts: unknown[] = [SAMPLE_RAW_POST],
  afterCursor?: string,
  nextUrl?: string
): void {
  mockedAxios.get.mockResolvedValueOnce({
    data: {
      data: posts,
      paging: {
        cursors: { after: afterCursor },
        next: nextUrl,
      },
    },
  });
}

/**
 * Configures `mockedAxios.get` to reject with an HTTP error response.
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
  mockedAxios.get.mockRejectedValueOnce(axiosError);
}

/**
 * Configures `mockedAxios.get` to reject with a network error (no response).
 */
function mockNetworkError(): void {
  const axiosError = {
    request: {},
    response: undefined,
    message: 'Network Error',
  };
  mockedAxios.get.mockRejectedValueOnce(axiosError);
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('getPostList', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  // ── Limit clamping ────────────────────────────────────────────────────────

  describe('limit clamping', () => {
    it('should default limit to 20 when not provided', async () => {
      mockSuccessfulList();

      await getPostList(BASE_CONFIG, VALID_PARAMS);

      const queryParams = mockedAxios.get.mock.calls[0][1]?.params as Record<string, unknown>;
      expect(queryParams.limit).toBe(20);
    });

    it('should clamp limit below 1 to 1 and emit a warning', async () => {
      mockSuccessfulList();
      const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});

      await getPostList(BASE_CONFIG, { ...VALID_PARAMS, limit: 0 });

      const queryParams = mockedAxios.get.mock.calls[0][1]?.params as Record<string, unknown>;
      expect(queryParams.limit).toBe(1);
      expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('Clamping'));

      warnSpy.mockRestore();
    });

    it('should clamp limit above 100 to 100 and emit a warning', async () => {
      mockSuccessfulList();
      const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});

      await getPostList(BASE_CONFIG, { ...VALID_PARAMS, limit: 200 });

      const queryParams = mockedAxios.get.mock.calls[0][1]?.params as Record<string, unknown>;
      expect(queryParams.limit).toBe(100);
      expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('Clamping'));

      warnSpy.mockRestore();
    });

    it('should NOT throw when limit is out of range (clamping behavior)', async () => {
      mockSuccessfulList();

      await expect(
        getPostList(BASE_CONFIG, { ...VALID_PARAMS, limit: 999 })
      ).resolves.toBeDefined();
    });

    it('should use the exact limit when within valid range', async () => {
      mockSuccessfulList();

      await getPostList(BASE_CONFIG, { ...VALID_PARAMS, limit: 50 });

      const queryParams = mockedAxios.get.mock.calls[0][1]?.params as Record<string, unknown>;
      expect(queryParams.limit).toBe(50);
    });
  });

  // ── Pagination cursor ─────────────────────────────────────────────────────

  describe('pagination cursor', () => {
    it('should send the `after` cursor in query params when provided', async () => {
      mockSuccessfulList();

      await getPostList(BASE_CONFIG, { ...VALID_PARAMS, after: 'cursor_abc' });

      const queryParams = mockedAxios.get.mock.calls[0][1]?.params as Record<string, unknown>;
      expect(queryParams.after).toBe('cursor_abc');
    });

    it('should omit `after` from query params when not provided', async () => {
      mockSuccessfulList();

      await getPostList(BASE_CONFIG, VALID_PARAMS);

      const queryParams = mockedAxios.get.mock.calls[0][1]?.params as Record<string, unknown>;
      expect(queryParams.after).toBeUndefined();
    });
  });

  // ── Endpoint and auth ─────────────────────────────────────────────────────

  describe('endpoint and authentication', () => {
    it('should GET from the correct Graph API posts endpoint', async () => {
      mockSuccessfulList();

      await getPostList(BASE_CONFIG, VALID_PARAMS);

      const callUrl = mockedAxios.get.mock.calls[0][0] as string;
      expect(callUrl).toBe(
        `https://graph.facebook.com/${BASE_CONFIG.apiVersion}/${VALID_PARAMS.pageId}/posts`
      );
    });

    it('should include access_token in query params', async () => {
      mockSuccessfulList();

      await getPostList(BASE_CONFIG, VALID_PARAMS);

      const queryParams = mockedAxios.get.mock.calls[0][1]?.params as Record<string, unknown>;
      expect(queryParams.access_token).toBe(VALID_PARAMS.accessToken);
    });

    it('should make exactly one GET request on success', async () => {
      mockSuccessfulList();

      await getPostList(BASE_CONFIG, VALID_PARAMS);

      expect(mockedAxios.get).toHaveBeenCalledTimes(1);
    });
  });

  // ── Post mapping ──────────────────────────────────────────────────────────

  describe('post data mapping', () => {
    it('should map a raw Graph API post to the normalized Post shape', async () => {
      mockSuccessfulList([SAMPLE_RAW_POST]);

      const { posts } = await getPostList(BASE_CONFIG, VALID_PARAMS);

      expect(posts).toHaveLength(1);
      expect(posts[0]).toMatchObject({
        postId: '111222333_444555666',
        caption: 'Hello world!',
        createdAt: '2024-01-01T10:00:00+0000',
        permalink: 'https://www.facebook.com/111222333/posts/444555666',
      });
    });

    it('should extract single photo URL from post attachments', async () => {
      mockSuccessfulList([SAMPLE_RAW_POST]);

      const { posts } = await getPostList(BASE_CONFIG, VALID_PARAMS);

      expect(posts[0].mediaUrls).toEqual(['https://example.com/photo1.jpg']);
    });

    it('should extract multiple photo URLs from album subattachments', async () => {
      mockSuccessfulList([SAMPLE_RAW_MULTI_PHOTO_POST]);

      const { posts } = await getPostList(BASE_CONFIG, VALID_PARAMS);

      expect(posts[0].mediaUrls).toEqual([
        'https://example.com/photo1.jpg',
        'https://example.com/photo2.jpg',
      ]);
    });

    it('should return empty mediaUrls when post has no attachments', async () => {
      const postWithoutAttachments = {
        ...SAMPLE_RAW_POST,
        attachments: undefined,
      } as unknown;
      mockSuccessfulList([postWithoutAttachments]);

      const { posts } = await getPostList(BASE_CONFIG, VALID_PARAMS);

      expect(posts[0].mediaUrls).toEqual([]);
    });

    it('should return caption as empty string when message is absent', async () => {
      const postWithoutMessage = {
        ...SAMPLE_RAW_POST,
        message: undefined,
      } as unknown;
      mockSuccessfulList([postWithoutMessage]);

      const { posts } = await getPostList(BASE_CONFIG, VALID_PARAMS);

      expect(posts[0].caption).toBe('');
    });

    it('should return empty posts array when API returns no data', async () => {
      mockSuccessfulList([]);

      const { posts } = await getPostList(BASE_CONFIG, VALID_PARAMS);

      expect(posts).toHaveLength(0);
    });

    it('should return multiple posts correctly mapped', async () => {
      mockSuccessfulList([SAMPLE_RAW_POST, SAMPLE_RAW_MULTI_PHOTO_POST]);

      const { posts } = await getPostList(BASE_CONFIG, VALID_PARAMS);

      expect(posts).toHaveLength(2);
      expect(posts[0].postId).toBe('111222333_444555666');
      expect(posts[1].postId).toBe('111222333_777888999');
    });
  });

  // ── Paging ────────────────────────────────────────────────────────────────

  describe('paging', () => {
    it('should return the after cursor from the response paging', async () => {
      mockSuccessfulList([SAMPLE_RAW_POST], 'next_cursor_xyz');

      const { paging } = await getPostList(BASE_CONFIG, VALID_PARAMS);

      expect(paging.after).toBe('next_cursor_xyz');
    });

    it('should return paging.after as null when no cursor is returned', async () => {
      mockSuccessfulList([SAMPLE_RAW_POST], undefined, undefined);

      const { paging } = await getPostList(BASE_CONFIG, VALID_PARAMS);

      expect(paging.after).toBeNull();
    });

    it('should return paging.next as null when absent from the response', async () => {
      mockSuccessfulList([SAMPLE_RAW_POST], 'some_cursor', undefined);

      const { paging } = await getPostList(BASE_CONFIG, VALID_PARAMS);

      expect(paging.next).toBeNull();
    });

    it('should return paging.next URL when present', async () => {
      const nextUrl = 'https://graph.facebook.com/v19.0/111222333/posts?after=next_cursor';
      mockSuccessfulList([SAMPLE_RAW_POST], 'next_cursor', nextUrl);

      const { paging } = await getPostList(BASE_CONFIG, VALID_PARAMS);

      expect(paging.next).toBe(nextUrl);
    });
  });

  // ── Error mapping ─────────────────────────────────────────────────────────

  describe('error mapping', () => {
    it('should map HTTP 401 to INVALID_TOKEN', async () => {
      mockHttpError(401, { error: { code: 190, message: 'Invalid OAuth access token.' } });

      await expect(getPostList(BASE_CONFIG, VALID_PARAMS)).rejects.toMatchObject({
        code: 'INVALID_TOKEN',
        platform: 'facebook',
      });
    });

    it('should map HTTP 403 to PERMISSION_DENIED', async () => {
      mockHttpError(403, { error: { code: 200, message: 'Permissions error.' } });

      await expect(getPostList(BASE_CONFIG, VALID_PARAMS)).rejects.toMatchObject({
        code: 'PERMISSION_DENIED',
        platform: 'facebook',
      });
    });

    it('should map HTTP 404 to NOT_FOUND', async () => {
      mockHttpError(404, { error: { code: 100, message: 'Page not found.' } });

      await expect(getPostList(BASE_CONFIG, VALID_PARAMS)).rejects.toMatchObject({
        code: 'NOT_FOUND',
        platform: 'facebook',
      });
    });

    it('should map HTTP 429 to RATE_LIMITED', async () => {
      mockHttpError(429, { error: { code: 32, message: 'Request limit reached.' } });

      await expect(getPostList(BASE_CONFIG, VALID_PARAMS)).rejects.toMatchObject({
        code: 'RATE_LIMITED',
        platform: 'facebook',
      });
    });

    it('should map HTTP 500 to API_ERROR', async () => {
      mockHttpError(500, { error: { code: 2, message: 'Service temporarily unavailable.' } });

      await expect(getPostList(BASE_CONFIG, VALID_PARAMS)).rejects.toMatchObject({
        code: 'API_ERROR',
        platform: 'facebook',
      });
    });

    it('should map a network-level error (no response) to NETWORK_ERROR', async () => {
      mockNetworkError();

      await expect(getPostList(BASE_CONFIG, VALID_PARAMS)).rejects.toMatchObject({
        code: 'NETWORK_ERROR',
        platform: 'facebook',
      });
    });
  });
});
