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
 * import { getOAuthUrl as getInstagramOAuthUrl } from '@hl/facebook-sdk/services/instagram';
 */

// ---------------------------------------------------------------------------
// Facebook services (auth, media, post, analytics)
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
// Instagram services (auth, media, post, analytics)
// ---------------------------------------------------------------------------
export {
  getOAuthUrl as getInstagramOAuthUrl,
  getInstagramAccountId,
  createImageContainer,
  createCarouselContainer,
  publishContainer,
  getPostList as getInstagramPostList,
  updateCaption,
  getPostInsights as getInstagramPostInsights,
} from './services/instagram';

// ---------------------------------------------------------------------------
// LinkedIn services (auth)
// ---------------------------------------------------------------------------
export {
  getOAuthUrl as getLinkedInOAuthUrl,
  exchangeToken as linkedinExchangeToken,
  getProfile,
} from './services/linkedin';

// ---------------------------------------------------------------------------
// Google Auth services (oauth)
// ---------------------------------------------------------------------------
export {
  createOAuth2Client,
  getAuthUrl,
  exchangeCode,
} from './services/google-auth';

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

export type {
  InstagramConfig,
  GetOAuthUrlParams as InstagramGetOAuthUrlParams,
  OAuthUrlResult as InstagramOAuthUrlResult,
  GetInstagramAccountIdParams,
  GetInstagramAccountIdResult,
  CreateImageContainerParams,
  CreateImageContainerResult,
  CreateCarouselContainerParams,
  CreateCarouselContainerResult,
  PublishContainerParams,
  PublishContainerResult,
  GetPostListParams as InstagramGetPostListParams,
  GetPostListResult as InstagramGetPostListResult,
  InstagramPost,
  UpdateCaptionParams,
  UpdateCaptionResult,
  GetPostInsightsParams as InstagramGetPostInsightsParams,
  GetPostInsightsResult as InstagramGetPostInsightsResult,
  InstagramErrorCode,
  InstagramApiErrorShape,
} from './types/instagram';

export type {
  LinkedInConfig,
  OAuthUrlResult as LinkedInOAuthUrlResult,
  GetOAuthUrlParams as LinkedInGetOAuthUrlParams,
  ExchangeTokenResult as LinkedInExchangeTokenResult,
  GetProfileResult,
  LinkedInErrorCode,
  LinkedInApiErrorShape,
} from './types/linkedin';

export type {
  OAuth2Client,
  GoogleOAuthConfig,
  GoogleTokens,
  AuthUrlOptions,
  GoogleAuthErrorCode,
  GoogleAuthErrorShape,
} from './types/google-auth';


// ---------------------------------------------------------------------------
// Gemini services
// ---------------------------------------------------------------------------
export { generateText as geminiGenerateText } from './services/gemini';

export type {
  GeminiConfig,
  GeminiCallOptions,
  IGeminiService,
  GeminiErrorCode,
} from './types/gemini';

export {
  GeminiSdkError,
  GeminiConfigError,
  GeminiAuthError,
  GeminiRateLimitError,
  GeminiEmptyResponseError,
  GeminiJsonParseError,
  GeminiApiError,
} from './errors/gemini';

export { loadGeminiConfig } from '../config/settings';
export { LinkedInError } from './errors/linkedin';
export { FacebookError } from './errors/facebook';
export { InstagramError } from './errors/instagram';
export { GoogleAuthError } from './errors/google-auth';

