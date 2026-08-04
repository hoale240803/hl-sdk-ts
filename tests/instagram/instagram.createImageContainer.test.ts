/**
 * @fileoverview Unit tests for `createImageContainer` (instagram.media module).
 *
 * Coverage:
 *  - Throws MISSING_PARAM when required params are empty
 *  - Throws INVALID_PARAM when imageUrl does not start with https://
 *  - Emits WARNING and omits caption when isCarouselItem=true
 *  - Maps media-not-accessible Graph errors → MEDIA_NOT_ACCESSIBLE
 *  - Maps HTTP 401 → INVALID_TOKEN
 *  - Maps network failure → NETWORK_ERROR
 *  - Returns containerId on success
 */

import axios, { AxiosRequestConfig } from 'axios';
import { createImageContainer } from '@/services/instagram';
import { InstagramConfig } from '@/types/instagram';
import { InstagramError } from '@/errors/instagram';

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
  igAccountId: '17841400000000000',
  accessToken: 'page-access-token',
  imageUrl: 'https://cdn.example.com/photo.jpg',
  caption: 'Hello Instagram!',
};

/** Sample container ID returned by the Graph API. */
const CONTAINER_ID = '17890000000000001';

// ---------------------------------------------------------------------------
// Helpers to configure axios mocks
// ---------------------------------------------------------------------------

/**
 * Configures `mockedAxios.post` to return a successful container creation response.
 */
function mockSuccessfulContainerCreation(): void {
  mockedAxios.post.mockResolvedValueOnce({
    data: { id: CONTAINER_ID },
  });
}

/**
 * Configures `mockedAxios.post` to reject with a media-not-accessible Graph error.
 */
