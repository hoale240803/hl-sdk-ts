/**
 * @fileoverview FacebookAnalyticsHelper – pure utility functions for the analytics module.
 *
 * All functions are stateless and free of side effects.
 * They perform no network requests and hold no mutable state.
 * Business logic lives in `FacebookAnalyticsService.ts`.
 *
 * @see specs/facebook-sdk-spec.md §2.4 Analytics Module
 */

import { GetPostInsightsResult } from '../types/facebook.types';

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

/** Base domain for the Facebook Graph API. */
const GRAPH_API_BASE = 'https://graph.facebook.com';

/**
 * Default metric set used when the caller omits `metrics` or passes an empty array.
 * Per spec §2.4 `facebook.analytics.getPostInsights`.
 */
export const DEFAULT_POST_INSIGHT_METRICS: readonly string[] = [
  'post_impressions',
  'post_engaged_users',
  'post_reactions_by_type_total',
  'post_clicks',
];

// ---------------------------------------------------------------------------
// Internal response shapes (Graph API)
// ---------------------------------------------------------------------------

/**
 * A single insight metric entry returned by `GET /{postId}/insights`.
 * The `values[0].value` field may be a number or a keyed object
 * (e.g. reaction counts broken down by type).
 */
export interface GraphInsightMetric {
  name: string;
  period?: string;
  values: Array<{ value: number | Record<string, number> }>;
  title?: string;
  description?: string;
  id?: string;
}

/**
 * Raw response body from `GET /{postId}/insights`.
 */
export interface GraphInsightsResponse {
  data: GraphInsightMetric[];
}

// ---------------------------------------------------------------------------
// URL builders
// ---------------------------------------------------------------------------

/**
 * Assembles the Graph API endpoint URL for retrieving post insights.
 *
 * @param postId     - Facebook post ID.
 * @param apiVersion - Graph API version string, e.g. `"v19.0"`.
 * @returns Fully-formed endpoint URL for `GET /{postId}/insights`.
 */
export function buildGetPostInsightsUrl(postId: string, apiVersion: string): string {
  return `${GRAPH_API_BASE}/${apiVersion}/${postId}/insights`;
}

// ---------------------------------------------------------------------------
// Metrics resolution
// ---------------------------------------------------------------------------

/**
 * Resolves the list of metrics to request from the Graph API.
 *
 * Per spec: if `metrics` is omitted or empty, the SDK uses the full default
 * metric set. Otherwise the caller-supplied list is used as-is.
 *
 * @param metrics - Optional caller-supplied metric names.
 * @returns The metric list that should be sent in the API request.
 */
export function resolveInsightMetrics(metrics: string[] | undefined): string[] {
  const isMissingOrEmpty = metrics === undefined || metrics.length === 0;
  if (isMissingOrEmpty) {
    return [...DEFAULT_POST_INSIGHT_METRICS];
  }

  return metrics;
}

// ---------------------------------------------------------------------------
// Response mapping
// ---------------------------------------------------------------------------

/**
 * Extracts a numeric value from a single Graph API insight metric entry.
 *
 * - When `values[0].value` is a number, that number is returned.
 * - When `values[0].value` is an object (e.g. reactions by type), the sum
 *   of all numeric property values is returned.
 * - When the entry is missing or empty, `0` is returned.
 *
 * @param metric - A single insight metric from the Graph API response, or undefined.
 * @returns The extracted numeric value (never negative; defaults to 0).
 */
export function extractMetricNumericValue(metric: GraphInsightMetric | undefined): number {
  if (metric === undefined) {
    return 0;
  }

  const rawValue = metric.values?.[0]?.value;
  if (rawValue === undefined || rawValue === null) {
    return 0;
  }

  // Simple scalar metric (e.g. post_impressions → 1523).
  if (typeof rawValue === 'number') {
    return rawValue;
  }

  // Object metric (e.g. post_reactions_by_type_total → { like: 10, love: 2 }).
  // Sum all numeric property values to produce a single total.
  let total = 0;
  for (const key of Object.keys(rawValue)) {
    const entryValue = rawValue[key];
    if (typeof entryValue === 'number') {
      total += entryValue;
    }
  }
  return total;
}

