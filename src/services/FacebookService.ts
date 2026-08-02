/**
 * @fileoverview FacebookService – business logic for the Facebook SDK.
 *
 * Auth module functions:
 *   - `getOAuthUrl`    : Builds the OAuth 2.0 authorization URL.
 *   - `exchangeToken`  : Exchanges an authorization code for a long-lived token.
 *
 * Media module functions:
 *   - `uploadPhoto`    : Uploads a photo to a Facebook Page in unpublished state.
 *
 * All pure utilities (URL building, validation, error mapping) are
 * delegated to `FacebookHelper.ts`.
 * All HTTP requests are made through Axios.
 * No credentials are hardcoded — they are passed in via `FacebookConfig`.
 */

import axios from 'axios';

import { FacebookConfig, GetOAuthUrlParams, OAuthUrlResult, ExchangeTokenResult, UploadPhotoParams, UploadPhotoResult } from '../types/facebook.types';

import { FacebookError } from '../errors/FacebookError';
import {
  generateState,
  buildOAuthUrl,
  buildTokenUrl,
  buildLongLivedTokenUrl,
  mapApiErrorToFacebookError,
  buildUploadPhotoUrl,
  validateImageFile,
  buildPhotoFormData,
} from '../helpers/FacebookHelper';


// ---------------------------------------------------------------------------
// Internal response shapes for Graph API token endpoint
// ---------------------------------------------------------------------------

/**
 * Raw response body from the Graph API `/oauth/access_token` endpoint.
 */
interface GraphTokenResponse {
  access_token: string;
  expires_in: number;
  token_type: string;
}

// ---------------------------------------------------------------------------
// Auth module functions
// ---------------------------------------------------------------------------

/**
 * Constructs an OAuth 2.0 authorization URL to redirect the user to
 * Facebook login and grant the requested permissions.
 *
 * No network request is made — the URL is built entirely in memory.
 *
 * Behaviour:
 *  - If `params.scopes` is empty, a WARNING is logged (no exception thrown).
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
 * const { url, state } = getOAuthUrl(config, { scopes: ['pages_manage_posts'] });
 * // Store `state` in session, then redirect the user to `url`.
 */
export function getOAuthUrl(
  config: FacebookConfig,
  params: GetOAuthUrlParams = {}
): OAuthUrlResult {
  // Resolve each parameter: prefer explicit value, fall back to config default.
  const appId = params.appId ?? config.appId;
  const redirectUri = params.redirectUri ?? config.redirectUri;
  const scopes = params.scopes ?? config.defaultScopes;
  const state = params.state ?? generateState();

  // Warn — but do not throw — when the scopes array is empty, as per spec §2.1.
  if (scopes.length === 0) {
    console.warn(
      '[FacebookSDK] getOAuthUrl: scopes array is empty. ' +
        'No permissions will be requested from the user.'
    );
  }

  const url = buildOAuthUrl(appId, redirectUri, scopes, state, config.apiVersion);

  return { url, state };
}

/**
 * Exchanges an OAuth `authorization_code` received after the callback for
 * a long-lived access token (valid for approximately 60 days).
 *
 * Flow:
 *  1. Validate that `code` is a non-empty string.
 *  2. POST to `/oauth/access_token` to obtain a short-lived token (2 h).
 *  3. POST to `/oauth/access_token?grant_type=fb_exchange_token` to upgrade
 *     the short-lived token to a long-lived token (60 days).
 *  4. Return the long-lived token details.
 *
 * Error mapping:
 *  - Empty / non-string `code`          → throws `MISSING_PARAM`
 *  - Graph API `OAuthException`         → throws `INVALID_AUTH_CODE`
 *  - HTTP 401                           → throws `INVALID_TOKEN`
 *  - HTTP 403                           → throws `PERMISSION_DENIED`
 *  - Network failure                    → throws `NETWORK_ERROR`
 *  - HTTP 5xx                           → throws `API_ERROR`
 *
 * @param config - SDK configuration loaded from `config/settings.ts`.
 * @param code   - Authorization code received from the OAuth callback query string.
 * @returns The long-lived token details: `{ accessToken, expiresIn, tokenType }`.
 * @throws {FacebookError} On validation failure or API/network errors.
 *
 * @example
 * const token = await exchangeToken(config, req.query.code as string);
 * // Persist token.accessToken for subsequent Graph API calls.
 */
