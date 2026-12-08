/**
 * @fileoverview TelegramService – Telegram Bot API implementation (`hl-sdk-ts`, <= 100 lines).
 */

import { TelegramError } from '../errors/TelegramError';
import {
  TELEGRAM_CONSTANTS,
  buildSendMessageUrl,
  mapHttpStatusToTelegramError,
  validateSendParams
} from '../helpers/TelegramHelper';
import type {
  SendTelegramMessageParams,
  TelegramConfig,
  TelegramSendResult
} from '../types/telegram.types';

interface RawTelegramSendResponse {
  readonly ok: boolean;
  readonly result?: {
    readonly message_id: number;
    readonly date: number;
    readonly chat: { readonly id: number | string };
  };
}

/**
 * Sends a formatted HTML or MarkdownV2 message via the Telegram Bot API.
 *
 * @param config - Bot token and default chat configuration.
 * @param params - Message text, optional chatId override, and parseMode.
 * @returns Normalized `{ messageId, chatId, sentAtUnix }`.
 */
export async function sendMessage(
  config: TelegramConfig,
  params: SendTelegramMessageParams
): Promise<TelegramSendResult> {
  const { chatId, text } = validateSendParams(config, params);
  const url = buildSendMessageUrl(config);
  const controller = new AbortController();
  const timeoutId = setTimeout(
    () => controller.abort(),
    config.timeoutMs ?? TELEGRAM_CONSTANTS.DEFAULT_TIMEOUT_MS
  );

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        parse_mode: params.parseMode ?? 'HTML',
        disable_web_page_preview: params.disableWebPagePreview ?? false
      }),
      signal: controller.signal
    });

    if (!response.ok) {
      const errBody = await response.text();
      throw mapHttpStatusToTelegramError(response.status, errBody);
    }

    const data = (await response.json()) as RawTelegramSendResponse;
    if (!data.ok || !data.result) {
      throw TelegramError.apiError(data);
    }

    return {
      messageId: data.result.message_id,
      chatId: String(data.result.chat.id),
      sentAtUnix: data.result.date
    };
  } catch (error) {
    if (error instanceof TelegramError) throw error;
    throw TelegramError.networkError(error);
  } finally {
    clearTimeout(timeoutId);
  }
}
