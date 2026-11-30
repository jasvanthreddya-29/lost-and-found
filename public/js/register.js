import { apiRequest } from './api.js';
import { isLoggedIn, setSession } from './auth.js';
import { initNavbar, showToast } from './ui.js';

if (isLoggedIn()) {
  window.location.href = '/dashboard.html';
}

initNavbar('register');

const form = document.getElementById('register-form');
const errorBox = document.getElementById('register-error');
const submitBtn = document.getElementById('register-submit-btn');

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  errorBox.hidden = true;

  const name = document.getElementById('name').value.trim();
  const email = document.getElementById('email').value.trim();
  const studentId = document.getElementById('studentId').value.trim();
  const department = document.getElementById('department').value.trim();
  const phone = document.getElementById('phone').value.trim();
  const password = document.getElementById('password').value;
  const confirmPassword = document.getElementById('confirmPassword').value;

  if (!form.checkValidity()) {
    errorBox.textContent = 'Please complete all required fields with valid information.';
    errorBox.hidden = false;
    return;
  }

  if (password !== confirmPassword) {
    errorBox.textContent = 'Passwords do not match.';
    errorBox.hidden = false;
    return;
  }

  submitBtn.disabled = true;
  submitBtn.textContent = 'Creating account...';

  try {
    const res = await apiRequest('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, studentId, department, phone, password }),
    });

    setSession(res.token, res.user);
    showToast('Account created successfully!', 'success');
    window.location.href = '/dashboard.html';
  } catch (err) {
    errorBox.textContent = err.message;
    errorBox.hidden = false;
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = 'Register Account';
  }
});
