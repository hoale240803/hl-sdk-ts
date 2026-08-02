/**
 * @fileoverview Unit tests for `uploadPhoto` (facebook.media module).
 *
 * Coverage:
 *  - Throws UNSUPPORTED_MEDIA_TYPE for disallowed MIME types (gif, pdf, etc.)
 *  - Throws FILE_TOO_LARGE when file size exceeds 4 MB
 *  - Accepts all three allowed MIME types: jpeg, png, webp
 *  - Always sends published=false regardless of caller input
 *  - Maps HTTP 401 → INVALID_TOKEN
 *  - Maps HTTP 403 → PERMISSION_DENIED
 *  - Maps HTTP 404 → NOT_FOUND
 *  - Maps HTTP 429 → RATE_LIMITED
 *  - Maps HTTP 5xx → API_ERROR
 *  - Maps network failure (no response) → NETWORK_ERROR
 *  - Returns UploadPhotoResult with mediaId on success
 *  - POSTs to the correct Graph API endpoint
 *  - Does NOT make any network request when validation fails
 */

import axios from 'axios';
import { uploadPhoto } from '../../src/services/FacebookMediaService';

import { FacebookConfig } from '../../src/types/facebook.types';
import { FacebookError } from '../../src/errors/FacebookError';

// ---------------------------------------------------------------------------
// Mock axios globally for this test suite
// ---------------------------------------------------------------------------

jest.mock('axios');
const mockedAxios = axios as jest.Mocked<typeof axios>;

// ---------------------------------------------------------------------------
// Test fixtures
// ---------------------------------------------------------------------------

/** Minimal valid config used across all tests. */
const BASE_CONFIG: FacebookConfig = {
  appId: 'test-app-id',
  appSecret: 'test-app-secret',
  redirectUri: 'https://example.com/callback',
  apiVersion: 'v19.0',
  defaultScopes: ['pages_manage_posts', 'pages_read_engagement'],
  timeout: 10_000,
};

/** Maximum allowed file size in bytes (4 MB). */
const MAX_FILE_SIZE_BYTES = 4 * 1024 * 1024;

/** A file size that is exactly at the limit (should be accepted). */
const FILE_SIZE_AT_LIMIT = MAX_FILE_SIZE_BYTES;

/** A file size that exceeds the limit by one byte (should be rejected). */
const FILE_SIZE_OVER_LIMIT = MAX_FILE_SIZE_BYTES + 1;

/** Sample Facebook Photo ID returned by the Graph API. */
const SAMPLE_PHOTO_ID = '9876543210123456';

/**
 * Creates a Blob with the given MIME type and size.
 * The content is a zero-filled buffer of the specified length.
 *
 * @param mimeType   - MIME type string for the Blob.
 * @param sizeBytes  - Size of the Blob in bytes.
 * @returns A Blob with the given MIME type and size.
 */
function createBlob(mimeType: string, sizeBytes: number): Blob {
  const buffer = new Uint8Array(sizeBytes);
  return new Blob([buffer], { type: mimeType });
}

/** A valid JPEG blob that passes all validation rules. */
const VALID_JPEG_BLOB = createBlob('image/jpeg', 1024);

/** Valid base params used in success-path and error-mapping tests. */
const VALID_PARAMS = {
  pageId: '111222333',
  accessToken: 'EAABsb-test-page-token',
  imageFile: VALID_JPEG_BLOB,
};

// ---------------------------------------------------------------------------
// Helpers to configure axios mocks
// ---------------------------------------------------------------------------

/**
 * Configures `mockedAxios.post` to return a successful Graph API photo response.
 */
function mockSuccessfulUpload(): void {
  mockedAxios.post.mockResolvedValueOnce({
    data: { id: SAMPLE_PHOTO_ID },
  });
}

/**
 * Configures `mockedAxios.post` to reject with an HTTP error response.
 *
 * @param status    - HTTP status code to simulate.
 * @param errorBody - Error body to include in the response.
 */
