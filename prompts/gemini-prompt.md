Task: Implement module gemini.generateText dựa trên D:\Workspace\cursor-ide\hl-sdk-specs\specs\gemini-spec.md 
Yêu cầu:
1. Tạo branch: 
gemini-sdk-text từ main.
2. Tuân thủ 100% AGENT RULES (Viết code đúng folder /error/gemini/, /type/gemini/, /helper/gemini/, /service/gemini/ và ../tests/gemini. JSDoc, no magic code, linear flow, credentials lấy từ config/settings, map lỗi theo bảng Standardized Errors Section 3). Không viết code thừa ngoài phạm vi 1 function trên.
   - Setup GeminiConfig, GeminiCallOptions, GeminiErrorCode, GeminiSdkError và các error class (GeminiConfigError, GeminiAuthError, GeminiRateLimitError, GeminiEmptyResponseError, GeminiApiError).
   - generateText: gọi `model.generateContent(prompt)` → `result.response.text()`; response rỗng hoặc text() throw → GeminiEmptyResponseError; không tự retry; hỗ trợ override model/temperature/maxOutputTokens qua options.
3. Sau khi hoàn thành, cập nhật AGENT_STATE.md.

---

Task: Implement module gemini.generateJson dựa trên D:\Workspace\cursor-ide\hl-sdk-specs\specs\gemini-spec.md 
Yêu cầu:
1. Tạo branch: 
gemini-sdk-json từ main.
2. Tuân thủ 100% AGENT RULES (Viết code đúng folder /error/gemini/, /type/gemini/, /helper/gemini/, /service/gemini/ và ../tests/gemini. JSDoc, no magic code, linear flow, credentials lấy từ config/settings, map lỗi theo bảng Standardized Errors Section 3). Không viết code thừa ngoài phạm vi 1 function trên.
   - generateJson<T>: gọi với `generationConfig: { responseMimeType: "application/json" }`; JSON.parse raw text → cast sang T; parse thất bại → GeminiJsonParseError kèm raw text trong cause; không validate schema.
3. Sau khi hoàn thành, cập nhật AGENT_STATE.md.

---

Task: Implement module gemini.generateStream dựa trên D:\Workspace\cursor-ide\hl-sdk-specs\specs\gemini-spec.md 
Yêu cầu:
1. Tạo branch: 
gemini-sdk-stream từ main.
2. Tuân thủ 100% AGENT RULES (Viết code đúng folder /error/gemini/, /type/gemini/, /helper/gemini/, /service/gemini/ và ../tests/gemini. JSDoc, no magic code, linear flow, credentials lấy từ config/settings, map lỗi theo bảng Standardized Errors Section 3). Không viết code thừa ngoài phạm vi 1 function trên.
   - generateStream: gọi `model.generateContentStream(prompt)`; trả về AsyncIterable<string> (mỗi yield là một text chunk); stream gián đoạn → GeminiApiError tại chunk gây lỗi.
3. Sau khi hoàn thành, cập nhật AGENT_STATE.md.
