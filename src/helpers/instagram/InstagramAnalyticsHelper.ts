/**
 * @fileoverview InstagramAnalyticsHelper – pure utility functions for the analytics module.
 *
 * All functions are stateless and free of side effects.
 * They perform no network requests and hold no mutable state.
 * Business logic lives in `InstagramAnalyticsService.ts`.
 *
 * @see specs/instagram-sdk-spec.md §2.4 Analytics Module
 */

import { GetPostInsightsResult } from '../../types/instagram';

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

/** Base domain for the Facebook Graph API (Instagram Insights). */
const GRAPH_API_BASE = 'https://graph.facebook.com';

/**
 * Default metric set used when the caller omits `metrics` or passes an empty array.
 * Per spec §2.4 `instagram.analytics.getPostInsights`.
 */
export const DEFAULT_POST_INSIGHT_METRICS: readonly string[] = [
  'impressions',
  'reach',
  'likes',
  'comments',
  'shares',
  'saved',
];

// ---------------------------------------------------------------------------
// Internal response shapes (Graph API)
// ---------------------------------------------------------------------------

/**
 * A single insight metric entry returned by `GET /{postId}/insights`.
 * Instagram media insights typically return a scalar number in `values[0].value`.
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
 * Assembles the Graph API endpoint URL for retrieving Instagram post insights.
 *
 * Endpoint: `GET /{postId}/insights`
 *
 * @param postId     - Instagram Media ID.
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
 * - When `values[0].value` is an object, the sum of numeric properties is returned.
 * - When the entry is missing or empty, `0` is returned.
 *
 * @param metric - A single insight metric from the Graph API response, or undefined.
 * @returns The extracted numeric value (defaults to 0).
 */
export function extractMetricNumericValue(
  metric: GraphInsightMetric | undefined
): number {
  if (metric === undefined) {
    return 0;
  }

  const rawValue = metric.values?.[0]?.value;
  if (rawValue === undefined || rawValue === null) {
    return 0;
  }

  if (typeof rawValue === 'number') {
    return rawValue;
  }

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
 * Normalizes a raw Graph API insights response into the SDK return shape.
 *
 * Field mapping:
 *  - `views`    ← `impressions`
 *  - `reach`    ← `reach`
 *  - `likes`    ← `likes`
 *  - `comments` ← `comments`
 *  - `shares`   ← `shares`
 *  - `saved`    ← `saved`
 *
 * Missing metrics default to `0`.
 *
 * @param response - Raw `GET /{postId}/insights` response body.
 * @returns Normalized `{ views, reach, likes, comments, shares, saved }` result.
 */
export function mapInsightsResponse(
  response: GraphInsightsResponse
): GetPostInsightsResult {
  const metricsByName = new Map<string, GraphInsightMetric>();
  const entries = response.data ?? [];

  for (const entry of entries) {
    metricsByName.set(entry.name, entry);
  }

  return {
    views: extractMetricNumericValue(metricsByName.get('impressions')),
    reach: extractMetricNumericValue(metricsByName.get('reach')),
    likes: extractMetricNumericValue(metricsByName.get('likes')),
    comments: extractMetricNumericValue(metricsByName.get('comments')),
    shares: extractMetricNumericValue(metricsByName.get('shares')),
    saved: extractMetricNumericValue(metricsByName.get('saved')),
  };
}

// ---------------------------------------------------------------------------
// Error helpers
// ---------------------------------------------------------------------------

/**
 * Attempts to extract an invalid metric name from a Graph API error response.
 *
 * Instagram/Facebook rejects unknown metric names with messages such as:
 *   `(#100) foo_bar is not a valid insights metric`
 *   `(#100) The value must be a valid insights metric`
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

  const originalMessage = graphError.message;
  const metricNameMatch = originalMessage.match(
    /\b([a-z][a-z0-9]*(?:_[a-z0-9]+)+)\b/i
  );

  if (metricNameMatch) {
    return metricNameMatch[1];
  }

  // Also match simple non-snake_case metric tokens (e.g. "foobar").
  const simpleMetricMatch = originalMessage.match(
    /\b([a-z][a-z0-9]*)\b is not a valid/i
  );
  if (simpleMetricMatch) {
    return simpleMetricMatch[1];
  }

  return 'unknown';
}
