import { apiRequest } from './api.js';
import { requireAdmin } from './auth.js';
import {
  escapeHtml,
  formatDate,
  initNavbar,
  renderStatusBadge,
  renderTypeBadge,
  showToast,
} from './ui.js';

if (!requireAdmin()) {
  throw new Error('Admin access required');
}

const tabButtons = document.querySelectorAll('.tab-btn');
const tabPanels = document.querySelectorAll('.tab-panel');
const claimStatusFilter = document.getElementById('admin-claim-status-filter');

tabButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    const target = btn.dataset.tab;
    tabButtons.forEach((b) => b.classList.toggle('active', b === btn));
    tabPanels.forEach((p) => {
      p.hidden = p.id !== `tab-${target}`;
    });
  });
});

function renderBarChart(containerId, items, fillClass = '') {
  const container = document.getElementById(containerId);
  if (!container) return;

  if (!items || !items.length) {
    container.innerHTML = '<p class="field-hint">No data available yet.</p>';
    return;
  }

  const max = Math.max(...items.map((i) => i.count), 1);
  container.innerHTML = items
    .map((entry) => {
      const pct = Math.round((entry.count / max) * 100);
      return `
        <div class="bar-row">
          <span title="${escapeHtml(entry.label)}" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(entry.label)}</span>
          <div class="bar-track">
            <div class="bar-fill ${fillClass}" style="width:${pct}%;"></div>
          </div>
          <strong style="text-align:right;">${entry.count}</strong>
        </div>
      `;
    })
    .join('');
}

function renderStatusSvgChart(containerId, statusItems) {
  const container = document.getElementById(containerId);
  if (!container) return;

  const total = statusItems.reduce((sum, s) => sum + s.count, 0) || 1;
  const colors = {
    Open: '#2563eb',
    Claimed: '#d97706',
    Resolved: '#059669',
  };

  let offset = 0;
  const radius = 42;
  const circumference = 2 * Math.PI * radius;

  const circles = statusItems
    .map((item) => {
      const fraction = item.count / total;
      const dash = fraction * circumference;
      const circle = `
        <circle
          cx="60"
          cy="60"
          r="${radius}"
          fill="transparent"
          stroke="${colors[item.label] || '#64748b'}"
          stroke-width="18"
          stroke-dasharray="${dash} ${circumference - dash}"
          stroke-dashoffset="${-offset}"
        />
      `;
      offset += dash;
      return circle;
    })
    .join('');

  const legend = statusItems
    .map(
      (item) => `
      <div style="display:flex;align-items:center;gap:0.5rem;font-size:0.86rem;margin-bottom:0.35rem;">
        <span style="width:12px;height:12px;border-radius:3px;background:${colors[item.label] || '#64748b'};display:inline-block;"></span>
        <span>${escapeHtml(item.label)}: <strong>${item.count}</strong> (${Math.round((item.count / total) * 100)}%)</span>
      </div>
    `
    )
    .join('');

  container.innerHTML = `
    <div style="display:flex;align-items:center;gap:1.25rem;flex-wrap:wrap;">
      <svg width="120" height="120" viewBox="0 0 120 120" style="transform:rotate(-90deg);">
        <circle cx="60" cy="60" r="${radius}" fill="transparent" stroke="#e2e8f0" stroke-width="18" />
        ${circles}
      </svg>
      <div>${legend}</div>
    </div>
  `;
}

async function loadStatsAndCharts() {
  const res = await apiRequest('/admin/stats');
  const s = res.stats;

  const cards = [
    ['Total Items', s.totalItems],
    ['Lost Reports', s.lostCount],
    ['Found Reports', s.foundCount],
    ['Open Items', s.openCount],
    ['Pending Claims', s.pendingClaims],
    ['Resolved Items', s.resolvedCount],
    ['Registered Users', s.totalUsers],
  ];

  document.getElementById('admin-stats-grid').innerHTML = cards
    .map(
      ([label, value]) => `
      <div class="stat-card">
        <div class="stat-label">${label}</div>
        <div class="stat-value">${value}</div>
      </div>
    `
    )
    .join('');

  renderBarChart('category-chart', res.charts.byCategory);
  renderBarChart('building-chart', res.charts.byBuilding.slice(0, 7), 'accent');
  renderStatusSvgChart('status-chart', res.charts.byStatus);
}

