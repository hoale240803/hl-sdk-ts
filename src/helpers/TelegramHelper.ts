/**
 * @fileoverview TelegramHelper – pure stateless utilities for the Telegram SDK (<= 100 lines).
 */

import { TelegramError } from '../errors/TelegramError';
import type { SendTelegramMessageParams, TelegramConfig } from '../types/telegram.types';

export const TELEGRAM_CONSTANTS = {
  DEFAULT_API_BASE: 'https://api.telegram.org',
  DEFAULT_TIMEOUT_MS: 10000,
  MAX_MESSAGE_LENGTH: 4096
} as const;

/**
 * Validates Telegram config and message parameters before making an HTTP call.
 */
export function validateSendParams(
  config: TelegramConfig,
  params: SendTelegramMessageParams
): { botToken: string; chatId: string; text: string } {
  const botToken = config.botToken?.trim() ?? '';
  if (!botToken) throw TelegramError.missingParam('botToken');

  const chatId = (params.chatId ?? config.defaultChatId)?.trim() ?? '';
  if (!chatId) throw TelegramError.missingParam('chatId');

  const text = params.text?.trim() ?? '';
  if (!text) throw TelegramError.missingParam('text');
  if (text.length > TELEGRAM_CONSTANTS.MAX_MESSAGE_LENGTH) {
    throw TelegramError.messageTooLong(text.length);
  }

  return { botToken, chatId, text };
}

/**
 * Builds the Telegram Bot API `sendMessage` endpoint URL.
 */
export function buildSendMessageUrl(config: TelegramConfig): string {
  const base = (config.apiBaseUrl ?? TELEGRAM_CONSTANTS.DEFAULT_API_BASE).replace(/\/+$/, '');
  return `${base}/bot${config.botToken.trim()}/sendMessage`;
}

/**
 * Maps an HTTP status code or network failure to a standardized `TelegramError`.
 */
export function mapHttpStatusToTelegramError(status: number, rawBody?: unknown): TelegramError {
  if (status === 401) return TelegramError.invalidToken(rawBody);
  if (status === 400 || status === 403 || status === 404) return TelegramError.chatNotFound(rawBody);
  if (status === 429) return TelegramError.rateLimited(rawBody);
  return TelegramError.apiError(rawBody);
}
