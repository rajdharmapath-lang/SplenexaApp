import * as SecureStore from 'expo-secure-store';
import Constants from 'expo-constants';

const SESSION_KEY = 'splenexa_session_token';
const REQUEST_TIMEOUT_MS = 50000;

function getApiUrl() {
  const apiUrl = Constants.expoConfig?.extra?.apiUrl?.replace(/\/+$/, '');
  if (!apiUrl) {
    throw new Error('Backend URL is not configured. Set EXPO_PUBLIC_API_URL in frontend/.env.');
  }
  return apiUrl;
}

export async function searchMedicalStudyQuestion(question) {
  const normalizedQuestion = typeof question === 'string' ? question.trim() : '';
  if (!normalizedQuestion || normalizedQuestion.length > 1000) {
    throw new Error('Enter a study question between 1 and 1,000 characters.');
  }
  const token = await SecureStore.getItemAsync(SESSION_KEY);
  if (!token) throw new Error('Sign in before using AI Search.');

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  let response;
  try {
    response = await fetch(`${getApiUrl()}/api/ai-search`, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ question: normalizedQuestion }),
      signal: controller.signal,
    });
  } catch (error) {
    if (error.name === 'AbortError') {
      throw new Error('The AI search took too long. Please try again.');
    }
    throw new Error(`Unable to reach AI Search: ${error.message}`);
  } finally {
    clearTimeout(timeout);
  }

  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new Error(`AI Search returned an invalid response (HTTP ${response.status}).`);
  }
  if (!response.ok) {
    if (response.status === 401) await SecureStore.deleteItemAsync(SESSION_KEY);
    throw new Error(payload.message || `AI Search failed (HTTP ${response.status}).`);
  }
  if (
    typeof payload?.answer !== 'string' ||
    !payload.answer.trim() ||
    typeof payload.disclaimer !== 'string' ||
    !payload.disclaimer.trim()
  ) {
    throw new Error('AI Search returned an invalid answer.');
  }
  return { answer: payload.answer.trim(), disclaimer: payload.disclaimer.trim() };
}