async function loadItems() {
  const res = await apiRequest('/items?limit=100&sort=newest');
  const tbody = document.getElementById('admin-items-body');

  if (!res.data.length) {
    tbody.innerHTML = '<tr><td colspan="7" class="field-hint">No items found.</td></tr>';
    return;
  }

  tbody.innerHTML = res.data
    .map(
      (item) => `
      <tr>
        <td><a href="/item.html?id=${encodeURIComponent(item._id)}"><strong>${escapeHtml(item.title)}</strong></a></td>
        <td>${renderTypeBadge(item.type)}</td>
        <td>${escapeHtml(item.category)}</td>
        <td>${escapeHtml(item.building)}</td>
        <td>${escapeHtml(item.reportedBy?.name || 'User')}</td>
        <td>
          <select class="admin-status-select" data-id="${escapeHtml(item._id)}" style="padding:0.28rem 0.45rem;font-size:0.84rem;">
            <option value="open" ${item.status === 'open' ? 'selected' : ''}>open</option>
            <option value="claimed" ${item.status === 'claimed' ? 'selected' : ''}>claimed</option>
            <option value="resolved" ${item.status === 'resolved' ? 'selected' : ''}>resolved</option>
          </select>
        </td>
        <td>
          <button type="button" class="btn btn-danger btn-sm admin-delete-item" data-id="${escapeHtml(item._id)}">Delete</button>
        </td>
      </tr>
    `
    )
    .join('');

  tbody.querySelectorAll('.admin-status-select').forEach((sel) => {
    sel.addEventListener('change', async () => {
      try {
        await apiRequest(`/admin/items/${encodeURIComponent(sel.dataset.id)}/status`, {
          method: 'PATCH',
          body: JSON.stringify({ status: sel.value }),
        });
        showToast('Item status updated.', 'success');
        await loadStatsAndCharts();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });

  tbody.querySelectorAll('.admin-delete-item').forEach((btn) => {
    btn.addEventListener('click', async () => {
      if (!window.confirm('Delete this item listing?')) return;
      try {
        await apiRequest(`/items/${encodeURIComponent(btn.dataset.id)}`, { method: 'DELETE' });
        showToast('Item deleted.', 'success');
        await Promise.all([loadStatsAndCharts(), loadItems(), loadClaims()]);
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });
}

async function loadClaims() {
  const status = claimStatusFilter.value;
  const query = status ? `?status=${encodeURIComponent(status)}` : '';
  const res = await apiRequest(`/admin/claims${query}`);
  const tbody = document.getElementById('admin-claims-body');

  if (!res.data.length) {
    tbody.innerHTML = '<tr><td colspan="6" class="field-hint">No claims match this filter.</td></tr>';
    return;
  }

  tbody.innerHTML = res.data
    .map(
      (c) => `
      <tr>
        <td>${c.item ? `<a href="/item.html?id=${encodeURIComponent(c.item._id)}">${escapeHtml(c.item.title)}</a>` : 'Deleted'}</td>
        <td>${escapeHtml(c.claimant?.name || 'User')}<br /><span class="field-hint">${escapeHtml(c.claimant?.email || '')}</span></td>
        <td>${escapeHtml(c.message)}${c.proofDetails ? `<div class="field-hint">Proof: ${escapeHtml(c.proofDetails)}</div>` : ''}</td>
        <td>${escapeHtml(c.contactInfo)}</td>
        <td>${renderStatusBadge(c.status)}</td>
        <td>
          ${
            c.status === 'pending'
              ? `<div style="display:flex;gap:0.35rem;">
                   <button type="button" class="btn btn-success btn-sm admin-review-claim" data-id="${escapeHtml(c._id)}" data-status="approved">Approve</button>
                   <button type="button" class="btn btn-danger btn-sm admin-review-claim" data-id="${escapeHtml(c._id)}" data-status="rejected">Reject</button>
                 </div>`
              : `<span class="field-hint">${escapeHtml(c.reviewNote || 'Reviewed')}</span>`
          }
        </td>
      </tr>
    `
    )
    .join('');

  tbody.querySelectorAll('.admin-review-claim').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const status = btn.dataset.status;
      const reviewNote = window.prompt(`Optional admin note for ${status}:`) || '';
      try {
        await apiRequest(`/claims/${encodeURIComponent(btn.dataset.id)}/status`, {
          method: 'PATCH',
          body: JSON.stringify({ status, reviewNote }),
        });
        showToast(`Claim ${status}.`, 'success');
        await Promise.all([loadStatsAndCharts(), loadItems(), loadClaims()]);
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });
}

async function loadUsers() {
  const res = await apiRequest('/admin/users');
  const tbody = document.getElementById('admin-users-body');

  tbody.innerHTML = res.data
    .map(
      (u) => `
      <tr>
        <td><strong>${escapeHtml(u.name)}</strong></td>
        <td>${escapeHtml(u.email)}</td>
        <td>${escapeHtml(u.studentId || '-')}</td>
        <td>${escapeHtml(u.department || '-')}</td>
        <td><span class="badge ${u.role === 'admin' ? 'badge-lost' : 'badge-open'}">${escapeHtml(u.role)}</span></td>
        <td>${formatDate(u.createdAt)}</td>
      </tr>
    `
    )
    .join('');
}

claimStatusFilter.addEventListener('change', loadClaims);

async function init() {
  await initNavbar('admin');
  await Promise.all([loadStatsAndCharts(), loadItems(), loadClaims(), loadUsers()]);
}

init();
