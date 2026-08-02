/**
 * @fileoverview FacebookPostService – business logic for the post module.
 *
 * Functions:
 *   - `publishPhotoPost` : Publishes a multi-photo post with caption to a Page.
 *   - `getPostList`      : Retrieves the list of published posts for a Page.
 *   - `updatePost`       : Updates the caption of an existing post.
 *
 * Pure utilities are delegated to `FacebookPostHelper.ts`.
 * Error mapping is delegated to `FacebookErrorHelper.ts`.
 * No credentials are hardcoded — they are passed in via `FacebookConfig`.
 *
 * @see specs/facebook-sdk-spec.md §2.3 Post Module
 */

import axios from 'axios';

import {
  FacebookConfig,
  PublishPhotoPostParams,
  PublishPhotoPostResult,
  GetPostListParams,
  GetPostListResult,
  Post,
  UpdatePostParams,
  UpdatePostResult,
} from '../types/facebook.types';
import {
  buildPublishPhotoPostUrl,
  buildGetPostListUrl,
  buildUpdatePostUrl,
  validateMediaIds,
  validatePublishedAt,
  resolvePostLimit,
} from '../helpers/FacebookPostHelper';
import { mapApiErrorToFacebookError } from '../helpers/FacebookErrorHelper';
import { FacebookError } from '../errors/FacebookError';

// ---------------------------------------------------------------------------
// Internal response shapes (Graph API)
// ---------------------------------------------------------------------------

/**
 * Raw response body from `POST /{pageId}/feed`.
 * The Graph API returns only the post ID on a successful publish.
 */
interface GraphPublishFeedResponse {
  id: string;
}

/**
 * Raw shape of a single post returned by `GET /{pageId}/posts`.
 */
interface GraphPostItem {
  id: string;
  message?: string;
  attachments?: {
    data: Array<{
      media?: { image?: { src: string } };
      subattachments?: {
        data: Array<{ media?: { image?: { src: string } } }>;
      };
    }>;
  };
  created_time: string;
  permalink_url?: string;
}

/**
 * Raw response body from `GET /{pageId}/posts`.
 */
interface GraphGetPostsResponse {
  data: GraphPostItem[];
  paging?: {
    cursors?: { after?: string };
    next?: string;
  };
}

/**
 * Raw response body from `POST /{postId}` (update post).
 */
interface GraphUpdatePostResponse {
  success: boolean;
}

// ---------------------------------------------------------------------------
// Post module functions
// ---------------------------------------------------------------------------

/**
 * Publishes a multi-photo post with a caption to a Facebook Page.
 * Supports optional scheduled publishing.
 *
 * Flow:
 *  1. Validate `mediaIds` length (1–10).
 *  2. Validate `publishedAt` (must be ≥ 10 min in the future when provided).
 *  3. Build the `/{pageId}/feed` URL.
 *  4. POST to the Graph API with all parameters.
 *  5. Return the normalized `{ postId, permalink, createdAt }` result.
 *
 * Error mapping:
 *  - Empty `mediaIds`           → throws `MISSING_PARAM`
 *  - `mediaIds` length > 10    → throws `INVALID_PARAM`
 *  - Invalid `publishedAt`      → throws `INVALID_PARAM`
 *  - HTTP 401                   → throws `INVALID_TOKEN`
 *  - HTTP 403 / code 200        → throws `PERMISSION_DENIED`
 *  - HTTP 404                   → throws `NOT_FOUND`
 *  - HTTP 429                   → throws `RATE_LIMITED`
 *  - HTTP 5xx                   → throws `API_ERROR`
 *  - Network failure            → throws `NETWORK_ERROR`
 *
 * @param config - SDK configuration loaded from `config/settings.ts`.
 * @param params - Publish parameters: `pageId`, `accessToken`, `caption`,
 *                 `mediaIds`, optional `publishedAt`, and optional `location`.
 * @returns `{ postId, permalink, createdAt }` — the Facebook post data.
 * @throws {FacebookError} On validation failure or API/network errors.
 *
 * @example
 * const result = await publishPhotoPost(config, {
 *   pageId: '123456789',
 *   accessToken: 'EAABsb...',
 *   caption: 'Hello world! #test',
 *   mediaIds: ['photo_id_1', 'photo_id_2'],
 * });
 * console.log(result.postId);   // '123456789_987654321'
 * console.log(result.permalink); // 'https://www.facebook.com/...'
 */
