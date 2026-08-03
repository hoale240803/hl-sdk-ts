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
 * Or cherry-pick by platform namespace:
 * @example
 * import { getOAuthUrl } from '@hl/facebook-sdk/services/facebook';
 */

// ---------------------------------------------------------------------------
// Services (auth, media, post, analytics)
// ---------------------------------------------------------------------------
export {
  getOAuthUrl,
  exchangeToken,
  uploadPhoto,
  publishPhotoPost,
  getPostList,
  updatePost,
  getPostInsights,
} from './services/facebook';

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
} from './types/facebook';

export { FacebookError } from './errors/facebook';
