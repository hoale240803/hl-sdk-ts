Task: Implement module google-auth.oauth (createOAuth2Client, getAuthUrl và exchangeCode) dựa trên D:\Workspace\cursor-ide\hl-sdk-specs\specs\google-auth.md 
Yêu cầu:
1. Tạo branch: 
google-auth-sdk-oauth từ main.
2. Tuân thủ 100% AGENT RULES (Viết code đúng folder /error/google-auth/, /type/google-auth/, /helper/google-auth/, /service/google-auth/ và ../tests/google-auth. JSDoc, no magic code, linear flow, credentials lấy từ config/settings, map lỗi theo bảng Error Handling trong spec). Không viết code thừa ngoài phạm vi 3 functions trên.
   - Setup GoogleOAuthConfig, GoogleTokens, AuthUrlOptions và typed errors theo spec.
   - createOAuth2Client: tạo bare OAuth2Client từ googleapis; thiếu/null/empty config field → throw `"Missing required config field: {field}"`.
   - getAuthUrl: generate consent URL; default accessType=`offline`, prompt=`consent`; hỗ trợ extras.
   - exchangeCode: đổi authorization code lấy tokens; thiếu access_token hoặc refresh_token → throw `"Google OAuth did not return required tokens"`.
3. Sau khi hoàn thành, cập nhật AGENT_STATE.md.

---

Task: Implement module google-auth.session (getUserProfile, getAuthedClient và createSession) dựa trên D:\Workspace\cursor-ide\hl-sdk-specs\specs\google-auth.md 
Yêu cầu:
1. Tạo branch: 
google-auth-sdk-session từ main.
2. Tuân thủ 100% AGENT RULES (Viết code đúng folder /error/google-auth/, /type/google-auth/, /helper/google-auth/, /service/google-auth/ và ../tests/google-auth. JSDoc, no magic code, linear flow, credentials lấy từ config/settings, map lỗi theo bảng Error Handling trong spec). Không viết code thừa ngoài phạm vi 3 functions trên.
   - Setup GoogleUserProfile, GoogleSession types.
   - getUserProfile: gọi oauth2.userinfo.get(); thiếu email → throw `"Google profile is missing email"`; client phải đã có credentials.
   - getAuthedClient: tạo OAuth2Client mới + setCredentials từ tokens; sẵn sàng truyền cho gmail/google-sheets.
   - createSession: convenience = exchangeCode + getUserProfile → trả về GoogleSession đầy đủ.
3. Sau khi hoàn thành, cập nhật AGENT_STATE.md.
