/**
 * @fileoverview Unit tests for `publishContainer` (instagram.post module).
 *
 * Coverage:
 *  - Throws MISSING_PARAM when required params are empty
 *  - Maps publish-limit / HTTP 429 → RATE_LIMITED
 *  - Maps already-published Graph errors → ALREADY_PUBLISHED
 *  - Maps expired-container Graph errors → CONTAINER_EXPIRED
 *  - Maps HTTP 401 → INVALID_TOKEN
 *  - Maps network failure → NETWORK_ERROR
 *  - Returns { postId, permalink, timestamp } on success
 *  - POSTs to the correct media_publish endpoint with creation_id
 */

import axios from 'axios';
import { publishContainer } from '@/services/instagram';
import { InstagramConfig } from '@/types/instagram';
import { InstagramError } from '@/errors/instagram';

// ---------------------------------------------------------------------------
// Mock axios globally for this test suite
// ---------------------------------------------------------------------------

jest.mock('axios');
const mockedAxios = axios as jest.Mocked<typeof axios>;

// ---------------------------------------------------------------------------
// Test fixture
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

/** Valid call parameters used across success / error-mapping tests. */
const VALID_PARAMS = {
  igAccountId: '17841400000000000',
  accessToken: 'page-access-token',
  containerId: '17890000000000001',
};

/** Sample media ID returned by media_publish. */
const POST_ID = '17895695668004550';

/** Sample permalink returned by the follow-up media GET. */
const PERMALINK = 'https://www.instagram.com/p/ABC123/';

/** Sample timestamp returned by the follow-up media GET. */
const TIMESTAMP = '2024-06-01T12:00:00+0000';

// ---------------------------------------------------------------------------
// Helpers to configure axios mocks
// ---------------------------------------------------------------------------

/**
 * Configures a successful publish + media-detail fetch sequence.
 */
function mockSuccessfulPublish(): void {
  mockedAxios.post.mockResolvedValueOnce({
    data: { id: POST_ID },
  });
  mockedAxios.get.mockResolvedValueOnce({
    data: { id: POST_ID, permalink: PERMALINK, timestamp: TIMESTAMP },
  });
}

/**
 * Configures `mockedAxios.post` to reject with a Content Publishing rate-limit error.
 */
function mockPublishRateLimitError(): void {
  const axiosError = {
    response: {
      status: 400,
      data: {
        error: {
          code: 9,
          error_subcode: 2207042,
          message:
            'You reached maximum number of posts that is allowed to be published by Content Publishing API.',
        },
      },
    },
    request: {},
    message: 'Request failed with status code 400',
  };
  mockedAxios.post.mockRejectedValueOnce(axiosError);
}

/**
 * Configures `mockedAxios.post` to reject with an already-published container error.
 */
function mockAlreadyPublishedError(): void {
  const axiosError = {
    response: {
      status: 400,
      data: {
        error: {
          message: 'This container has already been published.',
        },
      },
    },
    request: {},
    message: 'Request failed with status code 400',
  };
  mockedAxios.post.mockRejectedValueOnce(axiosError);
}

/**
 * Configures `mockedAxios.post` to reject with an expired-container error.
 */
function mockContainerExpiredError(): void {
  const axiosError = {
    response: {
      status: 400,
      data: {
        error: {
          code: -2,
          error_subcode: 2207020,
          message: 'The media you are trying to access has expired. Please try to upload again.',
        },
      },
    },
    request: {},
    message: 'Request failed with status code 400',
  };
  mockedAxios.post.mockRejectedValueOnce(axiosError);
}

/**
 * Configures `mockedAxios.post` to reject with an HTTP 401 Unauthorized error.
 */
