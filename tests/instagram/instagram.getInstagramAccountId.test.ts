/**
 * @fileoverview Unit tests for `getInstagramAccountId` (instagram.auth module).
 *
 * Coverage:
 *  - Throws MISSING_PARAM when pageId or accessToken is empty
 *  - Throws NOT_CONNECTED when instagram_business_account is null
 *  - Maps HTTP 401 → INVALID_TOKEN
 *  - Maps HTTP 403 → PERMISSION_DENIED
 *  - Maps network failure → NETWORK_ERROR
 *  - Returns instagramAccountId and username on success
 */

import axios, { AxiosRequestConfig } from 'axios';
import { getInstagramAccountId } from '@/services/instagram';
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
  pageId: 'page-123',
  accessToken: 'page-access-token',
};

/** Sample Instagram Business Account ID returned by the Graph API. */
const IG_ACCOUNT_ID = '17841400000000000';

/** Sample Instagram username returned by the Graph API. */
const IG_USERNAME = 'demo_business';

// ---------------------------------------------------------------------------
// Helpers to configure axios mocks
// ---------------------------------------------------------------------------

/**
 * Configures `mockedAxios.get` to return a linked Instagram Business Account.
 */
function mockSuccessfulAccountLookup(): void {
  mockedAxios.get.mockResolvedValueOnce({
    data: {
      id: VALID_PARAMS.pageId,
      instagram_business_account: {
        id: IG_ACCOUNT_ID,
        username: IG_USERNAME,
      },
    },
  });
}

/**
 * Configures `mockedAxios.get` to return a Page with no linked IG account.
 */
function mockNotConnectedResponse(): void {
  mockedAxios.get.mockResolvedValueOnce({
    data: {
      id: VALID_PARAMS.pageId,
      instagram_business_account: null,
    },
  });
}

/**
 * Configures `mockedAxios.get` to reject with an HTTP 401 Unauthorized error.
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
  mockedAxios.get.mockRejectedValueOnce(axiosError);
}

/**
 * Configures `mockedAxios.get` to reject with an HTTP 403 Forbidden error.
 */
