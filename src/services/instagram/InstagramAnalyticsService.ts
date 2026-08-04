/**
 * @fileoverview InstagramAnalyticsService – business logic for the analytics module.
 *
 * Functions:
 *   - `getPostInsights` : Retrieves engagement metrics for an Instagram Business post.
 *
 * Pure utilities are delegated to `InstagramAnalyticsHelper.ts`.
 * Error mapping is delegated to `InstagramErrorHelper.ts`.
 * No credentials are hardcoded — they are passed in via `InstagramConfig`.
 *
 * @see specs/instagram-sdk-spec.md §2.4 Analytics Module
 */

import axios from 'axios';

import {
  InstagramConfig,
  GetPostInsightsParams,
  GetPostInsightsResult,
} from '../../types/instagram';
import {
  buildGetPostInsightsUrl,
  extractInvalidMetricName,
  GraphInsightsResponse,
  mapInsightsResponse,
  resolveInsightMetrics,
  mapApiErrorToInstagramError,
  validateRequiredString,
} from '../../helpers/instagram';
import { InstagramError } from '../../errors/instagram';

/**
 * Retrieves engagement metrics for an Instagram Business post.
 *
 * Returns normalized impressions (as `views`), reach, likes, comments, shares,
 * and saves. Analytics data may be delayed by up to 48 hours per Meta's platform.
 * Only Business or Creator Accounts support Insights — Personal accounts map to
 * `PERMISSION_DENIED`.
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
 *  - Personal account / missing insights scope → throws `PERMISSION_DENIED`
 *  - HTTP 401                           → throws `INVALID_TOKEN`
 *  - HTTP 403 / Graph code 200          → throws `PERMISSION_DENIED`
 *  - HTTP 404                           → throws `NOT_FOUND`
 *  - HTTP 429                           → throws `RATE_LIMITED`
 *  - HTTP 5xx                           → throws `API_ERROR`
 *  - Network failure                    → throws `NETWORK_ERROR`
 *
 * @param config - SDK configuration loaded from `config/settings.ts`.
 * @param params - Query parameters: `postId`, `accessToken`, and optional `metrics`.
 * @returns `{ views, reach, likes, comments, shares, saved }` — normalized metrics.
 * @throws {InstagramError} On validation failure or API/network errors.
 *
 * @example
 * const insights = await getPostInsights(config, {
 *   postId: '17895695668004550',
 *   accessToken: pageAccessToken,
 * });
 * console.log(insights.views);  // total impressions
 * console.log(insights.reach);  // unique reach
 */
export async function getPostInsights(
  config: InstagramConfig,
  params: GetPostInsightsParams
): Promise<GetPostInsightsResult> {
  // Step 1: Validate required parameters before any network call.
  validateRequiredString(params.postId, 'postId');
  validateRequiredString(params.accessToken, 'accessToken');

  const postId = params.postId.trim();
  const accessToken = params.accessToken.trim();

  // Step 2: Resolve metrics — empty/omitted → full default set per spec.
  const resolvedMetrics = resolveInsightMetrics(params.metrics);

  // Step 3: Build the insights endpoint URL.
  const insightsUrl = buildGetPostInsightsUrl(postId, config.apiVersion);

  // Step 4: GET insights from the Graph API.
  try {
    const response = await axios.get<GraphInsightsResponse>(insightsUrl, {
      params: {
        access_token: accessToken,
        metric: resolvedMetrics.join(','),
      },
      timeout: config.timeout,
    });

    // Step 5: Normalize the raw Graph API response to the SDK return shape.
    return mapInsightsResponse(response.data);
  } catch (error) {
    // Invalid metric names are rejected by the API — map to INVALID_PARAM
    // with the offending metric name (spec §2.4 Behavior Rules).
    // Checked before the general mapper so OAuthException metric errors
    // do not incorrectly become INVALID_TOKEN.
    const invalidMetricName = extractInvalidMetricName(error);
    if (invalidMetricName !== null) {
      throw InstagramError.invalidParam(
        `Invalid metric name: "${invalidMetricName}"`,
        (error as { response?: { data?: unknown } }).response?.data
      );
    }

    throw mapApiErrorToInstagramError(error);
  }
}
