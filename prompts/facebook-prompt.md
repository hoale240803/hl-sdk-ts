Task: Implement module facebook.auth (getOAuthUrl và exchangeToken) dựa trên @specs/facebook-sdk-spec.md.  
Yêu cầu:
1. Tạo branch: 
facebook-sdk-auth từ main.
2. Tuân thủ 100% AGENT RULES (Tách FacebookService.ts & FacebookHelper.ts, JSDoc, no magic code, linear flow, credentials lấy từ config/settings, map lỗi theo bảng Standardized Errors Section 3).  
3. Không viết code thừa ngoài phạm vi 2 functions trên.
4. Sau khi hoàn thành, cập nhật AGENT_STATE.md.

Task: Implement module facebook.media (uploadPhoto, uploadVideo) dựa trên @specs/facebook-sdk-spec.ts.  
Yêu cầu:
1. Tạo branch: 
facebook-sdk-media từ main.
2. Tuân thủ 100% AGENT RULES (Tách FacebookService.ts & FacebookHelper.ts, JSDoc, no magic code, linear flow, credentials lấy từ config/settings, map lỗi theo bảng Standardized Errors Section 3).  
3. Không viết code thừa ngoài phạm vi 2 functions trên.
4. Sau khi hoàn thành, cập nhật AGENT_STATE.md.


Task: Implement module facebook.post (publishPhotoPost, getPostList, updatePost) dựa trên @hl-sdk-specs/facebook-sdk-spec.md#23-post-module.

Yêu cầu:
1. Git branch: Tạo và chuyển sang branch `facebook-sdk-post` từ `main`.
2. Tuân thủ 100% AGENT_RULES.md:
   - Code logic chính nằm trong `src/services/FacebookPostService.ts` và helper tại `src/helpers/FacebookPostHelper.ts`.
   - Có JSDoc đầy đủ, no magic code, linear flow.
   - Credentials lấy từ `config/settings.ts`.
   - Map lỗi theo bảng Standardized Errors (Section 3).
3. Unit Test: Viết unit test cho cả 3 functions trên tại thư mục `tests/post/`.
4. Scope: Chỉ code đúng 3 functions trên và unit test liên quan, không viết code thừa ngoài phạm vi.
5. Cập nhật State: Sau khi hoàn thành và tất cả test pass (`npm run test`), tick chọn [x] các task tương ứng trong `AGENT_STATE.md`.



Task: Implement module facebook.analytics (getPostInsights) dựa trên @hl-sdk-specs/facebook-sdk-spec.md#24-analytics-module.

Yêu cầu:
1. Git branch: Tạo và chuyển sang branch `facebook-sdk-analytics` từ `main`.
2. Tuân thủ 100% AGENT_RULES.md:
   - Code logic chính nằm trong `src/services/FacebookAnalyticsService.ts` và helper tại `src/helpers/FacebookAnalyticsHelper.ts`.
   - Có JSDoc đầy đủ, no magic code, linear flow.
   - Credentials lấy từ `config/settings.ts`.
   - Map lỗi theo bảng Standardized Errors (Section 3).
3. Unit Test: Viết unit test cho cả function trên tại thư mục `tests/analytics/`.
4. Scope: Chỉ code đúng 1 functions trên và unit test liên quan, không viết code thừa ngoài phạm vi.
5. Cập nhật State: Sau khi hoàn thành và tất cả test pass (`npm run test`), tick chọn [x] các task tương ứng trong `AGENT_STATE.md`.