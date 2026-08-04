/**
 * @fileoverview InstagramMediaService – business logic for the media module.
 *
 * Functions:
 *   - `createImageContainer`     : Creates a single-image or carousel-item media container.
 *   - `createCarouselContainer`  : Aggregates carousel-item containers into a carousel container.
 *
 * Pure utilities are delegated to `InstagramMediaHelper.ts`.
 * Error mapping is delegated to `InstagramErrorHelper.ts`.
 * No credentials are hardcoded — they are passed in via `InstagramConfig`.
 */

import axios from 'axios';

import {
  InstagramConfig,
  CreateImageContainerParams,
  CreateImageContainerResult,
  CreateCarouselContainerParams,
  CreateCarouselContainerResult,
} from '../../types/instagram';
import {
  mapApiErrorToInstagramError,
  buildCreateMediaContainerUrl,
  validateRequiredString,
  validateImageUrl,
  validateCarouselChildren,
  validateCarouselCaption,
  CAROUSEL_MEDIA_TYPE,
} from '../../helpers/instagram';

// ---------------------------------------------------------------------------
// Internal response shapes
// ---------------------------------------------------------------------------

/**
 * Raw response body from `POST /{igAccountId}/media`.
 * Both single-image and carousel container creation return an `id` field.
 */
interface GraphCreateMediaContainerResponse {
  id: string;
}

// ---------------------------------------------------------------------------
// Media module functions
// ---------------------------------------------------------------------------

/**
 * Creates a media container for a single image or a carousel item
 * (Step 1 of the Instagram publishing flow).
 *
 * The image must be hosted at a publicly accessible HTTPS URL.
 * A container is valid for 24 hours and must be published within that window.
 *
 * Flow:
 *  1. Validate `igAccountId`, `accessToken`, and `imageUrl` (must start with `https://`).
 *  2. If `isCarouselItem = true` and a caption is provided, emit a WARNING and ignore it.
 *  3. POST to `/{igAccountId}/media` with `image_url` (and optional caption / is_carousel_item).
 *  4. Return `{ containerId }`.
 *
 * Error mapping:
 *  - Empty / non-string required params → throws `MISSING_PARAM`
 *  - `imageUrl` not starting with `https://` → throws `INVALID_PARAM`
 *  - Image URL not publicly accessible → throws `MEDIA_NOT_ACCESSIBLE`
 *  - HTTP 401 / OAuthException → throws `INVALID_TOKEN`
 *  - HTTP 403 → throws `PERMISSION_DENIED`
 *  - Network failure → throws `NETWORK_ERROR`
 *  - HTTP 5xx → throws `API_ERROR`
 *
 * @param config - SDK configuration loaded from `config/settings.ts`.
 * @param params - `{ igAccountId, accessToken, imageUrl, caption?, isCarouselItem? }`.
 * @returns `{ containerId }` for publishing or adding to a carousel.
 * @throws {InstagramError} On validation failure or API/network errors.
 *
 * @example
 * const { containerId } = await createImageContainer(config, {
 *   igAccountId: '17841400000000000',
 *   accessToken: pageAccessToken,
 *   imageUrl: 'https://cdn.example.com/photo.jpg',
 *   caption: 'Hello Instagram!',
 * });
 */
