/**
 * @fileoverview InstagramPostService – business logic for the post module.
 *
 * Functions:
 *   - `publishContainer` : Publishes a media/carousel container to the Instagram feed.
 *   - `getPostList`      : Retrieves the list of published posts for an IG account.
 *   - `updateCaption`    : Updates the caption of an existing Instagram post.
 *
 * Pure utilities are delegated to `InstagramPostHelper.ts`.
 * Error mapping is delegated to `InstagramErrorHelper.ts`.
 * No credentials are hardcoded — they are passed in via `InstagramConfig`.
 */

import axios from 'axios';

import {
  InstagramConfig,
  PublishContainerParams,
  PublishContainerResult,
  GetPostListParams,
  GetPostListResult,
  InstagramPost,
  UpdateCaptionParams,
  UpdateCaptionResult,
} from '../../types/instagram';
import {
  mapApiErrorToInstagramError,
  validateRequiredString,
  validateCarouselCaption,
  buildPublishContainerUrl,
  buildGetMediaObjectUrl,
  buildGetPostListUrl,
  buildUpdateCaptionUrl,
  resolvePostLimit,
  resolvePostListFields,
  PUBLISHED_POST_FIELDS,
} from '../../helpers/instagram';

// ---------------------------------------------------------------------------
// Internal response shapes
// ---------------------------------------------------------------------------

/**
 * Raw response body from `POST /{igAccountId}/media_publish`.
 * The Graph API returns only the published media `id`.
 */
interface GraphPublishContainerResponse {
  id: string;
}

/**
 * Raw response body from `GET /{mediaId}?fields=permalink,timestamp`.
 */
interface GraphPublishedMediaResponse {
  id?: string;
  permalink?: string;
  timestamp?: string;
}

/**
 * Raw shape of a single media item returned by `GET /{igAccountId}/media`.
 */
interface GraphMediaItem {
  id: string;
  caption?: string;
  media_url?: string;
  media_type?: string;
  timestamp?: string;
  permalink?: string;
}

/**
 * Raw response body from `GET /{igAccountId}/media`.
 */
interface GraphGetMediaListResponse {
  data: GraphMediaItem[];
  paging?: {
    cursors?: { after?: string };
    next?: string;
  };
}

/**
 * Raw response body from `POST /{postId}` (update caption).
 */
interface GraphUpdateCaptionResponse {
  success?: boolean;
  id?: string;
}

// ---------------------------------------------------------------------------
// Post module functions
// ---------------------------------------------------------------------------

/**
 * Publishes a media container (single image or carousel) to the Instagram feed
 * (Step 2 of the Instagram publishing flow).
 *
 * Flow:
 *  1. Validate `igAccountId`, `accessToken`, and `containerId`.
 *  2. POST to `/{igAccountId}/media_publish` with `creation_id`.
 *  3. GET `/{postId}?fields=permalink,timestamp` to complete the return shape.
 *  4. Return `{ postId, permalink, timestamp }`.
 *
 * Error mapping:
 *  - Empty / non-string required params → throws `MISSING_PARAM`
 *  - Exceeded 25 publishes / 24h          → throws `RATE_LIMITED`
 *  - Container already published          → throws `ALREADY_PUBLISHED`
 *  - Container older than 24 hours        → throws `CONTAINER_EXPIRED`
 *  - HTTP 401 / OAuthException            → throws `INVALID_TOKEN`
 *  - HTTP 403                             → throws `PERMISSION_DENIED`
 *  - Network failure                      → throws `NETWORK_ERROR`
 *  - HTTP 5xx                             → throws `API_ERROR`
 *
 * @param config - SDK configuration loaded from `config/settings.ts`.
 * @param params - `{ igAccountId, accessToken, containerId }`.
 * @returns `{ postId, permalink, timestamp }` of the published post.
 * @throws {InstagramError} On validation failure or API/network errors.
 *
 * @example
 * const result = await publishContainer(config, {
 *   igAccountId: '17841400000000000',
 *   accessToken: pageAccessToken,
 *   containerId: '17890000000000001',
 * });
 * console.log(result.permalink); // 'https://www.instagram.com/p/...'
 */