export async function publishPhotoPost(
  config: FacebookConfig,
  params: PublishPhotoPostParams
): Promise<PublishPhotoPostResult> {
  // Step 1: Validate mediaIds count (1–10) before any network call.
  // validateMediaIds throws MISSING_PARAM or INVALID_PARAM on failure.
  validateMediaIds(params.mediaIds);

  // Step 2: Validate the scheduled publish timestamp when provided.
  // validatePublishedAt throws INVALID_PARAM when the time is too soon.
  validatePublishedAt(params.publishedAt);

  // Step 3: Build the feed endpoint URL.
  const publishUrl = buildPublishPhotoPostUrl(params.pageId, config.apiVersion);

  // Step 4: Assemble the request body.
  // Each mediaId is sent as a separate `attached_media` entry per Graph API spec.
  const attachedMedia = params.mediaIds.map((mediaId) => ({ media_fbid: mediaId }));

  const requestBody: Record<string, unknown> = {
    message: params.caption,
    attached_media: attachedMedia,
    access_token: params.accessToken,
  };

  // Add scheduled_publish_time when a future timestamp is provided.
  if (params.publishedAt != null) {
    const scheduledUnixSeconds = Math.floor(new Date(params.publishedAt).getTime() / 1000);
    requestBody.scheduled_publish_time = scheduledUnixSeconds;
    requestBody.published = false;
  }

  // Attach location when provided.
  if (params.location != null) {
    requestBody.place = params.location.id;
  }

  try {
    const response = await axios.post<GraphPublishFeedResponse>(publishUrl, requestBody, {
      timeout: config.timeout,
    });

    // Step 5: Return the normalized result.
    // The Graph API returns only the post `id`; permalink and createdAt
    // are derived from the ID or returned as empty strings when not available
    // (a separate fetch would be needed for the full permalink, but per spec
    // the return shape expects these fields so we construct what we can).
    const postId = response.data.id;
    const now = new Date().toISOString();

    return {
      postId,
      permalink: `https://www.facebook.com/${postId}`,
      createdAt: now,
    };
  } catch (error) {
    throw mapApiErrorToFacebookError(error);
  }
}

/**
 * Retrieves the list of published posts for a Facebook Page.
 *
 * Flow:
 *  1. Resolve the `limit` parameter — clamp to [1, 100] with a WARNING log.
 *  2. Build the `/{pageId}/posts` URL.
 *  3. GET from the Graph API with pagination and field parameters.
 *  4. Map each raw Graph API post to the normalized `Post` shape.
 *  5. Return `{ posts, paging }`.
 *
 * Error mapping:
 *  - Limit out of range        → clamped with WARNING (no error thrown)
 *  - Invalid/expired `after`   → throws `INVALID_CURSOR`
 *  - HTTP 401                  → throws `INVALID_TOKEN`
 *  - HTTP 403 / code 200       → throws `PERMISSION_DENIED`
 *  - HTTP 404                  → throws `NOT_FOUND`
 *  - HTTP 429                  → throws `RATE_LIMITED`
 *  - HTTP 5xx                  → throws `API_ERROR`
 *  - Network failure           → throws `NETWORK_ERROR`
 *
 * @param config - SDK configuration loaded from `config/settings.ts`.
 * @param params - Query parameters: `pageId`, `accessToken`, optional `limit`
 *                 (default 20, clamped to [1, 100]), and optional `after` cursor.
 * @returns `{ posts, paging }` — paginated list of normalized posts.
 * @throws {FacebookError} On API/network errors.
 *
 * @example
 * const { posts, paging } = await getPostList(config, {
 *   pageId: '123456789',
 *   accessToken: 'EAABsb...',
 *   limit: 10,
 * });
 * // Load next page:
 * if (paging.after) {
 *   const nextPage = await getPostList(config, { pageId, accessToken, after: paging.after });
 * }
 */