export async function createImageContainer(
  config: InstagramConfig,
  params: CreateImageContainerParams
): Promise<CreateImageContainerResult> {
  // Step 1: Validate required parameters before making any network call.
  validateRequiredString(params.igAccountId, 'igAccountId');
  validateRequiredString(params.accessToken, 'accessToken');
  validateImageUrl(params.imageUrl);

  const igAccountId = params.igAccountId.trim();
  const accessToken = params.accessToken.trim();
  const imageUrl = params.imageUrl.trim();
  const isCarouselItem = params.isCarouselItem === true;

  // Step 2: Caption is ignored for carousel items — warn the caller (spec §2.2).
  const hasCaption =
    typeof params.caption === 'string' && params.caption.trim() !== '';
  if (isCarouselItem && hasCaption) {
    console.warn(
      '[InstagramSDK] createImageContainer: caption is ignored when isCarouselItem=true. ' +
        'Provide the caption on createCarouselContainer instead.'
    );
  }

  // Step 3: Build request body for POST /{igAccountId}/media.
  const requestBody: Record<string, string | boolean> = {
    image_url: imageUrl,
    access_token: accessToken,
  };

  if (isCarouselItem) {
    requestBody.is_carousel_item = true;
  } else if (hasCaption) {
    requestBody.caption = params.caption as string;
  }

  const requestUrl = buildCreateMediaContainerUrl(igAccountId, config.apiVersion);

  // Step 4: Create the media container via the Graph API.
  try {
    const response = await axios.post<GraphCreateMediaContainerResponse>(
      requestUrl,
      requestBody,
      { timeout: config.timeout }
    );

    return { containerId: response.data.id };
  } catch (error) {
    throw mapApiErrorToInstagramError(error);
  }
}

/**
 * Creates a carousel container by aggregating multiple individual container IDs
 * (final step before publishing a carousel post).
 *
 * Each child container must have been created with `isCarouselItem = true`.
 *
 * Flow:
 *  1. Validate `igAccountId`, `accessToken`, `children` (2–10 items), and `caption` (≤ 2,200 chars).
 *  2. POST to `/{igAccountId}/media` with `media_type=CAROUSEL` and comma-joined children.
 *  3. Return `{ carouselContainerId }`.
 *
 * Error mapping:
 *  - Empty / non-string required params → throws `MISSING_PARAM`
 *  - `children` length outside [2, 10] → throws `INVALID_PARAM`
 *  - `caption` longer than 2,200 chars → throws `INVALID_PARAM`
 *  - Child not created with `isCarouselItem=true` → throws `INVALID_CAROUSEL_ITEM`
 *  - Invalid `locationId` → throws `INVALID_PARAM`
 *  - HTTP 401 / OAuthException → throws `INVALID_TOKEN`
 *  - Network failure → throws `NETWORK_ERROR`
 *  - HTTP 5xx → throws `API_ERROR`
 *
 * @param config - SDK configuration loaded from `config/settings.ts`.
 * @param params - `{ igAccountId, accessToken, children, caption, locationId? }`.
 * @returns `{ carouselContainerId }` for use with `publishContainer`.
 * @throws {InstagramError} On validation failure or API/network errors.
 *
 * @example
 * const { carouselContainerId } = await createCarouselContainer(config, {
 *   igAccountId: '17841400000000000',
 *   accessToken: pageAccessToken,
 *   children: [containerId1, containerId2],
 *   caption: 'My carousel post #instagram',
 * });
 */
export async function createCarouselContainer(
  config: InstagramConfig,
  params: CreateCarouselContainerParams
): Promise<CreateCarouselContainerResult> {
  // Step 1: Validate required parameters before making any network call.
  validateRequiredString(params.igAccountId, 'igAccountId');
  validateRequiredString(params.accessToken, 'accessToken');
  validateCarouselChildren(params.children);
  validateCarouselCaption(params.caption);

  const igAccountId = params.igAccountId.trim();
  const accessToken = params.accessToken.trim();
  const trimmedChildren = params.children.map((childId) => childId.trim());

  // Step 2: Build request body for POST /{igAccountId}/media.
  const requestBody: Record<string, string> = {
    media_type: CAROUSEL_MEDIA_TYPE,
    children: trimmedChildren.join(','),
    caption: params.caption,
    access_token: accessToken,
  };

  if (typeof params.locationId === 'string' && params.locationId.trim() !== '') {
    requestBody.location_id = params.locationId.trim();
  }

  const requestUrl = buildCreateMediaContainerUrl(igAccountId, config.apiVersion);

  // Step 3: Create the carousel container via the Graph API.
  try {
    const response = await axios.post<GraphCreateMediaContainerResponse>(
      requestUrl,
      requestBody,
      { timeout: config.timeout }
    );

    return { carouselContainerId: response.data.id };
  } catch (error) {
    throw mapApiErrorToInstagramError(error);
  }
}
