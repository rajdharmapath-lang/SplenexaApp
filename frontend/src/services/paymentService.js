import * as SecureStore from 'expo-secure-store';
import Constants from 'expo-constants';
import { TurboModuleRegistry } from 'react-native';
import RazorpayCheckout from 'react-native-razorpay';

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
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  let response;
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

export async function fetchPublishedFeePlans() {
  const response = await request('/api/fee-plans');
  if (!response || !Array.isArray(response.plans)) {
    throw new Error('Fee plan API returned invalid plan data.');
  }
  response.plans.forEach((plan) => {
    if (
      typeof plan.id !== 'string' ||
      typeof plan.name !== 'string' ||
      typeof plan.description !== 'string' ||
      !['One-time', 'Installments', 'Subscription'].includes(plan.paymentMode) ||
      !Array.isArray(plan.pricingOptions) ||
      plan.pricingOptions.some((option) =>
        !Number.isInteger(Number(option.months)) ||
        !Number.isFinite(Number(option.actualPrice)) ||
        !Number.isFinite(Number(option.offerPrice)) ||
        Number(option.offerPrice) > Number(option.actualPrice)
      )
    ) {
      throw new Error('Fee plan API returned an invalid plan.');
    }
  });
  return response.plans;
}

export async function fetchUserEntitlements() {
  const token = await SecureStore.getItemAsync(SESSION_KEY);
  if (!token) throw new Error('Sign in before loading your product access.');

  const response = await request('/api/payments/entitlements', { token });
  if (
    !response ||
    !Array.isArray(response.entitlements) ||
    response.entitlements.some((entitlement) =>
      !Array.isArray(entitlement.productIds) ||
      entitlement.productIds.some((productId) => typeof productId !== 'string') ||
      (entitlement.planId !== null &&
        (typeof entitlement.planId !== 'string' || !entitlement.planId)) ||
      (entitlement.durationMonths !== undefined &&
        (!Number.isInteger(Number(entitlement.durationMonths)) || Number(entitlement.durationMonths) < 1)) ||
      (entitlement.startsAt !== undefined &&
        (typeof entitlement.startsAt !== 'string' || !Number.isFinite(Date.parse(entitlement.startsAt)))) ||
      typeof entitlement.validUntil !== 'string' ||
      !Number.isFinite(Date.parse(entitlement.validUntil)),
    )
  ) {
    throw new Error('The backend returned invalid product access data.');
  }
  return response.entitlements;
}

export async function processFeePlanPayment({ feePlanId, durationMonths, planName }) {
  const token = await SecureStore.getItemAsync(SESSION_KEY);
  if (!token) throw new Error('Sign in before purchasing a fee plan.');
  const nativeCheckout = TurboModuleRegistry.get('RNRazorpayCheckout');
  if (!nativeCheckout || typeof nativeCheckout.open !== 'function') {
    return {
      success: false,
      cancelled: false,
      reason: 'Secure checkout is unavailable in this app build. Install the latest app update and try again.',
    };
  }

  const order = await request('/api/payments/create-order', {
    method: 'POST',
    body: { feePlanId, durationMonths },
    token,
  });

  let checkoutResult;
  try {
    checkoutResult = await RazorpayCheckout.open({
      key: order.keyId,
      order_id: order.orderId,
      amount: order.amount,
      currency: order.currency,
      name: 'Splenexa',
      description: `${planName} · ${durationMonths} months`,
      theme: { color: '#009DC5' },
    });
  } catch (error) {
    const cancelled = error?.code === 0 || error?.code === 'payment_cancelled';
    return {
      success: false,
      cancelled,
      reason: cancelled
        ? 'Payment was cancelled. You can try again when you are ready.'
        : 'Payment could not be completed. Please try again.',
    };
  }

  const verification = await request('/api/payments/verify', {
    method: 'POST',
    body: {
      razorpay_order_id: checkoutResult.razorpay_order_id || order.orderId,
      razorpay_payment_id: checkoutResult.razorpay_payment_id,
      razorpay_signature: checkoutResult.razorpay_signature,
    },
    token,
  });
  if (verification.success !== true) {
    throw new Error('Payment could not be verified. Contact support before trying again.');
  }
  return {
    success: true,
    paymentId: checkoutResult.razorpay_payment_id,
    entitlement: verification.entitlement,
  };
}
