/**
 * @fileoverview FacebookPostHelper – pure utility functions for the post module.
 *
 * All functions are stateless and free of side effects.
 * They perform no network requests and hold no mutable state.
 * Business logic lives in `FacebookPostService.ts`.
 */

import { FacebookError } from '../errors/FacebookError';

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

/** Base domain for the Facebook Graph API. */
const GRAPH_API_BASE = 'https://graph.facebook.com';

/** Minimum number of `mediaIds` required per spec. */
const MIN_MEDIA_IDS = 1;

/** Maximum number of `mediaIds` allowed per spec. */
const MAX_MEDIA_IDS = 10;

/** Minimum number of minutes in the future required for a scheduled post. */
const MIN_SCHEDULE_MINUTES = 10;

/** Default number of posts to return from `getPostList`. */
const DEFAULT_POST_LIMIT = 20;

/** Minimum allowed value for `getPostList` limit. */
const MIN_POST_LIMIT = 1;

/** Maximum allowed value for `getPostList` limit. */
const MAX_POST_LIMIT = 100;

// ---------------------------------------------------------------------------
// URL builders
// ---------------------------------------------------------------------------

/**
 * Assembles the Graph API endpoint URL for publishing a post to a Page feed.
 *
 * @param pageId     - Facebook Page ID.
 * @param apiVersion - Graph API version string, e.g. `"v19.0"`.
 * @returns Fully-formed endpoint URL for `POST /{pageId}/feed`.
 */
export function buildPublishPhotoPostUrl(pageId: string, apiVersion: string): string {
  return `${GRAPH_API_BASE}/${apiVersion}/${pageId}/feed`;
}

/**
 * Assembles the Graph API endpoint URL for retrieving a Page's post list.
 *
 * @param pageId     - Facebook Page ID.
 * @param apiVersion - Graph API version string, e.g. `"v19.0"`.
 * @returns Fully-formed endpoint URL for `GET /{pageId}/posts`.
 */
export function buildGetPostListUrl(pageId: string, apiVersion: string): string {
  return `${GRAPH_API_BASE}/${apiVersion}/${pageId}/posts`;
}

/**
 * Assembles the Graph API endpoint URL for updating an existing post.
 *
 * @param postId     - Facebook post ID.
 * @param apiVersion - Graph API version string, e.g. `"v19.0"`.
 * @returns Fully-formed endpoint URL for `POST /{postId}`.
 */
export function buildUpdatePostUrl(postId: string, apiVersion: string): string {
  return `${GRAPH_API_BASE}/${apiVersion}/${postId}`;
}

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------

/**
 * Validates that `mediaIds` meets the length requirements for `publishPhotoPost`.
 *
 * Validation rules (applied in order):
 *  1. Must contain at least 1 element → throws `MISSING_PARAM` on failure.
 *  2. Must not exceed 10 elements     → throws `INVALID_PARAM` on failure.
 *
 * @param mediaIds - Array of media IDs provided by the caller.
 * @throws {FacebookError} When the array is empty or exceeds 10 items.
 */
export function validateMediaIds(mediaIds: string[]): void {
  if (mediaIds.length < MIN_MEDIA_IDS) {
    throw FacebookError.missingParam('mediaIds');
  }

  if (mediaIds.length > MAX_MEDIA_IDS) {
    throw FacebookError.invalidParam(
      `"mediaIds" must not exceed ${MAX_MEDIA_IDS} elements (received ${mediaIds.length})`
    );
  }
}

/**
 * Validates that `publishedAt` is a valid ISO 8601 timestamp at least 10 minutes in the future.
 *
 * Validation rules:
 *  - If `publishedAt` is `null` or `undefined`, no validation is performed (immediate publish).
 *  - Otherwise, the timestamp must parse to a date that is ≥ 10 minutes from now.
 *    → throws `INVALID_PARAM` if the timestamp is in the past or less than 10 minutes ahead.
 *
 * @param publishedAt - ISO 8601 timestamp string, `null`, or `undefined`.
 * @throws {FacebookError} When the timestamp is too close to (or in) the past.
 */
export function validatePublishedAt(publishedAt: string | null | undefined): void {
  // Null or undefined means publish immediately — nothing to validate.
  if (publishedAt == null) {
    return;
  }

  const scheduledDate = new Date(publishedAt);
  const nowMs = Date.now();
  const tenMinutesFromNowMs = nowMs + MIN_SCHEDULE_MINUTES * 60 * 1000;

  const isScheduledFarEnoughInFuture = scheduledDate.getTime() >= tenMinutesFromNowMs;
  if (!isScheduledFarEnoughInFuture) {
    throw FacebookError.invalidParam(
      `"publishedAt" must be at least ${MIN_SCHEDULE_MINUTES} minutes in the future`
    );
  }
}

/**
 * Clamps the `limit` parameter for `getPostList` to the valid range [1, 100].
 *
 * Per spec: if the value is outside [1, 100], clamp it to the nearest bound
 * and emit a console WARNING — do not throw.
 *
 * @param limit - Raw limit value from the caller (may be undefined).
 * @returns The clamped limit value ready to use in the API request.
 */
export function resolvePostLimit(limit: number | undefined): number {
  // Use the default when the caller did not provide a limit.
  if (limit === undefined) {
    return DEFAULT_POST_LIMIT;
  }

  const isBelowMin = limit < MIN_POST_LIMIT;
  if (isBelowMin) {
    console.warn(
      `[FacebookSDK] getPostList: "limit" value ${limit} is below the minimum (${MIN_POST_LIMIT}). Clamping to ${MIN_POST_LIMIT}.`
    );
    return MIN_POST_LIMIT;
  }

  const isAboveMax = limit > MAX_POST_LIMIT;
  if (isAboveMax) {
    console.warn(
      `[FacebookSDK] getPostList: "limit" value ${limit} exceeds the maximum (${MAX_POST_LIMIT}). Clamping to ${MAX_POST_LIMIT}.`
    );
    return MAX_POST_LIMIT;
  }

  return limit;
}
