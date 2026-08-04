/**
 * @fileoverview Unit tests for `createCarouselContainer` (instagram.media module).
 *
 * Coverage:
 *  - Throws MISSING_PARAM when required params are empty
 *  - Throws INVALID_PARAM when children length is outside [2, 10]
 *  - Throws INVALID_PARAM when caption exceeds 2,200 characters
 *  - Maps invalid carousel-item Graph errors → INVALID_CAROUSEL_ITEM
 *  - Maps HTTP 401 → INVALID_TOKEN
 *  - Maps network failure → NETWORK_ERROR
 *  - Returns carouselContainerId on success
 *  - Includes optional locationId when provided
 */

import axios, { AxiosRequestConfig } from 'axios';
import { createCarouselContainer } from '@/services/instagram';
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
  igAccountId: '17841400000000000',
  accessToken: 'page-access-token',
  children: ['17890000000000001', '17890000000000002'],
  caption: 'My carousel post #instagram',
};

/** Sample carousel container ID returned by the Graph API. */
const CAROUSEL_CONTAINER_ID = '17890000000000099';

// ---------------------------------------------------------------------------
// Helpers to configure axios mocks
// ---------------------------------------------------------------------------

/**
 * Configures `mockedAxios.post` to return a successful carousel creation response.
 */
function mockSuccessfulCarouselCreation(): void {
  mockedAxios.post.mockResolvedValueOnce({
    data: { id: CAROUSEL_CONTAINER_ID },
  });
}

/**
 * Configures `mockedAxios.post` to reject with an invalid carousel item Graph error.
 */
