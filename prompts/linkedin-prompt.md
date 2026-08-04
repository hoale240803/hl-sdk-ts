Task: Implement module linkedin.auth (getOAuthUrl, exchangeToken và getProfile) dựa trên D:\Workspace\cursor-ide\hl-sdk-specs\specs\linkedin-sdk-spec.md 
Yêu cầu:
1. Tạo branch: 
linkedin-sdk-auth từ main.
2. Tuân thủ 100% AGENT RULES (Viết code đúng folder /error/linkedin/, /type/linkedin/, /helper/linkedin/, /service/linkedin/ và ../tests/linkedin. JSDoc, no magic code, linear flow, credentials lấy từ config/settings, map lỗi theo bảng Standardized Errors Section 3). Không viết code thừa ngoài phạm vi 3 functions trên.
   - getOAuthUrl: state bắt buộc — nếu caller không truyền thì auto-generate ≥ 16 chars và emit log WARNING; thiếu scope `w_member_social` → log WARNING; không network request; trả về `{ url, state }`.
   - exchangeToken: code rỗng → MISSING_PARAM; map lỗi code invalid/used → INVALID_AUTH_CODE; trả về `{ accessToken, expiresIn }` (không có refresh token).
   - getProfile: thiếu openid/profile scope → PERMISSION_DENIED; trả về memberId dạng `urn:li:person:{id}` cùng firstName/lastName/profilePictureUrl.
3. Sau khi hoàn thành, cập nhật AGENT_STATE.md.

---

Task: Implement module linkedin.media (registerUpload và uploadImage) dựa trên D:\Workspace\cursor-ide\hl-sdk-specs\specs\linkedin-sdk-spec.md 
Yêu cầu:
1. Tạo branch: 
linkedin-sdk-media từ main.
2. Tuân thủ 100% AGENT RULES (Viết code đúng folder /error/linkedin/, /type/linkedin/, /helper/linkedin/, /service/linkedin/ và ../tests/linkedin. JSDoc, no magic code, linear flow, credentials lấy từ config/settings, map lỗi theo bảng Standardized Errors Section 3). Không viết code thừa ngoài phạm vi 2 functions trên.
   - registerUpload: ownerId phải là URN `urn:li:person:xxx` hoặc `urn:li:organization:xxx` → sai thì INVALID_PARAM; trả về `{ asset, uploadUrl }`.
   - uploadImage: MIME chỉ `image/jpeg` hoặc `image/png` → UNSUPPORTED_MEDIA_TYPE; size > 100 MB → FILE_TOO_LARGE; PUT với `Content-Type: application/octet-stream` (không dùng multipart/form-data); uploadUrl hết hạn → UPLOAD_URL_EXPIRED.
3. Sau khi hoàn thành, cập nhật AGENT_STATE.md.

---

Task: Implement module linkedin.post (publishImagePost, getPostList và updatePost) dựa trên D:\Workspace\cursor-ide\hl-sdk-specs\specs\linkedin-sdk-spec.md 
Yêu cầu:
1. Tạo branch: 
linkedin-sdk-post từ main.
2. Tuân thủ 100% AGENT RULES (Viết code đúng folder /error/linkedin/, /type/linkedin/, /helper/linkedin/, /service/linkedin/ và ../tests/linkedin. JSDoc, no magic code, linear flow, credentials lấy từ config/settings, map lỗi theo bảng Standardized Errors Section 3). Không viết code thừa ngoài phạm vi 3 functions trên.
   - publishImagePost: authorUrn hợp lệ; commentary không rỗng (MISSING_PARAM) và ≤ 3,000 ký tự (INVALID_PARAM); mediaAssets 1–20 phần tử; visibility ∈ PUBLIC|CONNECTIONS|LOGGED_IN; trả về `{ postUrn, postId, permalink }`.
   - getPostList: count clamp về [1, 50] + log WARNING nếu ngoài range; start < 0 → INVALID_PARAM; URL-encode authorUrn; trả về `{ posts, total, start }`.
   - updatePost: commentary rỗng → MISSING_PARAM; > 3,000 → INVALID_PARAM; postUrn không hợp lệ → INVALID_PARAM; lỗi quyền → PERMISSION_DENIED; chỉ update commentary (không thay ảnh).
3. Sau khi hoàn thành, cập nhật AGENT_STATE.md.

---

Task: Implement module linkedin.analytics (getPostStats) dựa trên D:\Workspace\cursor-ide\hl-sdk-specs\specs\linkedin-sdk-spec.md 
Yêu cầu:
1. Tạo branch: 
linkedin-sdk-analytics từ main.
2. Tuân thủ 100% AGENT RULES (Viết code đúng folder /error/linkedin/, /type/linkedin/, /helper/linkedin/, /service/linkedin/ và ../tests/linkedin. JSDoc, no magic code, linear flow, credentials lấy từ config/settings, map lỗi theo bảng Standardized Errors Section 3). Không viết code thừa ngoài phạm vi 1 function trên.
   - getPostStats: postUrn phải hợp lệ → sai thì INVALID_PARAM; trả về impressionCount/likeCount/commentCount/shareCount/clickCount.
3. Sau khi hoàn thành, cập nhật AGENT_STATE.md.