function mockPermissionDeniedError(): void {
  const axiosError = {
    response: {
      status: 403,
      data: { error: { code: 200, message: 'Permissions error' } },
    },
    request: {},
    message: 'Request failed with status code 403',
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

describe('instagram.auth.getInstagramAccountId', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  // ── Input validation ──────────────────────────────────────────────────────

  describe('input validation', () => {
    it('should throw MISSING_PARAM when pageId is an empty string', async () => {
      await expect(
        getInstagramAccountId(BASE_CONFIG, {
          pageId: '',
          accessToken: 'token',
        })
      ).rejects.toMatchObject({
        code: 'MISSING_PARAM',
        platform: 'instagram',
      });
    });

    it('should throw MISSING_PARAM when pageId is whitespace-only', async () => {
      await expect(
        getInstagramAccountId(BASE_CONFIG, {
          pageId: '   ',
          accessToken: 'token',
        })
      ).rejects.toMatchObject({
        code: 'MISSING_PARAM',
        platform: 'instagram',
      });
    });

    it('should throw MISSING_PARAM when accessToken is an empty string', async () => {
      await expect(
        getInstagramAccountId(BASE_CONFIG, {
          pageId: 'page-123',
          accessToken: '',
        })
      ).rejects.toMatchObject({
        code: 'MISSING_PARAM',
        platform: 'instagram',
      });
    });

    it('should throw an InstagramError instance for MISSING_PARAM', async () => {
      try {
        await getInstagramAccountId(BASE_CONFIG, {
          pageId: '',
          accessToken: 'token',
        });
        fail('expected getInstagramAccountId to throw');
      } catch (err) {
        expect(err).toBeInstanceOf(InstagramError);
      }
    });

    it('should NOT make any network request when validation fails', async () => {
      await expect(
        getInstagramAccountId(BASE_CONFIG, {
          pageId: '',
          accessToken: 'token',
        })
      ).rejects.toBeDefined();

      expect(mockedAxios.get).not.toHaveBeenCalled();
    });
  });

  // ── Error mapping ─────────────────────────────────────────────────────────

  describe('error mapping', () => {
    it('should throw NOT_CONNECTED when instagram_business_account is null', async () => {
      mockNotConnectedResponse();

      await expect(
        getInstagramAccountId(BASE_CONFIG, VALID_PARAMS)
      ).rejects.toMatchObject({
        code: 'NOT_CONNECTED',
        platform: 'instagram',
      });
    });

    it('should map an HTTP 401 response to INVALID_TOKEN', async () => {
      mockUnauthorizedError();

      await expect(
        getInstagramAccountId(BASE_CONFIG, VALID_PARAMS)
      ).rejects.toMatchObject({
        code: 'INVALID_TOKEN',
        platform: 'instagram',
      });
    });

    it('should map an HTTP 403 response to PERMISSION_DENIED', async () => {
      mockPermissionDeniedError();

      await expect(
        getInstagramAccountId(BASE_CONFIG, VALID_PARAMS)
      ).rejects.toMatchObject({
        code: 'PERMISSION_DENIED',
        platform: 'instagram',
      });
    });

    it('should map a network-level error (no response) to NETWORK_ERROR', async () => {
      mockNetworkError();

      await expect(
        getInstagramAccountId(BASE_CONFIG, VALID_PARAMS)
      ).rejects.toMatchObject({
        code: 'NETWORK_ERROR',
        platform: 'instagram',
      });
    });
  });

  // ── Success path ──────────────────────────────────────────────────────────

  describe('success path', () => {
    it('should return instagramAccountId and username from the Graph API response', async () => {
      mockSuccessfulAccountLookup();

      const result = await getInstagramAccountId(BASE_CONFIG, VALID_PARAMS);

      expect(result.instagramAccountId).toBe(IG_ACCOUNT_ID);
      expect(result.username).toBe(IG_USERNAME);
    });

    it('should call the Graph API page endpoint with the pageId and apiVersion', async () => {
      mockSuccessfulAccountLookup();

      await getInstagramAccountId(BASE_CONFIG, VALID_PARAMS);

      expect(mockedAxios.get).toHaveBeenCalledTimes(1);
      const [requestUrl] = mockedAxios.get.mock.calls[0] as [string, AxiosRequestConfig];
      expect(requestUrl).toContain('/v19.0/page-123');
      expect(requestUrl).toContain('instagram_business_account');
    });

    it('should pass the access token as a query parameter', async () => {
      mockSuccessfulAccountLookup();

      await getInstagramAccountId(BASE_CONFIG, VALID_PARAMS);

      const secondArg = mockedAxios.get.mock.calls[0][1] as AxiosRequestConfig;
      expect(secondArg?.params?.access_token).toBe('page-access-token');
    });

    it('should trim whitespace from pageId and accessToken before calling the API', async () => {
      mockSuccessfulAccountLookup();

      await getInstagramAccountId(BASE_CONFIG, {
        pageId: '  page-123  ',
        accessToken: '  page-access-token  ',
      });

      const [requestUrl, options] = mockedAxios.get.mock.calls[0] as [
        string,
        AxiosRequestConfig,
      ];
      expect(requestUrl).toContain('/page-123');
      expect(options?.params?.access_token).toBe('page-access-token');
    });

    it('should return an empty username string when the API omits username', async () => {
      mockedAxios.get.mockResolvedValueOnce({
        data: {
          id: VALID_PARAMS.pageId,
          instagram_business_account: {
            id: IG_ACCOUNT_ID,
          },
        },
      });

      const result = await getInstagramAccountId(BASE_CONFIG, VALID_PARAMS);

      expect(result.instagramAccountId).toBe(IG_ACCOUNT_ID);
      expect(result.username).toBe('');
    });
  });
});
