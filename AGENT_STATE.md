# 📍 AGENT_STATE.md

## Current Status
- NONE

---

## 📋 Task Checklist

- [] **1. Khởi tạo bộ khung** (Completed on 2026-07-27)
    - [] Folder structure (`services`, `helpers`, `types`, `errors`)
    - [] Base Error class & Standardized Errors (`Section 3`)

- [] **2. Code facebook.auth**
    - [] `facebook.auth.getOAuthUrl`
        - [ ] Implementation (Ref: `specs/facebook-sdk-spec.md#21-auth-module`)[cite: 1]
        - [ ] Unit Test (`tests/auth/getOAuthUrl.test.ts`)
    - [] `facebook.auth.exchangeToken`
        - [ ] Implementation (Ref: `specs/facebook-sdk-spec.md#21-auth-module`)[cite: 1]
        - [ ] Unit Test (`tests/auth/exchangeToken.test.ts`)

- [ ] **3. Code facebook.media**
    - [ ] `facebook.media.uploadPhoto` (Ref: `specs/facebook-sdk-spec.md#22-media-module`)
    - [ ] Unit Test (`tests/media/uploadPhoto.test.ts`)


- [ ] **4. Code facebook.post**
    - [ ] `facebook.post.publishPhotoPost` (Ref: `specs/facebook-sdk-spec.md#23-post-module`)
    - [ ] Unit Test (`tests/post/publishPhotoPost.test.ts`)
    - [ ] `facebook.post.getPostList`
    - [ ] Unit Test (`tests/post/getPostList.test.ts`)
    - [ ] `facebook.post.updatePost`
    - [ ] Unit Test (`tests/post/updatePost.test.ts`)

- [ ] **5. Code facebook.analytics**
    - [ ] `facebook.analytics.getPostInsights` (Ref: `specs/facebook-sdk-spec.md#24-analytics-module`)
    - [ ]  Unit Test (`tests/analytics/getPostInsights.test.ts`)
