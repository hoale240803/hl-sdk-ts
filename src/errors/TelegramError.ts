/**
 * @fileoverview TelegramError – standardized error class for `@hl/telegram-sdk` (<= 100 lines).
 */

import type { TelegramApiErrorShape, TelegramErrorCode } from '../types/telegram.types';

export class TelegramError extends Error implements TelegramApiErrorShape {
  public readonly code: TelegramErrorCode;
  public readonly platform: 'telegram' = 'telegram';
  public readonly raw?: unknown;

  public constructor(code: TelegramErrorCode, message: string, raw?: unknown) {
    super(message);
    this.name = 'TelegramError';
    this.code = code;
    this.raw = raw;
    Object.setPrototypeOf(this, new.target.prototype);
  }

  public static missingParam(paramName: string): TelegramError {
    return new TelegramError('MISSING_PARAM', `Required parameter is missing: "${paramName}".`);
  }

  public static messageTooLong(length: number): TelegramError {
    return new TelegramError('MESSAGE_TOO_LONG', `Telegram text length ${length} exceeds 4096 chars.`);
  }

  public static invalidToken(raw?: unknown): TelegramError {
    return new TelegramError('INVALID_TOKEN', 'Telegram bot token is invalid or unauthorized.', raw);
  }

  public static chatNotFound(raw?: unknown): TelegramError {
    return new TelegramError('CHAT_NOT_FOUND', 'Target Telegram chat_id not found or bot blocked.', raw);
  }

  public static rateLimited(raw?: unknown): TelegramError {
    return new TelegramError('RATE_LIMITED', 'Telegram API rate limit exceeded (HTTP 429).', raw);
  }

  public static networkError(raw?: unknown): TelegramError {
    return new TelegramError('NETWORK_ERROR', 'Telegram network connectivity failure.', raw);
  }

  public static apiError(raw?: unknown): TelegramError {
    return new TelegramError('API_ERROR', 'Unexpected Telegram Bot API server error.', raw);
  }
}
