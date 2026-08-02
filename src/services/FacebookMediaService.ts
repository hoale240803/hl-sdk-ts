/**
 * @fileoverview FacebookMediaService – business logic for the media module.
 *
 * Functions:
 *   - `uploadPhoto` : Uploads a photo to a Facebook Page in unpublished state.
 *
 * Pure utilities are delegated to `FacebookMediaHelper.ts`.
 * Error mapping is delegated to `FacebookErrorHelper.ts`.
 * No credentials are hardcoded — they are passed in via `FacebookConfig`.
 */

import axios from 'axios';

import { FacebookConfig, UploadPhotoParams, UploadPhotoResult } from '../types/facebook.types';
import { buildUploadPhotoUrl, validateImageFile, buildPhotoFormData } from '../helpers/FacebookMediaHelper';
import { mapApiErrorToFacebookError } from '../helpers/FacebookErrorHelper';

// ---------------------------------------------------------------------------
// Internal response shapes
// ---------------------------------------------------------------------------

/**
 * Raw response body from the Graph API `/{pageId}/photos` endpoint.
 */
interface GraphUploadPhotoResponse {
  id: string;
}

// ---------------------------------------------------------------------------
// Media module functions
// ---------------------------------------------------------------------------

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
