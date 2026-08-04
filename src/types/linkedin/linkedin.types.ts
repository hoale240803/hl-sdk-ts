/**
 * @fileoverview Type definitions for the LinkedIn SDK.
 */

/**
 * SDK initialisation configuration.
 */
export interface LinkedInConfig {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  defaultScopes: string[];
  timeout: number;
  apiBaseUrl: string;
}

/**
 * Result returned by `getOAuthUrl`.
 */
export interface OAuthUrlResult {
  url: string;
  state: string;
}

/**
 * Parameters accepted by `getOAuthUrl`.
 */
export interface GetOAuthUrlParams {
  clientId?: string;
  redirectUri?: string;
  scopes?: string[];
  state?: string;
}

/**
 * Result returned by `exchangeToken`.
 */
export interface ExchangeTokenResult {
  accessToken: string;
  expiresIn: number;
}

/**
 * Result returned by `getProfile`.
 */
export interface GetProfileResult {
  memberId: string;
  firstName: string;
  lastName: string;
  profilePictureUrl: string;
}

/**
 * All standardized LinkedIn error codes used by the SDK.
 */
export type LinkedInErrorCode =
  | 'MISSING_PARAM'
  | 'INVALID_PARAM'
  | 'INVALID_AUTH_CODE'
  | 'INVALID_TOKEN'
  | 'PERMISSION_DENIED'
  | 'NOT_FOUND'
  | 'RATE_LIMITED'
  | 'API_ERROR'
  | 'NETWORK_ERROR';

/**
 * Normalized error shape returned by LinkedIn SDK calls.
 */
export interface LinkedInApiErrorShape {
  code: LinkedInErrorCode;
  message: string;
  platform: 'linkedin';
  raw?: unknown;
}
