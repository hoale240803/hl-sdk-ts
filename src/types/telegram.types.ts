/**
 * @fileoverview Telegram SDK Types conforming to `hl-sdk-specs/specs/telegram-spec.md` (<= 100 lines).
 */

export type TelegramParseMode = 'HTML' | 'MarkdownV2';

export type TelegramErrorCode =
  | 'MISSING_PARAM'
  | 'MESSAGE_TOO_LONG'
  | 'INVALID_TOKEN'
  | 'CHAT_NOT_FOUND'
  | 'RATE_LIMITED'
  | 'NETWORK_ERROR'
  | 'API_ERROR';

export interface TelegramConfig {
  readonly botToken: string;
  readonly defaultChatId: string;
  readonly apiBaseUrl?: string;
  readonly timeoutMs?: number;
}

export interface SendTelegramMessageParams {
  readonly text: string;
  readonly chatId?: string;
  readonly parseMode?: TelegramParseMode;
  readonly disableWebPagePreview?: boolean;
}

export interface TelegramSendResult {
  readonly messageId: number;
  readonly chatId: string;
  readonly sentAtUnix: number;
}

export interface TelegramApiErrorShape {
  readonly code: TelegramErrorCode;
  readonly platform: 'telegram';
  readonly message: string;
  readonly raw?: unknown;
}
