/**
 * @fileoverview Entry point for the `@hl/facebook-sdk` package.
 *
 * Re-exports all public API surfaces grouped by module so callers can import
 * from a single location:
 *
 * @example
 * import { getOAuthUrl, exchangeToken } from '@hl/facebook-sdk';
 * import { uploadPhoto }               from '@hl/facebook-sdk';
 *
 * Or cherry-pick by module namespace:
 * @example
 * import * as facebookAuth  from '@hl/facebook-sdk/services/FacebookAuthService';
 * import * as facebookMedia from '@hl/facebook-sdk/services/FacebookMediaService';
 */

// ---------------------------------------------------------------------------
// Auth module
// ---------------------------------------------------------------------------
export { getOAuthUrl, exchangeToken } from './services/FacebookAuthService';

// ---------------------------------------------------------------------------
// Media module
// ---------------------------------------------------------------------------
export { uploadPhoto } from './services/FacebookMediaService';

// ---------------------------------------------------------------------------
// Post module
// ---------------------------------------------------------------------------
export { publishPhotoPost, getPostList, updatePost } from './services/FacebookPostService';

// ---------------------------------------------------------------------------
// Analytics module
// ---------------------------------------------------------------------------
export { getPostInsights } from './services/FacebookAnalyticsService';

// ---------------------------------------------------------------------------
// Types & errors (re-exported for consumers)
// ---------------------------------------------------------------------------
export type {
  FacebookConfig,
  GetOAuthUrlParams,
  OAuthUrlResult,
  ExchangeTokenResult,
  UploadPhotoParams,
  UploadPhotoResult,
  PostLocation,
  PublishPhotoPostParams,
  PublishPhotoPostResult,
  GetPostListParams,
  GetPostListResult,
  Post,
  UpdatePostParams,
  UpdatePostResult,
  GetPostInsightsParams,
  GetPostInsightsResult,
  FacebookErrorCode,
  FacebookApiErrorShape,
} from './types/facebook.types';

export { FacebookError } from './errors/FacebookError';
