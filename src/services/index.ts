// ---------------------------------------------------------------------------
// services/index.ts — barrel re-export for all platform services
// ---------------------------------------------------------------------------

export * from './facebook';
export {
  getOAuthUrl as getInstagramOAuthUrl,
  getInstagramAccountId,
  createImageContainer,
  createCarouselContainer,
  publishContainer,
  getPostList as getInstagramPostList,
  updateCaption,
} from './instagram';
export { getOAuthUrl as getLinkedInOAuthUrl, exchangeToken, getProfile } from './linkedin';
export {
  createOAuth2Client,
  getAuthUrl,
  exchangeCode,
} from './google-auth';
// export * from './tiktok';      // uncomment when implemented
// export * from './telegram';    // uncomment when implemented
// export * from './gmail';       // uncomment when implemented
// export * from './google-sheet';// uncomment when implemented
// export * from './google-auth'; // uncomment when implemented
export { generateText as geminiGenerateText } from './gemini';
