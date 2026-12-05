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

function getQuestionDisplayContent(question) {
  const text = String(question.text || '');
  const copyText = text.match(/^(.*) \(Copy: ([\s\S]*)\)$/);
  const copyParagraph = String(question.questionHtml || '').match(/<p>\(Copy: ([\s\S]*)\)<\/p>$/);
  const questionHtml = copyParagraph
    ? question.questionHtml.replace(/<p>\(Copy: [\s\S]*\)<\/p>$/, '')
    : question.questionHtml;
  return {
    ...question,
    text: question.displayText || (copyText ? copyText[1] : text),
    questionHtml,
  };
}

async function requestQuestionBank(endpoint, resourceLabel) {
  const token = await SecureStore.getItemAsync(SESSION_KEY);
  if (!token) {
    throw new Error('Sign in before loading Question Bank products.');
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  let response;
  try {
    response = await fetch(`${getApiUrl()}${endpoint}`, {
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
      },
      signal: controller.signal,
    });
  } catch (error) {
    throw new Error(`Unable to load ${resourceLabel}: ${error.message}`);
  } finally {
    clearTimeout(timeout);
  }

  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new Error(`${resourceLabel} API returned an invalid response (HTTP ${response.status}).`);
  }
  if (!response.ok) {
    if (response.status === 401) {
      await SecureStore.deleteItemAsync(SESSION_KEY);
    }
    throw new Error(payload?.message || `${resourceLabel} API request failed (HTTP ${response.status}).`);
  }
  return payload;
}

export async function fetchQuestionBankProductNames() {
  const response = await requestQuestionBank('/api/question-bank/products', 'Question Bank product names');
  if (
    !response ||
    !Array.isArray(response.products) ||
    response.products.some((product) =>
      typeof product?.id !== 'string' || typeof product.name !== 'string',
    )
  ) {
    throw new Error('Question Bank product-name API returned invalid data.');
  }
  return response.products;
}

export async function fetchQuestionBank() {
  const catalog = await requestQuestionBank('/api/question-bank', 'the Question Bank');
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
  const questions = catalog.questions
    .map((question, index) => {
      const displayQuestion = getQuestionDisplayContent(question);
      const hasDisplayOrder =
        displayQuestion.displayOrder !== undefined &&
        displayQuestion.displayOrder !== null &&
        displayQuestion.displayOrder !== '' &&
        Number.isFinite(Number(displayQuestion.displayOrder));
      return {
        question: displayQuestion,
        index,
        displayOrder: hasDisplayOrder ? Number(displayQuestion.displayOrder) : null,
      };
    })
    .sort((left, right) => {
      if (left.displayOrder !== null && right.displayOrder !== null) {
        return left.displayOrder - right.displayOrder || left.index - right.index;
      }
      if (left.displayOrder !== null) return -1;
      if (right.displayOrder !== null) return 1;
      return left.index - right.index;
    })
    .map((item) => item.question);
  return {
    ...catalog,
    questions,
    tests: Array.isArray(catalog.tests) ? catalog.tests : [],
  };
}
