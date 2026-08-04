Task: Implement module instagram.auth (getOAuthUrl và getInstagramAccountId) dựa trên D:\Workspace\cursor-ide\hl-sdk-specs\specs\instagram-sdk-spec.md 
Yêu cầu:
1. Tạo branch: 
instagram-sdk-auth từ main.
2. Tuân thủ 100% AGENT RULES (Viết code đúng folder /error/instagram/, /type/instagram/, /helper/instagram/, /service/instagram/ và ../tests/instagram. JSDoc, no magic code, linear flow, credentials lấy từ config/settings, map lỗi theo bảng Standardized Errors Section 3).  Không viết code thừa ngoài phạm vi 2 functions trên.
3. Sau khi hoàn thành, cập nhật AGENT_STATE.md.

---

Task: Implement module instagram.media (createImageContainer và createCarouselContainer) dựa trên D:\Workspace\cursor-ide\hl-sdk-specs\specs\instagram-sdk-spec.md 
Yêu cầu:
1. Tạo branch: 
instagram-sdk-media từ main.
2. Tuân thủ 100% AGENT RULES (Viết code đúng folder /error/instagram/, /type/instagram/, /helper/instagram/, /service/instagram/ và ../tests/instagram. JSDoc, no magic code, linear flow, credentials lấy từ config/settings, map lỗi theo bảng Standardized Errors Section 3). Không viết code thừa ngoài phạm vi 2 functions trên.
   - createImageContainer: validate imageUrl bắt đầu bằng `https://` (INVALID_PARAM), map lỗi URL không truy cập được → MEDIA_NOT_ACCESSIBLE; nếu isCarouselItem=true thì bỏ qua caption và emit log WARNING.
   - createCarouselContainer: children phải 2–10 phần tử, caption max 2,200 ký tự (INVALID_PARAM); map lỗi container không phải carousel item → INVALID_CAROUSEL_ITEM.
3. Sau khi hoàn thành, cập nhật AGENT_STATE.md.

---

Task: Implement module instagram.post (publishContainer, getPostList và updateCaption) dựa trên D:\Workspace\cursor-ide\hl-sdk-specs\specs\instagram-sdk-spec.md 
Yêu cầu:
1. Tạo branch: 
instagram-sdk-post từ main.
2. Tuân thủ 100% AGENT RULES (Viết code đúng folder /error/instagram/, /type/instagram/, /helper/instagram/, /service/instagram/ và ../tests/instagram. JSDoc, no magic code, linear flow, credentials lấy từ config/settings, map lỗi theo bảng Standardized Errors Section 3). Không viết code thừa ngoài phạm vi 3 functions trên.
   - publishContainer: map RATE_LIMITED (25 publishes/24h), ALREADY_PUBLISHED, CONTAINER_EXPIRED theo Section 3.
   - getPostList: limit clamp về [1, 100] và emit log WARNING nếu ngoài range; trả về posts + paging.
   - updateCaption: caption rỗng → MISSING_PARAM; caption > 2,200 ký tự → INVALID_PARAM; map lỗi quyền → PERMISSION_DENIED.
3. Sau khi hoàn thành, cập nhật AGENT_STATE.md.

---

Task: Implement module instagram.analytics (getPostInsights) dựa trên D:\Workspace\cursor-ide\hl-sdk-specs\specs\instagram-sdk-spec.md 
Yêu cầu:
1. Tạo branch: 
instagram-sdk-analytics từ main.
2. Tuân thủ 100% AGENT RULES (Viết code đúng folder /error/instagram/, /type/instagram/, /helper/instagram/, /service/instagram/ và ../tests/instagram. JSDoc, no magic code, linear flow, credentials lấy từ config/settings, map lỗi theo bảng Standardized Errors Section 3). Không viết code thừa ngoài phạm vi 1 function trên.
   - getPostInsights: nếu metrics rỗng thì dùng default `["impressions", "reach", "likes", "comments", "shares", "saved"]`; metric không hợp lệ → INVALID_PARAM; Personal account → PERMISSION_DENIED; trả về views/reach/likes/comments/shares/saved.
3. Sau khi hoàn thành, cập nhật AGENT_STATE.md.
