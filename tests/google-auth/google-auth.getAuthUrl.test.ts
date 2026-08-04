/**
 * @fileoverview Unit tests for `getAuthUrl` (google-auth.oauth module).
 *
 * Coverage:
 *  - Default accessType=`offline` and prompt=`consent`
 *  - Explicit option overrides
 *  - extras are merged into the URL query string
 *  - scopes from createOAuth2Client appear in the URL
 */

import { createOAuth2Client, getAuthUrl } from '@/services/google-auth';
import { GoogleOAuthConfig } from '@/types/google-auth';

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

describe('google-auth.oauth.getAuthUrl', () => {
  it('should generate a Google OAuth consent URL', () => {
    const client = createOAuth2Client(BASE_CONFIG);
    const url = getAuthUrl(client);

    expect(url).toContain('https://accounts.google.com/o/oauth2');
  });

  it('should default access_type to offline and prompt to consent', () => {
    const client = createOAuth2Client(BASE_CONFIG);
    const params = parseUrlParams(getAuthUrl(client));

    expect(params['access_type']).toBe('offline');
    expect(params['prompt']).toBe('consent');
  });

  it('should include client_id and redirect_uri from the OAuth2 client', () => {
    const client = createOAuth2Client(BASE_CONFIG);
    const params = parseUrlParams(getAuthUrl(client));

    expect(params['client_id']).toBe('test-client-id');
    expect(decodeURIComponent(params['redirect_uri'])).toBe(
      'https://example.com/oauth/callback'
    );
  });

  it('should include scopes registered during createOAuth2Client', () => {
    const client = createOAuth2Client(BASE_CONFIG);
    const params = parseUrlParams(getAuthUrl(client));
    const scopeValue = params['scope'] ?? '';

    expect(scopeValue).toContain('openid');
    expect(scopeValue).toContain('email');
    expect(scopeValue).toContain('profile');
  });

  it('should allow overriding accessType and prompt', () => {
    const client = createOAuth2Client(BASE_CONFIG);
    const params = parseUrlParams(
      getAuthUrl(client, { accessType: 'online', prompt: 'select_account' })
    );

    expect(params['access_type']).toBe('online');
    expect(params['prompt']).toBe('select_account');
  });

  it('should merge extras into the generated URL', () => {
    const client = createOAuth2Client(BASE_CONFIG);
    const params = parseUrlParams(
      getAuthUrl(client, {
        extras: { login_hint: 'user@example.com', hl: 'en' },
      })
    );

    expect(params['login_hint']).toBe('user@example.com');
    expect(params['hl']).toBe('en');
  });
});
