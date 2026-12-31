/*
 * Travel Planner Frontend Logic
 * Connects directly to /api/trips (Spring Boot + MySQL).
 * Design interactions adapted from charlielucas/travel-planning-dashboard (MIT License).
 */

(() => {
  'use strict';

  // Update this URL if your Spring Boot backend runs on a different host or port.
  const API_BASE = 'http://localhost:8080/api/trips';
  const THEME_STORAGE_KEY = 'travel-planner-theme';
  const VIEW_STORAGE_KEY = 'travel-planner-view';
  const MONTH_NAMES = [
    '', 'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];
  const MONTH_SHORT = [
    '', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
  ];
  const TONES = ['forest', 'coastal', 'sunset', 'slate', 'pine'];

  const state = {
    trips: [],
    allYears: new Set(),
    totalCount: null,
    view: loadPreference(VIEW_STORAGE_KEY, 'cards') === 'timeline' ? 'timeline' : 'cards',
    filters: {
      destination: '',
      month: '',
      year: ''
    },
    editingId: null,
    detailTripId: null,
    deletingTrip: null,
    isLoading: false,
    abortController: null,
    lastFocusedElement: null,
    activeDialog: null
  };

  // DOM References
  const el = {
    themeToggle: document.getElementById('theme-toggle'),
    printBtn: document.getElementById('print-button'),
    newTripBtn: document.getElementById('new-trip-btn'),
    searchInput: document.getElementById('search-input'),
    searchClear: document.getElementById('search-clear'),
    searchHint: document.getElementById('search-shortcut-hint'),
    monthFilter: document.getElementById('month-filter'),
    yearFilter: document.getElementById('year-filter'),
    yearPills: document.getElementById('year-pills'),
    clearFiltersRail: document.getElementById('clear-filters-rail'),
    railCount: document.getElementById('rail-count'),
    tripRailList: document.getElementById('trip-rail-list'),
    resultsEyebrow: document.getElementById('results-eyebrow'),
    resultsHeading: document.getElementById('results-heading'),
    viewButtons: Array.from(document.querySelectorAll('.segment[data-view]')),
    statCount: document.getElementById('stat-count'),
    statCountSub: document.getElementById('stat-count-sub'),
    statBudget: document.getElementById('stat-budget'),
    statBudgetSub: document.getElementById('stat-budget-sub'),
    statNext: document.getElementById('stat-next'),
    statNextSub: document.getElementById('stat-next-sub'),
    activeFilters: document.getElementById('active-filters'),
    tripsRegion: document.getElementById('trips-region'),

    // Create/Edit Drawer
    formDrawer: document.getElementById('form-drawer'),
    formDrawerEyebrow: document.getElementById('form-drawer-eyebrow'),
    formDrawerTitle: document.getElementById('form-drawer-title'),
    tripForm: document.getElementById('trip-form'),
    formAlert: document.getElementById('form-alert'),
    titleInput: document.getElementById('trip-title'),
    destInput: document.getElementById('trip-destination'),
    startInput: document.getElementById('trip-start'),
    endInput: document.getElementById('trip-end'),
    budgetInput: document.getElementById('trip-budget'),
    notesInput: document.getElementById('trip-notes'),
    titleCounter: document.getElementById('title-counter'),
    destCounter: document.getElementById('destination-counter'),
    durationPreview: document.getElementById('duration-preview'),
    saveTripBtn: document.getElementById('save-trip-btn'),
    saveTripLabel: document.getElementById('save-trip-label'),

    // Detail Drawer
    detailDrawer: document.getElementById('detail-drawer'),
    detailBanner: document.getElementById('detail-banner'),
    detailDurationEyebrow: document.getElementById('detail-duration-eyebrow'),
    detailTitle: document.getElementById('detail-title'),
    detailDestination: document.getElementById('detail-destination'),
    detailStart: document.getElementById('detail-start'),
    detailEnd: document.getElementById('detail-end'),
    detailDuration: document.getElementById('detail-duration'),
    detailBudget: document.getElementById('detail-budget'),
    detailNotes: document.getElementById('detail-notes'),
    detailCreated: document.getElementById('detail-created'),
    detailUpdated: document.getElementById('detail-updated'),
    detailEditBtn: document.getElementById('detail-edit-btn'),
    detailDeleteBtn: document.getElementById('detail-delete-btn'),

    // Delete Modal
    deleteModal: document.getElementById('delete-modal'),
    deleteModalCopy: document.getElementById('delete-modal-copy'),
    confirmDeleteBtn: document.getElementById('confirm-delete-btn'),
    confirmDeleteLabel: document.getElementById('confirm-delete-label'),

    toastRegion: document.getElementById('toast-region')
  };

  // ---------- Utility Helpers ----------
  function loadPreference(key, fallback) {
    try {
      return localStorage.getItem(key) ?? fallback;
    } catch {
      return fallback;
    }
  }

  function savePreference(key, value) {
    try {
      localStorage.setItem(key, value);
    } catch {
      // Ignore storage failures (e.g., private browsing limits)
    }
  }

  function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, (char) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[char]));
  }

  function parseIsoDate(dateStr) {
    if (!dateStr || typeof dateStr !== 'string') return null;
    const parts = dateStr.split('-').map(Number);
    if (parts.length !== 3 || parts.some(Number.isNaN)) return null;
    return new Date(parts[0], parts[1] - 1, parts[2]);
  }

  function getDurationDays(startStr, endStr) {
    const start = parseIsoDate(startStr);
    const end = parseIsoDate(endStr);
    if (!start || !end) return null;
    const diffMs = end.getTime() - start.getTime();
    return Math.round(diffMs / 86400000) + 1;
  }

  function formatDuration(days) {
    if (!days || days < 1) return '';
    return days === 1 ? '1 day' : `${days} days`;
  }

  function formatShortDate(dateStr) {
    const d = parseIsoDate(dateStr);
    if (!d) return '';
    return `${MONTH_SHORT[d.getMonth() + 1]} ${d.getDate()}, ${d.getFullYear()}`;
  }

  function formatDateRange(startStr, endStr) {
    const s = parseIsoDate(startStr);
    const e = parseIsoDate(endStr);
    if (!s || !e) return '';
    const sameYear = s.getFullYear() === e.getFullYear();
    const sameMonth = sameYear && s.getMonth() === e.getMonth();
    const sameDay = sameMonth && s.getDate() === e.getDate();

    if (sameDay) {
      return `${MONTH_SHORT[s.getMonth() + 1]} ${s.getDate()}, ${s.getFullYear()}`;
    }
    if (sameMonth) {
      return `${MONTH_SHORT[s.getMonth() + 1]} ${s.getDate()}–${e.getDate()}, ${s.getFullYear()}`;
    }
    if (sameYear) {
      return `${MONTH_SHORT[s.getMonth() + 1]} ${s.getDate()} – ${MONTH_SHORT[e.getMonth() + 1]} ${e.getDate()}, ${s.getFullYear()}`;
    }
    return `${formatShortDate(startStr)} – ${formatShortDate(endStr)}`;
  }

  function formatCurrency(value) {
    const num = Number(value);
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: num % 1 === 0 ? 0 : 2,
      maximumFractionDigits: 2
    }).format(num);
  }

  function formatTimestamp(isoStr) {
    if (!isoStr) return '';
    const d = new Date(isoStr);
    if (Number.isNaN(d.getTime())) return isoStr;
    return d.toLocaleString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  function getToneForDestination(destination) {
    let hash = 0;
    const text = String(destination || '').toLowerCase();
    for (let i = 0; i < text.length; i++) {
      hash = (hash * 31 + text.charCodeAt(i)) >>> 0;
    }
    return TONES[hash % TONES.length];
  }

  function getBannerGradient(tone) {
    const map = {
      forest: 'linear-gradient(125deg, #134d3d 0%, #247862 100%)',
      coastal: 'linear-gradient(125deg, #1c4e6b 0%, #347ea8 100%)',
      sunset: 'linear-gradient(125deg, #9d452c 0%, #d76b4d 100%)',
      slate: 'linear-gradient(125deg, #273c3f 0%, #48686d 100%)',
      pine: 'linear-gradient(125deg, #2a4733 0%, #4e7a5a 100%)'
    };
    return map[tone] || map.forest;
  }

  function debounce(fn, delayMs) {
    let timerId = null;
    return (...args) => {
      clearTimeout(timerId);
      timerId = setTimeout(() => fn(...args), delayMs);
    };
  }

  function hasActiveFilters() {
    return Boolean(state.filters.destination.trim() || state.filters.month || state.filters.year);
  }

  // ---------- Icons (inline SVG, zero external CDN risk) ----------
  const ICONS = {
    pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"></path><circle cx="12" cy="10" r="3"></circle></svg>',
    calendar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"></rect><path d="M16 2v4M8 2v4M3 10h18"></path></svg>',
    wallet: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"></path><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"></path></svg>',
    compass: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"></polygon></svg>',
    edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"></path></svg>',
    trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"></path><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"></path><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"></path></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"></circle><path d="m21 21-4.3-4.3"></path></svg>',
    alert: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>'
  };

  // ---------- API Layer ----------
  async function apiRequest(url, options = {}) {
    const response = await fetch(url, {
      ...options,
      headers: {
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...(options.headers || {})
      }
    });

    if (response.status === 204) {
      return null;
    }

    const contentType = response.headers.get('content-type') || '';
    const data = contentType.includes('application/json') ? await response.json() : null;

    if (!response.ok) {
      const error = new Error(data?.message || `Request failed (${response.status})`);
      error.status = response.status;
      error.fieldErrors = data?.fieldErrors || null;
      throw error;
    }

    return data;
  }

  async function refreshMetadata() {
    try {
      const allTrips = await apiRequest(API_BASE);
      state.totalCount = Array.isArray(allTrips) ? allTrips.length : 0;
      const years = new Set();
      if (Array.isArray(allTrips)) {
        for (const trip of allTrips) {
          const parsed = parseIsoDate(trip.startDate);
          if (parsed) years.add(parsed.getFullYear());
        }
      }
      state.allYears = years;
      renderYearControls();
    } catch {
      // Non-fatal metadata refresh; main fetch handles error UI
    }
  }

  async function loadTrips({ showSkeleton = false } = {}) {
    if (state.abortController) {
      state.abortController.abort();
    }
    state.abortController = new AbortController();
    state.isLoading = true;

    if (showSkeleton) {
      renderSkeleton();
    }

    const params = new URLSearchParams();
    const dest = state.filters.destination.trim();
    if (dest) params.set('destination', dest);
    if (state.filters.month) params.set('month', state.filters.month);
    if (state.filters.year) params.set('year', state.filters.year);

    const url = params.toString() ? `${API_BASE}?${params.toString()}` : API_BASE;

    try {
      const trips = await apiRequest(url, { signal: state.abortController.signal });
      state.trips = Array.isArray(trips) ? trips : [];

      if (!hasActiveFilters()) {
        state.totalCount = state.trips.length;
        const years = new Set();
        for (const trip of state.trips) {
          const parsed = parseIsoDate(trip.startDate);
          if (parsed) years.add(parsed.getFullYear());
        }
        state.allYears = years;
        renderYearControls();
      }

      renderAll();
    } catch (error) {
      if (error.name === 'AbortError') return;
      renderErrorState(error.message || 'Unable to load trips from the server.');
      renderRailError();
    } finally {
      state.isLoading = false;
    }
  }

  // ---------- Rendering ----------
  function renderAll() {
    renderHeaderAndHeading();
    renderStats();
    renderActiveFilters();
    renderRail();
    renderTrips();
  }

  function renderYearControls() {
    const currentYear = new Date().getFullYear();
    const yearSet = new Set(state.allYears);
    for (let y = currentYear; y <= currentYear + 2; y++) {
      yearSet.add(y);
    }
    if (state.filters.year) {
      yearSet.add(Number(state.filters.year));
    }

    const sortedYears = Array.from(yearSet).sort((a, b) => a - b);
    const selectedYear = String(state.filters.year);

    el.yearFilter.innerHTML = [
      '<option value="">All years</option>',
      ...sortedYears.map((y) => `<option value="${y}"${String(y) === selectedYear ? ' selected' : ''}>${y}</option>`)
    ].join('');

    const pillYears = Array.from(state.allYears).sort((a, b) => a - b);
    if (pillYears.length > 0) {
      el.yearPills.innerHTML = [
        `<button type="button" class="year-pill${!selectedYear ? ' active' : ''}" data-year="">All</button>`,
        ...pillYears.map(
          (y) => `<button type="button" class="year-pill${String(y) === selectedYear ? ' active' : ''}" data-year="${y}">${y}</button>`
        )
      ].join('');
    } else {
      el.yearPills.innerHTML = '';
    }
  }

  function renderHeaderAndHeading() {
    const filtering = hasActiveFilters();
    el.clearFiltersRail.classList.toggle('hidden', !filtering);
    el.searchClear.classList.toggle('hidden', !state.filters.destination);
    el.searchHint.classList.toggle('hidden', Boolean(state.filters.destination));

    if (!filtering) {
      el.resultsEyebrow.textContent = 'Overview';
      el.resultsHeading.textContent = 'All trips';
      return;
    }

    el.resultsEyebrow.textContent = 'Filtered view';
    const parts = [];
    if (state.filters.destination.trim()) {
      parts.push(`"${state.filters.destination.trim()}"`);
    }
    if (state.filters.month) {
      parts.push(MONTH_NAMES[Number(state.filters.month)]);
    }
    if (state.filters.year) {
      parts.push(state.filters.year);
    }
    el.resultsHeading.textContent = parts.join(' · ');
  }

  function renderStats() {
    const count = state.trips.length;
    el.statCount.textContent = String(count);

    if (hasActiveFilters() && state.totalCount !== null) {
      el.statCountSub.textContent = `of ${state.totalCount} total saved`;
    } else {
      el.statCountSub.textContent = count === 1 ? '1 saved itinerary' : `${count} saved itineraries`;
    }

    let budgetSum = 0;
    let budgetedCount = 0;
    for (const trip of state.trips) {
      if (trip.budget !== null && trip.budget !== undefined) {
        budgetSum += Number(trip.budget);
        budgetedCount++;
      }
    }

    if (budgetedCount > 0) {
      el.statBudget.textContent = formatCurrency(budgetSum);
      el.statBudgetSub.textContent = budgetedCount === count
        ? `Across all ${count} trip${count === 1 ? '' : 's'}`
        : `Across ${budgetedCount} trip${budgetedCount === 1 ? '' : 's'} with budget`;
    } else {
      el.statBudget.textContent = '—';
      el.statBudgetSub.textContent = count === 0 ? 'No trips in view' : 'No budgets entered';
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const upcoming = state.trips
      .map((trip) => ({ trip, start: parseIsoDate(trip.startDate) }))
      .filter(({ start }) => start && start.getTime() >= today.getTime())
      .sort((a, b) => a.start.getTime() - b.start.getTime())[0];

    if (upcoming) {
      const daysUntil = Math.round((upcoming.start.getTime() - today.getTime()) / 86400000);
      el.statNext.textContent = `${MONTH_SHORT[upcoming.start.getMonth() + 1]} ${upcoming.start.getDate()}`;
      const when = daysUntil === 0 ? 'Today' : daysUntil === 1 ? 'Tomorrow' : `In ${daysUntil} days`;
      el.statNextSub.textContent = `${when} · ${upcoming.trip.destination}`;
    } else {
      el.statNext.textContent = '—';
      el.statNextSub.textContent = count === 0 ? 'Add a trip to begin' : 'No upcoming departures';
    }
  }

  function renderActiveFilters() {
    const chips = [];
    if (state.filters.destination.trim()) {
      chips.push({
        key: 'destination',
        label: `Destination: ${state.filters.destination.trim()}`
      });
    }
    if (state.filters.month) {
      chips.push({
        key: 'month',
        label: `Month: ${MONTH_NAMES[Number(state.filters.month)]}`
      });
    }
    if (state.filters.year) {
      chips.push({
        key: 'year',
        label: `Year: ${state.filters.year}`
      });
    }

    if (chips.length === 0) {
      el.activeFilters.classList.add('hidden');
      el.activeFilters.innerHTML = '';
      return;
    }

    el.activeFilters.classList.remove('hidden');
    el.activeFilters.innerHTML = [
      ...chips.map(
        (c) => `<span class="filter-chip">${escapeHtml(c.label)}<button type="button" data-clear-chip="${c.key}" aria-label="Remove ${escapeHtml(c.label)}">&times;</button></span>`
      ),
      '<button type="button" class="text-button" data-clear-all>Clear all</button>'
    ].join('');
  }

  function renderRail() {
    el.railCount.textContent = String(state.trips.length);
    if (state.trips.length === 0) {
      el.tripRailList.innerHTML = `<p class="rail-empty">${hasActiveFilters() ? 'No matching trips.' : 'No trips yet.'}</p>`;
      return;
    }

    el.tripRailList.innerHTML = state.trips.map((trip) => {
      const start = parseIsoDate(trip.startDate);
      const badge = start ? `${MONTH_SHORT[start.getMonth() + 1]}` : '—';
      return `
        <button type="button" class="rail-item" data-action="view" data-id="${trip.id}">
          <span class="rail-badge">${escapeHtml(badge)}</span>
          <span>
            <strong>${escapeHtml(trip.title)}</strong>
            <span>${escapeHtml(trip.destination)}</span>
          </span>
        </button>
      `;
    }).join('');
  }

  function renderRailError() {
    el.railCount.textContent = '!';
    el.tripRailList.innerHTML = '<p class="rail-empty">Could not load trip list.</p>';
  }

  function renderSkeleton() {
    el.tripsRegion.innerHTML = `
      <div class="cards-grid" aria-busy="true" aria-label="Loading trips">
        ${Array.from({ length: 3 }).map(() => `
          <div class="skeleton-card">
            <div class="skeleton skeleton-banner"></div>
            <div class="skeleton-content">
              <div class="skeleton skeleton-line title"></div>
              <div class="skeleton skeleton-line"></div>
              <div class="skeleton skeleton-line short"></div>
            </div>
          </div>
        `).join('')}
      </div>
    `;
  }

  function renderTrips() {
    if (state.trips.length === 0) {
      renderEmptyState();
      return;
    }

    if (state.view === 'timeline') {
      renderTimeline();
    } else {
      renderCards();
    }
  }

  function renderCards() {
    el.tripsRegion.innerHTML = `
      <div class="cards-grid">
        ${state.trips.map((trip, index) => {
          const tone = getToneForDestination(trip.destination);
          const days = getDurationDays(trip.startDate, trip.endDate);
          const budgetText = trip.budget !== null && trip.budget !== undefined
            ? formatCurrency(trip.budget)
            : 'No budget set';
          const notesHtml = trip.notes
            ? `<p class="card-notes">${escapeHtml(trip.notes)}</p>`
            : '';

          return `
            <article class="trip-card" style="animation-delay: ${Math.min(index * 35, 180)}ms">
              <div class="card-banner" data-tone="${tone}" data-action="view" data-id="${trip.id}" role="button" tabindex="0" aria-label="View details for ${escapeHtml(trip.title)}">
                <span class="card-icon">${ICONS.compass}</span>
                <span class="duration-pill">${escapeHtml(formatDuration(days))}</span>
              </div>

              <div class="card-body" data-action="view" data-id="${trip.id}">
                <h3 class="card-title">${escapeHtml(trip.title)}</h3>
                <div class="card-meta">
                  <div class="meta-row">
                    ${ICONS.pin}
                    <span>${escapeHtml(trip.destination)}</span>
                  </div>
                  <div class="meta-row">
                    ${ICONS.calendar}
                    <span class="meta-mono">${escapeHtml(formatDateRange(trip.startDate, trip.endDate))}</span>
                  </div>
                  <div class="meta-row">
                    ${ICONS.wallet}
                    <span class="meta-mono">${escapeHtml(budgetText)}</span>
                  </div>
                </div>
                ${notesHtml}
              </div>

              <div class="card-actions">
                <button type="button" class="action-btn" data-action="view" data-id="${trip.id}">Details</button>
                <div class="card-actions-right">
                  <button type="button" class="action-btn" data-action="edit" data-id="${trip.id}" aria-label="Edit ${escapeHtml(trip.title)}">
                    ${ICONS.edit}
                    <span>Edit</span>
                  </button>
                  <button type="button" class="action-btn delete" data-action="delete" data-id="${trip.id}" aria-label="Delete ${escapeHtml(trip.title)}">
                    ${ICONS.trash}
                  </button>
                </div>
              </div>
            </article>
          `;
        }).join('')}
      </div>
    `;
  }

  function renderTimeline() {
    el.tripsRegion.innerHTML = `
      <div class="timeline-panel">
        <ol class="timeline">
          ${state.trips.map((trip, index) => {
            const days = getDurationDays(trip.startDate, trip.endDate);
            const budgetText = trip.budget !== null && trip.budget !== undefined
              ? formatCurrency(trip.budget)
              : 'No budget set';
            const notesHtml = trip.notes
              ? `<p class="timeline-notes">${escapeHtml(trip.notes)}</p>`
              : '';

            return `
              <li class="timeline-item" style="animation-delay: ${Math.min(index * 30, 180)}ms">
                <div class="timeline-date">
                  ${escapeHtml(formatShortDate(trip.startDate))}
                  <span>${escapeHtml(formatDuration(days))}</span>
                </div>

                <div class="timeline-main" data-action="view" data-id="${trip.id}">
                  <h3>${escapeHtml(trip.title)}</h3>
                  <div class="timeline-sub">
                    <span>${escapeHtml(trip.destination)}</span>
                    <span class="meta-mono">${escapeHtml(formatDateRange(trip.startDate, trip.endDate))}</span>
                    <span class="meta-mono">${escapeHtml(budgetText)}</span>
                  </div>
                  ${notesHtml}
                </div>

                <div class="timeline-actions">
                  <button type="button" class="action-btn" data-action="edit" data-id="${trip.id}">
                    ${ICONS.edit}
                    <span>Edit</span>
                  </button>
                  <button type="button" class="action-btn delete" data-action="delete" data-id="${trip.id}" aria-label="Delete ${escapeHtml(trip.title)}">
                    ${ICONS.trash}
                  </button>
                </div>
              </li>
            `;
          }).join('')}
        </ol>
      </div>
    `;
  }

  function renderEmptyState() {
    if (hasActiveFilters()) {
      el.tripsRegion.innerHTML = `
        <div class="state-panel">
          <div class="state-icon">${ICONS.search}</div>
          <h3>No matching trips</h3>
          <p>Nothing matched your current search or month/year filter. Try broadening your filters or clearing them.</p>
          <button type="button" class="btn-secondary" data-clear-all>Clear filters</button>
        </div>
      `;
      return;
    }

    el.tripsRegion.innerHTML = `
      <div class="state-panel">
        <div class="state-icon">${ICONS.compass}</div>
        <h3>No trips planned yet</h3>
        <p>Start organizing your next getaway with destinations, dates, estimated budget, and notes.</p>
        <button type="button" class="primary-button" data-action="create-empty">Create your first trip</button>
      </div>
    `;
  }

  function renderErrorState(message) {
    el.tripsRegion.innerHTML = `
      <div class="state-panel">
        <div class="state-icon error">${ICONS.alert}</div>
        <h3>Couldn't reach the server</h3>
        <p>${escapeHtml(message)} Make sure Spring Boot and MySQL are running, then retry.</p>
        <button type="button" class="btn-secondary" data-action="retry">Retry</button>
      </div>
    `;
  }

  // ---------- Accessible Dialog Lifecycle ----------
  function openDialog(container, focusTarget, { preserveLastFocus = false } = {}) {
    if (state.activeDialog && state.activeDialog !== container) {
      closeDialog(state.activeDialog, { restoreFocus: false });
    }
    if (!preserveLastFocus) {
      state.lastFocusedElement = document.activeElement;
    }
    state.activeDialog = container;
    container.classList.add('is-open');
    container.setAttribute('aria-hidden', 'false');
    document.body.classList.add('modal-open');

    requestAnimationFrame(() => {
      const target = focusTarget || container.querySelector('.drawer-panel, .modal-panel');
      if (target) target.focus();
    });
  }

  function closeDialog(container, { restoreFocus = true } = {}) {
    if (!container) return;
    container.classList.remove('is-open');
    container.setAttribute('aria-hidden', 'true');
    if (state.activeDialog === container) {
      state.activeDialog = null;
      document.body.classList.remove('modal-open');
    }
    if (restoreFocus && state.lastFocusedElement && typeof state.lastFocusedElement.focus === 'function') {
      state.lastFocusedElement.focus();
      state.lastFocusedElement = null;
    }
  }

  function trapTabKey(event) {
    if (!state.activeDialog || event.key !== 'Tab') return;
    const focusable = Array.from(
      state.activeDialog.querySelectorAll(
        'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'
      )
    ).filter((node) => node.offsetParent !== null);

    if (focusable.length === 0) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];

    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  // ---------- Create / Edit Drawer ----------
  function clearFormErrors() {
    el.formAlert.classList.add('hidden');
    el.formAlert.textContent = '';
    const fields = ['title', 'destination', 'startDate', 'endDate', 'budget', 'notes'];
    for (const name of fields) {
      const errNode = document.getElementById(`error-${name}`);
      if (errNode) errNode.textContent = '';
      const input = el.tripForm.elements.namedItem(name);
      if (input) input.classList.remove('is-invalid');
    }
  }

  function setFieldError(name, message) {
    const errNode = document.getElementById(`error-${name}`);
    if (errNode) errNode.textContent = message;
    const input = el.tripForm.elements.namedItem(name);
    if (input) input.classList.add('is-invalid');
  }

  function updateCountersAndDuration() {
    el.titleCounter.textContent = `${el.titleInput.value.length} / 120`;
    el.destCounter.textContent = `${el.destInput.value.length} / 120`;

    const startVal = el.startInput.value;
    const endVal = el.endInput.value;
    if (!startVal || !endVal) {
      el.durationPreview.classList.add('hidden');
      el.durationPreview.classList.remove('is-error');
      return;
    }

    const days = getDurationDays(startVal, endVal);
    el.durationPreview.classList.remove('hidden');
    if (days < 1) {
      el.durationPreview.classList.add('is-error');
      el.durationPreview.textContent = 'End date must be on or after start date.';
    } else {
      el.durationPreview.classList.remove('is-error');
      el.durationPreview.textContent = `Trip duration: ${formatDuration(days)}`;
    }
  }

  function openCreateDrawer() {
    state.editingId = null;
    clearFormErrors();
    el.tripForm.reset();
    el.formDrawerEyebrow.textContent = 'New plan';
    el.formDrawerTitle.textContent = 'Create trip';
    el.saveTripLabel.textContent = 'Create trip';
    updateCountersAndDuration();
    openDialog(el.formDrawer, el.titleInput);
  }

  function openEditDrawer(tripId, options = {}) {
    const trip = state.trips.find((item) => item.id === tripId);
    if (!trip) return;

    state.editingId = trip.id;
    clearFormErrors();
    el.formDrawerEyebrow.textContent = `Editing trip #${trip.id}`;
    el.formDrawerTitle.textContent = 'Edit trip';
    el.saveTripLabel.textContent = 'Save changes';

    el.titleInput.value = trip.title || '';
    el.destInput.value = trip.destination || '';
    el.startInput.value = trip.startDate || '';
    el.endInput.value = trip.endDate || '';
    el.budgetInput.value = trip.budget !== null && trip.budget !== undefined ? Number(trip.budget).toFixed(2) : '';
    el.notesInput.value = trip.notes || '';

    updateCountersAndDuration();
    openDialog(el.formDrawer, el.titleInput, options);
  }

  function validateFormPayload() {
    clearFormErrors();
    let valid = true;

    const title = el.titleInput.value.trim();
    const destination = el.destInput.value.trim();
    const startDate = el.startInput.value;
    const endDate = el.endInput.value;
    const budgetRaw = el.budgetInput.value.trim();
    const notes = el.notesInput.value;

    if (!title) {
      setFieldError('title', 'Title is required');
      valid = false;
    } else if (title.length > 120) {
      setFieldError('title', 'Title must not exceed 120 characters');
      valid = false;
    }

    if (!destination) {
      setFieldError('destination', 'Destination is required');
      valid = false;
    } else if (destination.length > 120) {
      setFieldError('destination', 'Destination must not exceed 120 characters');
      valid = false;
    }

    if (!startDate) {
      setFieldError('startDate', 'Start date is required');
      valid = false;
    }

    if (!endDate) {
      setFieldError('endDate', 'End date is required');
      valid = false;
    } else if (startDate && endDate < startDate) {
      setFieldError('endDate', 'End date must be on or after start date');
      valid = false;
    }

    let budget = null;
    if (budgetRaw !== '') {
      const parsed = Number(budgetRaw);
      if (Number.isNaN(parsed) || parsed < 0) {
        setFieldError('budget', 'Budget must be zero or positive');
        valid = false;
      } else if (!/^\d{1,10}(\.\d{1,2})?$/.test(budgetRaw)) {
        setFieldError('budget', 'Use up to 10 digits and 2 decimal places');
        valid = false;
      } else {
        budget = parsed;
      }
    }

    if (!valid) return null;

    return {
      title,
      destination,
      startDate,
      endDate,
      budget,
      notes: notes.trim() === '' ? null : notes.trim()
    };
  }

  function setSavingState(saving) {
    el.saveTripBtn.disabled = saving;
    el.saveTripBtn.querySelector('.btn-spinner').classList.toggle('hidden', !saving);
    el.saveTripLabel.textContent = saving
      ? 'Saving...'
      : (state.editingId !== null ? 'Save changes' : 'Create trip');
  }

  async function handleFormSubmit(event) {
    event.preventDefault();
    const payload = validateFormPayload();
    if (!payload) return;

    const isEditing = state.editingId !== null;
    const url = isEditing ? `${API_BASE}/${state.editingId}` : API_BASE;
    const method = isEditing ? 'PUT' : 'POST';

    setSavingState(true);
    try {
      await apiRequest(url, {
        method,
        body: JSON.stringify(payload)
      });

      closeDialog(el.formDrawer);
      showToast(isEditing ? `Updated "${payload.title}"` : `Created "${payload.title}"`, 'success');
      await Promise.all([loadTrips(), refreshMetadata()]);
    } catch (error) {
      if (error.fieldErrors && typeof error.fieldErrors === 'object') {
        for (const [field, msg] of Object.entries(error.fieldErrors)) {
          setFieldError(field, msg);
        }
      }
      el.formAlert.textContent = error.message || 'Could not save the trip. Please review your details.';
      el.formAlert.classList.remove('hidden');
    } finally {
      setSavingState(false);
    }
  }

  // ---------- Detail Drawer ----------
  function openDetailDrawer(tripId) {
    const trip = state.trips.find((item) => item.id === tripId);
    if (!trip) return;

    state.detailTripId = trip.id;
    const tone = getToneForDestination(trip.destination);
    const days = getDurationDays(trip.startDate, trip.endDate);

    el.detailBanner.style.background = getBannerGradient(tone);
    el.detailDurationEyebrow.textContent = `Trip #${trip.id} · ${formatDuration(days)}`;
    el.detailTitle.textContent = trip.title;
    el.detailDestination.textContent = trip.destination;
    el.detailStart.textContent = formatShortDate(trip.startDate);
    el.detailEnd.textContent = formatShortDate(trip.endDate);
    el.detailDuration.textContent = formatDuration(days);
    el.detailBudget.textContent = trip.budget !== null && trip.budget !== undefined
      ? formatCurrency(trip.budget)
      : 'Not set';

    if (trip.notes) {
      el.detailNotes.textContent = trip.notes;
      el.detailNotes.classList.remove('is-empty');
    } else {
      el.detailNotes.textContent = 'No notes added for this trip yet.';
      el.detailNotes.classList.add('is-empty');
    }

    el.detailCreated.textContent = `Created: ${formatTimestamp(trip.createdAt)}`;
    el.detailUpdated.textContent = `Last updated: ${formatTimestamp(trip.updatedAt)}`;

    openDialog(el.detailDrawer);
  }

  // ---------- Delete Confirmation Modal ----------
  function openDeleteModal(tripId, options = {}) {
    const trip = state.trips.find((item) => item.id === tripId);
    if (!trip) return;

    state.deletingTrip = trip;
    el.deleteModalCopy.textContent = `Permanently delete "${trip.title}" (${trip.destination})? This cannot be undone.`;
    openDialog(el.deleteModal, el.confirmDeleteBtn, options);
  }

  function setDeletingState(deleting) {
    el.confirmDeleteBtn.disabled = deleting;
    el.confirmDeleteBtn.querySelector('.btn-spinner').classList.toggle('hidden', !deleting);
    el.confirmDeleteLabel.textContent = deleting ? 'Deleting...' : 'Delete trip';
  }

  async function confirmDelete() {
    if (!state.deletingTrip) return;
    const trip = state.deletingTrip;

    setDeletingState(true);
    try {
      await apiRequest(`${API_BASE}/${trip.id}`, { method: 'DELETE' });
      closeDialog(el.deleteModal);
      state.deletingTrip = null;
      showToast(`Deleted "${trip.title}"`, 'success');
      await Promise.all([loadTrips(), refreshMetadata()]);
    } catch (error) {
      showToast(error.message || 'Failed to delete trip.', 'error');
    } finally {
      setDeletingState(false);
    }
  }

  // ---------- Toasts ----------
  function showToast(message, type = 'success') {
    const toast = document.createElement('div');
    toast.className = `toast is-${type}`;
    toast.setAttribute('role', 'status');

    const text = document.createElement('span');
    text.textContent = message;

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'toast-close';
    closeBtn.setAttribute('aria-label', 'Dismiss notification');
    closeBtn.innerHTML = '&times;';

    toast.append(text, closeBtn);
    el.toastRegion.appendChild(toast);

    const dismiss = () => {
      if (toast.dataset.closing) return;
      toast.dataset.closing = '1';
      toast.classList.add('is-leaving');
      setTimeout(() => toast.remove(), 200);
    };

    const timer = setTimeout(dismiss, 3600);
    closeBtn.addEventListener('click', () => {
      clearTimeout(timer);
      dismiss();
    });
  }

  // ---------- Theme & View Mode ----------
  function applyTheme(theme) {
    const isDark = theme === 'dark';
    document.body.classList.toggle('dark', isDark);
    el.themeToggle.setAttribute('aria-label', isDark ? 'Switch to light theme' : 'Switch to dark theme');
    savePreference(THEME_STORAGE_KEY, isDark ? 'dark' : 'light');
  }

  function applyView(view) {
    state.view = view === 'timeline' ? 'timeline' : 'cards';
    savePreference(VIEW_STORAGE_KEY, state.view);
    for (const btn of el.viewButtons) {
      const active = btn.dataset.view === state.view;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    }
    if (!state.isLoading) {
      renderTrips();
    }
  }

  // ---------- Filter Helpers ----------
  function clearAllFilters() {
    state.filters.destination = '';
    state.filters.month = '';
    state.filters.year = '';
    el.searchInput.value = '';
    el.monthFilter.value = '';
    el.yearFilter.value = '';
    renderYearControls();
    loadTrips();
  }

  function clearSingleFilter(key) {
    if (key === 'destination') {
      state.filters.destination = '';
      el.searchInput.value = '';
    } else if (key === 'month') {
      state.filters.month = '';
      el.monthFilter.value = '';
    } else if (key === 'year') {
      state.filters.year = '';
      el.yearFilter.value = '';
      renderYearControls();
    }
    loadTrips();
  }

  // ---------- Event Delegation & Listeners ----------
  function handleTripActionClick(event) {
    const clearAll = event.target.closest('[data-clear-all]');
    if (clearAll) {
      clearAllFilters();
      return;
    }

    const chipBtn = event.target.closest('[data-clear-chip]');
    if (chipBtn) {
      clearSingleFilter(chipBtn.dataset.clearChip);
      return;
    }

    const trigger = event.target.closest('[data-action]');
    if (!trigger) return;

    const action = trigger.dataset.action;
    const id = Number(trigger.dataset.id);

    if (action === 'view') {
      openDetailDrawer(id);
    } else if (action === 'edit') {
      openEditDrawer(id);
    } else if (action === 'delete') {
      openDeleteModal(id);
    } else if (action === 'create-empty') {
      openCreateDrawer();
    } else if (action === 'retry') {
      loadTrips({ showSkeleton: true });
    }
  }

  function initEvents() {
    el.themeToggle.addEventListener('click', () => {
      const next = document.body.classList.contains('dark') ? 'light' : 'dark';
      applyTheme(next);
    });

    el.printBtn.addEventListener('click', () => window.print());
    el.newTripBtn.addEventListener('click', openCreateDrawer);

    const debouncedSearch = debounce(() => loadTrips(), 250);
    el.searchInput.addEventListener('input', () => {
      state.filters.destination = el.searchInput.value;
      el.searchClear.classList.toggle('hidden', !state.filters.destination);
      el.searchHint.classList.toggle('hidden', Boolean(state.filters.destination));
      debouncedSearch();
    });

    el.searchClear.addEventListener('click', () => {
      clearSingleFilter('destination');
      el.searchInput.focus();
    });

    el.monthFilter.addEventListener('change', () => {
      state.filters.month = el.monthFilter.value;
      loadTrips();
    });

    el.yearFilter.addEventListener('change', () => {
      state.filters.year = el.yearFilter.value;
      renderYearControls();
      loadTrips();
    });

    el.yearPills.addEventListener('click', (event) => {
      const pill = event.target.closest('.year-pill');
      if (!pill) return;
      state.filters.year = pill.dataset.year || '';
      el.yearFilter.value = state.filters.year;
      renderYearControls();
      loadTrips();
    });

    el.clearFiltersRail.addEventListener('click', clearAllFilters);

    for (const btn of el.viewButtons) {
      btn.addEventListener('click', () => applyView(btn.dataset.view));
    }

    el.tripsRegion.addEventListener('click', handleTripActionClick);
    el.tripsRegion.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      const banner = event.target.closest('.card-banner[data-action="view"]');
      if (banner) {
        event.preventDefault();
        openDetailDrawer(Number(banner.dataset.id));
      }
    });

    el.tripRailList.addEventListener('click', handleTripActionClick);
    el.activeFilters.addEventListener('click', handleTripActionClick);

    // Form Drawer
    el.tripForm.addEventListener('submit', handleFormSubmit);
    el.titleInput.addEventListener('input', updateCountersAndDuration);
    el.destInput.addEventListener('input', updateCountersAndDuration);
    el.startInput.addEventListener('input', updateCountersAndDuration);
    el.endInput.addEventListener('input', updateCountersAndDuration);
    el.formDrawer.addEventListener('click', (event) => {
      if (event.target.hasAttribute('data-close-drawer')) {
        closeDialog(el.formDrawer);
      }
    });

    // Detail Drawer
    el.detailDrawer.addEventListener('click', (event) => {
      if (event.target.hasAttribute('data-close-detail')) {
        closeDialog(el.detailDrawer);
      }
    });
    el.detailEditBtn.addEventListener('click', () => {
      const id = state.detailTripId;
      closeDialog(el.detailDrawer, { restoreFocus: false });
      openEditDrawer(id, { preserveLastFocus: true });
    });
    el.detailDeleteBtn.addEventListener('click', () => {
      const id = state.detailTripId;
      closeDialog(el.detailDrawer, { restoreFocus: false });
      openDeleteModal(id, { preserveLastFocus: true });
    });

    // Delete Modal
    el.deleteModal.addEventListener('click', (event) => {
      if (event.target.hasAttribute('data-close-delete')) {
        closeDialog(el.deleteModal);
      }
    });
    el.confirmDeleteBtn.addEventListener('click', confirmDelete);

    // Global Keyboard Shortcuts
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && state.activeDialog) {
        closeDialog(state.activeDialog);
        return;
      }

      if (state.activeDialog) {
        trapTabKey(event);
        return;
      }

      const tag = event.target.tagName;
      const isTyping = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || event.target.isContentEditable;
      if (event.key === '/' && !isTyping) {
        event.preventDefault();
        el.searchInput.focus();
      }
    });
  }

  // ---------- Bootstrap ----------
  function init() {
    applyTheme(loadPreference(THEME_STORAGE_KEY, 'light'));
    applyView(state.view);
    renderYearControls();
    initEvents();
    loadTrips({ showSkeleton: true });
  }

  init();
})();
