/**
 * @fileoverview Unit tests for `getPostInsights` (instagram.analytics module).
 *
 * Coverage:
 *  - Throws MISSING_PARAM when postId is empty
 *  - Throws MISSING_PARAM when accessToken is empty
 *  - Does NOT make a network request when required params are missing
 *  - Uses the default metric set when metrics is omitted
 *  - Uses the default metric set when metrics is an empty array
 *  - Sends caller-supplied metrics when provided
 *  - GETs from the correct Graph API insights endpoint
 *  - Includes access_token in query params
 *  - Maps impressions → views
 *  - Maps reach / likes / comments / shares / saved
 *  - Returns 0 for fields whose metrics are absent from the response
 *  - Throws INVALID_PARAM when the API rejects an invalid metric name
 *  - Maps Personal account / Insights permission → PERMISSION_DENIED
 *  - Maps HTTP 401 → INVALID_TOKEN
 *  - Maps HTTP 403 → PERMISSION_DENIED
 *  - Maps HTTP 404 → NOT_FOUND
 *  - Maps HTTP 429 → RATE_LIMITED
 *  - Maps HTTP 5xx → API_ERROR
 *  - Maps network failure → NETWORK_ERROR
 */

import axios from 'axios';
import { getPostInsights } from '@/services/instagram';
import { InstagramConfig } from '@/types/instagram';
import { InstagramError } from '@/errors/instagram';
import { DEFAULT_POST_INSIGHT_METRICS } from '@/helpers/instagram';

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
  postId: '17895695668004550',
  accessToken: 'page-access-token',
};

/**
 * A full sample Graph API insights response covering all mapped return fields.
 */
const SAMPLE_INSIGHTS_RESPONSE = {
  data: [
    {
      name: 'impressions',
      period: 'lifetime',
      values: [{ value: 1523 }],
    },
    {
      name: 'reach',
      period: 'lifetime',
      values: [{ value: 980 }],
    },
    {
      name: 'likes',
      period: 'lifetime',
      values: [{ value: 42 }],
    },
    {
      name: 'comments',
      period: 'lifetime',
      values: [{ value: 7 }],
    },
    {
      name: 'shares',
      period: 'lifetime',
      values: [{ value: 4 }],
    },
    {
      name: 'saved',
      period: 'lifetime',
      values: [{ value: 11 }],
    },
  ],
};

// ---------------------------------------------------------------------------
// Helpers to configure axios mocks
// ---------------------------------------------------------------------------

/**
 * Configures `mockedAxios.get` to return a successful insights response.
 *
 * @param data - Raw insights payload to return (defaults to the full sample).
 */
