import * as SecureStore from 'expo-secure-store';
import Constants from 'expo-constants';

const SESSION_KEY = 'splenexa_session_token';
const REQUEST_TIMEOUT_MS = 15000;

function getApiUrl() {
  const apiUrl = Constants.expoConfig?.extra?.apiUrl?.replace(/\/+$/, '');
  if (!apiUrl) {
    throw new Error('Backend URL is not configured. Set EXPO_PUBLIC_API_URL in frontend/.env.');
  }
  return apiUrl;
}

async function request(path, { method = 'GET', body, token } = {}) {
  let response;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    response = await fetch(`${getApiUrl()}${path}`, {
      method,
      headers: {
        Accept: 'application/json',
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
      signal: controller.signal,
    });
  } catch (error) {
    throw new Error(`Unable to reach the backend: ${error.message}`);
  } finally {
    clearTimeout(timeout);
  }

  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new Error(`Backend returned an invalid response (HTTP ${response.status}).`);
  }

  if (!response.ok) {
    if (response.status === 401) {
      await SecureStore.deleteItemAsync(SESSION_KEY);
    }
    const error = new Error(payload.message || `Backend request failed (HTTP ${response.status}).`);
    error.status = response.status;
    throw error;
  }

  return payload;
}

function splitPhoneNumber(phoneNumber) {
  const match = /^\+91([6-9]\d{9})$/.exec(phoneNumber);
  if (!match) {
    throw new Error('Enter a valid Indian phone number.');
  }
  return { dialCode: '91', phone: match[1] };
}

export async function getExistingSession() {
  const token = await SecureStore.getItemAsync(SESSION_KEY);
  if (!token) {
    return null;
  }

  try {
    const user = await requestUserProfile(token);
    return { access_token: token, user };
  } catch (error) {
    if (error.status === 401) {
      return null;
    }
    throw error;
  }
}

export async function requestPhoneOtp(phoneNumber) {
  const phone = splitPhoneNumber(phoneNumber);
  const { requestId } = await request('/api/auth/send-otp', {
    method: 'POST',
    body: phone,
  });
  if (typeof requestId !== 'string' || !requestId.trim()) {
    throw new Error('The backend did not return an OTP request. Please try again.');
  }
  return requestId;
}

export async function retryPhoneOtp(phoneNumber, requestId) {
  const phone = splitPhoneNumber(phoneNumber);
  const { requestId: nextRequestId } = await request('/api/auth/retry-otp', {
    method: 'POST',
    body: { ...phone, requestId },
  });
  return nextRequestId || requestId;
}

export async function verifyPhoneOtp(phoneNumber, code, requestId) {
  const phone = splitPhoneNumber(phoneNumber);
  const { token, user, isNewUser } = await request('/api/auth/verify-otp', {
    method: 'POST',
    body: { ...phone, code, requestId },
  });
  await SecureStore.setItemAsync(SESSION_KEY, token);
  return { session: { access_token: token, user }, user, isNewUser: Boolean(isNewUser) };
}

export async function getUserProfile() {
  const token = await SecureStore.getItemAsync(SESSION_KEY);
  if (!token) {
    throw new Error('No signed-in session is available.');
  }
  const user = await requestUserProfile(token);
  return user;
}

export async function saveUserProfile(profile) {
  const token = await SecureStore.getItemAsync(SESSION_KEY);
  if (!token) {
    throw new Error('No signed-in session is available.');
  }
  const { user } = await request('/api/user/profile', {
    method: 'PATCH',
    body: profile,
    token,
  });
  return user;
}

export async function consumeAssessmentReset(assessmentId) {
  const normalizedAssessmentId = String(assessmentId || '').trim();
  if (!normalizedAssessmentId) {
    throw new Error('A valid assessment ID is required.');
  }
  const token = await SecureStore.getItemAsync(SESSION_KEY);
  if (!token) {
    throw new Error('Sign in before checking assessment reset access.');
  }
  const response = await request(
    `/api/user/assessment-resets/${encodeURIComponent(normalizedAssessmentId)}/consume`,
    { method: 'POST', token },
  );
  if (typeof response.consumed !== 'boolean') {
    throw new Error('The backend returned an invalid assessment reset response.');
  }
  return response.consumed;
}

function validateAssessmentLeaderboard(response) {
  if (
    !response ||
    (response.rank !== null && !Number.isInteger(response.rank)) ||
    !Array.isArray(response.leaderboard)
  ) {
    throw new Error('The backend returned an invalid assessment leaderboard.');
  }
  const leaderboard = response.leaderboard.map((item) => {
    const score = Number(item?.score);
    const total = Number(item?.total);
    const percent = Number(item?.percent);
    if (
      typeof item?.name !== 'string' ||
      !Number.isFinite(score) ||
      !Number.isFinite(total) ||
      !Number.isFinite(percent) ||
      !Number.isInteger(item.rank) ||
      item.rank < 1
    ) {
      throw new Error('The backend returned an invalid assessment leaderboard entry.');
    }
    return { name: item.name, score, total, percent, rank: item.rank };
  });
  return { rank: response.rank, leaderboard };
}

export async function submitAssessmentResult(assessmentId, answers, timeSpentSeconds) {
  const normalizedAssessmentId = String(assessmentId || '').trim();
  if (
    !normalizedAssessmentId ||
    normalizedAssessmentId.length > 128 ||
    !Array.isArray(answers) ||
    !Number.isInteger(timeSpentSeconds)
  ) {
    throw new Error('The completed assessment result is invalid.');
  }
  const token = await SecureStore.getItemAsync(SESSION_KEY);
  if (!token) throw new Error('Sign in before submitting an assessment result.');
  const response = await request(
    `/api/user/assessments/${encodeURIComponent(normalizedAssessmentId)}/results`,
    { method: 'POST', body: { answers, timeSpentSeconds }, token },
  );
  return validateAssessmentLeaderboard(response);
}

export async function fetchAssessmentLeaderboard(assessmentId) {
  const normalizedAssessmentId = String(assessmentId || '').trim();
  if (!normalizedAssessmentId || normalizedAssessmentId.length > 128) {
    throw new Error('A valid assessment ID is required.');
  }
  const token = await SecureStore.getItemAsync(SESSION_KEY);
  if (!token) throw new Error('Sign in before loading the assessment leaderboard.');
  const response = await request(
    `/api/user/assessments/${encodeURIComponent(normalizedAssessmentId)}/leaderboard`,
    { token },
  );
  return validateAssessmentLeaderboard(response);
}

async function requestUserProfile(token) {
  const { user } = await request('/api/user/me', { token });
  return user;
}

export async function signOut() {
  await SecureStore.deleteItemAsync(SESSION_KEY);
}
