/**
 * @fileoverview InstagramPostHelper – pure utility functions for the post module.
 *
 * All functions are stateless and free of side effects.
 * They perform no network requests and hold no mutable state.
 * Business logic lives in `InstagramPostService.ts`.
 */

// ---------------------------------------------------------------------------
// URL constants
// ---------------------------------------------------------------------------

/** Base domain for the Facebook Graph API (Instagram Content Publishing). */
const GRAPH_API_BASE = 'https://graph.facebook.com';

// ---------------------------------------------------------------------------
// Pagination / field constants
// ---------------------------------------------------------------------------

/** Default number of posts to return from `getPostList` (spec §2.3). */
export const DEFAULT_POST_LIMIT = 20;

/** Minimum allowed value for `getPostList` limit (spec §2.3). */
export const MIN_POST_LIMIT = 1;

/** Maximum allowed value for `getPostList` limit (spec §2.3). */
export const MAX_POST_LIMIT = 100;

/**
 * Default Graph API fields requested by `getPostList` when the caller
 * does not supply a custom `fields` array (spec §2.3).
 */
export const DEFAULT_POST_LIST_FIELDS = [
  'id',
  'caption',
  'media_url',
  'timestamp',
  'permalink',
  'media_type',
] as const;

/** Graph API fields fetched after a successful `media_publish` call. */
export const PUBLISHED_POST_FIELDS = 'permalink,timestamp';

// ---------------------------------------------------------------------------
// URL builders
// ---------------------------------------------------------------------------

/**
 * Assembles the Graph API endpoint URL for publishing a media container.
 *
 * Endpoint: `POST /{igAccountId}/media_publish`
 *
 * @param igAccountId - Instagram Business Account ID.
 * @param apiVersion  - Graph API version string, e.g. `"v19.0"`.
 * @returns The media publish endpoint URL (without query parameters).
 */
export function buildPublishContainerUrl(
  igAccountId: string,
  apiVersion: string
): string {
  return `${GRAPH_API_BASE}/${apiVersion}/${igAccountId}/media_publish`;
}

/**
 * Assembles the Graph API endpoint URL for retrieving a media object's fields
 * (used after publish to fetch `permalink` and `timestamp`).
 *
 * Endpoint: `GET /{mediaId}`
 *
 * @param mediaId    - Instagram Media ID returned by `media_publish`.
 * @param apiVersion - Graph API version string, e.g. `"v19.0"`.
 * @returns The media object endpoint URL (without query parameters).
 */
export function buildGetMediaObjectUrl(
  mediaId: string,
  apiVersion: string
): string {
  return `${GRAPH_API_BASE}/${apiVersion}/${mediaId}`;
}

/**
 * Assembles the Graph API endpoint URL for listing published media.
 *
 * Endpoint: `GET /{igAccountId}/media`
 *
 * @param igAccountId - Instagram Business Account ID.
 * @param apiVersion  - Graph API version string, e.g. `"v19.0"`.
 * @returns The media list endpoint URL (without query parameters).
 */
export function buildGetPostListUrl(
  igAccountId: string,
  apiVersion: string
): string {
  return `${GRAPH_API_BASE}/${apiVersion}/${igAccountId}/media`;
}

/**
 * Assembles the Graph API endpoint URL for updating a published post.
 *
 * Endpoint: `POST /{postId}`
 *
 * @param postId     - Instagram Media ID.
 * @param apiVersion - Graph API version string, e.g. `"v19.0"`.
 * @returns The post update endpoint URL (without query parameters).
 */
export function buildUpdateCaptionUrl(
  postId: string,
  apiVersion: string
): string {
  return `${GRAPH_API_BASE}/${apiVersion}/${postId}`;
}

// ---------------------------------------------------------------------------
// Validation / resolution
// ---------------------------------------------------------------------------

/**
 * Clamps the `limit` parameter for `getPostList` to the valid range [1, 100].
 *
 * Per spec §2.3: if the value is outside [1, 100], clamp it to the nearest
 * bound and emit a console WARNING — do not throw.
 *
 * @param limit - Raw limit value from the caller (may be undefined).
 * @returns The clamped limit value ready to use in the API request.
 */
export function resolvePostLimit(limit: number | undefined): number {
  if (limit === undefined) {
    return DEFAULT_POST_LIMIT;
  }

  if (limit < MIN_POST_LIMIT) {
    console.warn(
      `[InstagramSDK] getPostList: "limit" value ${limit} is below the minimum (${MIN_POST_LIMIT}). ` +
        `Clamping to ${MIN_POST_LIMIT}.`
    );
    return MIN_POST_LIMIT;
  }

  if (limit > MAX_POST_LIMIT) {
    console.warn(
      `[InstagramSDK] getPostList: "limit" value ${limit} exceeds the maximum (${MAX_POST_LIMIT}). ` +
        `Clamping to ${MAX_POST_LIMIT}.`
    );
    return MAX_POST_LIMIT;
  }

  return limit;
}

/**
 * Resolves the `fields` parameter for `getPostList`.
 *
 * Falls back to the spec default field set when the caller omits `fields`
 * or supplies an empty array.
 *
 * @param fields - Optional field names supplied by the caller.
 * @returns Comma-joined field string for the Graph API `fields` query param.
 */
export function resolvePostListFields(fields: string[] | undefined): string {
  if (!Array.isArray(fields) || fields.length === 0) {
    return DEFAULT_POST_LIST_FIELDS.join(',');
  }

  return fields.join(',');
}
