/* Filtern, Sortieren und Zählen der geladenen Beobachtungen mit Lodash.
   Lodash steht als globale Variable `_` bereit (vendor/lodash/lodash.min.js, vor den Modulen geladen).
   Alle Funktionen sind rein (keine DOM-Zugriffe) und damit leicht testbar. */

/** Umlaute/Akzente für die Sortierung neutralisieren („Ähre“ steht bei A, nicht hinter Z). */
const plain = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export const SORTS = {
  'date-desc': { label: 'Neueste zuerst', by: [(o) => o.date ?? ''], order: ['desc'] },
  'date-asc': { label: 'Älteste zuerst', by: [(o) => o.date ?? '9999-12-31'], order: ['asc'] },
  distance: { label: 'Näheste zuerst', by: [(o) => o.distanceKm ?? Infinity], order: ['asc'] }, // ohne Ort ans Ende
  name: { label: 'Name A–Z', by: [(o) => plain(o.name)], order: ['asc'] },
};

export const defaultFilters = () => ({ categories: new Set(), sort: 'date-desc' });

export const isDefault = (f) => f.categories.size === 0 && f.sort === 'date-desc';

/** Neue Seite an die bisherigen Ergebnisse anhängen, Duplikate (gleiche id) entfernen. */
export const mergeUnique = (existing, incoming) => _.uniqBy([...existing, ...incoming], 'id');

/** [['Vogel', 5], ['Pflanze', 3], …] absteigend nach Anzahl, bei Gleichstand alphabetisch. */
export const categoryCounts = (items) => _.orderBy(_.toPairs(_.countBy(items, 'category')), [1, 0], ['desc', 'asc']);

/** Kategorien filtern (leere Auswahl = alle) und sortieren. */
export function applyFilters(items, { categories, sort }) {
  const picked = categories.size ? _.filter(items, (o) => categories.has(o.category)) : items;
  const s = SORTS[sort] ?? SORTS['date-desc'];
  return _.orderBy(picked, s.by, s.order);
}
