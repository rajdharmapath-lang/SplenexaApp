import * as SecureStore from 'expo-secure-store';
import Constants from 'expo-constants';

const SESSION_KEY = 'splenexa_session_token';
const REQUEST_TIMEOUT_MS = 15000;

function getApiUrl() {
  const apiUrl = Constants.expoConfig?.extra?.apiUrl?.replace(/\/+$/, '');
  if (!apiUrl) {
    throw new Error('File Library API is not configured. Set EXPO_PUBLIC_API_URL in frontend/.env.');
  }
  return apiUrl;
}

async function request(path, { method = 'GET', body } = {}) {
  const token = await SecureStore.getItemAsync(SESSION_KEY);
  if (!token) throw new Error('Sign in before opening study files.');

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  let response;
  try {
    response = await fetch(`${getApiUrl()}${path}`, {
      method,
      headers: {
        Accept: 'application/json',
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        Authorization: `Bearer ${token}`,
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
      signal: controller.signal,
    });
  } catch (error) {
    throw new Error(`Unable to reach the File Library API: ${error.message}`);
  } finally {
    clearTimeout(timeout);
  }

  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new Error(`File Library API returned an invalid response (HTTP ${response.status}).`);
  }
  if (!response.ok) {
    if (response.status === 401) await SecureStore.deleteItemAsync(SESSION_KEY);
    throw new Error(payload.message || `File Library request failed (HTTP ${response.status}).`);
  }
  return payload;
}

export async function fetchStudyFiles(areaType) {
  if (!['pdf', 'image_bank'].includes(areaType)) {
    throw new Error('Choose a valid study file area.');
  }
  const result = await request(`/api/study-files?areaType=${encodeURIComponent(areaType)}`);
  if (
    !result ||
    !Array.isArray(result.files) ||
    result.files.some((file) =>
      typeof file.id !== 'string' ||
      typeof file.subject !== 'string' ||
      typeof file.materialTitle !== 'string' ||
      typeof file.allowDownload !== 'boolean' ||
      (file.accessType !== undefined && !['Paid', 'Free'].includes(file.accessType)),
    )
  ) {
    throw new Error('File Library API returned invalid file data.');
  }
  return result.files.map((file) => ({ ...file, accessType: file.accessType || 'Paid' }));
}

export async function fetchVideos() {
  const result = await request('/api/videos');
  if (
    !result ||
    !Array.isArray(result.videos) ||
    result.videos.some((video) =>
      typeof video.id !== 'string' ||
      typeof video.title !== 'string' ||
      typeof video.subject !== 'string' ||
      typeof video.thumbnailUrl !== 'string' ||
      (video.accessType !== undefined && !['Paid', 'Free'].includes(video.accessType)),
    )
  ) {
    throw new Error('Video Library API returned invalid video data.');
  }
  return result.videos.map((video) => ({ ...video, accessType: video.accessType || 'Paid' }));
}

export async function fetchVideoContent(videoId) {
  const result = await request(`/api/videos/${encodeURIComponent(videoId)}/content`);
  if (
    !result ||
    typeof result.url !== 'string' ||
    typeof result.mimeType !== 'string'
  ) {
    throw new Error('Video Library API returned invalid video access details.');
  }
  return result;
}

export async function fetchStudyFileContent(fileId, download = false) {
  const result = await request(
    `/api/study-files/${encodeURIComponent(fileId)}/content${download ? '?download=true' : ''}`,
  );
  if (
    !result ||
    typeof result.url !== 'string' ||
    typeof result.mimeType !== 'string' ||
    typeof result.allowDownload !== 'boolean' ||
    (download && !result.allowDownload)
  ) {
    throw new Error('File Library API returned invalid file access details.');
  }
  return result;
}

export async function fetchStudyFileHighlights(fileId) {
  const result = await request(`/api/study-files/${encodeURIComponent(fileId)}/highlights`);
  if (!result || !Array.isArray(result.highlights)) {
    throw new Error('File Library API returned invalid highlight data.');
  }
  return result.highlights;
}

export async function saveStudyFileHighlight(fileId, highlight) {
  const result = await request(`/api/study-files/${encodeURIComponent(fileId)}/highlights`, {
    method: 'POST',
    body: highlight,
  });
  if (!result || !result.highlight || typeof result.highlight.id !== 'string') {
    throw new Error('File Library API did not confirm the saved highlight.');
  }
  return result.highlight;
}

export async function deleteStudyFileHighlight(fileId, highlightId) {
  const result = await request(
    `/api/study-files/${encodeURIComponent(fileId)}/highlights/${encodeURIComponent(highlightId)}`,
    { method: 'DELETE' },
  );
  if (!result || result.deleted !== true) {
    throw new Error('File Library API did not confirm the deleted highlight.');
  }
}
