/**
 * @fileoverview FacebookAuthHelper – pure utility functions for the auth module.
 *
 * All functions are stateless and free of side effects.
 * They perform no network requests and hold no mutable state.
 * Business logic lives in `FacebookAuthService.ts`.
 */

import { randomBytes } from 'crypto';

// ---------------------------------------------------------------------------
// URL constants
// ---------------------------------------------------------------------------

/** Base domain for the Facebook OAuth dialog. */
const FACEBOOK_OAUTH_BASE = 'https://www.facebook.com';

/** Base domain for the Facebook Graph API. */
const GRAPH_API_BASE = 'https://graph.facebook.com';

// ---------------------------------------------------------------------------
// CSRF state generation
// ---------------------------------------------------------------------------

/** Minimum length (in characters) for a generated CSRF state token. */
const MINIMUM_STATE_LENGTH = 16;

/**
 * Generates a cryptographically random CSRF state token.
 *
 * The token is URL-safe (hex-encoded) and is at least
 * `MINIMUM_STATE_LENGTH` (16) characters long.
 *
 * @returns A random hex string of length ≥ 16.
 */
export function generateState(): string {
  // 12 random bytes → 24 hex chars, satisfying the ≥ 16 char requirement.
  const byteCount = Math.ceil(MINIMUM_STATE_LENGTH / 2);
  return randomBytes(byteCount).toString('hex');
}

// ---------------------------------------------------------------------------
// URL builders
// ---------------------------------------------------------------------------

/**
 * Assembles the Facebook OAuth 2.0 authorization URL.
 *
 * No network request is made — the URL is constructed entirely in memory.
 *
 * @param appId       - Facebook App ID.
 * @param redirectUri - Callback URI after authorization.
 * @param scopes      - Array of permission scope strings.
 * @param state       - CSRF state token.
 * @param apiVersion  - Graph API version string, e.g. `"v19.0"`.
 * @returns The fully-formed OAuth dialog URL.
 */
export function buildOAuthUrl(
  appId: string,
  redirectUri: string,
  scopes: string[],
  state: string,
  apiVersion: string
): string {
  const baseUrl = `${FACEBOOK_OAUTH_BASE}/${apiVersion}/dialog/oauth`;

  const params = new URLSearchParams({
    client_id: appId,
    redirect_uri: redirectUri,
    scope: scopes.join(','),
    state,
    response_type: 'code',
  });

  return `${baseUrl}?${params.toString()}`;
}

/**
 * Returns the Graph API endpoint URL for exchanging an authorization code
 * for a short-lived access token.
 *
 * @param apiVersion - Graph API version string, e.g. `"v19.0"`.
 * @returns The token exchange endpoint URL (without query parameters).
 */
export function buildTokenUrl(apiVersion: string): string {
  return `${GRAPH_API_BASE}/${apiVersion}/oauth/access_token`;
}

/**
 * Returns the Graph API endpoint URL for upgrading a short-lived token
 * to a long-lived token via `grant_type=fb_exchange_token`.
 *
 * @param apiVersion - Graph API version string, e.g. `"v19.0"`.
 * @returns The long-lived token exchange endpoint URL (without query parameters).
 */
export function buildLongLivedTokenUrl(apiVersion: string): string {
  return `${GRAPH_API_BASE}/${apiVersion}/oauth/access_token`;
}