export async function getPostList(
  config: FacebookConfig,
  params: GetPostListParams
): Promise<GetPostListResult> {
  // Step 1: Resolve and clamp the limit parameter.
  const resolvedLimit = resolvePostLimit(params.limit);

  // Step 2: Build the posts list endpoint URL.
  const listUrl = buildGetPostListUrl(params.pageId, config.apiVersion);

  // Step 3: Build query parameters.
  // Request the fields the spec requires for the Post shape.
  const queryParams: Record<string, string | number> = {
    access_token: params.accessToken,
    limit: resolvedLimit,
    fields: 'id,message,attachments{media,subattachments},created_time,permalink_url',
  };

  if (params.after !== undefined) {
    queryParams.after = params.after;
  }

  try {
    const response = await axios.get<GraphGetPostsResponse>(listUrl, {
      params: queryParams,
      timeout: config.timeout,
    });

    // Step 4: Map each raw Graph API post to the normalized Post shape.
    const posts: Post[] = response.data.data.map((rawPost) => {
      // Extract photo URLs from the post attachments.
      const mediaUrls = extractMediaUrlsFromPost(rawPost);

      return {
        postId: rawPost.id,
        caption: rawPost.message ?? '',
        mediaUrls,
        createdAt: rawPost.created_time,
        permalink: rawPost.permalink_url ?? `https://www.facebook.com/${rawPost.id}`,
      };
    });

    // Step 5: Extract pagination cursors from the raw response.
    const afterCursor = response.data.paging?.cursors?.after ?? null;
    const nextUrl = response.data.paging?.next ?? null;

    return {
      posts,
      paging: {
        next: nextUrl,
        after: afterCursor,
      },
    };
  } catch (error) {
    throw mapApiErrorToFacebookError(error);
  }
}

/**
 * Updates the caption of an existing Facebook Page post.
 *
 * ⚠️  Facebook does NOT support replacing photos after publishing.
 *     Only the caption (`message` field) can be updated via this endpoint.
 *
 * Flow:
 *  1. Validate that `caption` is not empty.
 *  2. Build the `/{postId}` URL.
 *  3. POST to the Graph API with the new caption.
 *  4. Return `{ success: true }` on success.
 *
 * Error mapping:
 *  - Empty `caption`            → throws `MISSING_PARAM`
 *  - HTTP 401                   → throws `INVALID_TOKEN`
 *  - HTTP 403 / Graph code 200  → throws `PERMISSION_DENIED`
 *  - HTTP 404                   → throws `NOT_FOUND`
 *  - HTTP 429                   → throws `RATE_LIMITED`
 *  - HTTP 5xx                   → throws `API_ERROR`
 *  - Network failure            → throws `NETWORK_ERROR`
 *
 * @param config - SDK configuration loaded from `config/settings.ts`.
 * @param params - Update parameters: `postId`, `accessToken`, and `caption`.
 * @returns `{ success: true }` when the post was updated successfully.
 * @throws {FacebookError} On validation failure or API/network errors.
 *
 * @example
 * const { success } = await updatePost(config, {
 *   postId: '123456789_987654321',
 *   accessToken: 'EAABsb...',
 *   caption: 'Updated caption text',
 * });
 */
export async function updatePost(
  config: FacebookConfig,
  params: UpdatePostParams
): Promise<UpdatePostResult> {
  // Step 1: Validate that the new caption is not empty before any network call.
  const isCaptionEmpty = params.caption.trim() === '';
  if (isCaptionEmpty) {
    throw FacebookError.missingParam('caption');
  }

  // Step 2: Build the post update endpoint URL.
  const updateUrl = buildUpdatePostUrl(params.postId, config.apiVersion);

  // Step 3: POST the new caption to the Graph API.
  try {
    await axios.post<GraphUpdatePostResponse>(updateUrl, {
      message: params.caption,
      access_token: params.accessToken,
    }, {
      timeout: config.timeout,
    });

    // Step 4: Return the normalized success result.
    return { success: true };
  } catch (error) {
    throw mapApiErrorToFacebookError(error);
  }
}

// ---------------------------------------------------------------------------
// Private helpers
// ---------------------------------------------------------------------------

/**
 * Extracts an array of photo URLs from a raw Graph API post item.
 *
 * The Graph API may return photos nested in either:
 *  - `attachments.data[].media.image.src` (single photo)
 *  - `attachments.data[].subattachments.data[].media.image.src` (album)
 *
 * @param rawPost - Raw post item from the Graph API response.
 * @returns Array of photo URL strings (may be empty if no photos are attached).
 */
function extractMediaUrlsFromPost(rawPost: GraphPostItem): string[] {
  const attachments = rawPost.attachments?.data ?? [];
  const urls: string[] = [];

  for (const attachment of attachments) {
    // Single photo attachment.
    if (attachment.media?.image?.src) {
      urls.push(attachment.media.image.src);
      continue;
    }

    // Album / multi-photo attachment.
    const subAttachments = attachment.subattachments?.data ?? [];
    for (const subAttachment of subAttachments) {
      if (subAttachment.media?.image?.src) {
        urls.push(subAttachment.media.image.src);
      }
    }
  }

  return urls;
}
