import { apiRequest } from './api.js';
import { getUser, isLoggedIn } from './auth.js';
import {
  escapeHtml,
  formatDate,
  initNavbar,
  renderStatusBadge,
  renderTypeBadge,
  showToast,
} from './ui.js';

const params = new URLSearchParams(window.location.search);
const itemId = params.get('id');

const detailContainer = document.getElementById('item-detail-container');
const claimSection = document.getElementById('claim-section');
const reviewSection = document.getElementById('claims-review-section');

async function loadItem() {
  if (!itemId) {
    detailContainer.innerHTML = '<div class="alert alert-danger">No item ID specified.</div>';
    return;
  }

  try {
    const res = await apiRequest(`/items/${encodeURIComponent(itemId)}`);
    const item = res.data;
    const currentUser = getUser();
    const isOwner =
      currentUser && item.reportedBy && String(item.reportedBy._id) === String(currentUser.id);
    const isAdmin = currentUser && currentUser.role === 'admin';

    const imageHtml = item.imageUrl
      ? `<img src="${escapeHtml(item.imageUrl)}" alt="${escapeHtml(item.title)}" />`
      : `<div style="padding:3rem 1.5rem;text-align:center;color:var(--text-muted);">
           <strong>${escapeHtml(item.category)}</strong>
           <p style="margin:0.4rem 0 0;">No image provided for this listing.</p>
         </div>`;

    const ownerControls =
      isOwner || isAdmin
        ? `
        <div style="display:flex;flex-wrap:wrap;gap:0.5rem;margin-top:1.25rem;padding-top:1rem;border-top:1px solid var(--border);">
          <a href="/report.html?edit=${encodeURIComponent(item._id)}" class="btn btn-outline btn-sm">Edit Listing</a>
          ${
            item.status !== 'resolved'
              ? `<button type="button" class="btn btn-success btn-sm" id="mark-resolved-btn">Mark as Resolved</button>`
              : `<button type="button" class="btn btn-outline btn-sm" id="reopen-item-btn">Reopen Listing</button>`
          }
          <button type="button" class="btn btn-danger btn-sm" id="delete-item-btn">Delete Listing</button>
        </div>
      `
        : '';

    detailContainer.innerHTML = `
      <div class="card detail-grid">
        <div class="detail-image">${imageHtml}</div>
        <div>
          <div class="badge-row" style="margin-bottom:0.75rem;">
            ${renderTypeBadge(item.type)}
            ${renderStatusBadge(item.status)}
            <span class="badge badge-category">${escapeHtml(item.category)}</span>
          </div>
          <h1 style="margin:0 0 0.75rem;font-size:1.55rem;">${escapeHtml(item.title)}</h1>
          <p style="margin:0 0 1rem;color:var(--text);">${escapeHtml(item.description)}</p>

          <dl style="display:grid;grid-template-columns:130px 1fr;gap:0.45rem 0.75rem;font-size:0.92rem;margin:0;">
            <dt style="font-weight:600;color:var(--text-muted);">Building</dt>
            <dd style="margin:0;">${escapeHtml(item.building)}</dd>
            <dt style="font-weight:600;color:var(--text-muted);">Specific Spot</dt>
            <dd style="margin:0;">${escapeHtml(item.location)}</dd>
            <dt style="font-weight:600;color:var(--text-muted);">Incident Date</dt>
            <dd style="margin:0;">${formatDate(item.incidentDate)}</dd>
            <dt style="font-weight:600;color:var(--text-muted);">Reported On</dt>
            <dd style="margin:0;">${formatDate(item.createdAt)}</dd>
            <dt style="font-weight:600;color:var(--text-muted);">Reported By</dt>
            <dd style="margin:0;">${escapeHtml(item.reportedBy?.name || 'Campus User')} ${
              item.reportedBy?.studentId ? `(${escapeHtml(item.reportedBy.studentId)})` : ''
            }</dd>
            ${
              item.contactNote
                ? `<dt style="font-weight:600;color:var(--text-muted);">Pickup / Note</dt>
                   <dd style="margin:0;">${escapeHtml(item.contactNote)}</dd>`
                : ''
            }
            <dt style="font-weight:600;color:var(--text-muted);">Total Claims</dt>
            <dd style="margin:0;">${item.claimCount || 0}</dd>
          </dl>
          ${ownerControls}
        </div>
      </div>
    `;

    bindOwnerActions(item);
    renderClaimArea(item, isOwner, isAdmin);
    renderReviewArea(item, isOwner || isAdmin);
  } catch (err) {
    detailContainer.innerHTML = `<div class="alert alert-danger">${escapeHtml(err.message)}</div>`;
  }
}

