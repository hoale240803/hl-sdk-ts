/**
 * @fileoverview Type definitions for the Facebook SDK.
 *
 * Defines the configuration shape, function return types,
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
export interface FacebookConfig {
  /** Facebook App ID obtained from the Meta Developer Portal. */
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
   * @default ["pages_manage_posts", "pages_read_engagement"]
   */
  defaultScopes: string[];

  /**
   * HTTP request timeout in milliseconds.
   * @default 10000
   */
  timeout: number;
}

// ---------------------------------------------------------------------------
// Auth module return types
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
   */
  scopes?: string[];

  /**
   * CSRF protection token.
   * When omitted the SDK auto-generates a random string of ≥ 16 characters.
   */
  state?: string;
}

/**
 * Result returned by `exchangeToken`.
 */
export interface ExchangeTokenResult {
  /**
   * Long-lived access token valid for approximately 60 days.
   * The SDK automatically upgrades the initial short-lived token (2 h)
   * to this long-lived one before returning.
   */
  accessToken: string;

  /** Token expiration time in seconds from the time of issuance. */
  expiresIn: number;

  /** Token type identifier — typically `"bearer"`. */
  tokenType: string;
}

// ---------------------------------------------------------------------------
// Media module types (Section 2.2)
// ---------------------------------------------------------------------------

/**
 * Parameters accepted by `uploadPhoto`.
 */
export interface UploadPhotoParams {
  /** Facebook Page ID where the photo is uploaded. */
  pageId: string;

  /** Page access token with `pages_manage_posts` scope. */
  accessToken: string;

  /**
   * Image file to upload.
   * Must be `image/jpeg`, `image/png`, or `image/webp`.
   * Must not exceed 4 MB.
   */
  imageFile: File | Blob;

  /**
   * Whether the photo is published immediately after upload.
   * Per spec the SDK always forces this to `false` to prevent
   * accidental standalone publication.
   *
   * @default false
   */
  published?: boolean;
}

/**
 * Result returned by `uploadPhoto`.
 */
export interface UploadPhotoResult {
  /**
   * Facebook Photo ID.
   * Use this value as an element in the `mediaIds` array when calling
   * `publishPhotoPost` to attach the photo to a post.
   */
  mediaId: string;
}

// ---------------------------------------------------------------------------
// Post module types (Section 2.3)
// ---------------------------------------------------------------------------

/**
 * Optional location to attach to a post.
 * The SDK does not validate the Place ID — API errors are mapped to `INVALID_PARAM`.
 */
export interface PostLocation {
  /** Facebook Place ID. */
  id: string;

  /** Human-readable place name. */
  name: string;
}

/**
 * Parameters accepted by `publishPhotoPost`.
 */
export interface PublishPhotoPostParams {
  /** Facebook Page ID where the post will be published. */
  pageId: string;

  /** Page access token with `pages_manage_posts` scope. */
  accessToken: string;

  /**
   * Post body content including hashtags.
   * Maximum 63,206 characters.
   */
  caption: string;

  /**
   * List of uploaded `mediaId` values from `uploadPhoto`.
   * Must contain 1–10 elements.
   */
  mediaIds: string[];

  /**
   * ISO 8601 timestamp for scheduled publishing.
   * Must be at least 10 minutes in the future.
   * Set to `null` (or omit) to publish immediately.
   *
   * @default null
   */
  publishedAt?: string | null;

  /**
   * Optional location to attach to the post.
   * The SDK does not validate the Place ID — API errors map to `INVALID_PARAM`.
   */
  location?: PostLocation;
}

/**
 * Result returned by `publishPhotoPost`.
 */
export interface PublishPhotoPostResult {
  /** Facebook post ID. */
  postId: string;

  /** Public URL of the published post. */
  permalink: string;

  /** Creation timestamp (ISO 8601). */
  createdAt: string;
}

/**
 * Parameters accepted by `getPostList`.
 */
export interface GetPostListParams {
  /** Facebook Page ID whose posts to retrieve. */
  pageId: string;

  /** Page access token with `pages_read_engagement` scope. */
  accessToken: string;

