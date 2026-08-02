# 📍 AGENT_STATE.md

## Current Status
- Branch `facebook-sdk-analytics` active — tasks 1, 2, 3, 4, 5 & Refactor completed (2026-08-02)

---

## 📋 Task Checklist

- [x] **1. Khởi tạo bộ khung** (Completed on 2026-08-02)
    - [x] Folder structure (`services`, `helpers`, `types`, `errors`)
    - [x] Base Error class & Standardized Errors (`Section 3`) → `src/errors/FacebookError.ts`
    - [x] `package.json` + `tsconfig.json` bootstrap
    - [x] `config/settings.ts` — credentials từ env vars, không hardcode
    - [x] `.gitignore` — đầy đủ cho TS project

- [x] **2. Code facebook.auth** (Completed on 2026-08-02)
    - [x] `facebook.auth.getOAuthUrl`
        - [x] Implementation → `src/services/FacebookService.ts`
        - [x] Helper (URL builder, state generator) → `src/helpers/FacebookHelper.ts`
        - [x] Unit Test → `tests/auth/getOAuthUrl.test.ts` (13 tests passed)
    - [x] `facebook.auth.exchangeToken`
        - [x] Implementation → `src/services/FacebookService.ts`
        - [x] Error mapper → `src/helpers/FacebookHelper.ts`
        - [x] Unit Test → `tests/auth/exchangeToken.test.ts` (13 tests passed)

- [x] **3. Code facebook.media** (Completed on 2026-08-02, branch: `facebook-sdk-media`)
    - [x] `facebook.media.uploadPhoto` (Ref: `specs/facebook-sdk-spec.md#22-media-module`)
        - [x] Types → `src/types/facebook.types.ts` (`UploadPhotoParams`, `UploadPhotoResult`)
        - [x] Helpers → `src/helpers/FacebookHelper.ts`
            - [x] `buildUploadPhotoUrl` — URL builder for `/{pageId}/photos`
            - [x] `validateImageFile` — MIME type + size validation (pre-network guard)
            - [x] `buildPhotoFormData` — multipart/form-data body builder (forces `published=false`)
        - [x] Implementation → `src/services/FacebookService.ts` (`uploadPhoto`)
        - [x] Unit Test → `tests/media/uploadPhoto.test.ts` (24 tests)
    - [x] Note: Spec (Section 2.2) does NOT define `uploadVideo`. Only `uploadPhoto` is in scope.


- [x] **4. Code facebook.post** (Completed on 2026-08-02, branch: `facebook-sdk-post`)
    - [x] `facebook.post.publishPhotoPost` (Ref: `specs/facebook-sdk-spec.md#23-post-module`)
        - [x] Types → `src/types/facebook.types.ts` (`PublishPhotoPostParams`, `PublishPhotoPostResult`, `PostLocation`)
        - [x] Helpers → `src/helpers/FacebookPostHelper.ts`
            - [x] `buildPublishPhotoPostUrl` — URL builder for `/{pageId}/feed`
            - [x] `validateMediaIds` — 1–10 element count validation
            - [x] `validatePublishedAt` — ISO 8601, ≥ 10 min in future
        - [x] Implementation → `src/services/FacebookPostService.ts` (`publishPhotoPost`)
        - [x] Unit Test → `tests/post/publishPhotoPost.test.ts`
    - [x] `facebook.post.getPostList`
        - [x] Types → `src/types/facebook.types.ts` (`GetPostListParams`, `GetPostListResult`, `Post`)
        - [x] Helpers → `src/helpers/FacebookPostHelper.ts`
            - [x] `buildGetPostListUrl` — URL builder for `/{pageId}/posts`
            - [x] `resolvePostLimit` — clamp [1, 100] with WARNING log
        - [x] Implementation → `src/services/FacebookPostService.ts` (`getPostList`)
        - [x] Unit Test → `tests/post/getPostList.test.ts`
    - [x] `facebook.post.updatePost`
        - [x] Types → `src/types/facebook.types.ts` (`UpdatePostParams`, `UpdatePostResult`)
        - [x] Helpers → `src/helpers/FacebookPostHelper.ts`
            - [x] `buildUpdatePostUrl` — URL builder for `/{postId}`
        - [x] Implementation → `src/services/FacebookPostService.ts` (`updatePost`)
        - [x] Unit Test → `tests/post/updatePost.test.ts`

- [x] **5. Code facebook.analytics** (Completed on 2026-08-02, branch: `facebook-sdk-analytics`)
    - [x] `facebook.analytics.getPostInsights` (Ref: `specs/facebook-sdk-spec.md#24-analytics-module`)
        - [x] Types → `src/types/facebook.types.ts` (`GetPostInsightsParams`, `GetPostInsightsResult`)
        - [x] Helpers → `src/helpers/FacebookAnalyticsHelper.ts`
            - [x] `buildGetPostInsightsUrl` — URL builder for `/{postId}/insights`
            - [x] `resolveInsightMetrics` — default metric set when metrics is empty/omitted
            - [x] `mapInsightsResponse` — normalize raw insights data to SDK shape
            - [x] `extractInvalidMetricName` — detect API invalid-metric rejections
        - [x] Implementation → `src/services/FacebookAnalyticsService.ts` (`getPostInsights`)
        - [x] Unit Test → `tests/analytics/getPostInsights.test.ts`


- [x] **Refactor: Tách module files** (Completed on 2026-08-02, branch: `facebook-sdk-media`)
    - [x] **Helpers tách theo module:**
        - [x] `src/helpers/FacebookAuthHelper.ts` — `generateState`, `buildOAuthUrl`, `buildTokenUrl`, `buildLongLivedTokenUrl`
        - [x] `src/helpers/FacebookMediaHelper.ts` — `buildUploadPhotoUrl`, `validateImageFile`, `buildPhotoFormData`
        - [x] `src/helpers/FacebookErrorHelper.ts` — `mapApiErrorToFacebookError` (shared)
        - [x] `src/helpers/FacebookPostHelper.ts` — `buildPublishPhotoPostUrl`, `buildGetPostListUrl`, `buildUpdatePostUrl`, validators
        - [x] `src/helpers/FacebookAnalyticsHelper.ts` — `buildGetPostInsightsUrl`, `resolveInsightMetrics`, `mapInsightsResponse`
    - [x] **Services tách theo module:**
        - [x] `src/services/FacebookAuthService.ts` — `getOAuthUrl`, `exchangeToken`
        - [x] `src/services/FacebookMediaService.ts` — `uploadPhoto`
        - [x] `src/services/FacebookPostService.ts` — `publishPhotoPost`, `getPostList`, `updatePost`
        - [x] `src/services/FacebookAnalyticsService.ts` — `getPostInsights`
    - [x] `src/index.ts` — entry point re-export tất cả public API
    - [x] Tests updated: import từ service file đúng module
    - [x] `src/services/FacebookService.ts` đã xóa
    - [x] `src/helpers/FacebookHelper.ts` đã xóa
