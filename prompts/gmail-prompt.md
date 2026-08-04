Task: Implement module gmail.messages (listMessages, countMessages và getMessageById) dựa trên D:\Workspace\cursor-ide\hl-sdk-specs\specs\gmail-spec.md 
Yêu cầu:
1. Tạo branch: 
gmail-sdk-messages từ main.
2. Tuân thủ 100% AGENT RULES (Viết code đúng folder /error/gmail/, /type/gmail/, /helper/gmail/, /service/gmail/ và ../tests/gmail. JSDoc, no magic code, linear flow, credentials lấy từ config/settings, map lỗi theo bảng Standardized Errors Section 3). Không viết code thừa ngoài phạm vi 3 functions trên.
   - Setup GmailConfig, DateRange, GmailMessage, ListMessagesOptions, GmailErrorCode, GmailSdkError và các error class (GmailAuthError, GmailNotFoundError, GmailHistoryExpiredError, GmailRateLimitError, GmailConfigError, GmailApiError).
   - listMessages: fetch full content từng message; parse body (text/plain → text/html strip tags → empty); extract imageUrl dạng `gmail-attachment:{attachmentId}`; body = `"{subject}\n{parsed body}"`; message fetch thất bại → skip + log WARNING; hỗ trợ dateRange build query after/before.
   - countMessages: chỉ gọi messages.list (không fetch body); trả về count = messages.length.
   - getMessageById: message không tồn tại hoặc API lỗi → trả về null (không throw); parse body/image giống listMessages.
3. Sau khi hoàn thành, cập nhật AGENT_STATE.md.

---

Task: Implement module gmail.watch (setupWatch và getHistory) dựa trên D:\Workspace\cursor-ide\hl-sdk-specs\specs\gmail-spec.md 
Yêu cầu:
1. Tạo branch: 
gmail-sdk-watch từ main.
2. Tuân thủ 100% AGENT RULES (Viết code đúng folder /error/gmail/, /type/gmail/, /helper/gmail/, /service/gmail/ và ../tests/gmail. JSDoc, no magic code, linear flow, credentials lấy từ config/settings, map lỗi theo bảng Standardized Errors Section 3). Không viết code thừa ngoài phạm vi 2 functions trên.
   - setupWatch: watch labelIds `["INBOX"]`; trả về GmailWatchResult `{ historyId, expiration }`; topicName định dạng `projects/{project-id}/topics/{topic-name}`.
   - getHistory: chỉ lấy events `messageAdded` trong INBOX; historyId quá cũ (404) → trả về `[]` (không throw); dedup message IDs trong kết quả.
3. Sau khi hoàn thành, cập nhật AGENT_STATE.md.
