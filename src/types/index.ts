// ---------------------------------------------------------------------------
// types/index.ts — barrel re-export for all platform types
// ---------------------------------------------------------------------------

export * from './facebook';
export type {
  InstagramConfig,
  GetOAuthUrlParams as InstagramGetOAuthUrlParams,
  OAuthUrlResult as InstagramOAuthUrlResult,
  GetInstagramAccountIdParams,
  GetInstagramAccountIdResult,
  InstagramErrorCode,
  InstagramApiErrorShape,
} from './instagram';
export type {
  GeminiConfig,
  GeminiCallOptions,
  IGeminiService,
  GeminiErrorCode,
} from './gemini';

export type {
  LinkedInConfig,
  OAuthUrlResult as LinkedInOAuthUrlResult,
  GetOAuthUrlParams as LinkedInGetOAuthUrlParams,
  ExchangeTokenResult,
  GetProfileResult,
  LinkedInErrorCode,
  LinkedInApiErrorShape,
} from './linkedin';
// export * from './gemini';      // uncomment when implemented
// export * from './gmail';       // uncomment when implemented
// export * from './google-auth'; // uncomment when implemented
// export * from './google-sheet';// uncomment when implemented
// export * from './telegram';    // uncomment when implemented
// export * from './tiktok';      // uncomment when implemented
