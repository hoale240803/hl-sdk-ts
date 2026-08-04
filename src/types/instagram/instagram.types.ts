/**
 * @fileoverview Type definitions for the Instagram SDK.
 *
 * Defines the configuration shape, auth function return types,
 * and the standardized error interface (Section 3 of the spec).
 */

// ---------------------------------------------------------------------------
// Configuration
// ---------------------------------------------------------------------------

/**
 * SDK initialisation configuration.
 * All credentials MUST be supplied via environment variables through
 * `config/settings.ts` — never hardcoded in source files.
 */
export interface InstagramConfig {
  /** Facebook App ID (Instagram uses the same Facebook OAuth app). */
  appId: string;

  /** Facebook App Secret used for token exchange. */
  appSecret: string;

  /**
   * OAuth callback URI.
   * Must exactly match the URI registered in the Meta app settings.
   */
  redirectUri: string;

  /**
   * Graph API version string, e.g. "v19.0".
   * @default "v19.0"
   */
  apiVersion: string;

  /**
   * Default OAuth permission scopes requested during authorization.
   * @default ["instagram_basic", "instagram_content_publish", "instagram_manage_insights", "pages_show_list", "pages_read_engagement"]
   */
  defaultScopes: string[];

  /**
   * HTTP request timeout in milliseconds.
   * @default 10000
   */
  timeout: number;
}

// ---------------------------------------------------------------------------
// Auth module types (Section 2.1)
// ---------------------------------------------------------------------------

/**
 * Result returned by `getOAuthUrl`.
 */
export interface OAuthUrlResult {
  /** Full OAuth 2.0 authorization URL to redirect the user to. */
  url: string;

  /**
   * CSRF state token used in the URL.
   * Store this value and compare it against the `state` param
   * received in the OAuth callback to prevent CSRF attacks.
   */
  state: string;
}

/**
 * Parameters accepted by `getOAuthUrl` (beyond the base config).
 */
export interface GetOAuthUrlParams {
  /**
   * Facebook App ID.
   * Defaults to `config.appId` when not supplied.
   */
  appId?: string;

  /**
   * Callback URI after the user authorizes the app.
   * Defaults to `config.redirectUri` when not supplied.
   */
  redirectUri?: string;

  /**
   * OAuth permission scopes to request.
   * Defaults to `config.defaultScopes` when not supplied.
   * Must include `instagram_basic` and `instagram_content_publish` to publish posts.
   */
  scopes?: string[];

  /**
   * CSRF protection token.
   * When omitted the SDK auto-generates a random string of ≥ 16 characters.
   */
  state?: string;
}

/**
 * Parameters accepted by `getInstagramAccountId`.
 */
export interface GetInstagramAccountIdParams {
  /** Facebook Page ID linked to an Instagram Business or Creator Account. */
  pageId: string;

  /** Page access token with sufficient permissions. */
  accessToken: string;
}

/**
 * Result returned by `getInstagramAccountId`.
 */
export interface GetInstagramAccountIdResult {
  /**
   * Instagram Business Account ID.
   * Required for all subsequent post publishing and analytics API calls.
   */
  instagramAccountId: string;

  /** Instagram account username. */
  username: string;
}

// ---------------------------------------------------------------------------
// Media module types (Section 2.2)
// ---------------------------------------------------------------------------

/**
 * Parameters accepted by `createImageContainer`.
 */
export interface CreateImageContainerParams {
  /** Instagram Business Account ID. */
  igAccountId: string;

  /** User or Page access token. */
  accessToken: string;

  /** Public HTTPS URL of the image. */
  imageUrl: string;

  /**
   * Caption text for a single-image post.
   * Ignored (with a WARNING log) when `isCarouselItem` is `true`.
   */
  caption?: string;

  /**
   * Set to `true` when this image will be part of a carousel.
   * @default false
   */
  isCarouselItem?: boolean;
}

/**
 * Result returned by `createImageContainer`.
 */
export interface CreateImageContainerResult {
  /** Container ID to use when publishing or adding to a carousel. */
  containerId: string;
}

/**
 * Parameters accepted by `createCarouselContainer`.
 */
export interface CreateCarouselContainerParams {
  /** Instagram Business Account ID. */
  igAccountId: string;

  /** User or Page access token. */
  accessToken: string;

  /**
   * List of `containerId` values for each image.
   * Must contain between 2 and 10 items, each created with `isCarouselItem = true`.
   */
  children: string[];

  /** Post caption including hashtags (max 2,200 characters). */
  caption: string;

  /** Optional Facebook Location ID to tag a place. */
  locationId?: string;
}

/**
 * Result returned by `createCarouselContainer`.
 */
export interface CreateCarouselContainerResult {
  /** Carousel container ID to use when publishing. */
  carouselContainerId: string;
}

// ---------------------------------------------------------------------------
// Standardized error shape (Section 3)
// ---------------------------------------------------------------------------

/**
 * All error codes defined in Section 3 of the Instagram SDK spec.
 */
export type InstagramErrorCode =
  | 'MISSING_PARAM'
  | 'INVALID_PARAM'
  | 'INVALID_TOKEN'
  | 'PERMISSION_DENIED'
  | 'NOT_FOUND'
  | 'NOT_CONNECTED'
  | 'MEDIA_NOT_ACCESSIBLE'
  | 'INVALID_CAROUSEL_ITEM'
  | 'CONTAINER_EXPIRED'
  | 'ALREADY_PUBLISHED'
  | 'RATE_LIMITED'
  | 'API_ERROR'
  | 'NETWORK_ERROR';

/**
 * Normalized error shape returned by all SDK functions.
 */
export interface InstagramApiErrorShape {
  /** Standardized error code (see Section 3 of the spec). */
  code: InstagramErrorCode;

  /** Human-readable description of the error. */
  message: string;

  /** Always `"instagram"` to identify the originating platform. */
  platform: 'instagram';

  /** Raw Graph API response body — present only when available. */
  raw?: unknown;
}
