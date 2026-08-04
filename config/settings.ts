/**
 * @fileoverview Loads SDK configuration from environment variables.
 *
 * Credentials are NEVER hardcoded here or in any other source file.
 * All values are read from `process.env` at runtime.
 *
 * Facebook required environment variables:
 *   FACEBOOK_APP_ID          - Facebook App ID
 *   FACEBOOK_APP_SECRET      - Facebook App Secret
 *   FACEBOOK_REDIRECT_URI    - OAuth callback URI
 *
 * Facebook optional environment variables:
 *   FACEBOOK_API_VERSION     - Graph API version (default: "v19.0")
 *   FACEBOOK_DEFAULT_SCOPES  - Comma-separated scopes (default: see below)
 *   FACEBOOK_TIMEOUT_MS      - Request timeout in ms (default: 10000)
 *
 * Instagram required environment variables:
 *   INSTAGRAM_APP_ID         - Facebook App ID (Instagram uses the same OAuth app)
 *   INSTAGRAM_APP_SECRET     - Facebook App Secret
 *   INSTAGRAM_REDIRECT_URI   - OAuth callback URI
 *
 * Instagram optional environment variables:
 *   INSTAGRAM_API_VERSION    - Graph API version (default: "v19.0")
 *   INSTAGRAM_DEFAULT_SCOPES - Comma-separated scopes (default: see below)
 *   INSTAGRAM_TIMEOUT_MS     - Request timeout in ms (default: 10000)
 *
 * Gemini required environment variables:
 *   GEMINI_API_KEY           - Google Gemini API key
 *
 * Gemini optional environment variables:
 *   GEMINI_MODEL             - Model name (default: "gemini-2.5-flash-lite")
 *   GEMINI_TEMPERATURE       - Sampling temperature 0.0–2.0 (default: model default)
 *   GEMINI_MAX_OUTPUT_TOKENS - Max output tokens (default: model default)
 *
 * Google Auth required environment variables:
 *   GOOGLE_CLIENT_ID         - Google Cloud OAuth 2.0 Client ID
 *   GOOGLE_CLIENT_SECRET     - Google Cloud OAuth 2.0 Client Secret
 *   GOOGLE_REDIRECT_URI      - OAuth callback URI
 *
 * Google Auth optional environment variables:
 *   GOOGLE_SCOPES            - Comma-separated OAuth scopes (default: see below)
 */

import { FacebookConfig } from '../src/types/facebook';
import { InstagramConfig } from '../src/types/instagram';
import { GeminiConfig } from '../src/types/gemini';
import { LinkedInConfig } from '../src/types/linkedin';
import { GoogleOAuthConfig } from '../src/types/google-auth';

/** Default Graph API version used when FACEBOOK_API_VERSION is not set. */
const DEFAULT_API_VERSION = 'v19.0';

/** Default OAuth scopes used when FACEBOOK_DEFAULT_SCOPES is not set. */
const DEFAULT_SCOPES = ['pages_manage_posts', 'pages_read_engagement'];

/** Default Instagram OAuth scopes used when INSTAGRAM_DEFAULT_SCOPES is not set. */
const DEFAULT_INSTAGRAM_SCOPES = [
  'instagram_basic',
  'instagram_content_publish',
  'instagram_manage_insights',
  'pages_show_list',
  'pages_read_engagement',
];

/** Default LinkedIn OAuth scopes used when LINKEDIN_DEFAULT_SCOPES is not set. */
const DEFAULT_LINKEDIN_SCOPES = ['openid', 'profile', 'w_member_social'];

/** Default Google OAuth scopes used when GOOGLE_SCOPES is not set. */
const DEFAULT_GOOGLE_SCOPES = ['openid', 'email', 'profile'];

/** Default HTTP timeout in milliseconds. */
const DEFAULT_TIMEOUT_MS = 10_000;

/**
 * Reads a required environment variable.
 * Throws a clear descriptive error if the variable is missing or empty.
 *
 * @param name - The name of the environment variable.
 * @returns The non-empty string value of the variable.
 * @throws {Error} When the variable is absent or blank.
 */
function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value || value.trim() === '') {
    throw new Error(
      `Missing required environment variable: ${name}. ` +
        'Set it before initialising the Facebook SDK.'
    );
  }
  return value.trim();
}

/**
 * Reads an optional environment variable and returns the fallback when absent.
 *
 * @param name     - The name of the environment variable.
 * @param fallback - Value to use when the variable is absent or blank.
 * @returns The environment variable value or the fallback.
 */
function optionalEnv(name: string, fallback: string): string {
  const value = process.env[name];
  return value && value.trim() !== '' ? value.trim() : fallback;
}

/**
 * Builds and returns a `FacebookConfig` object sourced entirely from
 * environment variables.  No credential is hardcoded in this file.
 *
 * @returns A fully populated `FacebookConfig`.
 * @throws {Error} If any required environment variable is missing.
 */
export function loadFacebookConfig(): FacebookConfig {
  const appId = requireEnv('FACEBOOK_APP_ID');
  const appSecret = requireEnv('FACEBOOK_APP_SECRET');
  const redirectUri = requireEnv('FACEBOOK_REDIRECT_URI');

  const apiVersion = optionalEnv('FACEBOOK_API_VERSION', DEFAULT_API_VERSION);

  const rawScopes = optionalEnv('FACEBOOK_DEFAULT_SCOPES', '');
  const defaultScopes =
    rawScopes !== ''
      ? rawScopes.split(',').map((scope) => scope.trim()).filter(Boolean)
      : DEFAULT_SCOPES;

  const rawTimeout = optionalEnv('FACEBOOK_TIMEOUT_MS', String(DEFAULT_TIMEOUT_MS));
  const timeout = Number(rawTimeout);
  const resolvedTimeout = Number.isFinite(timeout) && timeout > 0
    ? timeout
    : DEFAULT_TIMEOUT_MS;

  return {
    appId,
    appSecret,
    redirectUri,
    apiVersion,
    defaultScopes,
    timeout: resolvedTimeout,
  };
}

