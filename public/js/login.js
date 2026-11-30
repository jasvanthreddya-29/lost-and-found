import { apiRequest } from './api.js';
import { isLoggedIn, setSession } from './auth.js';
import { initNavbar, showToast } from './ui.js';

if (isLoggedIn()) {
  window.location.href = '/dashboard.html';
}

initNavbar('login');

const form = document.getElementById('login-form');
const errorBox = document.getElementById('login-error');
const submitBtn = document.getElementById('login-submit-btn');
const emailInput = document.getElementById('email');
const passwordInput = document.getElementById('password');

document.getElementById('demo-student-btn')?.addEventListener('click', () => {
  emailInput.value = 'aarav.sharma@saiuniversity.edu.in';
  passwordInput.value = 'StudentPassword@123';
});

document.getElementById('demo-admin-btn')?.addEventListener('click', () => {
  emailInput.value = 'admin@saiuniversity.edu.in';
  passwordInput.value = 'AdminPassword@123';
});

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  errorBox.hidden = true;

  if (!form.checkValidity()) {
    errorBox.textContent = 'Please enter a valid email address and password (min 6 characters).';
    errorBox.hidden = false;
    return;
  }

  submitBtn.disabled = true;
  submitBtn.textContent = 'Signing in...';

  try {
    const res = await apiRequest('/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email: emailInput.value.trim(),
        password: passwordInput.value,
      }),
    });

    setSession(res.token, res.user);
    showToast(`Welcome back, ${res.user.name}!`, 'success');

    const params = new URLSearchParams(window.location.search);
    const nextUrl = params.get('next');
    if (nextUrl && nextUrl.startsWith('/')) {
      window.location.href = nextUrl;
    } else {
      window.location.href = res.user.role === 'admin' ? '/admin.html' : '/dashboard.html';
    }
  } catch (err) {
    errorBox.textContent = err.message;
    errorBox.hidden = false;
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = 'Log In';
  }
});