/**
 * Reads a named action-type count from an object-valued insight metric.
 *
 * Used for metrics such as `post_activity_by_action_type`, whose value is
 * shaped like `{ comment: 5, share: 2, like: 10 }`.
 *
 * @param metric     - A single insight metric from the Graph API response, or undefined.
 * @param actionType - The action key to extract (e.g. `"comment"`, `"share"`).
 * @returns The count for that action type, or `0` when unavailable.
 */
export function extractActionTypeCount(
  metric: GraphInsightMetric | undefined,
  actionType: string
): number {
  if (metric === undefined) {
    return 0;
  }

  const rawValue = metric.values?.[0]?.value;
  if (rawValue === undefined || rawValue === null || typeof rawValue === 'number') {
    return 0;
  }

  const actionCount = rawValue[actionType];
  return typeof actionCount === 'number' ? actionCount : 0;
}

/**
 * Normalizes a raw Graph API insights response into the SDK return shape.
 *
 * Field mapping:
 *  - `views`    ← `post_impressions`
 *  - `likes`    ← sum of `post_reactions_by_type_total`
 *  - `comments` ← `post_activity_by_action_type.comment` (0 when absent)
 *  - `shares`   ← `post_activity_by_action_type.share` (0 when absent)
 *  - `reach`    ← `post_impressions_unique` (0 when absent)
 *
 * Metrics that were requested but do not map to a return field
 * (e.g. `post_engaged_users`, `post_clicks`) are ignored for the result.
 *
 * @param response - Raw `GET /{postId}/insights` response body.
 * @returns Normalized `{ views, likes, comments, shares, reach }` result.
 */
export function mapInsightsResponse(response: GraphInsightsResponse): GetPostInsightsResult {
  const metricsByName = new Map<string, GraphInsightMetric>();
  const entries = response.data ?? [];

  for (const entry of entries) {
    metricsByName.set(entry.name, entry);
  }

  const views = extractMetricNumericValue(metricsByName.get('post_impressions'));
  const likes = extractMetricNumericValue(metricsByName.get('post_reactions_by_type_total'));
  const reach = extractMetricNumericValue(metricsByName.get('post_impressions_unique'));

  const activityMetric = metricsByName.get('post_activity_by_action_type');
  const comments = extractActionTypeCount(activityMetric, 'comment');
  const shares = extractActionTypeCount(activityMetric, 'share');

  return { views, likes, comments, shares, reach };
}

// ---------------------------------------------------------------------------
// Error helpers
// ---------------------------------------------------------------------------

/**
 * Attempts to extract an invalid metric name from a Graph API error response.
 *
 * Facebook rejects unknown metric names with messages such as:
 *   `(#100) foo_bar is not a valid insights metric`
 *   `(#100) The value must be a valid insights metric`
 *
 * When a recognizable metric name can be pulled from the message it is returned;
 * otherwise `null` is returned so the caller can fall through to the general mapper.
 *
 * @param error - The raw error thrown by Axios.
 * @returns The offending metric name, or `null` when the error is unrelated.
 */
export function extractInvalidMetricName(error: unknown): string | null {
  const axiosError = error as {
    response?: {
      status?: number;
      data?: {
        error?: {
          code?: number;
          message?: string;
        };
      };
    };
  };

  const graphError = axiosError.response?.data?.error;
  if (!graphError?.message) {
    return null;
  }

  const message = graphError.message.toLowerCase();
  const mentionsInvalidMetric =
    message.includes('valid insights metric') ||
    message.includes('valid metric') ||
    message.includes('is not a valid insights metric') ||
    (message.includes('metric') && message.includes('invalid'));

  if (!mentionsInvalidMetric) {
    return null;
  }

  // Try to pull a metric-like token (snake_case identifier) from the original message.
  const originalMessage = graphError.message;
  const metricNameMatch = originalMessage.match(
    /\b([a-z][a-z0-9]*(?:_[a-z0-9]+)+)\b/i
  );

  if (metricNameMatch) {
    return metricNameMatch[1];
  }

  // Fallback: signal that a metric was invalid without a specific name.
  return 'unknown';
}
