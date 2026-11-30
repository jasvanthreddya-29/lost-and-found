import { apiRequest } from './api.js';
import { getUser, refreshCurrentUser, requireAuth } from './auth.js';
import {
  escapeHtml,
  formatDate,
  initNavbar,
  renderStatusBadge,
  renderTypeBadge,
  showToast,
} from './ui.js';

if (!requireAuth()) {
  throw new Error('Authentication required');
}

const tabButtons = document.querySelectorAll('.tab-btn');
const tabPanels = document.querySelectorAll('.tab-panel');

tabButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    const target = btn.dataset.tab;
    tabButtons.forEach((b) => b.classList.toggle('active', b === btn));
    tabPanels.forEach((p) => {
      p.hidden = p.id !== `tab-${target}`;
    });
  });
});

async function loadAllDashboardData() {
  try {
    const [itemsRes, receivedRes, claimsRes, notifRes] = await Promise.all([
      apiRequest('/items/mine'),
      apiRequest('/claims/received'),
      apiRequest('/claims/mine'),
      apiRequest('/notifications'),
    ]);

    document.getElementById('dash-items-count').textContent = String(itemsRes.data.length);
    document.getElementById('dash-received-count').textContent = String(receivedRes.data.length);
    document.getElementById('dash-claims-count').textContent = String(claimsRes.data.length);
    document.getElementById('dash-notif-count').textContent = String(notifRes.unreadCount);

    renderMyItems(itemsRes.data);
    renderReceivedClaims(receivedRes.data);
    renderMyClaims(claimsRes.data);
    renderNotifications(notifRes.data);
  } catch (err) {
    showToast(err.message, 'error');
  }
}

function renderMyItems(items) {
  const tbody = document.getElementById('my-items-body');
  if (!items.length) {
    tbody.innerHTML = '<tr><td colspan="7" class="field-hint">You have not reported any items yet.</td></tr>';
    return;
  }

  tbody.innerHTML = items
    .map(
      (item) => `
      <tr>
        <td><a href="/item.html?id=${encodeURIComponent(item._id)}"><strong>${escapeHtml(item.title)}</strong></a></td>
        <td>${renderTypeBadge(item.type)}</td>
        <td>${escapeHtml(item.building)}</td>
        <td>${formatDate(item.incidentDate)}</td>
        <td>${renderStatusBadge(item.status)}</td>
        <td>${item.claimCount || 0} (${item.pendingClaimCount || 0} pending)</td>
        <td>
          <div style="display:flex;gap:0.35rem;flex-wrap:wrap;">
            <a href="/report.html?edit=${encodeURIComponent(item._id)}" class="btn btn-outline btn-sm">Edit</a>
            ${
              item.status !== 'resolved'
                ? `<button type="button" class="btn btn-success btn-sm resolve-item-btn" data-id="${escapeHtml(item._id)}">Resolve</button>`
                : ''
            }
            <button type="button" class="btn btn-danger btn-sm delete-item-btn" data-id="${escapeHtml(item._id)}">Delete</button>
          </div>
        </td>
      </tr>
    `
    )
    .join('');

  tbody.querySelectorAll('.resolve-item-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        await apiRequest(`/items/${encodeURIComponent(btn.dataset.id)}`, {
          method: 'PUT',
          body: JSON.stringify({ status: 'resolved' }),
        });
        showToast('Item marked as resolved.', 'success');
        await loadAllDashboardData();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });

  tbody.querySelectorAll('.delete-item-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      if (!window.confirm('Delete this listing permanently?')) return;
      try {
        await apiRequest(`/items/${encodeURIComponent(btn.dataset.id)}`, { method: 'DELETE' });
        showToast('Listing deleted.', 'success');
        await loadAllDashboardData();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });
}

function renderReceivedClaims(claims) {
  const tbody = document.getElementById('received-claims-body');
  if (!claims.length) {
    tbody.innerHTML = '<tr><td colspan="6" class="field-hint">No incoming claims on your listings yet.</td></tr>';
    return;
  }

  tbody.innerHTML = claims
    .map(
      (c) => `
      <tr>
        <td><a href="/item.html?id=${encodeURIComponent(c.item?._id || '')}">${escapeHtml(c.item?.title || 'Item')}</a></td>
        <td>
          <strong>${escapeHtml(c.claimant?.name || 'User')}</strong><br />
          <span class="field-hint">${escapeHtml(c.claimant?.studentId || '')}</span>
        </td>
        <td>
          ${escapeHtml(c.message)}
          ${c.proofDetails ? `<div class="field-hint"><strong>Proof:</strong> ${escapeHtml(c.proofDetails)}</div>` : ''}
        </td>
        <td>${escapeHtml(c.contactInfo)}</td>
        <td>${renderStatusBadge(c.status)}</td>
        <td>
          ${
            c.status === 'pending'
              ? `<div style="display:flex;gap:0.35rem;">
                   <button type="button" class="btn btn-success btn-sm review-btn" data-id="${escapeHtml(c._id)}" data-status="approved">Approve</button>
                   <button type="button" class="btn btn-danger btn-sm review-btn" data-id="${escapeHtml(c._id)}" data-status="rejected">Reject</button>
                 </div>`
              : `<span class="field-hint">${escapeHtml(c.reviewNote || 'Done')}</span>`
          }
        </td>
      </tr>
    `
    )
    .join('');

  tbody.querySelectorAll('.review-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const status = btn.dataset.status;
      const reviewNote = window.prompt(`Optional note for ${status} claim:`) || '';
      try {
        await apiRequest(`/claims/${encodeURIComponent(btn.dataset.id)}/status`, {
          method: 'PATCH',
          body: JSON.stringify({ status, reviewNote }),
        });
        showToast(`Claim ${status}.`, 'success');
        await loadAllDashboardData();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });
}

