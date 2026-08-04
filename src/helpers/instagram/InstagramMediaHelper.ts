/**
 * @fileoverview InstagramMediaHelper – pure utility functions for the media module.
 *
 * All functions are stateless and free of side effects.
 * They perform no network requests and hold no mutable state.
 * Business logic lives in `InstagramMediaService.ts`.
 */

import { InstagramError } from '../../errors/instagram';

// ---------------------------------------------------------------------------
// URL constants
// ---------------------------------------------------------------------------

/** Base domain for the Facebook Graph API (Instagram Content Publishing). */
const GRAPH_API_BASE = 'https://graph.facebook.com';

// ---------------------------------------------------------------------------
// Validation constants
// ---------------------------------------------------------------------------

/** Required URL scheme for publicly accessible Instagram images. */
export const HTTPS_URL_PREFIX = 'https://';

/** Minimum number of carousel children (spec §2.2). */
export const MIN_CAROUSEL_CHILDREN = 2;

/** Maximum number of carousel children (spec §2.2). */
export const MAX_CAROUSEL_CHILDREN = 10;

/** Maximum caption length in characters (spec §2.2). */
export const MAX_CAPTION_LENGTH = 2_200;

/** Graph API media_type value for carousel containers. */
export const CAROUSEL_MEDIA_TYPE = 'CAROUSEL';

// ---------------------------------------------------------------------------
// URL builders
// ---------------------------------------------------------------------------

/**
 * Assembles the Graph API endpoint URL for creating a media container
 * on an Instagram Business Account.
 *
 * Endpoint: `POST /{igAccountId}/media`
 *
 * @param igAccountId - Instagram Business Account ID.
 * @param apiVersion  - Graph API version string, e.g. `"v19.0"`.
 * @returns The media container creation endpoint URL (without query parameters).
 */
export function buildCreateMediaContainerUrl(
  igAccountId: string,
  apiVersion: string
): string {
  return `${GRAPH_API_BASE}/${apiVersion}/${igAccountId}/media`;
}

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------

/**
 * Validates that `imageUrl` is a non-empty string beginning with `https://`.
 *
 * @param imageUrl - Public image URL provided by the caller.
 * @throws {InstagramError} `MISSING_PARAM` when empty; `INVALID_PARAM` when not HTTPS.
 */
export function validateImageUrl(imageUrl: string): void {
  if (typeof imageUrl !== 'string' || imageUrl.trim() === '') {
    throw InstagramError.missingParam('imageUrl');
  }

  const trimmedUrl = imageUrl.trim();
  if (!trimmedUrl.startsWith(HTTPS_URL_PREFIX)) {
    throw InstagramError.invalidParam(
      `imageUrl must begin with "${HTTPS_URL_PREFIX}" (received: "${trimmedUrl}")`
    );
  }
}

/**
 * Validates that `children` contains between 2 and 10 non-empty container IDs.
 *
 * @param children - Array of container IDs for the carousel.
 * @throws {InstagramError} `MISSING_PARAM` when absent; `INVALID_PARAM` when out of range.
 */
export function validateCarouselChildren(children: string[]): void {
  if (!Array.isArray(children)) {
    throw InstagramError.missingParam('children');
  }

  if (children.length < MIN_CAROUSEL_CHILDREN || children.length > MAX_CAROUSEL_CHILDREN) {
    throw InstagramError.invalidParam(
      `children must have between ${MIN_CAROUSEL_CHILDREN} and ${MAX_CAROUSEL_CHILDREN} elements ` +
        `(received: ${children.length})`
    );
  }

  for (let index = 0; index < children.length; index++) {
    const childId = children[index];
    if (typeof childId !== 'string' || childId.trim() === '') {
      throw InstagramError.invalidParam(
        `children[${index}] must be a non-empty container ID string`
      );
    }
  }
}

/**
 * Validates that `caption` is a non-empty string of at most 2,200 characters.
 *
 * @param caption - Caption text provided by the caller.
 * @throws {InstagramError} `MISSING_PARAM` when empty; `INVALID_PARAM` when too long.
 */
export function validateCarouselCaption(caption: string): void {
  if (typeof caption !== 'string' || caption.trim() === '') {
    throw InstagramError.missingParam('caption');
  }

  if (caption.length > MAX_CAPTION_LENGTH) {
    throw InstagramError.invalidParam(
      `caption must not exceed ${MAX_CAPTION_LENGTH} characters ` +
        `(received: ${caption.length})`
    );
  }
}

/**
 * Validates that a required string parameter is a non-empty string.
 *
 * @param value     - Parameter value to validate.
 * @param paramName - Name of the parameter (used in the error message).
 * @throws {InstagramError} `MISSING_PARAM` when the value is empty or not a string.
 */
export function validateRequiredString(value: unknown, paramName: string): void {
  if (typeof value !== 'string' || value.trim() === '') {
    throw InstagramError.missingParam(paramName);
  }
}
