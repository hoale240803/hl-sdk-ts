/**
 * @fileoverview Unit tests for `getPostList` (instagram.post module).
 *
 * Coverage:
 *  - Throws MISSING_PARAM when required params are empty
 *  - Defaults limit to 20 when not provided
 *  - Clamps limit below 1 to 1 with a WARNING log
 *  - Clamps limit above 100 to 100 with a WARNING log
 *  - Returns posts + paging on success
 *  - Maps raw Graph API media items to the normalized InstagramPost shape
 *  - Sends the `after` cursor when provided
 *  - Uses default fields when omitted
 *  - Maps HTTP 401 → INVALID_TOKEN
 *  - Maps HTTP 403 → PERMISSION_DENIED
 *  - Maps network failure → NETWORK_ERROR
 */

import axios from 'axios';
import { getPostList } from '@/services/instagram';
import { InstagramConfig } from '@/types/instagram';

// ---------------------------------------------------------------------------
// Mock axios globally for this test suite
// ---------------------------------------------------------------------------

jest.mock('axios');
const mockedAxios = axios as jest.Mocked<typeof axios>;

// ---------------------------------------------------------------------------
// Test fixtures
// ---------------------------------------------------------------------------

/** Minimal valid config used across all tests. */
const BASE_CONFIG: InstagramConfig = {
  appId: 'test-app-id',
  appSecret: 'test-app-secret',
  redirectUri: 'https://example.com/callback',
  apiVersion: 'v19.0',
  defaultScopes: [
    'instagram_basic',
    'instagram_content_publish',
    'instagram_manage_insights',
    'pages_show_list',
    'pages_read_engagement',
  ],
  timeout: 10_000,
};

/** Valid base parameters used across tests. */
const VALID_PARAMS = {
  igAccountId: '17841400000000000',
  accessToken: 'page-access-token',
};

/** A sample raw Graph API media item. */
const SAMPLE_RAW_POST = {
  id: '17895695668004550',
  caption: 'Hello Instagram!',
  media_url: 'https://cdn.example.com/photo.jpg',
  media_type: 'IMAGE',
  timestamp: '2024-06-01T12:00:00+0000',
  permalink: 'https://www.instagram.com/p/ABC123/',
};

// ---------------------------------------------------------------------------
// Helpers to configure axios mocks
// ---------------------------------------------------------------------------

/**
 * Configures `mockedAxios.get` to return a successful post list response.
 *
 * @param posts       - Array of raw media items to return.
 * @param afterCursor - Optional pagination cursor.
 * @param nextUrl     - Optional next-page URL.
 */
