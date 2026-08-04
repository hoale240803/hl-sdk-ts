/**
 * @fileoverview LinkedIn auth helpers.
 */

import { randomBytes } from 'crypto';

/**
 * Generates a URL-safe CSRF state value of at least 16 characters.
 */
export function generateState(): string {
  return randomBytes(24).toString('base64url');
}

/**
 * Builds the LinkedIn authorization URL.
 */
export function buildOAuthUrl(
  clientId: string,
  redirectUri: string,
  scopes: string[],
  state: string,
  baseUrl: string
): string {
  const url = new URL(baseUrl);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('client_id', clientId);
  url.searchParams.set('redirect_uri', redirectUri);
  url.searchParams.set('scope', scopes.join(' '));
  url.searchParams.set('state', state);
  return url.toString();
}

/**
 * Returns the LinkedIn access token endpoint.
 */
export function buildTokenUrl(): string {
  return 'https://www.linkedin.com/oauth/v2/accessToken';
}

/**
 * Returns the LinkedIn OpenID profile endpoint.
 */
export function buildProfileUrl(apiBaseUrl: string): string {
  return new URL('/userinfo', apiBaseUrl).toString();
}
