/**
 * Debug script — chạy trực tiếp để thấy flow của getOAuthUrl và exchangeToken.
 *
 * Cách chạy:
 *   npx ts-node scripts/debug-auth.ts
 *
 * Đặt breakpoint ở bất kỳ dòng nào trong VS Code rồi nhấn F5
 * (xem file .vscode/launch.json để cấu hình debugger).
 */

import { getOAuthUrl, exchangeToken } from '../src/services/FacebookService';
import { FacebookConfig } from '../src/types/facebook.types';

// ---------------------------------------------------------------------------
// Config giả lập — KHÔNG dùng key thật ở đây
// ---------------------------------------------------------------------------
const debugConfig: FacebookConfig = {
  appId: 'DEBUG_APP_ID',
  appSecret: 'DEBUG_APP_SECRET',
  redirectUri: 'https://localhost:3000/callback',
  apiVersion: 'v19.0',
  defaultScopes: ['pages_manage_posts', 'pages_read_engagement'],
  timeout: 10_000,
};

// ---------------------------------------------------------------------------
// Debug getOAuthUrl — hàm này pure, không cần mạng, chạy ngay được
// ---------------------------------------------------------------------------
async function debugGetOAuthUrl(): Promise<void> {
  console.log('\n========== [getOAuthUrl] ==========');

  // --- Case 1: Bình thường, state tự sinh ---
  const result1 = getOAuthUrl(debugConfig);
  console.log('[Case 1] Auto-generated state:');
  console.log('  state :', result1.state);
  console.log('  url   :', result1.url);
  // ↑ Đặt breakpoint ở dòng này để xem result1 trong VS Code debugger

  // --- Case 2: Truyền state cố định ---
  const result2 = getOAuthUrl(debugConfig, { state: 'my-fixed-csrf-token' });
  console.log('\n[Case 2] Fixed state:');
  console.log('  state :', result2.state);
  console.log('  url   :', result2.url);

  // --- Case 3: Scopes rỗng → phải thấy console.warn ---
  console.log('\n[Case 3] Empty scopes (expect a WARN below):');
  const result3 = getOAuthUrl(debugConfig, { scopes: [] });
  console.log('  url   :', result3.url);
}

// ---------------------------------------------------------------------------
// Debug exchangeToken — hàm này gọi HTTP thật
// Để test flow lỗi mà không cần server thật, ta truyền code rỗng / sai
// ---------------------------------------------------------------------------
async function debugExchangeToken(): Promise<void> {
  console.log('\n========== [exchangeToken] ==========');

  // --- Case 1: code rỗng → phải throw MISSING_PARAM ngay, không gọi HTTP ---
  console.log('\n[Case 1] Empty code (expect MISSING_PARAM):');
  try {
    await exchangeToken(debugConfig, '');
  } catch (err: unknown) {
    const error = err as { code: string; message: string; platform: string };
    console.log('  Caught error.code    :', error.code);
    console.log('  Caught error.message :', error.message);
    console.log('  Caught error.platform:', error.platform);
    // ↑ Đặt breakpoint ở đây để inspect object `err` đầy đủ
  }

  // --- Case 2: code whitespace → phải throw MISSING_PARAM ---
  console.log('\n[Case 2] Whitespace-only code (expect MISSING_PARAM):');
  try {
    await exchangeToken(debugConfig, '   ');
  } catch (err: unknown) {
    const error = err as { code: string; message: string };
    console.log('  Caught error.code    :', error.code);
  }

  // --- Case 3: code trông hợp lệ → gọi HTTP thật → sẽ fail với NETWORK_ERROR
  //             vì không có server. Giúp bạn thấy flow qua mapApiErrorToFacebookError ---
  console.log('\n[Case 3] Valid-looking code → HTTP fail (expect NETWORK_ERROR or API_ERROR):');
  try {
    await exchangeToken(debugConfig, 'fake-auth-code-12345');
  } catch (err: unknown) {
    const error = err as { code: string; message: string };
    console.log('  Caught error.code    :', error.code);
    console.log('  Caught error.message :', error.message);
    // ↑ Đặt breakpoint ở mapApiErrorToFacebookError trong FacebookHelper.ts
    //   để thấy đường đi qua từng if-branch
  }
}

// ---------------------------------------------------------------------------
// Entry point
// ---------------------------------------------------------------------------
(async () => {
  await debugGetOAuthUrl();
  await debugExchangeToken();
  console.log('\n========== Done ==========\n');
})();