  /**
   * Maximum number of posts per request.
   * Clamped to [1, 100] with a WARNING log if out of range.
   *
   * @default 20
   */
  limit?: number;

  /**
   * Pagination cursor from a previous response.
   * An invalid or expired cursor causes an API error mapped to `INVALID_CURSOR`.
   */
  after?: string;
}

/**
 * A single Facebook Page post as returned by the `/{pageId}/posts` endpoint.
 */
export interface Post {
  /** Facebook post ID. */
  postId: string;

  /** Post body text (caption). */
  caption: string;

  /** List of photo URLs attached to the post. */
  mediaUrls: string[];

  /** Publish timestamp (ISO 8601). */
  createdAt: string;

  /** Public URL of the post. */
  permalink: string;
}

/**
 * Result returned by `getPostList`.
 */
export interface GetPostListResult {
  /** List of posts retrieved from the Page. */
  posts: Post[];

  /** Pagination metadata for fetching subsequent pages. */
  paging: {
    /** URL to the next page of results, or `null` when there are no more. */
    next: string | null;
    /** Cursor to pass as `after` in the next request, or `null` when exhausted. */
    after: string | null;
  };
}

/**
 * Parameters accepted by `updatePost`.
 */
export interface UpdatePostParams {
  /** ID of the post to update. */
  postId: string;

  /** Page access token with `pages_manage_posts` scope. */
  accessToken: string;

  /**
   * New caption content to replace the existing post caption.
   * Must not be empty.
   */
  caption: string;
}

/**
 * Result returned by `updatePost`.
 */
export interface UpdatePostResult {
  /** `true` when the post was successfully updated. */
  success: boolean;
}

// ---------------------------------------------------------------------------
// Analytics module types (Section 2.4)
// ---------------------------------------------------------------------------

/**
 * Parameters accepted by `getPostInsights`.
 */
export interface GetPostInsightsParams {
  /** Facebook post ID whose insights to retrieve. */
  postId: string;

  /** Page access token with `pages_read_engagement` scope. */
  accessToken: string;

  /**
   * List of Graph API insight metric names to retrieve.
   * When omitted or empty, the SDK uses the full default metric set:
   * `post_impressions`, `post_engaged_users`,
   * `post_reactions_by_type_total`, `post_clicks`.
   */
  metrics?: string[];
}

/**
 * Result returned by `getPostInsights`.
 * Normalized engagement metrics for a Facebook Page post.
 */
export interface GetPostInsightsResult {
  /** Total impressions (`post_impressions`). */
  views: number;

  /** Total reactions (sum of `post_reactions_by_type_total`). */
  likes: number;

  /** Total comments (from `post_activity_by_action_type.comment` when available). */
  comments: number;

  /** Total shares (from `post_activity_by_action_type.share` when available). */
  shares: number;

  /** Unique users who saw the post (`post_impressions_unique`). */
  reach: number;
}

// ---------------------------------------------------------------------------
// Standardized error shape (Section 3)
// ---------------------------------------------------------------------------

/**
 * All error codes defined in Section 3 of the Facebook SDK spec.
 */
export type FacebookErrorCode =
  | 'MISSING_PARAM'
  | 'INVALID_PARAM'
  | 'INVALID_AUTH_CODE'
  | 'INVALID_TOKEN'
  | 'PERMISSION_DENIED'
  | 'NOT_FOUND'
  | 'RATE_LIMITED'
  | 'UNSUPPORTED_MEDIA_TYPE'
  | 'FILE_TOO_LARGE'
  | 'INVALID_CURSOR'
  | 'API_ERROR'
  | 'NETWORK_ERROR';

/**
 * Normalized error shape returned by all SDK functions.
 */
export interface FacebookApiErrorShape {
  /** Standardized error code (see Section 3 of the spec). */
  code: FacebookErrorCode;

  /** Human-readable description of the error. */
  message: string;

  /** Always `"facebook"` to identify the originating platform. */
  platform: 'facebook';

  /** Raw Graph API response body — present only when available. */
  raw?: unknown;
}
