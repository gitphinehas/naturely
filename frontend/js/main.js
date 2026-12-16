import { geocode } from './api/geocoding.js';
import { fetchObservations } from './api/inaturalist.js';
import { perPage } from './config.js';
import { createCard, createSkeleton, setCardSelected } from './ui/cards.js';
import { createMap } from './ui/map.js';
import { renderChips, renderSortOptions } from './ui/filterbar.js';
import { applyFilters, categoryCounts, defaultFilters, isDefault, mergeUnique } from './data/filters.js';

const $ = (id) => document.getElementById(id);
const form = $('search-form');
const input = $('address');
const radiusSel = $('radius');
const periodSel = $('period');
const grid = $('results');
const status = $('status');
const count = $('count');
const moreBtn = $('load-more');
const searchBtn = form.querySelector('button[type="submit"]');
const layout = $('results-layout');
const listCol = $('list-col');
const mapCol = $('map-col');
const mapToggle = $('map-toggle');
const filterBar = $('filter-bar');
const chips = $('category-chips');
const sortSel = $('sort');
const resetBtn = $('filter-reset');
const sortGroup = $('sort-group');
// Unterhalb des Bootstrap-Breakpoints lg (Handy, Tablet) wird zwischen Liste und Karte gewechselt
const compact = window.matchMedia('(max-width: 991.98px)');

const GRID = 'row row-cols-1 row-cols-sm-2 g-4 list-unstyled mb-0';
const GRID_FULL = `${GRID} row-cols-lg-3 row-cols-xl-4`;

const state = {
  center: null, radius: 5, since: null, exactTime: false, perPage: 12, page: 0, total: 0,
  items: [],                   // alle bisher geladenen Beobachtungen (ungefiltert)
  filters: defaultFilters(),   // { categories: Set, sort }
  selectedId: null,
  busy: false,
  view: 'list',       // Handy/Tablet: 'list' | 'map'
  desktopMap: true,   // Desktop: Karte neben der Liste ein-/ausgeblendet
};
const cards = new Map(); // id -> <li>, damit Kacheln beim Filtern/Sortieren nur umsortiert statt neu gebaut werden
let skeletons = [];
let map = null;

/* ---------- Statusanzeige ---------- */

/** kind: 'info' | 'loading' | 'error' – nutzt Bootstrap-Klassen statt eigenem CSS */
function setStatus(msg, kind = 'info') {
  status.className = `status ${kind === 'error' ? 'text-danger-emphasis fw-semibold' : 'text-body-secondary'}`;
  status.replaceChildren();
  if (kind === 'loading') {
    const spinner = document.createElement('span');
    spinner.className = 'spinner-border spinner-border-sm me-2';
    spinner.setAttribute('aria-hidden', 'true');
    status.append(spinner);
  }
  status.append(msg);
}

function setBusy(busy) {
  state.busy = busy;
  searchBtn.disabled = busy;
  moreBtn.disabled = busy;
  grid.toggleAttribute('aria-busy', busy);
}

/* ---------- Karte ---------- */

function ensureMap() {
  if (map || !window.L) return map;
  map = createMap($('map'), {
    onSelect: (id) => select(id, 'map'),
    onDeselect: (id) => {
      if (state.selectedId === id) clearSelection(); // ignoriert Popups, die beim Wechsel zu einer anderen Auswahl schließen
    },
    onShowInList: (id) => {
      if (compact.matches) setView('list');
      revealCard(id);
    },
    onTileError: () => { $('map-note').hidden = false; },
  });
  return map;
}

/** Überträgt state.view bzw. state.desktopMap auf die Seite (je nach Bildschirmbreite). */
function applyLayout() {
  const available = Boolean(window.L);
  const isCompact = compact.matches;
  const showMap = available && (isCompact ? state.view === 'map' : state.desktopMap);
  const showList = !isCompact || !showMap;

  mapCol.hidden = !showMap;
  grid.hidden = !showList; // nur das Raster: „Weitere Beobachtungen laden“ bleibt sichtbar
  sortGroup.classList.toggle('d-none', !showList);
  listCol.classList.toggle('col-lg-7', showMap);
  listCol.classList.toggle('col-lg-12', !showMap);
  grid.className = showMap ? GRID : GRID_FULL;

  if (isCompact) {
    mapToggle.textContent = showMap ? 'Zur Liste wechseln' : 'Zur Karte wechseln';
    mapToggle.removeAttribute('aria-expanded');
  } else {
    mapToggle.textContent = showMap ? 'Karte ausblenden' : 'Karte einblenden';
    mapToggle.setAttribute('aria-expanded', String(showMap));
  }

  if (showMap && map) {
    map.invalidate();
    if (state.selectedId != null) map.highlight(state.selectedId);
  }
}

function setView(view) {
  state.view = view;
  applyLayout();
}

/* ---------- Auswahl (Kachel <-> Marker) ---------- */

const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function revealCard(id) {
  cards.get(id)?.scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth', block: 'nearest' });
}

function select(id, source) {
  if (state.selectedId === id) return; // verhindert Endlosschleife Kachel -> Popup -> Auswahl
  if (state.selectedId != null) setCardSelected(cards.get(state.selectedId), false);
  state.selectedId = id;
  setCardSelected(cards.get(id), true);
  if (source === 'map') revealCard(id);
  map?.highlight(id, { pan: source !== 'map' });
}

