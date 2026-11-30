import { apiRequest } from './api.js';

const TOKEN_KEY = 'clf_token';
const USER_KEY = 'clf_user';

export function getToken() {
  return localStorage.getItem(TOKEN_KEY) || '';
}

export function getUser() {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function setSession(token, user) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

export function isLoggedIn() {
  return Boolean(getToken() && getUser());
}

export function requireAuth() {
  if (!isLoggedIn()) {
    const nextUrl = encodeURIComponent(window.location.pathname + window.location.search);
    window.location.href = `/login.html?next=${nextUrl}`;
    return false;
  }
  return true;
}

export function requireAdmin() {
  if (!requireAuth()) return false;
  const user = getUser();
  if (!user || user.role !== 'admin') {
    window.location.href = '/dashboard.html';
    return false;
  }
  return true;
}

export async function refreshCurrentUser() {
  if (!getToken()) return null;
  try {
    const res = await apiRequest('/auth/me');
    localStorage.setItem(USER_KEY, JSON.stringify(res.user));
    return res.user;
  } catch {
    clearSession();
    return null;
  }
}

export async function logoutUser() {
  try {
    await apiRequest('/auth/logout', { method: 'POST' });
  } catch {
    // Ignore network failures during stateless JWT logout
  }
  clearSession();
  window.location.href = '/login.html';
}
