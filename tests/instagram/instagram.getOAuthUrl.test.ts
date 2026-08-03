/**
 * @fileoverview Unit tests for `getOAuthUrl` (instagram.auth module).
 *
 * Coverage:
 *  - URL contains the correct query parameters from config
 *  - State is auto-generated when not provided (≥ 16 chars, URL-safe)
 *  - Explicit state is preserved unchanged
 *  - Scopes override defaults when provided
 *  - A console.warn is emitted when required publish scopes are missing
 *  - API version is reflected in the URL path
 */

import { getOAuthUrl } from '@/services/instagram';
import { InstagramConfig } from '@/types/instagram';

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

describe('instagram.auth.getOAuthUrl', () => {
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

    it('should include default Instagram scopes joined by comma when no overrides are given', () => {
      const { url } = getOAuthUrl(BASE_CONFIG);
      const params = parseUrlParams(url);
      const scopeValues = params['scope'].split(',');

      expect(scopeValues).toContain('instagram_basic');
      expect(scopeValues).toContain('instagram_content_publish');
      expect(scopeValues).toContain('pages_show_list');
    });

    it('should include response_type=code in the URL', () => {
      const { url } = getOAuthUrl(BASE_CONFIG);
      const params = parseUrlParams(url);

      expect(params['response_type']).toBe('code');
    });

    it('should reflect a custom apiVersion in the URL path', () => {
      const configV18: InstagramConfig = { ...BASE_CONFIG, apiVersion: 'v18.0' };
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

      expect(result1.state).not.toBe(result2.state);
    });
  });

  describe('scopes override', () => {
    it('should use the provided scopes instead of the config defaults', () => {
      const { url } = getOAuthUrl(BASE_CONFIG, {
        scopes: ['instagram_basic', 'instagram_content_publish'],
      });
      const params = parseUrlParams(url);
      const scopeValues = params['scope'].split(',');

      expect(scopeValues).toContain('instagram_basic');
      expect(scopeValues).toContain('instagram_content_publish');
      expect(scopeValues).not.toContain('pages_show_list');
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

  describe('missing required scopes warning', () => {
    it('should emit a console.warn and NOT throw when instagram_basic is missing', () => {
      const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});

      expect(() =>
        getOAuthUrl(BASE_CONFIG, {
          scopes: ['instagram_content_publish', 'pages_show_list'],
        })
      ).not.toThrow();

      expect(warnSpy).toHaveBeenCalledTimes(1);
      expect(warnSpy.mock.calls[0][0]).toContain('instagram_basic');

      warnSpy.mockRestore();
    });

    it('should emit a console.warn listing both missing required scopes', () => {
      const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});

      getOAuthUrl(BASE_CONFIG, { scopes: ['pages_show_list'] });

      expect(warnSpy).toHaveBeenCalledTimes(1);
      expect(warnSpy.mock.calls[0][0]).toContain('instagram_basic');
      expect(warnSpy.mock.calls[0][0]).toContain('instagram_content_publish');

      warnSpy.mockRestore();
    });

    it('should NOT warn when both required publish scopes are present', () => {
      const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});

      getOAuthUrl(BASE_CONFIG, {
        scopes: ['instagram_basic', 'instagram_content_publish'],
      });

      expect(warnSpy).not.toHaveBeenCalled();

      warnSpy.mockRestore();
    });
  });
});