function clearSelection() {
  if (state.selectedId == null) return;
  setCardSelected(cards.get(state.selectedId), false);
  state.selectedId = null;
  map?.clearHighlight();
}

grid.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-action="select"]');
  if (!btn) return;
  const id = Number(btn.closest('[data-id]').dataset.id);
  if (compact.matches && map) {
    // Liste und Karte sind nie gleichzeitig sichtbar: zur Karte wechseln und den Marker zeigen
    setView('map');
    if (state.selectedId === id) map.highlight(id);
    else select(id, 'list');
    mapCol.scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth', block: 'start' });
  } else if (state.selectedId === id) clearSelection();
  else select(id, 'list');
});

/* ---------- Darstellung ---------- */

function render({ updateStatus = true } = {}) {
  const visible = applyFilters(state.items, state.filters);
  grid.replaceChildren(...visible.map((o) => cards.get(o.id)), ...skeletons);
  map?.setMarkers(visible);
  renderChips(chips, categoryCounts(state.items), state.filters.categories);
  sortSel.value = state.filters.sort;
  resetBtn.hidden = isDefault(state.filters);
  if (state.selectedId != null && !visible.some((o) => o.id === state.selectedId)) clearSelection();

  count.textContent = state.total ? `${state.total.toLocaleString('de-DE')} Beobachtungen im Umkreis` : '';
  moreBtn.hidden = state.page * state.perPage >= state.total;

  if (updateStatus && !state.busy && state.items.length) {
    const loaded = state.items.length;
    if (visible.length === 0) {
      setStatus('Keine der bisher geladenen Beobachtungen passt zum Filter. Ändere den Filter oder lade weitere Beobachtungen.');
    } else {
      setStatus(`${visible.length} von ${loaded} geladenen Beobachtungen angezeigt.`);
    }
  }
}

function resetResults() {
  clearSelection();
  cards.clear();
  skeletons = [];
  Object.assign(state, { page: 0, total: 0, items: [], filters: defaultFilters() });
  grid.replaceChildren();
  map?.setMarkers([]);
  moreBtn.hidden = true;
  count.textContent = '';
  $('map-note').hidden = true;
}

async function loadPage(page) {
  setBusy(true);
  setStatus('Lade Beobachtungen …', 'loading');
  skeletons = Array.from({ length: state.perPage }, (_, i) => createSkeleton(i));
  grid.append(...skeletons);
  try {
    const { total, items } = await fetchObservations({
      ...state.center, radius: state.radius, page, perPage: state.perPage,
      since: state.since, exactTime: state.exactTime,
    });
    items.forEach((o, i) => {
      if (!cards.has(o.id)) cards.set(o.id, createCard(o, i));
    });
    state.page = page;
    state.total = total;
    state.items = mergeUnique(state.items, items);
    skeletons = [];
    setBusy(false);
    render();
    if (state.items.length === 0) setStatus('Keine Beobachtungen gefunden. Versuche einen größeren Radius oder Zeitraum.');
  } catch (err) {
    skeletons = [];
    setBusy(false);
    render({ updateStatus: false });
    setStatus(`${err.message} Bitte versuche es erneut.`, 'error');
  }
}

/* ---------- Ereignisse ---------- */

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (state.busy) return;
  const query = input.value.trim();
  if (!query) return setStatus('Bitte gib eine Adresse oder einen Ort ein.', 'error');

  setBusy(true);
  setStatus('Suche Ort …', 'loading');
  resetResults();

  try {
    const place = await geocode(query);
    if (!place) {
      setBusy(false);
      return setStatus('Diesen Ort haben wir nicht gefunden. Probiere eine genauere Eingabe.', 'error');
    }
    const minutes = Number(periodSel.value);
    Object.assign(state, {
      center: place, radius: Number(radiusSel.value), perPage: perPage(),
      // Zeitpunkt einmal pro Suche festlegen, damit „Weitere laden“ dieselbe Grenze nutzt
      since: periodSel.value ? new Date(Date.now() - minutes * 60_000) : null,
      exactTime: periodSel.value !== '' && minutes < 1440,
    });
    layout.hidden = false;
    filterBar.hidden = false;
    ensureMap()?.setSearch(place, state.radius);
    mapToggle.hidden = !map; // Schalter erst nach erfolgreicher Ortssuche zeigen (und nur, wenn Leaflet geladen ist)
    setBusy(false);
    await loadPage(1);
  } catch (err) {
    setBusy(false);
    setStatus(`${err.message} Bitte versuche es erneut.`, 'error');
  }
});

moreBtn.addEventListener('click', () => {
  if (!state.busy) loadPage(state.page + 1);
});

chips.addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-category]');
  if (!btn) return;
  const { categories } = state.filters;
  const c = btn.dataset.category;
  if (c === '') categories.clear();
  else if (categories.has(c)) categories.delete(c);
  else categories.add(c);
  render();
});

sortSel.addEventListener('change', () => {
  state.filters.sort = sortSel.value;
  render();
});

resetBtn.addEventListener('click', () => {
  state.filters = defaultFilters();
  render();
});

mapToggle.addEventListener('click', () => {
  if (compact.matches) return setView(state.view === 'map' ? 'list' : 'map');
  state.desktopMap = !state.desktopMap;
  applyLayout();
});

compact.addEventListener('change', applyLayout);

/* ---------- Start ---------- */

renderSortOptions(sortSel);
if (!window.L) {
  console.warn('Leaflet nicht geladen – die Seite läuft ohne Karte.');
}
applyLayout();