function bindOwnerActions(item) {
  document.getElementById('mark-resolved-btn')?.addEventListener('click', async () => {
    try {
      await apiRequest(`/items/${encodeURIComponent(item._id)}`, {
        method: 'PUT',
        body: JSON.stringify({ status: 'resolved' }),
      });
      showToast('Item marked as resolved!', 'success');
      await loadItem();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  document.getElementById('reopen-item-btn')?.addEventListener('click', async () => {
    try {
      await apiRequest(`/items/${encodeURIComponent(item._id)}`, {
        method: 'PUT',
        body: JSON.stringify({ status: 'open' }),
      });
      showToast('Listing reopened.', 'success');
      await loadItem();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  document.getElementById('delete-item-btn')?.addEventListener('click', async () => {
    if (!window.confirm('Delete this item listing and its claims permanently?')) return;
    try {
      await apiRequest(`/items/${encodeURIComponent(item._id)}`, { method: 'DELETE' });
      showToast('Listing deleted.', 'success');
      window.location.href = '/dashboard.html';
    } catch (err) {
      showToast(err.message, 'error');
    }
  });
}

function renderClaimArea(item, isOwner, isAdmin) {
  if (isOwner) {
    claimSection.hidden = true;
    return;
  }

  claimSection.hidden = false;

  if (!isLoggedIn()) {
    const nextUrl = encodeURIComponent(window.location.pathname + window.location.search);
    claimSection.innerHTML = `
      <div class="card">
        <h2 style="margin-top:0;">Submit a Claim</h2>
        <p>Please <a href="/login.html?next=${nextUrl}">log in</a> to submit a verified claim or recovery message for this item.</p>
      </div>
    `;
    return;
  }

  if (item.myClaim) {
    claimSection.innerHTML = `
      <div class="card">
        <h2 style="margin-top:0;">Your Claim Status</h2>
        <p>Status: ${renderStatusBadge(item.myClaim.status)}</p>
        <p><strong>Your Message:</strong> ${escapeHtml(item.myClaim.message)}</p>
        ${
          item.myClaim.reviewNote
            ? `<p><strong>Reviewer Note:</strong> ${escapeHtml(item.myClaim.reviewNote)}</p>`
            : ''
        }
      </div>
    `;
    return;
  }

  if (item.status === 'resolved') {
    claimSection.innerHTML = `
      <div class="alert alert-info">This listing is marked as resolved and is no longer accepting claims.</div>
    `;
    return;
  }

  if (isAdmin) {
    // Admins can still review claims below; show concise note here
    claimSection.hidden = true;
    return;
  }

  const user = getUser();
  claimSection.innerHTML = `
    <div class="card">
      <h2 style="margin-top:0;">${item.type === 'found' ? 'Claim This Found Item' : 'Report That You Found This Item'}</h2>
      <p class="field-hint">Provide specific proof or identifying details so the reporter can verify your request.</p>
      <div id="claim-error" class="alert alert-danger" hidden></div>
      <form id="claim-form" novalidate>
        <div class="form-group">
          <label for="claim-message">Explanation / Recovery Message *</label>
          <textarea id="claim-message" rows="3" required minlength="10" placeholder="Explain how this item is yours or where you recovered it..."></textarea>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label for="claim-proof">Identifying Proof (Optional)</label>
            <input type="text" id="claim-proof" placeholder="e.g., Lockscreen photo, initials, serial last 4 digits" />
          </div>
          <div class="form-group">
            <label for="claim-contact">Contact Details *</label>
            <input type="text" id="claim-contact" required value="${escapeHtml(user?.email || '')}" placeholder="Email or phone number" />
          </div>
        </div>
        <button type="submit" class="btn btn-primary" id="claim-submit-btn">Submit Claim Request</button>
      </form>
    </div>
  `;

  document.getElementById('claim-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const errBox = document.getElementById('claim-error');
    const submitBtn = document.getElementById('claim-submit-btn');
    errBox.hidden = true;

    const message = document.getElementById('claim-message').value.trim();
    const proofDetails = document.getElementById('claim-proof').value.trim();
    const contactInfo = document.getElementById('claim-contact').value.trim();

    if (message.length < 10 || !contactInfo) {
      errBox.textContent = 'Please provide at least 10 characters in your message and valid contact info.';
      errBox.hidden = false;
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = 'Submitting...';

    try {
      await apiRequest('/claims', {
        method: 'POST',
        body: JSON.stringify({ itemId: item._id, message, proofDetails, contactInfo }),
      });
      showToast('Claim submitted successfully!', 'success');
      await loadItem();
    } catch (err) {
      errBox.textContent = err.message;
      errBox.hidden = false;
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Submit Claim Request';
    }
  });
}

function renderReviewArea(item, canReview) {
  if (!canReview) {
    reviewSection.hidden = true;
    return;
  }

  reviewSection.hidden = false;
  const claims = item.claims || [];

  if (!claims.length) {
    reviewSection.innerHTML = `
      <div class="card">
        <h2 style="margin-top:0;">Claims Received</h2>
        <p class="field-hint">No claims have been submitted for this listing yet.</p>
      </div>
    `;
    return;
  }

  const rows = claims
    .map(
      (c) => `
      <tr>
        <td>
          <strong>${escapeHtml(c.claimant?.name || 'Unknown')}</strong><br />
          <span class="field-hint">${escapeHtml(c.claimant?.email || '')} ${
            c.claimant?.studentId ? `&bull; ${escapeHtml(c.claimant.studentId)}` : ''
          }</span>
        </td>
        <td>
          <p style="margin:0 0 0.25rem;">${escapeHtml(c.message)}</p>
          ${c.proofDetails ? `<span class="field-hint"><strong>Proof:</strong> ${escapeHtml(c.proofDetails)}</span>` : ''}
        </td>
        <td>${escapeHtml(c.contactInfo)}</td>
        <td>${renderStatusBadge(c.status)}</td>
        <td>
          ${
            c.status === 'pending'
              ? `<div style="display:flex;gap:0.4rem;flex-wrap:wrap;">
                   <button type="button" class="btn btn-success btn-sm review-claim-btn" data-id="${escapeHtml(c._id)}" data-status="approved">Approve</button>
                   <button type="button" class="btn btn-danger btn-sm review-claim-btn" data-id="${escapeHtml(c._id)}" data-status="rejected">Reject</button>
                 </div>`
              : `<span class="field-hint">${escapeHtml(c.reviewNote || 'Reviewed')}</span>`
          }
        </td>
      </tr>
    `
    )
    .join('');

  reviewSection.innerHTML = `
    <div class="card">
      <h2 style="margin-top:0;">Claims Received (${claims.length})</h2>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Claimant</th>
              <th>Claim &amp; Proof</th>
              <th>Contact</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    </div>
  `;

  reviewSection.querySelectorAll('.review-claim-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const claimId = btn.dataset.id;
      const status = btn.dataset.status;
      const reviewNote =
        status === 'rejected'
          ? window.prompt('Optional reason for rejection:') || ''
          : window.prompt('Optional handoff note for claimant:') || 'Approved by reporter.';

      try {
        await apiRequest(`/claims/${encodeURIComponent(claimId)}/status`, {
          method: 'PATCH',
          body: JSON.stringify({ status, reviewNote }),
        });
        showToast(`Claim ${status}.`, 'success');
        await loadItem();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });
}

async function init() {
  await initNavbar();
  await loadItem();
}

init();
