/**
 * @fileoverview Error mapping utilities for LinkedIn services.
 */

import { LinkedInError } from '../../errors/linkedin';

interface GraphApiErrorBody {
  error?: string;
  error_description?: string;
  message?: string;
}

/**
 * Maps Axios or network errors into standard LinkedIn SDK errors.
 */
export function mapApiErrorToLinkedInError(error: unknown): LinkedInError {
  const axiosError = error as {
    response?: { status: number; data: GraphApiErrorBody };
    request?: unknown;
    message?: string;
  };

  if (!axiosError.response && axiosError.request !== undefined) {
    return LinkedInError.networkError(error);
  }

  const response = axiosError.response;
  if (!response) {
    return LinkedInError.networkError(error);
  }

  const status = response.status;
  const data = response.data;
  const errorCode = data?.error;
  const errorDescription = data?.error_description ?? data?.message ?? '';

  if (status === 400 && (errorCode === 'invalid_grant' || /invalid|used/i.test(errorDescription))) {
    return LinkedInError.invalidAuthCode(response.data);
  }

  if (status === 401) {
    return LinkedInError.invalidToken(response.data);
  }

  if (status === 403 || errorCode === 'access_denied') {
    return LinkedInError.permissionDenied(response.data);
  }

  if (status === 404) {
    return LinkedInError.notFound(response.data);
  }

  if (status === 429) {
    return LinkedInError.rateLimited(response.data);
  }

  if (status >= 500 && status < 600) {
    return LinkedInError.apiError(response.data);
  }

  return LinkedInError.apiError(response.data);
}