export async function publishContainer(
  config: InstagramConfig,
  params: PublishContainerParams
): Promise<PublishContainerResult> {
  // Step 1: Validate required parameters before making any network call.
  validateRequiredString(params.igAccountId, 'igAccountId');
  validateRequiredString(params.accessToken, 'accessToken');
  validateRequiredString(params.containerId, 'containerId');

  const igAccountId = params.igAccountId.trim();
  const accessToken = params.accessToken.trim();
  const containerId = params.containerId.trim();

  const publishUrl = buildPublishContainerUrl(igAccountId, config.apiVersion);

  try {
    // Step 2: Publish the container via the Graph API.
    const publishResponse = await axios.post<GraphPublishContainerResponse>(
      publishUrl,
      {
        creation_id: containerId,
        access_token: accessToken,
      },
      { timeout: config.timeout }
    );

    const postId = publishResponse.data.id;

    // Step 3: Fetch permalink and timestamp — media_publish returns only `id`.
    const mediaUrl = buildGetMediaObjectUrl(postId, config.apiVersion);
    const mediaResponse = await axios.get<GraphPublishedMediaResponse>(mediaUrl, {
      params: {
        fields: PUBLISHED_POST_FIELDS,
        access_token: accessToken,
      },
      timeout: config.timeout,
    });

    return {
      postId,
      permalink: mediaResponse.data.permalink ?? '',
      timestamp: mediaResponse.data.timestamp ?? new Date().toISOString(),
    };
  } catch (error) {
    throw mapApiErrorToInstagramError(error);
  }
}

/**
 * Retrieves the list of published posts for an Instagram Business Account.
 *
 * Flow:
 *  1. Validate `igAccountId` and `accessToken`.
 *  2. Resolve `limit` — clamp to [1, 100] with a WARNING log when out of range.
 *  3. Resolve `fields` — use the spec default when omitted or empty.
 *  4. GET `/{igAccountId}/media` with pagination and field parameters.
 *  5. Map each raw media item to the normalized `InstagramPost` shape.
 *  6. Return `{ posts, paging }`.
 *
 * Error mapping:
 *  - Empty / non-string required params → throws `MISSING_PARAM`
 *  - Limit out of range                 → clamped with WARNING (no error thrown)
 *  - HTTP 401 / OAuthException          → throws `INVALID_TOKEN`
 *  - HTTP 403                           → throws `PERMISSION_DENIED`
 *  - HTTP 404                           → throws `NOT_FOUND`
 *  - HTTP 429                           → throws `RATE_LIMITED`
 *  - Network failure                    → throws `NETWORK_ERROR`
 *  - HTTP 5xx                           → throws `API_ERROR`
 *
 * @param config - SDK configuration loaded from `config/settings.ts`.
 * @param params - `{ igAccountId, accessToken, fields?, limit?, after? }`.
 * @returns `{ posts, paging }` — paginated list of normalized posts.
 * @throws {InstagramError} On validation failure or API/network errors.
 *
 * @example
 * const { posts, paging } = await getPostList(config, {
 *   igAccountId: '17841400000000000',
 *   accessToken: pageAccessToken,
 *   limit: 10,
 * });
 */
