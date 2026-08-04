// ---------------------------------------------------------------------------
// helpers/index.ts — barrel re-export for all platform helpers
// ---------------------------------------------------------------------------

export * from './facebook';
export {
  REQUIRED_PUBLISH_SCOPES,
  generateState as generateInstagramState,
  findMissingRequiredScopes,
  buildOAuthUrl as buildInstagramOAuthUrl,
  buildGetInstagramAccountUrl,
  mapApiErrorToInstagramError,
  HTTPS_URL_PREFIX,
  MIN_CAROUSEL_CHILDREN,
  MAX_CAROUSEL_CHILDREN,
  MAX_CAPTION_LENGTH,
  CAROUSEL_MEDIA_TYPE,
  buildCreateMediaContainerUrl,
  validateImageUrl,
  validateCarouselChildren,
  validateCarouselCaption,
  validateRequiredString,
  DEFAULT_POST_LIMIT,
  MIN_POST_LIMIT,
  MAX_POST_LIMIT,
  DEFAULT_POST_LIST_FIELDS,
  PUBLISHED_POST_FIELDS,
  buildPublishContainerUrl,
  buildGetMediaObjectUrl,
  buildGetPostListUrl as buildInstagramGetPostListUrl,
  buildUpdateCaptionUrl,
  resolvePostLimit as resolveInstagramPostLimit,
  resolvePostListFields,
} from './instagram';
export {
  generateState as generateLinkedInState,
  buildOAuthUrl as buildLinkedInOAuthUrl,
  buildTokenUrl,
  buildProfileUrl,
  mapApiErrorToLinkedInError,
} from './linkedin';
export {
  registerClientScopes,
  getRegisteredClientScopes,
  validateGoogleOAuthConfig,
  resolveGenerateAuthUrlOptions,
  mapCredentialsToGoogleTokens,
  mapApiErrorToGoogleAuthError,
} from './google-auth';
// export * from './tiktok';      // uncomment when implemented
// export * from './telegram';    // uncomment when implemented
// export * from './gmail';       // uncomment when implemented
// export * from './google-sheet';// uncomment when implemented
// export * from './google-auth'; // uncomment when implemented
export { mapGeminiApiError } from './gemini';
