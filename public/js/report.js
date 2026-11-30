import { apiRequest } from './api.js';
import { requireAuth } from './auth.js';
import { escapeHtml, formatDate, initNavbar, showToast } from './ui.js';

if (!requireAuth()) {
  throw new Error('Authentication required');
}

const params = new URLSearchParams(window.location.search);
const editId = params.get('edit');
const presetType = params.get('type');

const form = document.getElementById('report-form');
const pageHeading = document.getElementById('page-heading');
const typeSelect = document.getElementById('type');
const categorySelect = document.getElementById('category');
const buildingSelect = document.getElementById('building');
const titleInput = document.getElementById('title');
const locationInput = document.getElementById('location');
const dateInput = document.getElementById('incidentDate');
const contactNoteInput = document.getElementById('contactNote');
const descInput = document.getElementById('description');
const imageFileInput = document.getElementById('imageFile');
const imageUrlInput = document.getElementById('imageUrl');
const previewWrap = document.getElementById('image-preview');
const previewImg = document.getElementById('preview-img');
const duplicateAlert = document.getElementById('duplicate-alert');
const errorBox = document.getElementById('report-error');
const submitBtn = document.getElementById('report-submit-btn');

let dupTimer = null;

async function loadMeta() {
  const meta = await apiRequest('/items/meta');
  meta.categories.forEach((cat) => {
    const opt = document.createElement('option');
    opt.value = cat;
    opt.textContent = cat;
    categorySelect.appendChild(opt);
  });
  meta.buildings.forEach((bld) => {
    const opt = document.createElement('option');
    opt.value = bld;
    opt.textContent = bld;
    buildingSelect.appendChild(opt);
  });
}

async function checkDuplicates() {
  if (editId) return;
  const title = titleInput.value.trim();
  const category = categorySelect.value;
  const type = typeSelect.value;
  const building = buildingSelect.value;

  if (title.length < 3 && !category) {
    duplicateAlert.hidden = true;
    return;
  }

  try {
    const q = new URLSearchParams({ title, category, type, building });
    const res = await apiRequest(`/items/check-duplicates?${q.toString()}`);
    if (!res.matches.length) {
      duplicateAlert.hidden = true;
      return;
    }

    const itemsHtml = res.matches
      .slice(0, 3)
      .map((m) => {
        const label = m.matchKind === 'potential_match' ? 'Possible Match' : 'Similar Listing';
        return `
          <li style="margin-bottom:0.3rem;">
            <strong>[${label}]</strong>
            <a href="/item.html?id=${encodeURIComponent(m._id)}" target="_blank">${escapeHtml(m.title)}</a>
            (${escapeHtml(m.type.toUpperCase())} &bull; ${escapeHtml(m.building)} &bull; ${formatDate(m.incidentDate)})
          </li>
        `;
      })
      .join('');

    duplicateAlert.innerHTML = `
      <strong>Heads up! Similar or matching items already exist:</strong>
      <ul style="margin:0.4rem 0 0;padding-left:1.2rem;">${itemsHtml}</ul>
    `;
    duplicateAlert.hidden = false;
  } catch {
    // Non-blocking alert check
  }
}

function scheduleDuplicateCheck() {
  clearTimeout(dupTimer);
  dupTimer = setTimeout(checkDuplicates, 350);
}

async function loadExistingForEdit() {
  if (!editId) return;
  pageHeading.textContent = 'Edit Item Report';
  submitBtn.textContent = 'Save Changes';

  try {
    const res = await apiRequest(`/items/${encodeURIComponent(editId)}`);
    const item = res.data;
    typeSelect.value = item.type;
    categorySelect.value = item.category;
    titleInput.value = item.title;
    buildingSelect.value = item.building;
    locationInput.value = item.location;
    dateInput.value = item.incidentDate ? item.incidentDate.slice(0, 10) : '';
    contactNoteInput.value = item.contactNote || '';
    descInput.value = item.description;
    if (item.imageUrl) {
      if (item.imageUrl.startsWith('http')) {
        imageUrlInput.value = item.imageUrl;
      }
      previewImg.src = item.imageUrl;
      previewWrap.hidden = false;
    }
  } catch (err) {
    errorBox.textContent = err.message;
    errorBox.hidden = false;
  }
}

imageFileInput.addEventListener('change', () => {
  const file = imageFileInput.files[0];
  if (!file) {
    previewWrap.hidden = true;
    return;
  }
  const reader = new FileReader();
  reader.onload = () => {
    previewImg.src = String(reader.result);
    previewWrap.hidden = false;
  };
  reader.readAsDataURL(file);
});

imageUrlInput.addEventListener('input', () => {
  const url = imageUrlInput.value.trim();
  if (url && !imageFileInput.files.length) {
    previewImg.src = url;
    previewWrap.hidden = false;
  }
});

[titleInput, categorySelect, typeSelect, buildingSelect].forEach((el) => {
  el.addEventListener('input', scheduleDuplicateCheck);
  el.addEventListener('change', scheduleDuplicateCheck);
});

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  errorBox.hidden = true;

  if (!form.checkValidity()) {
    errorBox.textContent = 'Please fill out all required fields properly (description min 10 chars).';
    errorBox.hidden = false;
    return;
  }

  const formData = new FormData();
  formData.append('type', typeSelect.value);
  formData.append('category', categorySelect.value);
  formData.append('title', titleInput.value.trim());
  formData.append('building', buildingSelect.value);
  formData.append('location', locationInput.value.trim());
  formData.append('incidentDate', dateInput.value);
  formData.append('contactNote', contactNoteInput.value.trim());
  formData.append('description', descInput.value.trim());

  if (imageFileInput.files[0]) {
    formData.append('image', imageFileInput.files[0]);
  } else if (imageUrlInput.value.trim()) {
    formData.append('imageUrl', imageUrlInput.value.trim());
  }

  submitBtn.disabled = true;
  submitBtn.textContent = editId ? 'Saving...' : 'Submitting...';

  try {
    const res = await apiRequest(editId ? `/items/${encodeURIComponent(editId)}` : '/items', {
      method: editId ? 'PUT' : 'POST',
      body: formData,
    });

    showToast(editId ? 'Item updated!' : 'Item reported successfully!', 'success');
    window.location.href = `/item.html?id=${encodeURIComponent(res.data._id)}`;
  } catch (err) {
    errorBox.textContent = err.message;
    errorBox.hidden = false;
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = editId ? 'Save Changes' : 'Submit Report';
  }
});

async function init() {
  await initNavbar('report');
  await loadMeta();
  if (presetType === 'lost' || presetType === 'found') {
    typeSelect.value = presetType;
  }
  if (!editId) {
    dateInput.value = new Date().toISOString().slice(0, 10);
  }
  await loadExistingForEdit();
}

init();