function mockSuccessfulInsights(data: object = SAMPLE_INSIGHTS_RESPONSE): void {
  mockedAxios.get.mockResolvedValueOnce({ data });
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

describe('getPostInsights', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  // ── Parameter validation ──────────────────────────────────────────────────

  describe('parameter validation', () => {
    it('should throw MISSING_PARAM when postId is empty', async () => {
      await expect(
        getPostInsights(BASE_CONFIG, { ...VALID_PARAMS, postId: '' })
      ).rejects.toMatchObject({
        code: 'MISSING_PARAM',
        platform: 'instagram',
      });
    });

    it('should throw MISSING_PARAM when postId is whitespace-only', async () => {
      await expect(
        getPostInsights(BASE_CONFIG, { ...VALID_PARAMS, postId: '   ' })
      ).rejects.toMatchObject({
        code: 'MISSING_PARAM',
      });
    });

    it('should throw MISSING_PARAM when accessToken is empty', async () => {
      await expect(
        getPostInsights(BASE_CONFIG, { ...VALID_PARAMS, accessToken: '' })
      ).rejects.toMatchObject({
        code: 'MISSING_PARAM',
        platform: 'instagram',
      });
    });

    it('should NOT make a network request when required params are missing', async () => {
      await expect(
        getPostInsights(BASE_CONFIG, { ...VALID_PARAMS, postId: '' })
      ).rejects.toBeInstanceOf(InstagramError);

      expect(mockedAxios.get).not.toHaveBeenCalled();
    });
  });

  // ── Default metrics ───────────────────────────────────────────────────────

  describe('default metrics', () => {
    it('should use the default metric set when metrics is omitted', async () => {
      mockSuccessfulInsights();

      await getPostInsights(BASE_CONFIG, VALID_PARAMS);

      const queryParams = mockedAxios.get.mock.calls[0][1]?.params as Record<
        string,
        unknown
      >;
      expect(queryParams.metric).toBe(DEFAULT_POST_INSIGHT_METRICS.join(','));
    });

    it('should use the default metric set when metrics is an empty array', async () => {
      mockSuccessfulInsights();

      await getPostInsights(BASE_CONFIG, { ...VALID_PARAMS, metrics: [] });

      const queryParams = mockedAxios.get.mock.calls[0][1]?.params as Record<
        string,
        unknown
      >;
      expect(queryParams.metric).toBe(DEFAULT_POST_INSIGHT_METRICS.join(','));
    });

    it('should send caller-supplied metrics when provided', async () => {
      mockSuccessfulInsights();

      const customMetrics = ['impressions', 'reach'];
      await getPostInsights(BASE_CONFIG, {
        ...VALID_PARAMS,
        metrics: customMetrics,
      });

      const queryParams = mockedAxios.get.mock.calls[0][1]?.params as Record<
        string,
        unknown
      >;
      expect(queryParams.metric).toBe(customMetrics.join(','));
    });
  });

  // ── Endpoint and auth ─────────────────────────────────────────────────────

  describe('endpoint and authentication', () => {
    it('should GET from the correct Graph API insights endpoint', async () => {
      mockSuccessfulInsights();

      await getPostInsights(BASE_CONFIG, VALID_PARAMS);

      const callUrl = mockedAxios.get.mock.calls[0][0] as string;
      expect(callUrl).toBe(
        `https://graph.facebook.com/${BASE_CONFIG.apiVersion}/${VALID_PARAMS.postId}/insights`
      );
    });

    it('should include access_token in query params', async () => {
      mockSuccessfulInsights();

      await getPostInsights(BASE_CONFIG, VALID_PARAMS);

      const queryParams = mockedAxios.get.mock.calls[0][1]?.params as Record<
        string,
        unknown
      >;
      expect(queryParams.access_token).toBe(VALID_PARAMS.accessToken);
    });

    it('should use the configured timeout', async () => {
      mockSuccessfulInsights();

      await getPostInsights(BASE_CONFIG, VALID_PARAMS);

      const requestConfig = mockedAxios.get.mock.calls[0][1] as {
        timeout: number;
      };
      expect(requestConfig.timeout).toBe(BASE_CONFIG.timeout);
    });
  });

  // ── Response mapping ──────────────────────────────────────────────────────

  describe('response mapping', () => {
    it('should map insights to the normalized return shape', async () => {
      mockSuccessfulInsights();

      const result = await getPostInsights(BASE_CONFIG, VALID_PARAMS);

      expect(result.views).toBe(1523);
      expect(result.reach).toBe(980);
      expect(result.likes).toBe(42);
      expect(result.comments).toBe(7);
      expect(result.shares).toBe(4);
      expect(result.saved).toBe(11);
    });

    it('should return 0 for fields whose metrics are absent from the response', async () => {
      mockSuccessfulInsights({
        data: [
          {
            name: 'impressions',
            period: 'lifetime',
            values: [{ value: 100 }],
          },
        ],
      });

      const result = await getPostInsights(BASE_CONFIG, VALID_PARAMS);

      expect(result.views).toBe(100);
      expect(result.reach).toBe(0);
      expect(result.likes).toBe(0);
      expect(result.comments).toBe(0);
      expect(result.shares).toBe(0);
      expect(result.saved).toBe(0);
    });

    it('should return all zeros when the insights data array is empty', async () => {
      mockSuccessfulInsights({ data: [] });

      const result = await getPostInsights(BASE_CONFIG, VALID_PARAMS);

      expect(result).toEqual({
        views: 0,
        reach: 0,
        likes: 0,
        comments: 0,
        shares: 0,
        saved: 0,
      });
    });
  });

  // ── Invalid metric ────────────────────────────────────────────────────────

  describe('invalid metric', () => {
    it('should throw INVALID_PARAM when the API rejects an invalid metric name', async () => {
      mockHttpError(400, {
        error: {
          message: '(#100) not_a_real_metric is not a valid insights metric',
          type: 'OAuthException',
          code: 100,
        },
      });

      await expect(
        getPostInsights(BASE_CONFIG, {
          ...VALID_PARAMS,
          metrics: ['not_a_real_metric'],
        })
      ).rejects.toMatchObject({
        code: 'INVALID_PARAM',
        platform: 'instagram',
        message: expect.stringContaining('not_a_real_metric'),
      });
    });

    it('should throw INVALID_PARAM (not INVALID_TOKEN) for OAuthException metric errors', async () => {
      mockHttpError(400, {
        error: {
          message: '(#100) The value must be a valid insights metric',
          type: 'OAuthException',
          code: 100,
        },
      });

      try {
        await getPostInsights(BASE_CONFIG, {
          ...VALID_PARAMS,
          metrics: ['bad_metric'],
        });
        fail('Expected getPostInsights to throw');
      } catch (error) {
        expect(error).toBeInstanceOf(InstagramError);
        expect((error as InstagramError).code).toBe('INVALID_PARAM');
        expect((error as InstagramError).code).not.toBe('INVALID_TOKEN');
      }
    });
  });

  // ── Personal account ──────────────────────────────────────────────────────

  describe('personal account', () => {
    it('should map Personal account Insights errors → PERMISSION_DENIED', async () => {
      mockHttpError(400, {
        error: {
          message:
            'Insights are only available for Instagram Business or Creator accounts. Personal accounts are not supported.',
          type: 'OAuthException',
          code: 10,
        },
      });

      await expect(
        getPostInsights(BASE_CONFIG, VALID_PARAMS)
      ).rejects.toMatchObject({
        code: 'PERMISSION_DENIED',
        platform: 'instagram',
      });
    });

    it('should map Graph code 10 permission errors → PERMISSION_DENIED', async () => {
      mockHttpError(400, {
        error: {
          message: '(#10) Application does not have permission for this action',
          type: 'OAuthException',
          code: 10,
        },
      });

      await expect(
        getPostInsights(BASE_CONFIG, VALID_PARAMS)
      ).rejects.toMatchObject({
        code: 'PERMISSION_DENIED',
        platform: 'instagram',
      });
    });
  });

  // ── Error mapping ─────────────────────────────────────────────────────────

  describe('error mapping', () => {
    it('should map HTTP 401 → INVALID_TOKEN', async () => {
      mockHttpError(401, { error: { message: 'Invalid OAuth access token.' } });

      await expect(
        getPostInsights(BASE_CONFIG, VALID_PARAMS)
      ).rejects.toMatchObject({ code: 'INVALID_TOKEN', platform: 'instagram' });
    });

    it('should map HTTP 403 → PERMISSION_DENIED', async () => {
      mockHttpError(403, {
        error: { message: 'Permissions error', code: 200 },
      });

      await expect(
        getPostInsights(BASE_CONFIG, VALID_PARAMS)
      ).rejects.toMatchObject({
        code: 'PERMISSION_DENIED',
        platform: 'instagram',
      });
    });

    it('should map HTTP 404 → NOT_FOUND', async () => {
      mockHttpError(404, { error: { message: 'Unsupported get request.' } });

      await expect(
        getPostInsights(BASE_CONFIG, VALID_PARAMS)
      ).rejects.toMatchObject({ code: 'NOT_FOUND', platform: 'instagram' });
    });

    it('should map HTTP 429 → RATE_LIMITED', async () => {
      mockHttpError(429, {
        error: { message: 'Application request limit reached' },
      });

      await expect(
        getPostInsights(BASE_CONFIG, VALID_PARAMS)
      ).rejects.toMatchObject({ code: 'RATE_LIMITED', platform: 'instagram' });
    });

    it('should map HTTP 5xx → API_ERROR', async () => {
      mockHttpError(500, { error: { message: 'Internal server error' } });

      await expect(
        getPostInsights(BASE_CONFIG, VALID_PARAMS)
      ).rejects.toMatchObject({ code: 'API_ERROR', platform: 'instagram' });
    });

    it('should map network failure → NETWORK_ERROR', async () => {
      mockNetworkError();

      await expect(
        getPostInsights(BASE_CONFIG, VALID_PARAMS)
      ).rejects.toMatchObject({ code: 'NETWORK_ERROR', platform: 'instagram' });
    });
  });
});
