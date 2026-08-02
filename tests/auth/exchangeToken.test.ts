/**
 * @fileoverview Unit tests for `exchangeToken` (facebook.auth module).
 *
 * Coverage:
 *  - Throws MISSING_PARAM when code is empty string
 *  - Throws MISSING_PARAM when code is whitespace-only
 *  - Maps Graph API OAuthException → INVALID_AUTH_CODE
 *  - Maps HTTP 401 → INVALID_TOKEN
 *  - Maps network failure (no response) → NETWORK_ERROR
 *  - Returns ExchangeTokenResult with the long-lived token on success
 *  - Calls the long-lived token upgrade endpoint after receiving short-lived token
 */

import axios, { AxiosRequestConfig } from 'axios';
import { exchangeToken } from '../../src/services/FacebookAuthService';

import { FacebookConfig } from '../../src/types/facebook.types';
import { FacebookError } from '../../src/errors/FacebookError';

// ---------------------------------------------------------------------------
// Mock axios globally for this test suite
// ---------------------------------------------------------------------------

jest.mock('axios');
const mockedAxios = axios as jest.Mocked<typeof axios>;

// ---------------------------------------------------------------------------
// Test fixture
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

/** Sample short-lived token returned by the first token endpoint call. */
const SHORT_LIVED_TOKEN = 'short-lived-access-token-xyz';

/** Sample long-lived token returned by the fb_exchange_token call. */
const LONG_LIVED_TOKEN = 'long-lived-access-token-abc';

// ---------------------------------------------------------------------------
// Helpers to configure axios mocks
// ---------------------------------------------------------------------------

/**
 * Configures `mockedAxios.get` to succeed on both sequential calls:
 *  1st call  → returns the short-lived token.
 *  2nd call  → returns the long-lived token.
 */
function mockSuccessfulTokenExchange(): void {
  mockedAxios.get
    .mockResolvedValueOnce({
      data: {
        access_token: SHORT_LIVED_TOKEN,
        expires_in: 7200,
        token_type: 'bearer',
      },
    })
    .mockResolvedValueOnce({
      data: {
        access_token: LONG_LIVED_TOKEN,
        expires_in: 5_183_944, // ~60 days in seconds
        token_type: 'bearer',
      },
    });
}

/**
 * Configures `mockedAxios.get` to reject with a Graph API OAuthException error.
 *
 * @param errorBody - The error body to embed in the fake response.
 */
function mockOAuthException(
  errorBody: object = { error: { type: 'OAuthException', code: 190, message: 'Invalid OAuth code.' } }
): void {
  const axiosError = {
    response: { status: 400, data: errorBody },
    request: {},
    message: 'Request failed with status code 400',
  };
  mockedAxios.get.mockRejectedValueOnce(axiosError);
}

/**
 * Configures `mockedAxios.get` to reject with an HTTP 401 Unauthorized error.
 */
function mockUnauthorizedError(): void {
  const axiosError = {
    response: {
      status: 401,
      // No `type: 'OAuthException'` — Facebook sends OAuthException on token expiry
      // but we test the HTTP-status branch here separately.
      data: { error: { code: 190, message: 'Invalid OAuth access token.' } },
    },
    request: {},
    message: 'Request failed with status code 401',
  };
  mockedAxios.get.mockRejectedValueOnce(axiosError);
}


/**
 * Configures `mockedAxios.get` to reject with a network error (no response).
 */
