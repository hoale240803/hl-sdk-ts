/**
 * @fileoverview InstagramAuthHelper – pure utility functions for the auth module.
 *
 * All functions are stateless and free of side effects.
 * They perform no network requests and hold no mutable state.
 * Business logic lives in `InstagramAuthService.ts`.
 */

import { randomBytes } from 'crypto';

// ---------------------------------------------------------------------------
// URL constants
// ---------------------------------------------------------------------------

/** Base domain for the Facebook OAuth dialog (Instagram shares Facebook OAuth). */
const FACEBOOK_OAUTH_BASE = 'https://www.facebook.com';

/** Base domain for the Facebook Graph API. */
const GRAPH_API_BASE = 'https://graph.facebook.com';

/** Scopes required to publish Instagram posts (spec §2.1). */
export const REQUIRED_PUBLISH_SCOPES = [
  'instagram_basic',
  'instagram_content_publish',
] as const;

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
// Scope helpers
// ---------------------------------------------------------------------------

/**
 * Returns the list of required publish scopes that are missing from `scopes`.
 *
 * @param scopes - The scopes that will be requested in the OAuth URL.
 * @returns An array of missing required scope names (empty when all present).
 */
export function findMissingRequiredScopes(scopes: string[]): string[] {
  return REQUIRED_PUBLISH_SCOPES.filter((required) => !scopes.includes(required));
}

// ---------------------------------------------------------------------------
// URL builders
// ---------------------------------------------------------------------------

/**
 * Assembles the Instagram (Facebook) OAuth 2.0 authorization URL.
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
 * Returns the Graph API endpoint URL for retrieving the Instagram Business
 * Account linked to a Facebook Page.
 *
 * Endpoint: `GET /{pageId}?fields=instagram_business_account{id,username}`
 *
 * Nested field expansion is used so the response includes both the
 * Instagram account ID and username in a single request.
 *
 * @param pageId     - Facebook Page ID.
 * @param apiVersion - Graph API version string, e.g. `"v19.0"`.
 * @returns The page lookup endpoint URL (without query parameters other than fields).
 */
export function buildGetInstagramAccountUrl(
  pageId: string,
  apiVersion: string
): string {
  const baseUrl = `${GRAPH_API_BASE}/${apiVersion}/${pageId}`;
  const fields = 'instagram_business_account{id,username}';
  return `${baseUrl}?fields=${encodeURIComponent(fields)}`;
}