function renderMyClaims(claims) {
  const tbody = document.getElementById('my-claims-body');
  if (!claims.length) {
    tbody.innerHTML = '<tr><td colspan="6" class="field-hint">You have not submitted any claims yet.</td></tr>';
    return;
  }

  tbody.innerHTML = claims
    .map(
      (c) => `
      <tr>
        <td>
          ${
            c.item
              ? `<a href="/item.html?id=${encodeURIComponent(c.item._id)}"><strong>${escapeHtml(c.item.title)}</strong></a>`
              : 'Deleted Item'
          }
        </td>
        <td>${escapeHtml(c.item?.building || '-')}</td>
        <td>${escapeHtml(c.message)}</td>
        <td>${renderStatusBadge(c.status)}</td>
        <td>${escapeHtml(c.reviewNote || '-')}</td>
        <td>
          ${
            c.status === 'pending'
              ? `<button type="button" class="btn btn-outline btn-sm withdraw-btn" data-id="${escapeHtml(c._id)}">Withdraw</button>`
              : '-'
          }
        </td>
      </tr>
    `
    )
    .join('');

  tbody.querySelectorAll('.withdraw-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      if (!window.confirm('Withdraw this pending claim?')) return;
      try {
        await apiRequest(`/claims/${encodeURIComponent(btn.dataset.id)}/status`, {
          method: 'PATCH',
          body: JSON.stringify({ status: 'withdrawn' }),
        });
        showToast('Claim withdrawn.', 'success');
        await loadAllDashboardData();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });
}

function renderNotifications(notifications) {
  const listEl = document.getElementById('my-notifications-list');
  if (!notifications.length) {
    listEl.innerHTML = '<p class="field-hint">No notifications yet.</p>';
    return;
  }

  listEl.innerHTML = notifications
    .map(
      (n) => `
      <div class="notif-item ${n.isRead ? '' : 'unread'}" style="border:1px solid var(--border);padding:0.75rem;margin-bottom:0.5rem;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;">
          <strong>${escapeHtml(n.title)}</strong>
          <span class="field-hint">${formatDate(n.createdAt)}</span>
        </div>
        <p style="margin:0.3rem 0;">${escapeHtml(n.message)}</p>
        <div style="display:flex;gap:0.75rem;align-items:center;">
          ${
            n.relatedItem
              ? `<a href="/item.html?id=${encodeURIComponent(n.relatedItem._id || n.relatedItem)}">Open item</a>`
              : ''
          }
          ${
            !n.isRead
              ? `<button type="button" class="btn btn-outline btn-sm mark-read-btn" data-id="${escapeHtml(n._id)}">Mark read</button>`
              : ''
          }
        </div>
      </div>
    `
    )
    .join('');

  listEl.querySelectorAll('.mark-read-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      await apiRequest(`/notifications/${encodeURIComponent(btn.dataset.id)}/read`, { method: 'PATCH' });
      await loadAllDashboardData();
    });
  });
}

document.getElementById('dash-mark-all-read')?.addEventListener('click', async () => {
  await apiRequest('/notifications/read-all', { method: 'PATCH' });
  showToast('All notifications marked read.', 'success');
  await loadAllDashboardData();
});

function populateProfileForm(user) {
  if (!user) return;
  document.getElementById('welcome-subtitle').textContent = `Signed in as ${user.name} (${user.email})`;
  document.getElementById('prof-name').value = user.name || '';
  document.getElementById('prof-email').value = user.email || '';
  document.getElementById('prof-studentId').value = user.studentId || '';
  document.getElementById('prof-department').value = user.department || '';
  document.getElementById('prof-phone').value = user.phone || '';
}

document.getElementById('profile-form')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    const res = await apiRequest('/auth/me', {
      method: 'PATCH',
      body: JSON.stringify({
        name: document.getElementById('prof-name').value.trim(),
        studentId: document.getElementById('prof-studentId').value.trim(),
        department: document.getElementById('prof-department').value.trim(),
        phone: document.getElementById('prof-phone').value.trim(),
      }),
    });
    localStorage.setItem('clf_user', JSON.stringify(res.user));
    populateProfileForm(res.user);
    showToast('Profile updated!', 'success');
  } catch (err) {
    showToast(err.message, 'error');
  }
});

async function init() {
  await initNavbar('dashboard');
  const freshUser = (await refreshCurrentUser()) || getUser();
  populateProfileForm(freshUser);
  await loadAllDashboardData();
}

init();