function mockSuccessfulPostList(
  posts: typeof SAMPLE_RAW_POST[] = [SAMPLE_RAW_POST],
  afterCursor?: string,
  nextUrl?: string
): void {
  mockedAxios.get.mockResolvedValueOnce({
    data: {
      data: posts,
      paging: {
        cursors: afterCursor !== undefined ? { after: afterCursor } : undefined,
        next: nextUrl,
      },
    },
  });
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('getPostList', () => {
  let warnSpy: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  });

  afterEach(() => {
    warnSpy.mockRestore();
  });

  // -------------------------------------------------------------------------
  // Validation
  // -------------------------------------------------------------------------

  it('throws MISSING_PARAM when igAccountId is empty', async () => {
    await expect(
      getPostList(BASE_CONFIG, { ...VALID_PARAMS, igAccountId: '' })
    ).rejects.toMatchObject({ code: 'MISSING_PARAM' });

    expect(mockedAxios.get).not.toHaveBeenCalled();
  });

  it('throws MISSING_PARAM when accessToken is empty', async () => {
    await expect(
      getPostList(BASE_CONFIG, { ...VALID_PARAMS, accessToken: '  ' })
    ).rejects.toMatchObject({ code: 'MISSING_PARAM' });

    expect(mockedAxios.get).not.toHaveBeenCalled();
  });

  // -------------------------------------------------------------------------
  // Limit clamping (spec §2.3)
  // -------------------------------------------------------------------------

  it('defaults limit to 20 when not provided', async () => {
    mockSuccessfulPostList();

    await getPostList(BASE_CONFIG, VALID_PARAMS);

    expect(mockedAxios.get).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({
        params: expect.objectContaining({ limit: 20 }),
      })
    );
    expect(warnSpy).not.toHaveBeenCalled();
  });

  it('clamps limit below 1 to 1 and emits WARNING', async () => {
    mockSuccessfulPostList();

    await getPostList(BASE_CONFIG, { ...VALID_PARAMS, limit: 0 });

    expect(mockedAxios.get).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({
        params: expect.objectContaining({ limit: 1 }),
      })
    );
    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining('[InstagramSDK] getPostList')
    );
  });

  it('clamps limit above 100 to 100 and emits WARNING', async () => {
    mockSuccessfulPostList();

    await getPostList(BASE_CONFIG, { ...VALID_PARAMS, limit: 250 });

    expect(mockedAxios.get).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({
        params: expect.objectContaining({ limit: 100 }),
      })
    );
    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining('[InstagramSDK] getPostList')
    );
  });

  it('does not throw when limit is out of range', async () => {
    mockSuccessfulPostList();

    await expect(
      getPostList(BASE_CONFIG, { ...VALID_PARAMS, limit: -5 })
    ).resolves.toBeDefined();
  });

  // -------------------------------------------------------------------------
  // Success path
  // -------------------------------------------------------------------------

  it('returns posts and paging on success', async () => {
    mockSuccessfulPostList([SAMPLE_RAW_POST], 'cursor-abc', 'https://graph.facebook.com/next');

    const result = await getPostList(BASE_CONFIG, VALID_PARAMS);

    expect(result.posts).toHaveLength(1);
    expect(result.posts[0]).toEqual({
      postId: SAMPLE_RAW_POST.id,
      caption: SAMPLE_RAW_POST.caption,
      mediaUrl: SAMPLE_RAW_POST.media_url,
      mediaType: SAMPLE_RAW_POST.media_type,
      timestamp: SAMPLE_RAW_POST.timestamp,
      permalink: SAMPLE_RAW_POST.permalink,
    });
    expect(result.paging).toEqual({
      after: 'cursor-abc',
      next: 'https://graph.facebook.com/next',
    });
  });

  it('returns empty posts and null paging when data is empty', async () => {
    mockedAxios.get.mockResolvedValueOnce({
      data: { data: [] },
    });

    const result = await getPostList(BASE_CONFIG, VALID_PARAMS);

    expect(result.posts).toEqual([]);
    expect(result.paging).toEqual({ after: null, next: null });
  });

  it('GETs from the correct media list endpoint', async () => {
    mockSuccessfulPostList();

    await getPostList(BASE_CONFIG, VALID_PARAMS);

    expect(mockedAxios.get).toHaveBeenCalledWith(
      `https://graph.facebook.com/v19.0/${VALID_PARAMS.igAccountId}/media`,
      expect.objectContaining({
        timeout: BASE_CONFIG.timeout,
      })
    );
  });

  it('uses default fields when fields are omitted', async () => {
    mockSuccessfulPostList();

    await getPostList(BASE_CONFIG, VALID_PARAMS);

    expect(mockedAxios.get).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({
        params: expect.objectContaining({
          fields: 'id,caption,media_url,timestamp,permalink,media_type',
          access_token: VALID_PARAMS.accessToken,
        }),
      })
    );
  });

  it('sends the after cursor when provided', async () => {
    mockSuccessfulPostList();

    await getPostList(BASE_CONFIG, { ...VALID_PARAMS, after: 'cursor-xyz' });

    expect(mockedAxios.get).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({
        params: expect.objectContaining({ after: 'cursor-xyz' }),
      })
    );
  });

  it('omits after from query params when not provided', async () => {
    mockSuccessfulPostList();

    await getPostList(BASE_CONFIG, VALID_PARAMS);

    const callParams = mockedAxios.get.mock.calls[0][1]?.params as Record<string, unknown>;
    expect(callParams).not.toHaveProperty('after');
  });

  // -------------------------------------------------------------------------
  // Error mapping
  // -------------------------------------------------------------------------

  it('maps HTTP 401 → INVALID_TOKEN', async () => {
    mockedAxios.get.mockRejectedValueOnce({
      response: {
        status: 401,
        data: { error: { code: 190, message: 'Invalid OAuth access token.' } },
      },
      request: {},
      message: 'Request failed with status code 401',
    });

    await expect(getPostList(BASE_CONFIG, VALID_PARAMS)).rejects.toMatchObject({
      code: 'INVALID_TOKEN',
    });
  });

  it('maps HTTP 403 → PERMISSION_DENIED', async () => {
    mockedAxios.get.mockRejectedValueOnce({
      response: {
        status: 403,
        data: { error: { code: 200, message: '(#200) Permissions error' } },
      },
      request: {},
      message: 'Request failed with status code 403',
    });

    await expect(getPostList(BASE_CONFIG, VALID_PARAMS)).rejects.toMatchObject({
      code: 'PERMISSION_DENIED',
    });
  });

  it('maps network failure → NETWORK_ERROR', async () => {
    mockedAxios.get.mockRejectedValueOnce({
      request: {},
      response: undefined,
      message: 'Network Error',
    });

    await expect(getPostList(BASE_CONFIG, VALID_PARAMS)).rejects.toMatchObject({
      code: 'NETWORK_ERROR',
    });
  });
});
