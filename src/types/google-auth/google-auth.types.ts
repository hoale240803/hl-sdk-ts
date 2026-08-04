/**
 * @fileoverview Type definitions for the Google Auth SDK.
 *
 * Defines the OAuth configuration shape, token/profile session types,
 * auth URL options, and the standardized error interface.
 */

import type { OAuth2Client as GoogleOAuth2Client } from 'google-auth-library';

// ---------------------------------------------------------------------------
// Re-exported googleapis client type
// ---------------------------------------------------------------------------

/**
 * Bare or authenticated Google OAuth2 client from the `googleapis` library.
 * Downstream SDKs (`@hl-sdk/gmail`, `@hl-sdk/google-sheets`) accept this type.
 */
export type OAuth2Client = GoogleOAuth2Client;

// ---------------------------------------------------------------------------
// Configuration
// ---------------------------------------------------------------------------

/**
 * Configuration required to bootstrap an OAuth2 client.
 * All credentials MUST be supplied via environment variables through
 * `config/settings.ts` — never hardcoded in source files.
 */
export interface GoogleOAuthConfig {
  /** Google Cloud OAuth 2.0 Client ID. */
  clientId: string;

  /** Google Cloud OAuth 2.0 Client Secret. */
  clientSecret: string;

  /**
   * OAuth callback URI.
   * Must exactly match a URI registered in the Google Cloud Console.
   */
  redirectUri: string;

  /**
   * OAuth permission scopes requested during authorization.
   * @example ['openid', 'email', 'profile']
   */
  scopes: string[];
}

// ---------------------------------------------------------------------------
// Token & auth URL types (oauth module)
// ---------------------------------------------------------------------------

/**
 * Raw token set returned after authorization code exchange or token refresh.
 */
export interface GoogleTokens {
  /** Short-lived Google access token. */
  accessToken: string;

  /** Long-lived refresh token used to obtain new access tokens. */
  refreshToken: string;

  /** Epoch milliseconds when the access token expires. */
  expiryDate?: number;
}

/**
 * Options for generating an authorization URL.
 */
export interface AuthUrlOptions {
  /**
   * Access type requested from Google.
   * Use `'offline'` to receive a refresh_token.
   * @default 'offline'
   */
  accessType?: 'online' | 'offline';

  /**
   * Prompt behaviour for the consent screen.
   * Use `'consent'` to force the consent screen every time.
   * @default 'consent'
   */
  prompt?: 'none' | 'consent' | 'select_account';

  /**
   * Additional query params passed through to `generateAuthUrl`,
   * e.g. `{ login_hint: 'user@example.com' }`.
   */
  extras?: Record<string, string>;
}

// ---------------------------------------------------------------------------
// Standardized error shape
// ---------------------------------------------------------------------------

/**
 * All error codes defined for the Google Auth SDK.
 */
export type GoogleAuthErrorCode =
  | 'MISSING_CONFIG_FIELD'
  | 'MISSING_TOKENS'
  | 'API_ERROR'
  | 'NETWORK_ERROR';

/**
 * Normalized error shape returned by all Google Auth SDK functions.
 */
export interface GoogleAuthErrorShape {
  /** Standardized error code. */
  code: GoogleAuthErrorCode;

  /** Human-readable description of the error. */
  message: string;

  /** Always `"google-auth"` to identify the originating platform. */
  platform: 'google-auth';

  /** Raw underlying error or API response — present only when available. */
  raw?: unknown;
}
