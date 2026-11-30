import { apiRequest } from './api.js';
import { initNavbar, renderItemCard, showToast } from './ui.js';

const state = {
  q: '',
  type: '',
  category: '',
  building: '',
  status: '',
  sort: 'newest',
  page: 1,
  limit: 9,
};

const searchInput = document.getElementById('search-input');
const typeFilter = document.getElementById('type-filter');
const categoryFilter = document.getElementById('category-filter');
const buildingFilter = document.getElementById('building-filter');
const statusFilter = document.getElementById('status-filter');
const sortFilter = document.getElementById('sort-filter');
const resetBtn = document.getElementById('reset-filters-btn');
const itemsGrid = document.getElementById('items-grid');
const resultsCount = document.getElementById('results-count');
const paginationEl = document.getElementById('pagination');

let debounceTimer = null;

async function loadMetadata() {
  try {
    const meta = await apiRequest('/items/meta');
    meta.categories.forEach((cat) => {
      const opt = document.createElement('option');
      opt.value = cat;
      opt.textContent = cat;
      categoryFilter.appendChild(opt);
    });
    meta.buildings.forEach((bld) => {
      const opt = document.createElement('option');
      opt.value = bld;
      opt.textContent = bld;
      buildingFilter.appendChild(opt);
    });
  } catch (err) {
    showToast('Failed to load filter options.', 'error');
  }
}

async function loadHeroSummary() {
  try {
    const [lostRes, foundRes, resolvedRes] = await Promise.all([
      apiRequest('/items?type=lost&status=open&limit=1'),
      apiRequest('/items?type=found&status=open&limit=1'),
      apiRequest('/items?status=resolved&limit=1'),
    ]);
    document.getElementById('stat-lost').textContent = String(lostRes.pagination.total);
    document.getElementById('stat-found').textContent = String(foundRes.pagination.total);
    document.getElementById('stat-resolved').textContent = String(resolvedRes.pagination.total);
  } catch {
    // Non-blocking stats fallback
  }
}

async function loadItems() {
  itemsGrid.innerHTML = '<div class="empty-state">Loading campus listings...</div>';
  const params = new URLSearchParams();
  Object.entries(state).forEach(([key, val]) => {
    if (val !== '' && val !== null && val !== undefined) {
      params.set(key, String(val));
    }
  });

  try {
    const res = await apiRequest(`/items?${params.toString()}`);
    const { data, pagination } = res;

    resultsCount.textContent = `Showing ${data.length} of ${pagination.total} item${
      pagination.total === 1 ? '' : 's'
    }`;

    if (!data.length) {
      itemsGrid.innerHTML = `
        <div class="empty-state" style="grid-column: 1 / -1;">
          <h3 style="margin-top:0;">No matching items found</h3>
          <p>Try adjusting your search keywords or campus building filters.</p>
          <a href="/report.html" class="btn btn-primary">Report an Item</a>
        </div>
      `;
      paginationEl.innerHTML = '';
      return;
    }

    itemsGrid.innerHTML = data.map(renderItemCard).join('');
    renderPagination(pagination);
  } catch (err) {
    itemsGrid.innerHTML = `<div class="alert alert-danger" style="grid-column:1 / -1;">${err.message}</div>`;
  }
}

function renderPagination({ page, pages }) {
  if (pages <= 1) {
    paginationEl.innerHTML = '';
    return;
  }

  paginationEl.innerHTML = `
    <button type="button" class="btn btn-outline btn-sm" id="prev-page-btn" ${page <= 1 ? 'disabled' : ''}>
      Previous
    </button>
    <span class="field-hint">Page ${page} of ${pages}</span>
    <button type="button" class="btn btn-outline btn-sm" id="next-page-btn" ${page >= pages ? 'disabled' : ''}>
      Next
    </button>
  `;

  document.getElementById('prev-page-btn')?.addEventListener('click', () => {
    if (state.page > 1) {
      state.page -= 1;
      loadItems();
    }
  });
  document.getElementById('next-page-btn')?.addEventListener('click', () => {
    if (state.page < pages) {
      state.page += 1;
      loadItems();
    }
  });
}

function bindEvents() {
  searchInput.addEventListener('input', () => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      state.q = searchInput.value.trim();
      state.page = 1;
      loadItems();
    }, 280);
  });

  [
    [typeFilter, 'type'],
    [categoryFilter, 'category'],
    [buildingFilter, 'building'],
    [statusFilter, 'status'],
    [sortFilter, 'sort'],
  ].forEach(([el, key]) => {
    el.addEventListener('change', () => {
      state[key] = el.value;
      state.page = 1;
      loadItems();
    });
  });

  resetBtn.addEventListener('click', () => {
    searchInput.value = '';
    typeFilter.value = '';
    categoryFilter.value = '';
    buildingFilter.value = '';
    statusFilter.value = '';
    sortFilter.value = 'newest';
    Object.assign(state, {
      q: '',
      type: '',
      category: '',
      building: '',
      status: '',
      sort: 'newest',
      page: 1,
    });
    loadItems();
  });
}

async function init() {
  await initNavbar('home');
  bindEvents();
  await Promise.all([loadMetadata(), loadHeroSummary(), loadItems()]);
}

init();
