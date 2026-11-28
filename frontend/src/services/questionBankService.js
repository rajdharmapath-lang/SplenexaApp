import * as SecureStore from 'expo-secure-store';
import Constants from 'expo-constants';

const REQUEST_TIMEOUT_MS = 15000;
const SESSION_KEY = 'splenexa_session_token';

function getApiUrl() {
  const apiUrl = Constants.expoConfig?.extra?.apiUrl?.replace(/\/+$/, '');
  if (!apiUrl) {
    throw new Error('Question Bank API is not configured. Set EXPO_PUBLIC_API_URL in frontend/.env.');
  }
  return apiUrl;
}

export async function fetchQuestionBank() {
  const token = await SecureStore.getItemAsync(SESSION_KEY);
  if (!token) {
    throw new Error('Sign in before loading Question Bank products.');
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  let response;
  try {
    response = await fetch(`${getApiUrl()}/api/question-bank`, {
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
      },
      signal: controller.signal,
    });
  } catch (error) {
    throw new Error(`Unable to load the Question Bank: ${error.message}`);
  } finally {
    clearTimeout(timeout);
  }

  let catalog;
  try {
    catalog = await response.json();
  } catch {
    throw new Error(`Question Bank API returned an invalid response (HTTP ${response.status}).`);
  }
  if (!response.ok) {
    if (response.status === 401) {
      await SecureStore.deleteItemAsync(SESSION_KEY);
    }
    throw new Error(catalog.message || `Question Bank API request failed (HTTP ${response.status}).`);
  }
  if (
    !catalog ||
    !Array.isArray(catalog.products) ||
    !Array.isArray(catalog.subjects) ||
    !Array.isArray(catalog.questions) ||
    catalog.products.some((product) =>
      typeof product?.id !== 'string' || typeof product.hasAccess !== 'boolean',
    )
  ) {
    throw new Error('Question Bank API returned an invalid catalog.');
  }
  return {
    ...catalog,
    tests: Array.isArray(catalog.tests) ? catalog.tests : [],
  };
}
