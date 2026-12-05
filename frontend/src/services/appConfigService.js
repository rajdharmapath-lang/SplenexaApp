import Constants from 'expo-constants';

const REQUEST_TIMEOUT_MS = 15000;

function getApiUrl() {
  const apiUrl = Constants.expoConfig?.extra?.apiUrl?.replace(/\/+$/, '');
  if (!apiUrl) {
    throw new Error('Backend URL is not configured. Set EXPO_PUBLIC_API_URL in frontend/.env.');
  }
  return apiUrl;
}

export async function fetchPrivacyPolicyUrl() {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  let response;
  try {
    response = await fetch(`${getApiUrl()}/api/app-config`, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
  } catch (error) {
    throw new Error(`Unable to load Privacy Policy link: ${error.message}`);
  } finally {
    clearTimeout(timeout);
  }

  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new Error(`App configuration API returned an invalid response (HTTP ${response.status}).`);
  }
  if (!response.ok) {
    throw new Error(payload.message || `App configuration request failed (HTTP ${response.status}).`);
  }

  const privacyPolicyUrl = payload?.privacyPolicyUrl;
  if (
    typeof privacyPolicyUrl !== 'string' ||
    !/^https?:\/\//i.test(privacyPolicyUrl)
  ) {
    throw new Error('Backend returned an invalid Privacy Policy link.');
  }

  return privacyPolicyUrl;
}
