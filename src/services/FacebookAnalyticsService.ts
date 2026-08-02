/**
 * @fileoverview FacebookAnalyticsService – business logic for the analytics module.
 *
 * Functions:
 *   - `getPostInsights` : Retrieves engagement metrics for a Facebook Page post.
 *
 * Pure utilities are delegated to `FacebookAnalyticsHelper.ts`.
 * Error mapping is delegated to `FacebookErrorHelper.ts`.
 * No credentials are hardcoded — they are passed in via `FacebookConfig`.
 *
 * @see specs/facebook-sdk-spec.md §2.4 Analytics Module
 */

import axios from 'axios';

import {
  FacebookConfig,
  GetPostInsightsParams,
  GetPostInsightsResult,
} from '../types/facebook.types';
import {
  buildGetPostInsightsUrl,
  extractInvalidMetricName,
  GraphInsightsResponse,
  mapInsightsResponse,
  resolveInsightMetrics,
} from '../helpers/FacebookAnalyticsHelper';
import { mapApiErrorToFacebookError } from '../helpers/FacebookErrorHelper';
import { FacebookError } from '../errors/FacebookError';

/**
 * Retrieves engagement metrics for a Facebook Page post.
 *
 * Returns normalized impressions, reactions, comments, shares, and reach.
 * Analytics data may be delayed by up to 48 hours per Facebook's platform.
 *
 * Flow:
 *  1. Validate required parameters (`postId`, `accessToken`).
 *  2. Resolve the metric list — use the full default set when empty/omitted.
 *  3. Build the `/{postId}/insights` URL.
 *  4. GET from the Graph API with the resolved metrics.
 *  5. Map the raw insights response to the normalized SDK shape.
 *
 * Error mapping:
 *  - Missing `postId` / `accessToken` → throws `MISSING_PARAM`
 *  - Invalid metric name (API rejection) → throws `INVALID_PARAM`
 *  - HTTP 401                           → throws `INVALID_TOKEN`
 *  - HTTP 403 / Graph code 200          → throws `PERMISSION_DENIED`
 *  - HTTP 404                           → throws `NOT_FOUND`
 *  - HTTP 429                           → throws `RATE_LIMITED`
 *  - HTTP 5xx                           → throws `API_ERROR`
 *  - Network failure                    → throws `NETWORK_ERROR`
 *
 * @param config - SDK configuration loaded from `config/settings.ts`.
 * @param params - Query parameters: `postId`, `accessToken`, and optional `metrics`.
 * @returns `{ views, likes, comments, shares, reach }` — normalized engagement metrics.
 * @throws {FacebookError} On validation failure or API/network errors.
 *
 * @example
 * const insights = await getPostInsights(config, {
 *   postId: '123456789_987654321',
 *   accessToken: 'EAABsb...',
 * });
 * console.log(insights.views);  // total impressions
 * console.log(insights.likes);  // total reactions
 */
export async function getPostInsights(
  config: FacebookConfig,
  params: GetPostInsightsParams
): Promise<GetPostInsightsResult> {
  // Step 1: Validate required parameters before any network call.
  const isPostIdMissing = params.postId.trim() === '';
  if (isPostIdMissing) {
    throw FacebookError.missingParam('postId');
  }

  const isAccessTokenMissing = params.accessToken.trim() === '';
  if (isAccessTokenMissing) {
    throw FacebookError.missingParam('accessToken');
  }

  // Step 2: Resolve metrics — empty/omitted → full default set per spec.
  const resolvedMetrics = resolveInsightMetrics(params.metrics);

  // Step 3: Build the insights endpoint URL.
  const insightsUrl = buildGetPostInsightsUrl(params.postId, config.apiVersion);

  // Step 4: GET insights from the Graph API.
  try {
    const response = await axios.get<GraphInsightsResponse>(insightsUrl, {
      params: {
        access_token: params.accessToken,
        metric: resolvedMetrics.join(','),
      },
      timeout: config.timeout,
    });

    // Step 5: Normalize the raw Graph API response to the SDK return shape.
    return mapInsightsResponse(response.data);
  } catch (error) {
    // Invalid metric names are rejected by the API — map to INVALID_PARAM
    // with the offending metric name (spec §2.4 Behavior Rules).
    // This must run before the general mapper because Facebook often returns
    // these as OAuthException, which would otherwise become INVALID_AUTH_CODE.
    const invalidMetricName = extractInvalidMetricName(error);
    if (invalidMetricName !== null) {
      throw FacebookError.invalidParam(
        `Invalid metric name: "${invalidMetricName}"`,
        (error as { response?: { data?: unknown } }).response?.data
      );
    }

    throw mapApiErrorToFacebookError(error);
  }
}