function mockInvalidCarouselItemError(): void {
  const axiosError = {
    response: {
      status: 400,
      data: {
        error: {
          code: 100,
          message:
            'Invalid media id. All children must be created as carousel items with is_carousel_item=true.',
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

describe('instagram.media.createCarouselContainer', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  // ── Input validation ──────────────────────────────────────────────────────

  describe('input validation', () => {
    it('should throw MISSING_PARAM when igAccountId is empty', async () => {
      await expect(
        createCarouselContainer(BASE_CONFIG, {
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
        createCarouselContainer(BASE_CONFIG, {
          ...VALID_PARAMS,
          accessToken: '',
        })
      ).rejects.toMatchObject({
        code: 'MISSING_PARAM',
        platform: 'instagram',
      });
    });

    it('should throw MISSING_PARAM when caption is empty', async () => {
      await expect(
        createCarouselContainer(BASE_CONFIG, {
          ...VALID_PARAMS,
          caption: '',
        })
      ).rejects.toMatchObject({
        code: 'MISSING_PARAM',
        platform: 'instagram',
      });
    });

    it('should throw INVALID_PARAM when children has fewer than 2 elements', async () => {
      await expect(
        createCarouselContainer(BASE_CONFIG, {
          ...VALID_PARAMS,
          children: ['17890000000000001'],
        })
      ).rejects.toMatchObject({
        code: 'INVALID_PARAM',
        platform: 'instagram',
      });
    });

    it('should throw INVALID_PARAM when children has more than 10 elements', async () => {
      const elevenChildren = Array.from(
        { length: 11 },
        (_, index) => `1789000000000000${index}`
      );

      await expect(
        createCarouselContainer(BASE_CONFIG, {
          ...VALID_PARAMS,
          children: elevenChildren,
        })
      ).rejects.toMatchObject({
        code: 'INVALID_PARAM',
        platform: 'instagram',
      });
    });

    it('should throw INVALID_PARAM when caption exceeds 2,200 characters', async () => {
      const longCaption = 'a'.repeat(MAX_CAPTION_LENGTH + 1);

      await expect(
        createCarouselContainer(BASE_CONFIG, {
          ...VALID_PARAMS,
          caption: longCaption,
        })
      ).rejects.toMatchObject({
        code: 'INVALID_PARAM',
        platform: 'instagram',
      });
    });

    it('should throw an InstagramError instance for INVALID_PARAM', async () => {
      try {
        await createCarouselContainer(BASE_CONFIG, {
          ...VALID_PARAMS,
          children: [],
        });
        fail('expected createCarouselContainer to throw');
      } catch (err) {
        expect(err).toBeInstanceOf(InstagramError);
      }
    });

    it('should NOT make any network request when validation fails', async () => {
      await expect(
        createCarouselContainer(BASE_CONFIG, {
          ...VALID_PARAMS,
          children: ['only-one'],
        })
      ).rejects.toBeDefined();

      expect(mockedAxios.post).not.toHaveBeenCalled();
    });
  });

  // ── Error mapping ─────────────────────────────────────────────────────────

  describe('error mapping', () => {
    it('should map invalid carousel child errors to INVALID_CAROUSEL_ITEM', async () => {
      mockInvalidCarouselItemError();

      await expect(
        createCarouselContainer(BASE_CONFIG, VALID_PARAMS)
      ).rejects.toMatchObject({
        code: 'INVALID_CAROUSEL_ITEM',
        platform: 'instagram',
      });
    });

    it('should map an HTTP 401 response to INVALID_TOKEN', async () => {
      mockUnauthorizedError();

      await expect(
        createCarouselContainer(BASE_CONFIG, VALID_PARAMS)
      ).rejects.toMatchObject({
        code: 'INVALID_TOKEN',
        platform: 'instagram',
      });
    });

    it('should map a network-level error (no response) to NETWORK_ERROR', async () => {
      mockNetworkError();

      await expect(
        createCarouselContainer(BASE_CONFIG, VALID_PARAMS)
      ).rejects.toMatchObject({
        code: 'NETWORK_ERROR',
        platform: 'instagram',
      });
    });
  });

  // ── Success path ──────────────────────────────────────────────────────────

  describe('success path', () => {
    it('should return carouselContainerId from the Graph API response', async () => {
      mockSuccessfulCarouselCreation();

      const result = await createCarouselContainer(BASE_CONFIG, VALID_PARAMS);

      expect(result.carouselContainerId).toBe(CAROUSEL_CONTAINER_ID);
    });

    it('should POST to the media endpoint with media_type=CAROUSEL', async () => {
      mockSuccessfulCarouselCreation();

      await createCarouselContainer(BASE_CONFIG, VALID_PARAMS);

      expect(mockedAxios.post).toHaveBeenCalledTimes(1);
      const [requestUrl, requestBody] = mockedAxios.post.mock.calls[0] as [
        string,
        Record<string, string>,
      ];
      expect(requestUrl).toBe(
        'https://graph.facebook.com/v19.0/17841400000000000/media'
      );
      expect(requestBody.media_type).toBe('CAROUSEL');
      expect(requestBody.children).toBe(
        '17890000000000001,17890000000000002'
      );
      expect(requestBody.caption).toBe('My carousel post #instagram');
      expect(requestBody.access_token).toBe('page-access-token');
    });

    it('should include location_id when locationId is provided', async () => {
      mockSuccessfulCarouselCreation();

      await createCarouselContainer(BASE_CONFIG, {
        ...VALID_PARAMS,
        locationId: '123456789',
      });

      const [, requestBody] = mockedAxios.post.mock.calls[0] as [
        string,
        Record<string, string>,
      ];
      expect(requestBody.location_id).toBe('123456789');
    });

    it('should accept exactly 2 and exactly 10 children', async () => {
      mockSuccessfulCarouselCreation();
      await createCarouselContainer(BASE_CONFIG, {
        ...VALID_PARAMS,
        children: ['c1', 'c2'],
      });
      expect(mockedAxios.post).toHaveBeenCalledTimes(1);

      const tenChildren = Array.from({ length: 10 }, (_, i) => `c${i}`);
      mockSuccessfulCarouselCreation();
      await createCarouselContainer(BASE_CONFIG, {
        ...VALID_PARAMS,
        children: tenChildren,
      });
      expect(mockedAxios.post).toHaveBeenCalledTimes(2);
    });

    it('should accept a caption of exactly 2,200 characters', async () => {
      mockSuccessfulCarouselCreation();
      const maxCaption = 'a'.repeat(MAX_CAPTION_LENGTH);

      const result = await createCarouselContainer(BASE_CONFIG, {
        ...VALID_PARAMS,
        caption: maxCaption,
      });

      expect(result.carouselContainerId).toBe(CAROUSEL_CONTAINER_ID);
    });

    it('should trim whitespace from igAccountId, accessToken, and children', async () => {
      mockSuccessfulCarouselCreation();

      await createCarouselContainer(BASE_CONFIG, {
        igAccountId: '  17841400000000000  ',
        accessToken: '  page-access-token  ',
        children: ['  17890000000000001  ', '  17890000000000002  '],
        caption: 'Caption',
      });

      const [requestUrl, requestBody] = mockedAxios.post.mock.calls[0] as [
        string,
        Record<string, string>,
        AxiosRequestConfig,
      ];
      expect(requestUrl).toContain('/17841400000000000/media');
      expect(requestBody.children).toBe(
        '17890000000000001,17890000000000002'
      );
      expect(requestBody.access_token).toBe('page-access-token');
    });
  });
});
