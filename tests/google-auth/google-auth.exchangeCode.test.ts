/**
 * @fileoverview Unit tests for `exchangeCode` (google-auth.oauth module).
 *
 * Coverage:
 *  - Returns normalized GoogleTokens on success
 *  - Calls setCredentials with the raw token payload
 *  - Throws MISSING_TOKENS when access_token or refresh_token is absent
 *  - Maps underlying OAuth client failures to typed GoogleAuthError
 */

import { Credentials } from 'google-auth-library';

import { createOAuth2Client, exchangeCode } from '@/services/google-auth';
import { GoogleOAuthConfig, OAuth2Client } from '@/types/google-auth';
import { GoogleAuthError } from '@/errors/google-auth';

// ---------------------------------------------------------------------------
// Test fixture
// ---------------------------------------------------------------------------

/** Minimal valid config used across all tests. */
const BASE_CONFIG: GoogleOAuthConfig = {
  clientId: 'test-client-id',
  clientSecret: 'test-client-secret',
  redirectUri: 'https://example.com/oauth/callback',
  scopes: ['openid', 'email', 'profile'],
};

/** Sample successful token payload from Google. */
const VALID_CREDENTIALS: Credentials = {
  access_token: 'ya29.access-token',
  refresh_token: '1//refresh-token',
  expiry_date: 1_700_000_000_000,
  token_type: 'Bearer',
  scope: 'openid email profile',
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Creates a real OAuth2 client, then stubs `getToken` / `setCredentials`.
 *
 * @returns The client plus Jest spies for assertions.
 */
function createStubbedClient(): {
  client: OAuth2Client;
  getToken: jest.SpyInstance;
  setCredentials: jest.SpyInstance;
} {
  const client = createOAuth2Client(BASE_CONFIG);
  const getToken = jest.spyOn(client, 'getToken');
  const setCredentials = jest.spyOn(client, 'setCredentials');
  return { client, getToken, setCredentials };
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('google-auth.oauth.exchangeCode', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('should return normalized GoogleTokens on success', async () => {
    const { client, getToken, setCredentials } = createStubbedClient();
    getToken.mockResolvedValueOnce({ tokens: VALID_CREDENTIALS, res: null });

    const tokens = await exchangeCode(client, 'auth-code-xyz');

    expect(getToken).toHaveBeenCalledWith('auth-code-xyz');
    expect(setCredentials).toHaveBeenCalledWith(VALID_CREDENTIALS);
    expect(tokens).toEqual({
      accessToken: 'ya29.access-token',
      refreshToken: '1//refresh-token',
      expiryDate: 1_700_000_000_000,
    });
  });

  it('should omit expiryDate when Google does not return expiry_date', async () => {
    const { client, getToken } = createStubbedClient();
    getToken.mockResolvedValueOnce({
      tokens: {
        access_token: 'ya29.access-token',
        refresh_token: '1//refresh-token',
      },
      res: null,
    });

    const tokens = await exchangeCode(client, 'auth-code-xyz');

    expect(tokens).toEqual({
      accessToken: 'ya29.access-token',
      refreshToken: '1//refresh-token',
    });
    expect(tokens.expiryDate).toBeUndefined();
  });

  it('should throw MISSING_TOKENS when access_token is missing', async () => {
    const { client, getToken, setCredentials } = createStubbedClient();
    getToken.mockResolvedValueOnce({
      tokens: { refresh_token: '1//refresh-token' },
      res: null,
    });

    try {
      await exchangeCode(client, 'auth-code-xyz');
      fail('Expected exchangeCode to throw');
    } catch (error) {
      expect(error).toBeInstanceOf(GoogleAuthError);
      expect(error).toMatchObject({
        code: 'MISSING_TOKENS',
        platform: 'google-auth',
        message: 'Google OAuth did not return required tokens',
      });
    }

    expect(setCredentials).not.toHaveBeenCalled();
  });

  it('should throw MISSING_TOKENS when refresh_token is missing', async () => {
    const { client, getToken } = createStubbedClient();
    getToken.mockResolvedValueOnce({
      tokens: { access_token: 'ya29.access-token' },
      res: null,
    });

    await expect(exchangeCode(client, 'auth-code-xyz')).rejects.toThrow(
      'Google OAuth did not return required tokens'
    );
  });

  it('should map underlying getToken failures to a typed GoogleAuthError', async () => {
    const { client, getToken } = createStubbedClient();
    getToken.mockRejectedValueOnce(new Error('invalid_grant'));

    await expect(exchangeCode(client, 'bad-code')).rejects.toMatchObject({
      code: 'API_ERROR',
      platform: 'google-auth',
    });
  });

  it('should map network-style failures to NETWORK_ERROR', async () => {
    const { client, getToken } = createStubbedClient();
    const networkError = Object.assign(new Error('connect ECONNREFUSED'), {
      code: 'ECONNREFUSED',
    });
    getToken.mockRejectedValueOnce(networkError);

    await expect(exchangeCode(client, 'auth-code-xyz')).rejects.toMatchObject({
      code: 'NETWORK_ERROR',
      platform: 'google-auth',
    });
  });
});
