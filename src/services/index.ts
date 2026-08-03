// ---------------------------------------------------------------------------
// services/index.ts — barrel re-export for all platform services
// ---------------------------------------------------------------------------

export * from './facebook';
export {
  getOAuthUrl as getInstagramOAuthUrl,
  getInstagramAccountId,
} from './instagram';
// export * from './tiktok';      // uncomment when implemented
// export * from './linkedin';    // uncomment when implemented
// export * from './telegram';    // uncomment when implemented
// export * from './gmail';       // uncomment when implemented
// export * from './google-sheet';// uncomment when implemented
// export * from './google-auth'; // uncomment when implemented
// export * from './gemini';      // uncomment when implemented
