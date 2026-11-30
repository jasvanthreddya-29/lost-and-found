import { apiRequest } from './api.js';
import { getUser, isLoggedIn, logoutUser } from './auth.js';

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function formatDate(dateStr) {
  if (!dateStr) return 'N/A';
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return 'N/A';
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function showToast(message, type = 'info') {
  let container = document.getElementById('toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toast-container';
    container.className = 'toast-container';
    document.body.appendChild(container);
  }

  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.textContent = message;
  container.appendChild(toast);

  setTimeout(() => {
    toast.remove();
  }, 3600);
}

export function renderTypeBadge(type) {
  const cls = type === 'lost' ? 'badge-lost' : 'badge-found';
  return `<span class="badge ${cls}">${escapeHtml(type)}</span>`;
}

export function renderStatusBadge(status) {
  const cls = `badge-${status}`;
  return `<span class="badge ${cls}">${escapeHtml(status)}</span>`;
}

export function renderItemCard(item) {
  const thumbHtml = item.imageUrl
    ? `<img src="${escapeHtml(item.imageUrl)}" alt="${escapeHtml(item.title)}" loading="lazy" />`
    : `<div class="item-thumb-placeholder"><strong>${escapeHtml(item.category)}</strong><br />No photo uploaded</div>`;

  return `
    <article class="item-card">
      <a href="/item.html?id=${encodeURIComponent(item._id)}" class="item-thumb" aria-label="View ${escapeHtml(item.title)}">
        ${thumbHtml}
      </a>
      <div class="item-body">
        <div class="badge-row">
          ${renderTypeBadge(item.type)}
          ${renderStatusBadge(item.status)}
          <span class="badge badge-category">${escapeHtml(item.category)}</span>
        </div>
        <h3 class="item-title">
          <a href="/item.html?id=${encodeURIComponent(item._id)}">${escapeHtml(item.title)}</a>
        </h3>
        <p class="item-desc">${escapeHtml(item.description)}</p>
        <div class="item-meta">
          <span><strong>Building:</strong> ${escapeHtml(item.building)}</span>
          <span><strong>Spot:</strong> ${escapeHtml(item.location)}</span>
          <span><strong>Date:</strong> ${formatDate(item.incidentDate)}</span>
        </div>
      </div>
    </article>
  `;
}

export async function initNavbar(activePage = '') {
  const navContainer = document.getElementById('site-header');
  if (!navContainer) return;

  const user = getUser();
  const loggedIn = isLoggedIn();

  const authLinks = loggedIn
    ? `
      <li><a href="/report.html" class="nav-cta ${activePage === 'report' ? 'active' : ''}">+ Report Item</a></li>
      <li><a href="/dashboard.html" class="${activePage === 'dashboard' ? 'active' : ''}">Dashboard</a></li>
      ${
        user.role === 'admin'
          ? `<li><a href="/admin.html" class="${activePage === 'admin' ? 'active' : ''}">Admin</a></li>`
          : ''
      }
      <li class="notif-wrapper">
        <button type="button" class="nav-btn" id="notif-bell-btn" aria-expanded="false">
          Alerts <span class="notif-badge" id="notif-count" hidden>0</span>
        </button>
        <div class="notif-dropdown" id="notif-dropdown" hidden>
          <div class="notif-header">
            <strong>Notifications</strong>
            <button type="button" class="btn btn-outline btn-sm" id="mark-all-read-btn">Mark all read</button>
          </div>
          <div id="notif-list"><p class="field-hint">Loading...</p></div>
        </div>
      </li>
      <li><button type="button" class="nav-btn" id="logout-btn">Logout (${escapeHtml(user.name.split(' ')[0])})</button></li>
    `
    : `
      <li><a href="/report.html" class="nav-cta">Report Item</a></li>
      <li><a href="/login.html" class="${activePage === 'login' ? 'active' : ''}">Login</a></li>
      <li><a href="/register.html" class="${activePage === 'register' ? 'active' : ''}">Register</a></li>
    `;

  navContainer.innerHTML = `
    <div class="container">
      <nav class="nav-bar" aria-label="Main Navigation">
        <a class="brand" href="/index.html">
          <span class="brand-mark">SU</span>
          <span>
            Campus Lost &amp; Found
            <span class="brand-sub">Sai University Portal</span>
          </span>
        </a>
        <button type="button" class="nav-toggle" id="nav-toggle-btn" aria-label="Toggle Menu">Menu</button>
        <ul class="nav-links" id="nav-links">
          <li><a href="/index.html" class="${activePage === 'home' ? 'active' : ''}">Browse Items</a></li>
          ${authLinks}
        </ul>
      </nav>
    </div>
  `;

  const toggleBtn = document.getElementById('nav-toggle-btn');
  const navLinks = document.getElementById('nav-links');
  toggleBtn?.addEventListener('click', () => navLinks?.classList.toggle('open'));

  document.getElementById('logout-btn')?.addEventListener('click', logoutUser);

  if (loggedIn) {
    setupNotifications();
  }
}

async function setupNotifications() {
  const bellBtn = document.getElementById('notif-bell-btn');
  const dropdown = document.getElementById('notif-dropdown');
  const countBadge = document.getElementById('notif-count');
  const listEl = document.getElementById('notif-list');
  const markAllBtn = document.getElementById('mark-all-read-btn');

  async function loadNotifications() {
    try {
      const res = await apiRequest('/notifications');
      if (countBadge) {
        countBadge.textContent = String(res.unreadCount);
        countBadge.hidden = res.unreadCount === 0;
      }
      if (!listEl) return;

      if (!res.data.length) {
        listEl.innerHTML = '<p class="field-hint">No notifications yet.</p>';
        return;
      }

      listEl.innerHTML = res.data
        .slice(0, 10)
        .map(
          (n) => `
          <div class="notif-item ${n.isRead ? '' : 'unread'}" data-notif-id="${escapeHtml(n._id)}">
            <strong>${escapeHtml(n.title)}</strong>
            <p style="margin:0.2rem 0;">${escapeHtml(n.message)}</p>
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <span class="field-hint">${formatDate(n.createdAt)}</span>
              ${
                n.relatedItem
                  ? `<a href="/item.html?id=${encodeURIComponent(n.relatedItem._id || n.relatedItem)}">View item</a>`
                  : ''
              }
            </div>
          </div>
        `
        )
        .join('');
    } catch {
      if (listEl) listEl.innerHTML = '<p class="field-hint">Could not load notifications.</p>';
    }
  }

  bellBtn?.addEventListener('click', async (e) => {
    e.stopPropagation();
    const isHidden = dropdown.hidden;
    dropdown.hidden = !isHidden;
    bellBtn.setAttribute('aria-expanded', String(isHidden));
    if (isHidden) {
      await loadNotifications();
    }
  });

  markAllBtn?.addEventListener('click', async () => {
    try {
      await apiRequest('/notifications/read-all', { method: 'PATCH' });
      await loadNotifications();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  document.addEventListener('click', (e) => {
    if (dropdown && !dropdown.hidden && !dropdown.contains(e.target) && e.target !== bellBtn) {
      dropdown.hidden = true;
      bellBtn?.setAttribute('aria-expanded', 'false');
    }
  });

  await loadNotifications();
}