export async function getPostList(
  config: InstagramConfig,
  params: GetPostListParams
): Promise<GetPostListResult> {
  // Step 1: Validate required parameters before making any network call.
  validateRequiredString(params.igAccountId, 'igAccountId');
  validateRequiredString(params.accessToken, 'accessToken');

  const igAccountId = params.igAccountId.trim();
  const accessToken = params.accessToken.trim();

  // Step 2–3: Resolve limit (clamp) and fields (default).
  const resolvedLimit = resolvePostLimit(params.limit);
  const resolvedFields = resolvePostListFields(params.fields);

  const listUrl = buildGetPostListUrl(igAccountId, config.apiVersion);

  const queryParams: Record<string, string | number> = {
    access_token: accessToken,
    limit: resolvedLimit,
    fields: resolvedFields,
  };

  if (typeof params.after === 'string' && params.after.trim() !== '') {
    queryParams.after = params.after.trim();
  }

  try {
    // Step 4: Fetch the media list from the Graph API.
    const response = await axios.get<GraphGetMediaListResponse>(listUrl, {
      params: queryParams,
      timeout: config.timeout,
    });

    // Step 5: Map each raw media item to the normalized InstagramPost shape.
    const posts: InstagramPost[] = (response.data.data ?? []).map((rawPost) => ({
      postId: rawPost.id,
      caption: rawPost.caption ?? '',
      mediaUrl: rawPost.media_url ?? '',
      mediaType: rawPost.media_type ?? '',
      timestamp: rawPost.timestamp ?? '',
      permalink: rawPost.permalink ?? '',
    }));

    // Step 6: Extract pagination cursors from the raw response.
    return {
      posts,
      paging: {
        after: response.data.paging?.cursors?.after ?? null,
        next: response.data.paging?.next ?? null,
      },
    };
  } catch (error) {
    throw mapApiErrorToInstagramError(error);
  }
}

/**
 * Updates the caption of an existing Instagram post.
 *
 * ⚠️ Instagram does NOT support replacing images after publishing.
 *    Only the caption can be updated via this endpoint.
 *
 * Flow:
 *  1. Validate `postId` and `accessToken`.
 *  2. Validate `caption` (non-empty, ≤ 2,200 characters).
 *  3. POST to `/{postId}` with the new caption.
 *  4. Return `{ success: true }`.
 *
 * Error mapping:
 *  - Empty / non-string `postId` / `accessToken` → throws `MISSING_PARAM`
 *  - Empty `caption`                             → throws `MISSING_PARAM`
 *  - `caption` longer than 2,200 characters      → throws `INVALID_PARAM`
 *  - Not the original post owner / missing scope → throws `PERMISSION_DENIED`
 *  - HTTP 401 / OAuthException                   → throws `INVALID_TOKEN`
 *  - HTTP 404                                    → throws `NOT_FOUND`
 *  - Network failure                             → throws `NETWORK_ERROR`
 *  - HTTP 5xx                                    → throws `API_ERROR`
 *
 * @param config - SDK configuration loaded from `config/settings.ts`.
 * @param params - `{ postId, accessToken, caption }`.
 * @returns `{ success: true }` when the caption was updated successfully.
 * @throws {InstagramError} On validation failure or API/network errors.
 *
 * @example
 * const { success } = await updateCaption(config, {
 *   postId: '17895695668004550',
 *   accessToken: pageAccessToken,
 *   caption: 'Updated caption #instagram',
 * });
 */
export async function updateCaption(
  config: InstagramConfig,
  params: UpdateCaptionParams
): Promise<UpdateCaptionResult> {
  // Step 1: Validate required identifiers before making any network call.
  validateRequiredString(params.postId, 'postId');
  validateRequiredString(params.accessToken, 'accessToken');

  // Step 2: Validate caption (empty → MISSING_PARAM; > 2,200 → INVALID_PARAM).
  // Reuses the shared caption validator from the media helper (identical rules).
  validateCarouselCaption(params.caption);

  const postId = params.postId.trim();
  const accessToken = params.accessToken.trim();
  const updateUrl = buildUpdateCaptionUrl(postId, config.apiVersion);

  try {
    // Step 3: POST the new caption to the Graph API.
    await axios.post<GraphUpdateCaptionResponse>(
      updateUrl,
      {
        caption: params.caption,
        access_token: accessToken,
      },
      { timeout: config.timeout }
    );

    // Step 4: Return the normalized success result.
    return { success: true };
  } catch (error) {
    throw mapApiErrorToInstagramError(error);
  }
}
