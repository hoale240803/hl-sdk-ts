Task: Implement module google-sheets.values (getValues, setValues, appendValues và clearValues) dựa trên D:\Workspace\cursor-ide\hl-sdk-specs\specs\google-sheets.md 
Yêu cầu:
1. Tạo branch: 
google-sheets-sdk-values từ main.
2. Tuân thủ 100% AGENT RULES (Viết code đúng folder /error/google-sheet/, /type/google-sheet/, /helper/google-sheet/, /service/google-sheet/ và ../tests/google-sheet. JSDoc, no magic code, linear flow, credentials lấy từ config/settings, map lỗi theo bảng Error Handling trong spec). Không viết code thừa ngoài phạm vi 4 methods trên + constructor SheetsClient.
   - Setup SheetsClientConfig (auth: OAuth2Client từ google-auth, spreadsheetId), CellValue, SheetRow, SheetValues, AppendResult, GetValuesOptions, AppendOptions, ValueInputOption; SheetsConfigError, SheetsValidationError.
   - Constructor: thiếu spreadsheetId → throw SheetsConfigError.
   - getValues: đọc A1 range; không có data → trả về `[]` (không throw).
   - setValues: overwrite range; default inputOption `'RAW'`.
   - appendValues: append sau last row; trả về AppendResult; hỗ trợ insertDataOption.
   - clearValues: clear values trong range (không xóa rows).
3. Sau khi hoàn thành, cập nhật AGENT_STATE.md.

---

Task: Implement module google-sheets.meta (getSheetMeta, ensureSheets, deleteRows và batchUpdate) dựa trên D:\Workspace\cursor-ide\hl-sdk-specs\specs\google-sheets.md 
Yêu cầu:
1. Tạo branch: 
google-sheets-sdk-meta từ main.
2. Tuân thủ 100% AGENT RULES (Viết code đúng folder /error/google-sheet/, /type/google-sheet/, /helper/google-sheet/, /service/google-sheet/ và ../tests/google-sheet. JSDoc, no magic code, linear flow, credentials lấy từ config/settings, map lỗi theo bảng Error Handling trong spec). Không viết code thừa ngoài phạm vi 4 methods trên.
   - Setup SheetMeta, BatchUpdateRequest types.
   - getSheetMeta: trả về SheetMeta[] (sheetId, title, index, rowCount, columnCount) cho mọi tab.
   - ensureSheets: idempotent; tạo sheet chưa tồn tại bằng 1 batchUpdate; optional headers ghi row 1 bằng setValues `'RAW'`.
   - deleteRows: xóa range `[startIndex, endIndex)` (0-based); startIndex >= endIndex → SheetsValidationError.
   - batchUpdate: gửi mảng BatchUpdateRequest arbitrary trong 1 call.
3. Sau khi hoàn thành, cập nhật AGENT_STATE.md.

---

Task: Implement module google-sheets.utils (findRowIndex, rowToObject và objectToRow) dựa trên D:\Workspace\cursor-ide\hl-sdk-specs\specs\google-sheets.md 
Yêu cầu:
1. Tạo branch: 
google-sheets-sdk-utils từ main.
2. Tuân thủ 100% AGENT RULES (Viết code đúng folder /error/google-sheet/, /type/google-sheet/, /helper/google-sheet/, /service/google-sheet/ và ../tests/google-sheet. JSDoc, no magic code, linear flow, credentials lấy từ config/settings, map lỗi theo bảng Error Handling trong spec). Không viết code thừa ngoài phạm vi 3 functions trên.
   - findRowIndex: đọc columnRange; trả về 0-based index của row đầu khớp matcher; không khớp → `-1` (không throw).
   - rowToObject<T>: map SheetRow → object theo headers (best-effort types; caller tự coerce).
   - objectToRow<T>: map object → SheetRow theo thứ tự headers.
3. Sau khi hoàn thành, cập nhật AGENT_STATE.md.
