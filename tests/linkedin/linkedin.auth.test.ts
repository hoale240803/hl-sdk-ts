/**
 * @fileoverview Unit tests for `linkedin.auth` module.
 */

import axios from 'axios';
import { getOAuthUrl, exchangeToken, getProfile } from '@/services/linkedin';
import type { LinkedInConfig } from '@/types/linkedin';

const BASE_CONFIG: LinkedInConfig = {
  clientId: 'test-client-id',
  clientSecret: 'test-client-secret',
  redirectUri: 'https://example.com/callback',
  defaultScopes: ['openid', 'profile', 'w_member_social'],
  timeout: 10_000,
  apiBaseUrl: 'https://api.linkedin.com/v2',
};

function parseUrlParams(url: string): Record<string, string> {
  const queryString = url.split('?')[1] ?? '';
  const params: Record<string, string> = {};
  for (const [key, value] of new URLSearchParams(queryString).entries()) {
    params[key] = value;
  }
  return params;
}

describe('linkedin.auth.getOAuthUrl', () => {
  it('should auto-generate a state token of at least 16 characters when omitted', () => {
    const { state } = getOAuthUrl(BASE_CONFIG);

    expect(typeof state).toBe('string');
    expect(state.length).toBeGreaterThanOrEqual(16);
  });

  it('should warn when w_member_social scope is missing', () => {
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});

    getOAuthUrl(BASE_CONFIG, { scopes: ['openid', 'profile'] });

    expect(warnSpy).toHaveBeenCalled();
    const joinedMessages = warnSpy.mock.calls.map((call) => String(call[0])).join(' ');
    expect(joinedMessages).toContain('w_member_social');
    warnSpy.mockRestore();
  });

  it('should build the authorization URL with the expected query parameters', () => {
    const { url, state } = getOAuthUrl(BASE_CONFIG, {
      state: 'custom-linkedin-state',
      scopes: ['openid', 'profile', 'w_member_social'],
    });
    const params = parseUrlParams(url);

    expect(url).toContain('https://www.linkedin.com/oauth/v2/authorization');
    expect(params['client_id']).toBe('test-client-id');
    expect(decodeURIComponent(params['redirect_uri'])).toBe('https://example.com/callback');
    expect(params['response_type']).toBe('code');
    expect(params['state']).toBe('custom-linkedin-state');
    expect(params['scope']).toContain('w_member_social');
    expect(state).toBe('custom-linkedin-state');
  });
});

describe('linkedin.auth.exchangeToken', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('should throw MISSING_PARAM when code is empty', async () => {
    await expect(exchangeToken(BASE_CONFIG, '')).rejects.toMatchObject({
      code: 'MISSING_PARAM',
    });
  });

  it('should map invalid or used code errors to INVALID_AUTH_CODE', async () => {
    jest.spyOn(axios, 'post').mockRejectedValue({
      response: {
        status: 400,
        data: {
          error: 'invalid_grant',
          error_description: 'authorization code is invalid or used',
        },
      },
    });

    await expect(exchangeToken(BASE_CONFIG, 'valid-looking-code')).rejects.toMatchObject({
      code: 'INVALID_AUTH_CODE',
    });
  });

  it('should return accessToken and expiresIn on success', async () => {
    jest.spyOn(axios, 'post').mockResolvedValue({
      data: {
        access_token: 'linkedin-access-token',
        expires_in: 5184000,
      },
    });

    await expect(exchangeToken(BASE_CONFIG, 'valid-looking-code')).resolves.toMatchObject({
      accessToken: 'linkedin-access-token',
      expiresIn: 5184000,
    });
  });
});

describe('linkedin.auth.getProfile', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('should return memberId, firstName, lastName and profilePictureUrl', async () => {
    jest.spyOn(axios, 'get').mockResolvedValue({
      data: {
        sub: 'abc123',
        given_name: 'Jane',
        family_name: 'Doe',
        picture: 'https://example.com/avatar.jpg',
      },
    });

    await expect(getProfile(BASE_CONFIG, 'linkedin-access-token')).resolves.toMatchObject({
      memberId: 'urn:li:person:abc123',
      firstName: 'Jane',
      lastName: 'Doe',
      profilePictureUrl: 'https://example.com/avatar.jpg',
    });
  });

  it('should map permission-denied scope errors to PERMISSION_DENIED', async () => {
    jest.spyOn(axios, 'get').mockRejectedValue({
      response: {
        status: 403,
        data: {
          error: 'access_denied',
        },
      },
    });

    await expect(getProfile(BASE_CONFIG, 'linkedin-access-token')).rejects.toMatchObject({
      code: 'PERMISSION_DENIED',
    });
  });
});
