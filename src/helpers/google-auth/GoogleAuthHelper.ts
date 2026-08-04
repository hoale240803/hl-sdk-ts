/**
 * @fileoverview GoogleAuthHelper – pure utility functions for the oauth module.
 *
 * All functions are stateless (aside from the WeakMap scopes registry) and
 * free of network requests. Business logic lives in `GoogleAuthService.ts`.
 */

import type { Credentials } from 'google-auth-library';

import {
  AuthUrlOptions,
  GoogleOAuthConfig,
  GoogleTokens,
  OAuth2Client,
} from '../../types/google-auth';
import { GoogleAuthError } from '../../errors/google-auth';

// ---------------------------------------------------------------------------
// Client → scopes registry
// ---------------------------------------------------------------------------

/**
 * Associates OAuth scopes with an `OAuth2Client` created by `createOAuth2Client`.
 *
 * `getAuthUrl(client)` reads scopes from this registry so the public API can
 * stay `getAuthUrl(client, options?)` while still applying the config scopes.
 */
const clientScopesRegistry = new WeakMap<OAuth2Client, string[]>();

/**
 * Stores the OAuth scopes for a client created by `createOAuth2Client`.
 *
 * @param client - The OAuth2 client instance.
 * @param scopes - Scopes from `GoogleOAuthConfig.scopes`.
 */
export function registerClientScopes(
  client: OAuth2Client,
  scopes: string[]
): void {
  clientScopesRegistry.set(client, scopes);
}

/**
 * Returns the scopes previously registered for `client`.
 *
 * @param client - The OAuth2 client instance.
 * @returns The registered scopes, or an empty array when none were registered.
 */
export function getRegisteredClientScopes(client: OAuth2Client): string[] {
  return clientScopesRegistry.get(client) ?? [];
}

// ---------------------------------------------------------------------------
// Config validation
// ---------------------------------------------------------------------------

/**
 * Returns `true` when `value` is null, undefined, a blank string, or an empty array.
 *
 * @param value - Config field value to inspect.
 * @returns Whether the value is considered missing/empty.
 */
function isMissingConfigValue(value: unknown): boolean {
  if (value === null || value === undefined) {
    return true;
  }

  if (typeof value === 'string' && value.trim() === '') {
    return true;
  }

  if (Array.isArray(value) && value.length === 0) {
    return true;
  }

  return false;
}

/**
 * Validates every required field on `GoogleOAuthConfig`.
 *
 * Throws with the exact spec message
 * `"Missing required config field: {field}"` on the first missing field.
 *
 * @param config - OAuth configuration to validate.
 * @throws {GoogleAuthError} When any required field is null/empty.
 */
export function validateGoogleOAuthConfig(config: GoogleOAuthConfig): void {
  const requiredFields: Array<keyof GoogleOAuthConfig> = [
    'clientId',
    'clientSecret',
    'redirectUri',
    'scopes',
  ];

  for (const field of requiredFields) {
    if (isMissingConfigValue(config[field])) {
      throw GoogleAuthError.missingConfigField(field);
    }
  }
}

// ---------------------------------------------------------------------------
// Auth URL option resolution
// ---------------------------------------------------------------------------

/** Default `access_type` for consent URL generation. */
const DEFAULT_ACCESS_TYPE: NonNullable<AuthUrlOptions['accessType']> = 'offline';

/** Default `prompt` for consent URL generation. */
const DEFAULT_PROMPT: NonNullable<AuthUrlOptions['prompt']> = 'consent';

/**
 * Resolved options passed to `OAuth2Client.generateAuthUrl`.
 */
export interface ResolvedGenerateAuthUrlOptions {
  access_type: 'online' | 'offline';
  prompt: 'none' | 'consent' | 'select_account';
  scope: string[];
  [extraKey: string]: string | string[];
}

/**
 * Applies auth URL defaults and merges optional extras for `generateAuthUrl`.
 *
 * Defaults: `accessType = 'offline'`, `prompt = 'consent'`.
 *
 * @param scopes  - OAuth scopes registered for the client.
 * @param options - Optional caller overrides.
 * @returns Options object ready for `client.generateAuthUrl(...)`.
 */
export function resolveGenerateAuthUrlOptions(
  scopes: string[],
  options: AuthUrlOptions = {}
): ResolvedGenerateAuthUrlOptions {
  const resolved: ResolvedGenerateAuthUrlOptions = {
    access_type: options.accessType ?? DEFAULT_ACCESS_TYPE,
    prompt: options.prompt ?? DEFAULT_PROMPT,
    scope: scopes,
  };

  if (options.extras) {
    for (const [key, value] of Object.entries(options.extras)) {
      resolved[key] = value;
    }
  }

  return resolved;
}

// ---------------------------------------------------------------------------
// Token mapping
// ---------------------------------------------------------------------------

/**
 * Maps raw `googleapis` credentials into the SDK `GoogleTokens` shape.
 *
 * @param credentials - Token payload returned by `client.getToken(code)`.
 * @returns Normalized `{ accessToken, refreshToken, expiryDate? }`.
 * @throws {GoogleAuthError} When `access_token` or `refresh_token` is missing.
 */
export function mapCredentialsToGoogleTokens(
  credentials: Credentials
): GoogleTokens {
  const accessToken = credentials.access_token;
  const refreshToken = credentials.refresh_token;

  if (
    typeof accessToken !== 'string' ||
    accessToken.trim() === '' ||
    typeof refreshToken !== 'string' ||
    refreshToken.trim() === ''
  ) {
    throw GoogleAuthError.missingTokens(credentials);
  }

  const tokens: GoogleTokens = {
    accessToken,
    refreshToken,
  };

  if (
    typeof credentials.expiry_date === 'number' &&
    Number.isFinite(credentials.expiry_date)
  ) {
    tokens.expiryDate = credentials.expiry_date;
  }

  return tokens;
}
