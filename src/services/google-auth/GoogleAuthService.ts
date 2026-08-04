/**
 * @fileoverview GoogleAuthService – business logic for the oauth module.
 *
 * Functions:
 *   - `createOAuth2Client` : Creates a bare (unauthenticated) OAuth2Client.
 *   - `getAuthUrl`         : Generates the Google consent screen URL.
 *   - `exchangeCode`       : Exchanges an authorization code for tokens.
 *
 * Pure utilities are delegated to `GoogleAuthHelper.ts`.
 * Error mapping is delegated to `GoogleAuthErrorHelper.ts`.
 * No credentials are hardcoded — they are passed in via `GoogleOAuthConfig`.
 *
 * Uses `OAuth2Client` from `google-auth-library` (the same class exposed as
 * `google.auth.OAuth2` by the `googleapis` dependency listed in the spec).
 */

import { OAuth2Client } from 'google-auth-library';

import {
  AuthUrlOptions,
  GoogleOAuthConfig,
  GoogleTokens,
  OAuth2Client as GoogleOAuth2Client,
} from '../../types/google-auth';
import {
  getRegisteredClientScopes,
  mapApiErrorToGoogleAuthError,
  mapCredentialsToGoogleTokens,
  registerClientScopes,
  resolveGenerateAuthUrlOptions,
  validateGoogleOAuthConfig,
} from '../../helpers/google-auth';

// ---------------------------------------------------------------------------
// OAuth module functions
// ---------------------------------------------------------------------------

/**
 * Creates and returns a bare (unauthenticated) `OAuth2Client` from `googleapis`
 * / `google-auth-library`.
 *
 * Validates that every required config field is present and non-empty.
 * Registers `config.scopes` against the client so `getAuthUrl` can apply them.
 *
 * @param config - OAuth configuration loaded from `config/settings.ts`.
 * @returns A bare `OAuth2Client` ready for `getAuthUrl` / `exchangeCode`.
 * @throws {GoogleAuthError} When any required config field is null or empty
 *         (`"Missing required config field: {field}"`).
 *
 * @example
 * const client = createOAuth2Client({
 *   clientId: process.env.GOOGLE_CLIENT_ID!,
 *   clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
 *   redirectUri: process.env.GOOGLE_REDIRECT_URI!,
 *   scopes: ['openid', 'email', 'profile'],
 * });
 */
export function createOAuth2Client(config: GoogleOAuthConfig): GoogleOAuth2Client {
  // Step 1: Validate required config fields before constructing the client.
  validateGoogleOAuthConfig(config);

  // Step 2: Create a bare OAuth2 client (same class as google.auth.OAuth2).
  const client = new OAuth2Client(
    config.clientId,
    config.clientSecret,
    config.redirectUri
  );

  // Step 3: Remember scopes for subsequent getAuthUrl(client) calls.
  registerClientScopes(client, config.scopes);

  return client;
}

/**
 * Generates the Google consent screen URL to redirect the user to.
 *
 * Defaults: `accessType = 'offline'`, `prompt = 'consent'`.
 * Optional `extras` are merged into the generateAuthUrl options
 * (e.g. `login_hint`).
 *
 * Scopes come from the config that was used in `createOAuth2Client`.
 *
 * @param client  - OAuth2 client previously created by `createOAuth2Client`.
 * @param options - Optional accessType / prompt / extras overrides.
 * @returns The fully-formed Google OAuth consent URL.
 *
 * @example
 * const url = getAuthUrl(client, { accessType: 'offline', prompt: 'consent' });
 * // redirect the user to `url`
 */
export function getAuthUrl(
  client: GoogleOAuth2Client,
  options: AuthUrlOptions = {}
): string {
  const scopes = getRegisteredClientScopes(client);
  const generateOptions = resolveGenerateAuthUrlOptions(scopes, options);
  return client.generateAuthUrl(generateOptions);
}

/**
 * Exchanges an authorization `code` (from the OAuth callback) for tokens.
 *
 * On success, credentials are also applied to `client` via `setCredentials`
 * so downstream calls such as `getUserProfile(client)` can reuse the same
 * client instance.
 *
 * @param client - OAuth2 client previously created by `createOAuth2Client`.
 * @param code   - Authorization code received from the OAuth callback.
 * @returns Normalized `{ accessToken, refreshToken, expiryDate? }`.
 * @throws {GoogleAuthError} When `access_token` or `refresh_token` is missing
 *         (`"Google OAuth did not return required tokens"`), or when the
 *         underlying Google OAuth call fails.
 *
 * @example
 * const tokens = await exchangeCode(client, req.query.code);
 * // tokens.accessToken, tokens.refreshToken, tokens.expiryDate
 */
export async function exchangeCode(
  client: GoogleOAuth2Client,
  code: string
): Promise<GoogleTokens> {
  // Step 1: Exchange the authorization code for credentials.
  let credentials;

  try {
    const tokenResponse = await client.getToken(code);
    credentials = tokenResponse.tokens;
  } catch (error) {
    throw mapApiErrorToGoogleAuthError(error);
  }

  // Step 2: Require both access_token and refresh_token (spec Error Handling).
  const tokens = mapCredentialsToGoogleTokens(credentials);

  // Step 3: Attach credentials so the same client can call userinfo next.
  client.setCredentials(credentials);

  return tokens;
}