function mockUnauthorizedError(): void {
  const axiosError = {
    response: {
      status: 401,
      data: { error: { code: 190, message: 'Invalid OAuth access token.' } },
    },
    request: {},
    message: 'Request failed with status code 401',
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

describe('publishContainer', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  // -------------------------------------------------------------------------
  // Validation
  // -------------------------------------------------------------------------

  it('throws MISSING_PARAM when igAccountId is empty', async () => {
    await expect(
      publishContainer(BASE_CONFIG, { ...VALID_PARAMS, igAccountId: '' })
    ).rejects.toMatchObject({ code: 'MISSING_PARAM' });

    expect(mockedAxios.post).not.toHaveBeenCalled();
  });

  it('throws MISSING_PARAM when accessToken is empty', async () => {
    await expect(
      publishContainer(BASE_CONFIG, { ...VALID_PARAMS, accessToken: '   ' })
    ).rejects.toMatchObject({ code: 'MISSING_PARAM' });

    expect(mockedAxios.post).not.toHaveBeenCalled();
  });

  it('throws MISSING_PARAM when containerId is empty', async () => {
    await expect(
      publishContainer(BASE_CONFIG, { ...VALID_PARAMS, containerId: '' })
    ).rejects.toMatchObject({ code: 'MISSING_PARAM' });

    expect(mockedAxios.post).not.toHaveBeenCalled();
  });

  // -------------------------------------------------------------------------
  // Success path
  // -------------------------------------------------------------------------

  it('returns postId, permalink, and timestamp on success', async () => {
    mockSuccessfulPublish();

    const result = await publishContainer(BASE_CONFIG, VALID_PARAMS);

    expect(result).toEqual({
      postId: POST_ID,
      permalink: PERMALINK,
      timestamp: TIMESTAMP,
    });
  });

  it('POSTs to the media_publish endpoint with creation_id', async () => {
    mockSuccessfulPublish();

    await publishContainer(BASE_CONFIG, VALID_PARAMS);

    expect(mockedAxios.post).toHaveBeenCalledWith(
      `https://graph.facebook.com/v19.0/${VALID_PARAMS.igAccountId}/media_publish`,
      {
        creation_id: VALID_PARAMS.containerId,
        access_token: VALID_PARAMS.accessToken,
      },
      { timeout: BASE_CONFIG.timeout }
    );
  });

  it('GETs permalink and timestamp after a successful publish', async () => {
    mockSuccessfulPublish();

    await publishContainer(BASE_CONFIG, VALID_PARAMS);

    expect(mockedAxios.get).toHaveBeenCalledWith(
      `https://graph.facebook.com/v19.0/${POST_ID}`,
      {
        params: {
          fields: 'permalink,timestamp',
          access_token: VALID_PARAMS.accessToken,
        },
        timeout: BASE_CONFIG.timeout,
      }
    );
  });

  // -------------------------------------------------------------------------
  // Error mapping (spec §2.3 / §3)
  // -------------------------------------------------------------------------

  it('maps publish-limit Graph error → RATE_LIMITED', async () => {
    mockPublishRateLimitError();

    await expect(publishContainer(BASE_CONFIG, VALID_PARAMS)).rejects.toMatchObject({
      code: 'RATE_LIMITED',
      platform: 'instagram',
    });
  });

  it('maps HTTP 429 → RATE_LIMITED', async () => {
    mockedAxios.post.mockRejectedValueOnce({
      response: {
        status: 429,
        data: { error: { message: 'Application request limit reached' } },
      },
      request: {},
      message: 'Request failed with status code 429',
    });

    await expect(publishContainer(BASE_CONFIG, VALID_PARAMS)).rejects.toMatchObject({
      code: 'RATE_LIMITED',
    });
  });

  it('maps already-published Graph error → ALREADY_PUBLISHED', async () => {
    mockAlreadyPublishedError();

    const error = await publishContainer(BASE_CONFIG, VALID_PARAMS).catch((err) => err);

    expect(error).toBeInstanceOf(InstagramError);
    expect(error.code).toBe('ALREADY_PUBLISHED');
  });

  it('maps expired-container Graph error → CONTAINER_EXPIRED', async () => {
    mockContainerExpiredError();

    await expect(publishContainer(BASE_CONFIG, VALID_PARAMS)).rejects.toMatchObject({
      code: 'CONTAINER_EXPIRED',
      platform: 'instagram',
    });
  });

  it('maps HTTP 401 → INVALID_TOKEN', async () => {
    mockUnauthorizedError();

    await expect(publishContainer(BASE_CONFIG, VALID_PARAMS)).rejects.toMatchObject({
      code: 'INVALID_TOKEN',
    });
  });

  it('maps network failure → NETWORK_ERROR', async () => {
    mockNetworkError();

    await expect(publishContainer(BASE_CONFIG, VALID_PARAMS)).rejects.toMatchObject({
      code: 'NETWORK_ERROR',
    });
  });
});