function mockMediaNotAccessibleError(): void {
  const axiosError = {
    response: {
      status: 400,
      data: {
        error: {
          code: 9004,
          message: 'Media download has failed. The image is not accessible.',
        },
      },
    },
    request: {},
    message: 'Request failed with status code 400',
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

describe('instagram.media.createImageContainer', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  // ── Input validation ──────────────────────────────────────────────────────

  describe('input validation', () => {
    it('should throw MISSING_PARAM when igAccountId is empty', async () => {
      await expect(
        createImageContainer(BASE_CONFIG, {
          ...VALID_PARAMS,
          igAccountId: '',
        })
      ).rejects.toMatchObject({
        code: 'MISSING_PARAM',
        platform: 'instagram',
      });
    });

    it('should throw MISSING_PARAM when accessToken is empty', async () => {
      await expect(
        createImageContainer(BASE_CONFIG, {
          ...VALID_PARAMS,
          accessToken: '',
        })
      ).rejects.toMatchObject({
        code: 'MISSING_PARAM',
        platform: 'instagram',
      });
    });

    it('should throw MISSING_PARAM when imageUrl is empty', async () => {
      await expect(
        createImageContainer(BASE_CONFIG, {
          ...VALID_PARAMS,
          imageUrl: '',
        })
      ).rejects.toMatchObject({
        code: 'MISSING_PARAM',
        platform: 'instagram',
      });
    });

    it('should throw INVALID_PARAM when imageUrl does not start with https://', async () => {
      await expect(
        createImageContainer(BASE_CONFIG, {
          ...VALID_PARAMS,
          imageUrl: 'http://cdn.example.com/photo.jpg',
        })
      ).rejects.toMatchObject({
        code: 'INVALID_PARAM',
        platform: 'instagram',
      });
    });

    it('should throw an InstagramError instance for INVALID_PARAM', async () => {
      try {
        await createImageContainer(BASE_CONFIG, {
          ...VALID_PARAMS,
          imageUrl: 'ftp://cdn.example.com/photo.jpg',
        });
        fail('expected createImageContainer to throw');
      } catch (err) {
        expect(err).toBeInstanceOf(InstagramError);
      }
    });

    it('should NOT make any network request when validation fails', async () => {
      await expect(
        createImageContainer(BASE_CONFIG, {
          ...VALID_PARAMS,
          imageUrl: 'http://insecure.example.com/photo.jpg',
        })
      ).rejects.toBeDefined();

      expect(mockedAxios.post).not.toHaveBeenCalled();
    });
  });

  // ── Carousel-item caption warning ─────────────────────────────────────────

  describe('isCarouselItem caption handling', () => {
    it('should emit a WARNING and omit caption when isCarouselItem=true', async () => {
      mockSuccessfulContainerCreation();
      const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => undefined);

      await createImageContainer(BASE_CONFIG, {
        ...VALID_PARAMS,
        isCarouselItem: true,
      });

      expect(warnSpy).toHaveBeenCalledWith(
        expect.stringContaining('caption is ignored when isCarouselItem=true')
      );

      const [, requestBody] = mockedAxios.post.mock.calls[0] as [
        string,
        Record<string, string | boolean>,
      ];
      expect(requestBody.caption).toBeUndefined();
      expect(requestBody.is_carousel_item).toBe(true);

      warnSpy.mockRestore();
    });

    it('should include caption when isCarouselItem is false/omitted', async () => {
      mockSuccessfulContainerCreation();

      await createImageContainer(BASE_CONFIG, VALID_PARAMS);

      const [, requestBody] = mockedAxios.post.mock.calls[0] as [
        string,
        Record<string, string | boolean>,
      ];
      expect(requestBody.caption).toBe('Hello Instagram!');
      expect(requestBody.is_carousel_item).toBeUndefined();
    });
  });

  // ── Error mapping ─────────────────────────────────────────────────────────

  describe('error mapping', () => {
    it('should map media download failure to MEDIA_NOT_ACCESSIBLE', async () => {
      mockMediaNotAccessibleError();

      await expect(
        createImageContainer(BASE_CONFIG, VALID_PARAMS)
      ).rejects.toMatchObject({
        code: 'MEDIA_NOT_ACCESSIBLE',
        platform: 'instagram',
      });
    });

    it('should map an HTTP 401 response to INVALID_TOKEN', async () => {
      mockUnauthorizedError();

      await expect(
        createImageContainer(BASE_CONFIG, VALID_PARAMS)
      ).rejects.toMatchObject({
        code: 'INVALID_TOKEN',
        platform: 'instagram',
      });
    });

    it('should map a network-level error (no response) to NETWORK_ERROR', async () => {
      mockNetworkError();

      await expect(
        createImageContainer(BASE_CONFIG, VALID_PARAMS)
      ).rejects.toMatchObject({
        code: 'NETWORK_ERROR',
        platform: 'instagram',
      });
    });
  });

  // ── Success path ──────────────────────────────────────────────────────────

  describe('success path', () => {
    it('should return containerId from the Graph API response', async () => {
      mockSuccessfulContainerCreation();

      const result = await createImageContainer(BASE_CONFIG, VALID_PARAMS);

      expect(result.containerId).toBe(CONTAINER_ID);
    });

    it('should POST to the media endpoint with the igAccountId and apiVersion', async () => {
      mockSuccessfulContainerCreation();

      await createImageContainer(BASE_CONFIG, VALID_PARAMS);

      expect(mockedAxios.post).toHaveBeenCalledTimes(1);
      const [requestUrl] = mockedAxios.post.mock.calls[0] as [string, AxiosRequestConfig];
      expect(requestUrl).toBe(
        'https://graph.facebook.com/v19.0/17841400000000000/media'
      );
    });

    it('should send image_url and access_token in the request body', async () => {
      mockSuccessfulContainerCreation();

      await createImageContainer(BASE_CONFIG, VALID_PARAMS);

      const [, requestBody] = mockedAxios.post.mock.calls[0] as [
        string,
        Record<string, string | boolean>,
      ];
      expect(requestBody.image_url).toBe('https://cdn.example.com/photo.jpg');
      expect(requestBody.access_token).toBe('page-access-token');
    });

    it('should trim whitespace from igAccountId, accessToken, and imageUrl', async () => {
      mockSuccessfulContainerCreation();

      await createImageContainer(BASE_CONFIG, {
        igAccountId: '  17841400000000000  ',
        accessToken: '  page-access-token  ',
        imageUrl: '  https://cdn.example.com/photo.jpg  ',
      });

      const [requestUrl, requestBody] = mockedAxios.post.mock.calls[0] as [
        string,
        Record<string, string | boolean>,
      ];
      expect(requestUrl).toContain('/17841400000000000/media');
      expect(requestBody.image_url).toBe('https://cdn.example.com/photo.jpg');
      expect(requestBody.access_token).toBe('page-access-token');
    });
  });
});
