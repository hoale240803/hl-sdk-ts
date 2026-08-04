/**
 * @fileoverview Unit tests for `updateCaption` (instagram.post module).
 *
 * Coverage:
 *  - Throws MISSING_PARAM when required params are empty
 *  - Throws MISSING_PARAM when caption is empty
 *  - Throws INVALID_PARAM when caption exceeds 2,200 characters
 *  - Maps permission errors → PERMISSION_DENIED
 *  - Maps HTTP 401 → INVALID_TOKEN
 *  - Maps network failure → NETWORK_ERROR
 *  - Returns { success: true } on success
 *  - POSTs to the correct /{postId} endpoint with caption
 */

import axios from 'axios';
import { updateCaption } from '@/services/instagram';
import { InstagramConfig } from '@/types/instagram';
import { InstagramError } from '@/errors/instagram';
import { MAX_CAPTION_LENGTH } from '@/helpers/instagram';

// ---------------------------------------------------------------------------
// Mock axios globally for this test suite
// ---------------------------------------------------------------------------

jest.mock('axios');
const mockedAxios = axios as jest.Mocked<typeof axios>;

// ---------------------------------------------------------------------------
// Test fixture
// ---------------------------------------------------------------------------

/** Minimal valid config used across all tests. */
const BASE_CONFIG: InstagramConfig = {
  appId: 'test-app-id',
  appSecret: 'test-app-secret',
  redirectUri: 'https://example.com/callback',
  apiVersion: 'v19.0',
  defaultScopes: [
    'instagram_basic',
    'instagram_content_publish',
    'instagram_manage_insights',
    'pages_show_list',
    'pages_read_engagement',
  ],
  timeout: 10_000,
};

/** Valid call parameters used across success / error-mapping tests. */
const VALID_PARAMS = {
  postId: '17895695668004550',
  accessToken: 'page-access-token',
  caption: 'Updated caption #instagram',
};

// ---------------------------------------------------------------------------
// Helpers to configure axios mocks
// ---------------------------------------------------------------------------

/**
 * Configures `mockedAxios.post` to return a successful caption update.
 */
function mockSuccessfulUpdate(): void {
  mockedAxios.post.mockResolvedValueOnce({
    data: { success: true },
  });
}

/**
 * Configures `mockedAxios.post` to reject with a permission error.
 */
function mockPermissionDeniedError(): void {
  const axiosError = {
    response: {
      status: 403,
      data: {
        error: {
          code: 200,
          message: '(#200) Permissions error',
        },
      },
    },
    request: {},
    message: 'Request failed with status code 403',
  };
  mockedAxios.post.mockRejectedValueOnce(axiosError);
}

/**
 * Configures `mockedAxios.post` to reject with an HTTP 401 Unauthorized error.
 */
function mockUnauthorizedError(): void {
  const axiosError = {
    response: {
      status: 401,
      data: { error: { code: 190, message: 'Invalid OAuth access token.' } },
    },
    request: {},
    message: 'Request failed with status code 401',
  };
  mockedAxios.post.mockRejectedValueOnce(axiosError);
}

/**
 * Configures `mockedAxios.post` to reject with a network error (no response).
 */
function mockNetworkError(): void {
  const axiosError = {
    request: {},
    response: undefined,
    message: 'Network Error',
  };
  mockedAxios.post.mockRejectedValueOnce(axiosError);
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('updateCaption', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  // -------------------------------------------------------------------------
  // Validation (spec §2.3)
  // -------------------------------------------------------------------------

  it('throws MISSING_PARAM when postId is empty', async () => {
    await expect(
      updateCaption(BASE_CONFIG, { ...VALID_PARAMS, postId: '' })
    ).rejects.toMatchObject({ code: 'MISSING_PARAM' });

    expect(mockedAxios.post).not.toHaveBeenCalled();
  });

  it('throws MISSING_PARAM when accessToken is empty', async () => {
    await expect(
      updateCaption(BASE_CONFIG, { ...VALID_PARAMS, accessToken: '   ' })
    ).rejects.toMatchObject({ code: 'MISSING_PARAM' });

    expect(mockedAxios.post).not.toHaveBeenCalled();
  });

  it('throws MISSING_PARAM when caption is empty', async () => {
    await expect(
      updateCaption(BASE_CONFIG, { ...VALID_PARAMS, caption: '' })
    ).rejects.toMatchObject({ code: 'MISSING_PARAM' });

    expect(mockedAxios.post).not.toHaveBeenCalled();
  });

  it('throws MISSING_PARAM when caption is whitespace only', async () => {
    await expect(
      updateCaption(BASE_CONFIG, { ...VALID_PARAMS, caption: '   ' })
    ).rejects.toMatchObject({ code: 'MISSING_PARAM' });

    expect(mockedAxios.post).not.toHaveBeenCalled();
  });

  it('throws INVALID_PARAM when caption exceeds 2,200 characters', async () => {
    const tooLongCaption = 'a'.repeat(MAX_CAPTION_LENGTH + 1);

    await expect(
      updateCaption(BASE_CONFIG, { ...VALID_PARAMS, caption: tooLongCaption })
    ).rejects.toMatchObject({ code: 'INVALID_PARAM' });

    expect(mockedAxios.post).not.toHaveBeenCalled();
  });

  it('accepts a caption of exactly 2,200 characters', async () => {
    mockSuccessfulUpdate();
    const maxCaption = 'a'.repeat(MAX_CAPTION_LENGTH);

    const result = await updateCaption(BASE_CONFIG, {
      ...VALID_PARAMS,
      caption: maxCaption,
    });

    expect(result).toEqual({ success: true });
  });

  // -------------------------------------------------------------------------
  // Success path
  // -------------------------------------------------------------------------

  it('returns { success: true } on success', async () => {
    mockSuccessfulUpdate();

    const result = await updateCaption(BASE_CONFIG, VALID_PARAMS);

    expect(result).toEqual({ success: true });
  });

  it('POSTs to /{postId} with the new caption', async () => {
    mockSuccessfulUpdate();

    await updateCaption(BASE_CONFIG, VALID_PARAMS);

    expect(mockedAxios.post).toHaveBeenCalledWith(
      `https://graph.facebook.com/v19.0/${VALID_PARAMS.postId}`,
      {
        caption: VALID_PARAMS.caption,
        access_token: VALID_PARAMS.accessToken,
      },
      { timeout: BASE_CONFIG.timeout }
    );
  });

  // -------------------------------------------------------------------------
  // Error mapping (spec §2.3 / §3)
  // -------------------------------------------------------------------------

  it('maps permission errors → PERMISSION_DENIED', async () => {
    mockPermissionDeniedError();

    const error = await updateCaption(BASE_CONFIG, VALID_PARAMS).catch((err) => err);

    expect(error).toBeInstanceOf(InstagramError);
    expect(error.code).toBe('PERMISSION_DENIED');
  });

  it('maps HTTP 401 → INVALID_TOKEN', async () => {
    mockUnauthorizedError();

    await expect(updateCaption(BASE_CONFIG, VALID_PARAMS)).rejects.toMatchObject({
      code: 'INVALID_TOKEN',
    });
  });

  it('maps network failure → NETWORK_ERROR', async () => {
    mockNetworkError();

    await expect(updateCaption(BASE_CONFIG, VALID_PARAMS)).rejects.toMatchObject({
      code: 'NETWORK_ERROR',
    });
  });
});
