/**
 * @fileoverview InstagramAuthService – business logic for the auth module.
 *
 * Functions:
 *   - `getOAuthUrl`            : Builds the OAuth 2.0 authorization URL (no network call).
 *   - `getInstagramAccountId`  : Resolves the Instagram Business Account linked to a Page.
 *
 * Pure utilities are delegated to `InstagramAuthHelper.ts`.
 * Error mapping is delegated to `InstagramErrorHelper.ts`.
 * No credentials are hardcoded — they are passed in via `InstagramConfig`.
 */

import axios from 'axios';

import {
  InstagramConfig,
  GetOAuthUrlParams,
  OAuthUrlResult,
  GetInstagramAccountIdParams,
  GetInstagramAccountIdResult,
} from '../../types/instagram';
import { InstagramError } from '../../errors/instagram';
import {
  generateState,
  findMissingRequiredScopes,
  buildOAuthUrl,
  buildGetInstagramAccountUrl,
  mapApiErrorToInstagramError,
} from '../../helpers/instagram';

// ---------------------------------------------------------------------------
// Internal response shapes
// ---------------------------------------------------------------------------

/**
 * Raw response body from `GET /{pageId}?fields=instagram_business_account{id,username}`.
 */
interface GraphInstagramAccountResponse {
  id?: string;
  instagram_business_account?: {
    id: string;
    username?: string;
  } | null;
}

// ---------------------------------------------------------------------------
// Auth module functions
// ---------------------------------------------------------------------------

/**
 * Constructs an OAuth 2.0 authorization URL to redirect the user to
 * Facebook login and grant Instagram permissions.
 *
 * Instagram Business API shares the same OAuth mechanism as Facebook.
 * No network request is made — the URL is built entirely in memory.
 *
 * Behaviour:
 *  - If `scopes` is missing `instagram_basic` or `instagram_content_publish`,
 *    a WARNING is logged (no exception thrown).
 *  - If `params.state` is omitted, a cryptographically random token of
 *    ≥ 16 characters is auto-generated.
 *  - `params.appId` and `params.redirectUri` default to the values in `config`.
 *
 * @param config - SDK configuration loaded from `config/settings.ts`.
 * @param params - Optional overrides for appId, redirectUri, scopes, and state.
 * @returns `{ url, state }` — redirect the user to `url` and persist `state`
 *          for CSRF validation on the callback.
 *
 * @example
 * const { url, state } = getOAuthUrl(config, {
 *   scopes: ['instagram_basic', 'instagram_content_publish'],
 * });
 * // Store `state` in session, then redirect the user to `url`.
 */
export function getOAuthUrl(
  config: InstagramConfig,
  params: GetOAuthUrlParams = {}
): OAuthUrlResult {
  // Resolve each parameter: prefer explicit value, fall back to config default.
  const appId = params.appId ?? config.appId;
  const redirectUri = params.redirectUri ?? config.redirectUri;
  const scopes = params.scopes ?? config.defaultScopes;
  const state = params.state ?? generateState();

  // Warn — but do not throw — when required publish scopes are missing (spec §2.1).
  const missingScopes = findMissingRequiredScopes(scopes);
  if (missingScopes.length > 0) {
    console.warn(
      '[InstagramSDK] getOAuthUrl: scopes is missing required permission(s): ' +
        `${missingScopes.join(', ')}. ` +
        'Publishing posts will fail without these scopes.'
    );
  }

  const url = buildOAuthUrl(appId, redirectUri, scopes, state, config.apiVersion);

  return { url, state };
}

/**
 * Retrieves the Instagram Business Account ID linked to a Facebook Page.
 *
 * After obtaining a Page access token, call this to resolve the Instagram
 * account ID required for all post publishing and analytics API calls.
 *
 * Flow:
 *  1. Validate that `pageId` and `accessToken` are non-empty strings.
 *  2. GET `/{pageId}?fields=instagram_business_account{id,username}`.
 *  3. If `instagram_business_account` is null → throw `NOT_CONNECTED`.
 *  4. Return `{ instagramAccountId, username }`.
 *
 * Error mapping:
 *  - Empty / non-string `pageId` or `accessToken` → throws `MISSING_PARAM`
 *  - Page not linked to an IG Business Account    → throws `NOT_CONNECTED`
 *  - HTTP 401 / OAuthException                    → throws `INVALID_TOKEN`
 *  - HTTP 403                                     → throws `PERMISSION_DENIED`
 *  - HTTP 404                                     → throws `NOT_FOUND`
 *  - Network failure                              → throws `NETWORK_ERROR`
 *  - HTTP 5xx                                     → throws `API_ERROR`
 *
 * @param config - SDK configuration loaded from `config/settings.ts`.
 * @param params - `{ pageId, accessToken }` identifying the Facebook Page.
 * @returns The linked Instagram Business Account details.
 * @throws {InstagramError} On validation failure, missing connection, or API/network errors.
 *
 * @example
 * const { instagramAccountId, username } = await getInstagramAccountId(config, {
 *   pageId: '123456789',
 *   accessToken: pageAccessToken,
 * });
 */
export async function getInstagramAccountId(
  config: InstagramConfig,
  params: GetInstagramAccountIdParams
): Promise<GetInstagramAccountIdResult> {
  // Step 1: Validate required parameters before making any network call.
  if (typeof params.pageId !== 'string' || params.pageId.trim() === '') {
    throw InstagramError.missingParam('pageId');
  }

  if (typeof params.accessToken !== 'string' || params.accessToken.trim() === '') {
    throw InstagramError.missingParam('accessToken');
  }

  const pageId = params.pageId.trim();
  const accessToken = params.accessToken.trim();
  const requestUrl = buildGetInstagramAccountUrl(pageId, config.apiVersion);

  // Step 2: Query the Graph API for the linked Instagram Business Account.
  let responseData: GraphInstagramAccountResponse;

  try {
    const response = await axios.get<GraphInstagramAccountResponse>(requestUrl, {
      params: {
        access_token: accessToken,
      },
      timeout: config.timeout,
    });

    responseData = response.data;
  } catch (error) {
    throw mapApiErrorToInstagramError(error);
  }

  // Step 3: The Page must be connected to an Instagram Business/Creator Account.
  const igAccount = responseData.instagram_business_account;
  if (!igAccount || !igAccount.id) {
    throw InstagramError.notConnected(responseData);
  }

  // Step 4: Return the normalized result.
  return {
    instagramAccountId: igAccount.id,
    username: igAccount.username ?? '',
  };
}