/**
 * Builds and returns an `InstagramConfig` object sourced entirely from
 * environment variables.  No credential is hardcoded in this file.
 *
 * @returns A fully populated `InstagramConfig`.
 * @throws {Error} If any required environment variable is missing.
 */
export function loadInstagramConfig(): InstagramConfig {
  const appId = requireEnv('INSTAGRAM_APP_ID');
  const appSecret = requireEnv('INSTAGRAM_APP_SECRET');
  const redirectUri = requireEnv('INSTAGRAM_REDIRECT_URI');

  const apiVersion = optionalEnv('INSTAGRAM_API_VERSION', DEFAULT_API_VERSION);

  const rawScopes = optionalEnv('INSTAGRAM_DEFAULT_SCOPES', '');
  const defaultScopes =
    rawScopes !== ''
      ? rawScopes.split(',').map((scope) => scope.trim()).filter(Boolean)
      : DEFAULT_INSTAGRAM_SCOPES;

  const rawTimeout = optionalEnv('INSTAGRAM_TIMEOUT_MS', String(DEFAULT_TIMEOUT_MS));
  const timeout = Number(rawTimeout);
  const resolvedTimeout = Number.isFinite(timeout) && timeout > 0
    ? timeout
    : DEFAULT_TIMEOUT_MS;

  return {
    appId,
    appSecret,
    redirectUri,
    apiVersion,
    defaultScopes,
    timeout: resolvedTimeout,
  };
}

/** Default Gemini model used when GEMINI_MODEL is not set. */
const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash-lite';

/**
 * Builds and returns a `GeminiConfig` object sourced entirely from
 * environment variables.  No credential is hardcoded in this file.
 *
 * Required env vars:
 *   GEMINI_API_KEY           - Google Gemini API key
 *
 * Optional env vars:
 *   GEMINI_MODEL             - Model name (default: "gemini-2.5-flash-lite")
 *   GEMINI_TEMPERATURE       - Sampling temperature 0.0–2.0
 *   GEMINI_MAX_OUTPUT_TOKENS - Maximum number of output tokens
 *
 * @returns A fully populated `GeminiConfig`.
 * @throws {Error} If GEMINI_API_KEY is missing or empty.
 */
export function loadGeminiConfig(): GeminiConfig {
  const apiKey = requireEnv('GEMINI_API_KEY');

  const rawModel = optionalEnv('GEMINI_MODEL', DEFAULT_GEMINI_MODEL);
  const model = rawModel !== '' ? rawModel : DEFAULT_GEMINI_MODEL;

  const rawTemperature = process.env['GEMINI_TEMPERATURE'];
  const temperature =
    rawTemperature !== undefined && rawTemperature.trim() !== ''
      ? Number(rawTemperature.trim())
      : undefined;

  const rawMaxOutputTokens = process.env['GEMINI_MAX_OUTPUT_TOKENS'];
  const maxOutputTokens =
    rawMaxOutputTokens !== undefined && rawMaxOutputTokens.trim() !== ''
      ? Number(rawMaxOutputTokens.trim())
      : undefined;

  return {
    apiKey,
    model,
    temperature,
    maxOutputTokens,
  };
}

/**
 * Builds and returns a `LinkedInConfig` object sourced entirely from
 * environment variables. No credential is hardcoded.
 */
export function loadLinkedInConfig(): LinkedInConfig {
  const clientId = requireEnv('LINKEDIN_CLIENT_ID');
  const clientSecret = requireEnv('LINKEDIN_CLIENT_SECRET');
  const redirectUri = requireEnv('LINKEDIN_REDIRECT_URI');

  const rawScopes = optionalEnv('LINKEDIN_DEFAULT_SCOPES', '');
  const defaultScopes =
    rawScopes !== ''
      ? rawScopes.split(',').map((scope) => scope.trim()).filter(Boolean)
      : DEFAULT_LINKEDIN_SCOPES;

  const rawTimeout = optionalEnv('LINKEDIN_TIMEOUT_MS', String(DEFAULT_TIMEOUT_MS));
  const timeout = Number(rawTimeout);
  const resolvedTimeout = Number.isFinite(timeout) && timeout > 0
    ? timeout
    : DEFAULT_TIMEOUT_MS;

  const apiBaseUrl = optionalEnv('LINKEDIN_API_BASE_URL', 'https://api.linkedin.com/v2');

  return {
    clientId,
    clientSecret,
    redirectUri,
    defaultScopes,
    timeout: resolvedTimeout,
    apiBaseUrl,
  };
}

/**
 * Builds and returns a `GoogleOAuthConfig` object sourced entirely from
 * environment variables.  No credential is hardcoded in this file.
 *
 * @returns A fully populated `GoogleOAuthConfig`.
 * @throws {Error} If any required environment variable is missing.
 */
export function loadGoogleAuthConfig(): GoogleOAuthConfig {
  const clientId = requireEnv('GOOGLE_CLIENT_ID');
  const clientSecret = requireEnv('GOOGLE_CLIENT_SECRET');
  const redirectUri = requireEnv('GOOGLE_REDIRECT_URI');

  const rawScopes = optionalEnv('GOOGLE_SCOPES', '');
  const scopes =
    rawScopes !== ''
      ? rawScopes.split(',').map((scope) => scope.trim()).filter(Boolean)
      : DEFAULT_GOOGLE_SCOPES;

  return {
    clientId,
    clientSecret,
    redirectUri,
    scopes,
  };
}
