import { getToken, clearSession } from './auth.js';

const API_BASE = '/api';

/**
 * Wrapper around Fetch API for JSON and FormData requests.
 * Automatically injects JWT Authorization header when logged in.
 */
export async function apiRequest(endpoint, options = {}) {
  const token = getToken();
  const isFormData = options.body instanceof FormData;

  const headers = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(options.headers || {}),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => ({
    success: false,
    message: 'Unexpected server response.',
  }));

  if (!response.ok) {
    if (response.status === 401 && token && !endpoint.startsWith('/auth/login')) {
      clearSession();
    }
    const err = new Error(data.message || `Request failed (${response.status})`);
    err.status = response.status;
    err.data = data;
    throw err;
  }

  return data;
}
