/**
 * @fileoverview Unit tests for `createOAuth2Client` (google-auth.oauth module).
 *
 * Coverage:
 *  - Returns an OAuth2Client constructed with clientId/secret/redirectUri
 *  - Registers config scopes for later getAuthUrl use
 *  - Throws MISSING_CONFIG_FIELD for null/empty/missing required fields
 */

import { OAuth2Client } from 'google-auth-library';

import { createOAuth2Client, getAuthUrl } from '@/services/google-auth';
import { GoogleOAuthConfig } from '@/types/google-auth';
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

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('google-auth.oauth.createOAuth2Client', () => {
  it('should create an OAuth2Client with the provided credentials', () => {
    const client = createOAuth2Client(BASE_CONFIG);

    expect(client).toBeInstanceOf(OAuth2Client);
  });

  it('should register scopes so getAuthUrl includes them', () => {
    const client = createOAuth2Client(BASE_CONFIG);
    const url = getAuthUrl(client);

    expect(url).toContain('scope=');
    expect(decodeURIComponent(url)).toContain('openid');
    expect(decodeURIComponent(url)).toContain('email');
    expect(decodeURIComponent(url)).toContain('profile');
  });

  describe('config validation', () => {
    it.each([
      ['clientId', { ...BASE_CONFIG, clientId: '' }],
      ['clientId', { ...BASE_CONFIG, clientId: '   ' }],
      ['clientSecret', { ...BASE_CONFIG, clientSecret: '' }],
      ['redirectUri', { ...BASE_CONFIG, redirectUri: '' }],
      ['scopes', { ...BASE_CONFIG, scopes: [] }],
    ])(
      'should throw MISSING_CONFIG_FIELD when %s is empty',
      (field, invalidConfig) => {
        expect(() => createOAuth2Client(invalidConfig as GoogleOAuthConfig)).toThrow(
          GoogleAuthError
        );

        try {
          createOAuth2Client(invalidConfig as GoogleOAuthConfig);
        } catch (error) {
          expect(error).toBeInstanceOf(GoogleAuthError);
          expect(error).toMatchObject({
            code: 'MISSING_CONFIG_FIELD',
            platform: 'google-auth',
            message: `Missing required config field: ${field}`,
          });
        }
      }
    );

    it('should throw when clientId is null', () => {
      const invalidConfig = {
        ...BASE_CONFIG,
        clientId: null,
      } as unknown as GoogleOAuthConfig;

      expect(() => createOAuth2Client(invalidConfig)).toThrow(
        'Missing required config field: clientId'
      );
    });
  });
});
