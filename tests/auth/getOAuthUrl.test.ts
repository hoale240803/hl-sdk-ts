/**
 * @fileoverview Unit tests for `getOAuthUrl` (facebook.auth module).
 *
 * Coverage:
 *  - URL contains the correct query parameters from config
 *  - State is auto-generated when not provided (≥ 16 chars, URL-safe)
 *  - Explicit state is preserved unchanged
 *  - Scopes override defaults when provided
 *  - A console.warn is emitted (not thrown) when scopes is empty
 *  - API version is reflected in the URL path
 */

import { getOAuthUrl } from '../../src/services/FacebookAuthService';

import { FacebookConfig } from '../../src/types/facebook.types';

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

// ---------------------------------------------------------------------------
// Helper
// ---------------------------------------------------------------------------

/**
 * Parses the query-string portion of the returned OAuth URL into a plain object.
 *
 * @param url - The full OAuth URL string.
 * @returns Key-value record of all query parameters.
 */
function parseUrlParams(url: string): Record<string, string> {
  const queryString = url.split('?')[1] ?? '';
  const params: Record<string, string> = {};
  for (const [key, value] of new URLSearchParams(queryString).entries()) {
    params[key] = value;
  }
  return params;
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('getOAuthUrl', () => {
  describe('URL structure', () => {
    it('should contain the correct OAuth dialog base URL for the configured API version', () => {
      const { url } = getOAuthUrl(BASE_CONFIG);

      expect(url).toContain('https://www.facebook.com/v19.0/dialog/oauth');
    });

    it('should include client_id from config.appId', () => {
      const { url } = getOAuthUrl(BASE_CONFIG);
      const params = parseUrlParams(url);

      expect(params['client_id']).toBe('test-app-id');
    });

    it('should include redirect_uri from config.redirectUri', () => {
      const { url } = getOAuthUrl(BASE_CONFIG);
      const params = parseUrlParams(url);

      expect(decodeURIComponent(params['redirect_uri'])).toBe(
        'https://example.com/callback'
      );
    });

    it('should include default scopes joined by comma when no overrides are given', () => {
      const { url } = getOAuthUrl(BASE_CONFIG);
      const params = parseUrlParams(url);
      const scopeValues = params['scope'].split(',');

      expect(scopeValues).toContain('pages_manage_posts');
      expect(scopeValues).toContain('pages_read_engagement');
    });

    it('should include response_type=code in the URL', () => {
      const { url } = getOAuthUrl(BASE_CONFIG);
      const params = parseUrlParams(url);

      expect(params['response_type']).toBe('code');
    });

    it('should reflect a custom apiVersion in the URL path', () => {
      const configV18: FacebookConfig = { ...BASE_CONFIG, apiVersion: 'v18.0' };
      const { url } = getOAuthUrl(configV18);

      expect(url).toContain('https://www.facebook.com/v18.0/dialog/oauth');
    });
  });

  describe('state parameter', () => {
    it('should auto-generate a state token of at least 16 characters when not provided', () => {
      const { state } = getOAuthUrl(BASE_CONFIG);

      expect(typeof state).toBe('string');
      expect(state.length).toBeGreaterThanOrEqual(16);
    });

    it('should include the auto-generated state in the URL', () => {
      const { url, state } = getOAuthUrl(BASE_CONFIG);
      const params = parseUrlParams(url);

      expect(params['state']).toBe(state);
    });

    it('should use the explicitly provided state without modification', () => {
      const customState = 'my-custom-csrf-token-xyz';
      const { url, state } = getOAuthUrl(BASE_CONFIG, { state: customState });
      const params = parseUrlParams(url);

      expect(state).toBe(customState);
      expect(params['state']).toBe(customState);
    });

    it('should generate a different state on each call (probabilistic uniqueness)', () => {
      const result1 = getOAuthUrl(BASE_CONFIG);
      const result2 = getOAuthUrl(BASE_CONFIG);

      // Two random states should differ with overwhelming probability.
      expect(result1.state).not.toBe(result2.state);
    });
  });

  describe('scopes override', () => {
    it('should use the provided scopes instead of the config defaults', () => {
      const { url } = getOAuthUrl(BASE_CONFIG, {
        scopes: ['email', 'public_profile'],
      });
      const params = parseUrlParams(url);
      const scopeValues = params['scope'].split(',');

      expect(scopeValues).toContain('email');
      expect(scopeValues).toContain('public_profile');
      expect(scopeValues).not.toContain('pages_manage_posts');
    });

    it('should override appId and redirectUri when explicitly provided', () => {
      const { url } = getOAuthUrl(BASE_CONFIG, {
        appId: 'override-app-id',
        redirectUri: 'https://other.example.com/callback',
      });
      const params = parseUrlParams(url);

      expect(params['client_id']).toBe('override-app-id');
      expect(decodeURIComponent(params['redirect_uri'])).toBe(
        'https://other.example.com/callback'
      );
    });
  });

  describe('empty scopes warning', () => {
    it('should emit a console.warn and NOT throw when scopes is an empty array', () => {
      const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});

      expect(() => getOAuthUrl(BASE_CONFIG, { scopes: [] })).not.toThrow();
      expect(warnSpy).toHaveBeenCalledTimes(1);
      expect(warnSpy.mock.calls[0][0]).toContain('scopes array is empty');

      warnSpy.mockRestore();
    });
  });
});
