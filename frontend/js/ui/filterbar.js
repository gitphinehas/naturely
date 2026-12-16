import { SORTS } from '../data/filters.js';

/** Sortier-Auswahl einmalig befüllen. */
export function renderSortOptions(select) {
  select.replaceChildren(
    ...Object.entries(SORTS).map(([value, { label }]) => {
      const opt = document.createElement('option');
      opt.value = value;
      opt.textContent = label;
      return opt;
    })
  );
}

/** Kategorie-Chips neu aufbauen. pairs: [[Kategorie, Anzahl], …], selected: Set der gewählten Kategorien. */
export function renderChips(container, pairs, selected) {
  const focused = container.contains(document.activeElement) ? document.activeElement.dataset.category : null;

  const chip = (label, category, pressed, count) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `btn btn-sm btn-outline-primary rounded-pill text-nowrap${pressed ? ' active' : ''}`;
    b.dataset.category = category; // '' = „Alle“
    b.setAttribute('aria-pressed', String(pressed));
    b.append(label);
    if (count != null) {
      const badge = document.createElement('span');
      badge.className = 'badge rounded-pill text-bg-moss ms-1';
      badge.textContent = count;
      b.append(badge);
    }
    return b;
  };

  container.replaceChildren(
    chip('Alle', '', selected.size === 0),
    ...pairs.map(([category, count]) => chip(category, category, selected.has(category), count))
  );
  // Tastaturfokus nach dem Neuaufbau wiederherstellen
  if (focused != null) container.querySelector(`[data-category="${CSS.escape(focused)}"]`)?.focus();
}