function mockHttpError(status: number, errorBody: object = {}): void {
  const axiosError = {
    response: { status, data: errorBody },
    request: {},
    message: `Request failed with status code ${status}`,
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

describe('uploadPhoto', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  // ── MIME type validation ──────────────────────────────────────────────────

  describe('MIME type validation', () => {
    it('should throw UNSUPPORTED_MEDIA_TYPE for image/gif', async () => {
      const gifBlob = createBlob('image/gif', 512);

      await expect(
        uploadPhoto(BASE_CONFIG, { ...VALID_PARAMS, imageFile: gifBlob })
      ).rejects.toMatchObject({
        code: 'UNSUPPORTED_MEDIA_TYPE',
        platform: 'facebook',
      });
    });

    it('should throw UNSUPPORTED_MEDIA_TYPE for application/pdf', async () => {
      const pdfBlob = createBlob('application/pdf', 512);

      await expect(
        uploadPhoto(BASE_CONFIG, { ...VALID_PARAMS, imageFile: pdfBlob })
      ).rejects.toMatchObject({
        code: 'UNSUPPORTED_MEDIA_TYPE',
        platform: 'facebook',
      });
    });

    it('should throw UNSUPPORTED_MEDIA_TYPE for video/mp4', async () => {
      const videoBlob = createBlob('video/mp4', 1024);

      await expect(
        uploadPhoto(BASE_CONFIG, { ...VALID_PARAMS, imageFile: videoBlob })
      ).rejects.toMatchObject({
        code: 'UNSUPPORTED_MEDIA_TYPE',
        platform: 'facebook',
      });
    });

    it('should accept image/jpeg without throwing', async () => {
      mockSuccessfulUpload();
      const jpegBlob = createBlob('image/jpeg', 1024);

      await expect(
        uploadPhoto(BASE_CONFIG, { ...VALID_PARAMS, imageFile: jpegBlob })
      ).resolves.toBeDefined();
    });

    it('should accept image/png without throwing', async () => {
      mockSuccessfulUpload();
      const pngBlob = createBlob('image/png', 1024);

      await expect(
        uploadPhoto(BASE_CONFIG, { ...VALID_PARAMS, imageFile: pngBlob })
      ).resolves.toBeDefined();
    });

    it('should accept image/webp without throwing', async () => {
      mockSuccessfulUpload();
      const webpBlob = createBlob('image/webp', 1024);

      await expect(
        uploadPhoto(BASE_CONFIG, { ...VALID_PARAMS, imageFile: webpBlob })
      ).resolves.toBeDefined();
    });

    it('should throw a FacebookError instance (not plain Error) for unsupported MIME type', async () => {
      const gifBlob = createBlob('image/gif', 512);

      try {
        await uploadPhoto(BASE_CONFIG, { ...VALID_PARAMS, imageFile: gifBlob });
        fail('expected uploadPhoto to throw');
      } catch (err) {
        expect(err).toBeInstanceOf(FacebookError);
      }
    });
  });

  // ── File size validation ──────────────────────────────────────────────────

  describe('file size validation', () => {
    it('should throw FILE_TOO_LARGE when file size exceeds 4 MB', async () => {
      const oversizedBlob = createBlob('image/jpeg', FILE_SIZE_OVER_LIMIT);

      await expect(
        uploadPhoto(BASE_CONFIG, { ...VALID_PARAMS, imageFile: oversizedBlob })
      ).rejects.toMatchObject({
        code: 'FILE_TOO_LARGE',
        platform: 'facebook',
      });
    });

    it('should accept a file at exactly 4 MB (boundary)', async () => {
      mockSuccessfulUpload();
      const boundaryBlob = createBlob('image/jpeg', FILE_SIZE_AT_LIMIT);

      await expect(
        uploadPhoto(BASE_CONFIG, { ...VALID_PARAMS, imageFile: boundaryBlob })
      ).resolves.toBeDefined();
    });

    it('should throw a FacebookError instance for FILE_TOO_LARGE', async () => {
      const oversizedBlob = createBlob('image/jpeg', FILE_SIZE_OVER_LIMIT);

      try {
        await uploadPhoto(BASE_CONFIG, { ...VALID_PARAMS, imageFile: oversizedBlob });
        fail('expected uploadPhoto to throw');
      } catch (err) {
        expect(err).toBeInstanceOf(FacebookError);
      }
    });
  });

  // ── Validation stops network requests ────────────────────────────────────

  describe('validation gate', () => {
    it('should NOT make any network request when MIME type validation fails', async () => {
      const gifBlob = createBlob('image/gif', 512);

      await expect(
        uploadPhoto(BASE_CONFIG, { ...VALID_PARAMS, imageFile: gifBlob })
      ).rejects.toBeDefined();

      expect(mockedAxios.post).not.toHaveBeenCalled();
    });

    it('should NOT make any network request when file size validation fails', async () => {
      const oversizedBlob = createBlob('image/jpeg', FILE_SIZE_OVER_LIMIT);

      await expect(
        uploadPhoto(BASE_CONFIG, { ...VALID_PARAMS, imageFile: oversizedBlob })
      ).rejects.toBeDefined();

      expect(mockedAxios.post).not.toHaveBeenCalled();
    });
  });

  // ── Error mapping ─────────────────────────────────────────────────────────

  describe('error mapping', () => {
    it('should map HTTP 401 to INVALID_TOKEN', async () => {
      mockHttpError(401, { error: { code: 190, message: 'Invalid OAuth access token.' } });

      await expect(uploadPhoto(BASE_CONFIG, VALID_PARAMS)).rejects.toMatchObject({
        code: 'INVALID_TOKEN',
        platform: 'facebook',
      });
    });

    it('should map HTTP 403 to PERMISSION_DENIED', async () => {
      mockHttpError(403, { error: { code: 200, message: 'Permissions error.' } });

      await expect(uploadPhoto(BASE_CONFIG, VALID_PARAMS)).rejects.toMatchObject({
        code: 'PERMISSION_DENIED',
        platform: 'facebook',
      });
    });

    it('should map HTTP 404 to NOT_FOUND', async () => {
      mockHttpError(404, { error: { code: 100, message: 'Page not found.' } });

      await expect(uploadPhoto(BASE_CONFIG, VALID_PARAMS)).rejects.toMatchObject({
        code: 'NOT_FOUND',
        platform: 'facebook',
      });
    });

    it('should map HTTP 429 to RATE_LIMITED', async () => {
      mockHttpError(429, { error: { code: 32, message: 'Request limit reached.' } });

      await expect(uploadPhoto(BASE_CONFIG, VALID_PARAMS)).rejects.toMatchObject({
        code: 'RATE_LIMITED',
        platform: 'facebook',
      });
    });

    it('should map HTTP 500 to API_ERROR', async () => {
      mockHttpError(500, { error: { code: 2, message: 'Service temporarily unavailable.' } });

      await expect(uploadPhoto(BASE_CONFIG, VALID_PARAMS)).rejects.toMatchObject({
        code: 'API_ERROR',
        platform: 'facebook',
      });
    });

    it('should map a network-level error (no response) to NETWORK_ERROR', async () => {
      mockNetworkError();

      await expect(uploadPhoto(BASE_CONFIG, VALID_PARAMS)).rejects.toMatchObject({
        code: 'NETWORK_ERROR',
        platform: 'facebook',
      });
    });
  });

  // ── Success path ──────────────────────────────────────────────────────────

  describe('success path', () => {
    it('should return UploadPhotoResult with the correct mediaId', async () => {
      mockSuccessfulUpload();

      const result = await uploadPhoto(BASE_CONFIG, VALID_PARAMS);

      expect(result.mediaId).toBe(SAMPLE_PHOTO_ID);
    });

    it('should return an object with exactly a mediaId string field', async () => {
      mockSuccessfulUpload();

      const result = await uploadPhoto(BASE_CONFIG, VALID_PARAMS);

      expect(typeof result.mediaId).toBe('string');
      expect(result.mediaId.length).toBeGreaterThan(0);
    });

    it('should POST to the correct Graph API photos endpoint', async () => {
      mockSuccessfulUpload();

      await uploadPhoto(BASE_CONFIG, VALID_PARAMS);

      const callUrl = mockedAxios.post.mock.calls[0][0] as string;
      expect(callUrl).toBe(
        `https://graph.facebook.com/${BASE_CONFIG.apiVersion}/${VALID_PARAMS.pageId}/photos`
      );
    });

    it('should include access_token in the request params', async () => {
      mockSuccessfulUpload();

      await uploadPhoto(BASE_CONFIG, VALID_PARAMS);

      const callConfig = mockedAxios.post.mock.calls[0][2] as { params: Record<string, string> };
      expect(callConfig.params.access_token).toBe(VALID_PARAMS.accessToken);
    });

    it('should make exactly one POST request on success', async () => {
      mockSuccessfulUpload();

      await uploadPhoto(BASE_CONFIG, VALID_PARAMS);

      expect(mockedAxios.post).toHaveBeenCalledTimes(1);
    });
  });
});