function mockNetworkError(): void {
  const axiosError = {
    request: {},       // request was sent
    response: undefined, // but no response arrived
    message: 'Network Error',
  };
  mockedAxios.get.mockRejectedValueOnce(axiosError);
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('exchangeToken', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  // ── Input validation ──────────────────────────────────────────────────────

  describe('input validation', () => {
    it('should throw a FacebookError with code MISSING_PARAM when code is an empty string', async () => {
      await expect(exchangeToken(BASE_CONFIG, '')).rejects.toMatchObject({
        code: 'MISSING_PARAM',
        platform: 'facebook',
      });
    });

    it('should throw a FacebookError with code MISSING_PARAM when code is whitespace-only', async () => {
      await expect(exchangeToken(BASE_CONFIG, '   ')).rejects.toMatchObject({
        code: 'MISSING_PARAM',
        platform: 'facebook',
      });
    });

    it('should throw a FacebookError instance (not a plain Error) for MISSING_PARAM', async () => {
      try {
        await exchangeToken(BASE_CONFIG, '');
        fail('expected exchangeToken to throw');
      } catch (err) {
        expect(err).toBeInstanceOf(FacebookError);
      }
    });

    it('should NOT make any network request when code validation fails', async () => {
      await expect(exchangeToken(BASE_CONFIG, '')).rejects.toBeDefined();
      expect(mockedAxios.get).not.toHaveBeenCalled();
    });
  });

  // ── Error mapping ─────────────────────────────────────────────────────────

  describe('error mapping', () => {
    it('should map a Graph API OAuthException to INVALID_AUTH_CODE', async () => {
      mockOAuthException();

      await expect(exchangeToken(BASE_CONFIG, 'valid-looking-code')).rejects.toMatchObject({
        code: 'INVALID_AUTH_CODE',
        platform: 'facebook',
      });
    });

    it('should map an HTTP 401 response to INVALID_TOKEN', async () => {
      mockUnauthorizedError();

      await expect(exchangeToken(BASE_CONFIG, 'some-code')).rejects.toMatchObject({
        code: 'INVALID_TOKEN',
        platform: 'facebook',
      });
    });

    it('should map a network-level error (no response) to NETWORK_ERROR', async () => {
      mockNetworkError();

      await expect(exchangeToken(BASE_CONFIG, 'some-code')).rejects.toMatchObject({
        code: 'NETWORK_ERROR',
        platform: 'facebook',
      });
    });
  });

  // ── Success path ──────────────────────────────────────────────────────────

  describe('success path', () => {
    it('should return ExchangeTokenResult with the long-lived access token', async () => {
      mockSuccessfulTokenExchange();

      const result = await exchangeToken(BASE_CONFIG, 'valid-auth-code');

      expect(result.accessToken).toBe(LONG_LIVED_TOKEN);
      expect(typeof result.expiresIn).toBe('number');
      expect(result.expiresIn).toBeGreaterThan(0);
      expect(result.tokenType).toBe('bearer');
    });

    it('should call the token endpoint twice (short-lived then long-lived)', async () => {
      mockSuccessfulTokenExchange();

      await exchangeToken(BASE_CONFIG, 'valid-auth-code');

      expect(mockedAxios.get).toHaveBeenCalledTimes(2);
    });

    it('should pass the authorization code to the first token endpoint call', async () => {
      mockSuccessfulTokenExchange();

      await exchangeToken(BASE_CONFIG, 'valid-auth-code');

      const firstCall = mockedAxios.get.mock.calls[0] as [string, AxiosRequestConfig];
      expect(firstCall[0]).toContain('/oauth/access_token');
      expect(firstCall[1]?.params?.code).toBe('valid-auth-code');
    });

    it('should pass grant_type=fb_exchange_token to the second endpoint call', async () => {
      mockSuccessfulTokenExchange();

      await exchangeToken(BASE_CONFIG, 'valid-auth-code');

      const secondCall = mockedAxios.get.mock.calls[1] as [string, AxiosRequestConfig];
      expect(secondCall[1]?.params?.grant_type).toBe('fb_exchange_token');
    });

    it('should pass the short-lived token as fb_exchange_token in the second call', async () => {
      mockSuccessfulTokenExchange();

      await exchangeToken(BASE_CONFIG, 'valid-auth-code');

      const secondCall = mockedAxios.get.mock.calls[1] as [string, AxiosRequestConfig];
      expect(secondCall[1]?.params?.fb_exchange_token).toBe(SHORT_LIVED_TOKEN);
    });

    it('should trim whitespace from the code before sending to the API', async () => {
      mockSuccessfulTokenExchange();

      await exchangeToken(BASE_CONFIG, '  valid-auth-code  ');

      const firstCall = mockedAxios.get.mock.calls[0] as [string, AxiosRequestConfig];
      expect(firstCall[1]?.params?.code).toBe('valid-auth-code');
    });
  });
});
