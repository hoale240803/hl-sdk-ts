/**
 * @fileoverview FacebookMediaHelper – pure utility functions for the media module.
 *
 * All functions are stateless and free of side effects.
 * They perform no network requests and hold no mutable state.
 * Business logic lives in `FacebookMediaService.ts`.
 */

import { FacebookError } from '../errors/FacebookError';

// ---------------------------------------------------------------------------
// URL constants
// ---------------------------------------------------------------------------

/** Base domain for the Facebook Graph API. */
const GRAPH_API_BASE = 'https://graph.facebook.com';

// ---------------------------------------------------------------------------
// Media validation constants
// ---------------------------------------------------------------------------

/** Maximum permitted image file size in bytes (4 MB). */
const MAX_IMAGE_SIZE_BYTES = 4 * 1024 * 1024;

/** MIME types accepted by the photo upload endpoint. */
const ALLOWED_IMAGE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;

// ---------------------------------------------------------------------------
// URL builders
// ---------------------------------------------------------------------------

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

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------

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

// ---------------------------------------------------------------------------
// FormData builder
// ---------------------------------------------------------------------------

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