export async function exchangeToken(
  config: FacebookConfig,
  code: string
): Promise<ExchangeTokenResult> {
  // Step 1: Validate the authorization code before making any network call.
  if (typeof code !== 'string' || code.trim() === '') {
    throw FacebookError.missingParam('code');
  }

  const tokenUrl = buildTokenUrl(config.apiVersion);

  // Step 2: Exchange the authorization code for a short-lived access token.
  let shortLivedToken: string;

  try {
    const shortLivedResponse = await axios.get<GraphTokenResponse>(tokenUrl, {
      params: {
        client_id: config.appId,
        client_secret: config.appSecret,
        redirect_uri: config.redirectUri,
        code: code.trim(),
      },
      timeout: config.timeout,
    });

    shortLivedToken = shortLivedResponse.data.access_token;
  } catch (error) {
    throw mapApiErrorToFacebookError(error);
  }

  // Step 3: Upgrade the short-lived token to a long-lived token (60 days).
  const longLivedTokenUrl = buildLongLivedTokenUrl(config.apiVersion);

  try {
    const longLivedResponse = await axios.get<GraphTokenResponse>(longLivedTokenUrl, {
      params: {
        grant_type: 'fb_exchange_token',
        client_id: config.appId,
        client_secret: config.appSecret,
        fb_exchange_token: shortLivedToken,
      },
      timeout: config.timeout,
    });

    const responseData = longLivedResponse.data;

    // Step 4: Return the normalized result.
    return {
      accessToken: responseData.access_token,
      expiresIn: responseData.expires_in,
      tokenType: responseData.token_type,
    };
  } catch (error) {
    throw mapApiErrorToFacebookError(error);
  }
}

// ---------------------------------------------------------------------------
// Media module functions
// ---------------------------------------------------------------------------

/**
 * Raw response body from the Graph API `/{pageId}/photos` endpoint.
 */
interface GraphUploadPhotoResponse {
  id: string;
}

/**
 * Uploads a photo to a Facebook Page in **unpublished** state.
 *
 * The photo is NOT published as a standalone post — it is staged so that
 * its returned `mediaId` can be attached to a post via `publishPhotoPost`.
 *
 * Flow:
 *  1. Validate the `imageFile` MIME type (jpeg, png, webp only).
 *  2. Validate the `imageFile` size (must not exceed 4 MB).
 *  3. Build the multipart/form-data body with `published=false` enforced.
 *  4. POST to `/{pageId}/photos` on the Graph API.
 *  5. Return the `mediaId` from the response.
 *
 * Error mapping:
 *  - Invalid MIME type          → throws `UNSUPPORTED_MEDIA_TYPE`
 *  - File size > 4 MB           → throws `FILE_TOO_LARGE`
 *  - HTTP 401                   → throws `INVALID_TOKEN`
 *  - HTTP 403                   → throws `PERMISSION_DENIED`
 *  - HTTP 404                   → throws `NOT_FOUND`
 *  - HTTP 429                   → throws `RATE_LIMITED`
 *  - HTTP 5xx                   → throws `API_ERROR`
 *  - Network failure            → throws `NETWORK_ERROR`
 *
 * @param config - SDK configuration loaded from `config/settings.ts`.
 * @param params - Upload parameters: `pageId`, `accessToken`, `imageFile`, and
 *                 optional `published` (always overridden to `false`).
 * @returns `{ mediaId }` — the Facebook Photo ID for attaching to a post.
 * @throws {FacebookError} On validation failure or API/network errors.
 *
 * @example
 * const { mediaId } = await uploadPhoto(config, {
 *   pageId: '123456789',
 *   accessToken: 'EAABsb...',
 *   imageFile: fileInputElement.files[0],
 * });
 * // Use mediaId in publishPhotoPost({ mediaIds: [mediaId], ... })
 */
export async function uploadPhoto(
  config: FacebookConfig,
  params: UploadPhotoParams
): Promise<UploadPhotoResult> {
  // Step 1 & 2: Validate the image file before making any network request.
  // validateImageFile throws UNSUPPORTED_MEDIA_TYPE or FILE_TOO_LARGE on failure.
  validateImageFile(params.imageFile);

  // Step 3: Build the multipart/form-data body.
  // published is always forced to false to prevent accidental standalone publication.
  const formData = buildPhotoFormData(params.imageFile, params.accessToken);

  // Step 4: Build the upload URL and POST the photo.
  const uploadUrl = buildUploadPhotoUrl(params.pageId, config.apiVersion);

  try {
    const response = await axios.post<GraphUploadPhotoResponse>(uploadUrl, formData, {
      params: {
        access_token: params.accessToken,
      },
      timeout: config.timeout,
    });

    // Step 5: Return the normalized result.
    return {
      mediaId: response.data.id,
    };
  } catch (error) {
    throw mapApiErrorToFacebookError(error);
  }
}
