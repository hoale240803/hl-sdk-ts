/**
 * @fileoverview FacebookHelper – pure utility functions for the Facebook SDK.
 *
 * All functions in this file are stateless and free of side effects.
 * They perform no network requests and hold no mutable state.
 * Business logic lives in `FacebookService.ts`; this file only provides
 * reusable building-blocks consumed by the service layer.
 */

import { randomBytes } from 'crypto';
import { FacebookError } from '../errors/FacebookError';

// ---------------------------------------------------------------------------
// URL constants (no magic strings in service code)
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

// ---------------------------------------------------------------------------
// Media helpers
// ---------------------------------------------------------------------------

/** Maximum permitted image file size in bytes (4 MB). */
const MAX_IMAGE_SIZE_BYTES = 4 * 1024 * 1024;

/** MIME types accepted by the photo upload endpoint. */
const ALLOWED_IMAGE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;

/**
 * Assembles the Graph API endpoint URL for uploading a photo to a Page.
 *
 * @param pageId     - Facebook Page ID.
 * @param apiVersion - Graph API version string, e.g. `"v19.0"`.
 * @returns The fully-formed photo upload endpoint URL (without query parameters).
 */
export function buildUploadPhotoUrl(pageId: string, apiVersion: string): string {
  return `${GRAPH_API_BASE}/${apiVersion}/${pageId}/photos`;
}

/**
 * Validates that `imageFile` meets the requirements for the photo upload endpoint.
 *
 * Validation rules (applied in order):
 *  1. MIME type must be one of `image/jpeg`, `image/png`, or `image/webp`.
 *     → throws `UNSUPPORTED_MEDIA_TYPE` on failure.
 *  2. File size must not exceed 4 MB (4 × 1024 × 1024 bytes).
 *     → throws `FILE_TOO_LARGE` on failure.
 *
 * @param imageFile - The `File` or `Blob` instance provided by the caller.
 * @throws {FacebookError} When the file fails MIME type or size validation.
 */
export function validateImageFile(imageFile: File | Blob): void {
  const mimeType = imageFile.type;

  const isMimeTypeAllowed = (ALLOWED_IMAGE_MIME_TYPES as readonly string[]).includes(mimeType);
  if (!isMimeTypeAllowed) {
    throw FacebookError.unsupportedMediaType();
  }

  const isFileTooLarge = imageFile.size > MAX_IMAGE_SIZE_BYTES;
  if (isFileTooLarge) {
    throw FacebookError.fileTooLarge();
  }
}

/**
 * Constructs the `FormData` body for a multipart/form-data photo upload request.
 *
 * Per spec, `published` is always sent as `"false"` regardless of the caller's
 * intent, to prevent unintentional standalone photo publication.
 *
 * @param imageFile   - The validated image `File` or `Blob` to upload.
 * @param accessToken - Page access token.
 * @returns A `FormData` instance ready to be sent as the request body.
 */
export function buildPhotoFormData(imageFile: File | Blob, accessToken: string): FormData {
  const formData = new FormData();

  formData.append('source', imageFile);

  // Always force published=false to prevent accidental standalone photo publication.
  formData.append('published', 'false');

  formData.append('access_token', accessToken);

  return formData;
}


// ---------------------------------------------------------------------------
// Error mapping
// ---------------------------------------------------------------------------

/**
 * Shape of a raw Graph API error response body.
 * Typed loosely because the Facebook API does not always return all fields.
 */
interface GraphApiErrorBody {
  error?: {
    type?: string;
    code?: number;
    message?: string;
  };
}

/**
 * Maps an unknown Axios or network error to a typed `FacebookError`.
 *
 * Mapping rules (applied in order):
 *  1. No response received                  → `NETWORK_ERROR`
 *  2. `error.type === "OAuthException"`     → `INVALID_AUTH_CODE`
 *  3. HTTP 401                              → `INVALID_TOKEN`
 *  4. HTTP 403 / Graph error code 200       → `PERMISSION_DENIED`
 *  5. HTTP 404                              → `NOT_FOUND`
 *  6. HTTP 429                              → `RATE_LIMITED`
 *  7. HTTP 5xx                              → `API_ERROR`
 *  8. Anything else                         → `API_ERROR`
 *
 * @param error - The raw error thrown by Axios or a native fetch call.
 * @returns A `FacebookError` with the appropriate standardized code.
 */
export function mapApiErrorToFacebookError(error: unknown): FacebookError {
  // Axios errors attach the response under `.response`.
  const axiosError = error as {
    response?: { status: number; data: GraphApiErrorBody };
    request?: unknown;
    message?: string;
  };

  // No response received — connection-level failure.
  if (!axiosError.response && axiosError.request !== undefined) {
    return FacebookError.networkError(error);
  }

  const response = axiosError.response;

  // Non-HTTP error (e.g. axios setup error with no request).
  if (!response) {
    return FacebookError.networkError(error);
  }

  const status = response.status;
  const graphError = response.data?.error;

  // OAuthException from the Graph API → authorization code is invalid.
  if (graphError?.type === 'OAuthException') {
    return FacebookError.invalidAuthCode(response.data);
  }

  // Map by HTTP status code.
  if (status === 401) {
    return FacebookError.invalidToken(response.data);
  }

  if (status === 403 || graphError?.code === 200) {
    return FacebookError.permissionDenied(response.data);
  }

  if (status === 404) {
    return FacebookError.notFound(response.data);
  }

  if (status === 429) {
    return FacebookError.rateLimited(response.data);
  }

  if (status >= 500 && status < 600) {
    return FacebookError.apiError(response.data);
  }

  // Catch-all for any unmapped error codes.
  return FacebookError.apiError(response.data);
}
