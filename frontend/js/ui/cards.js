// Alle Texte werden per textContent eingefügt (kein innerHTML -> kein XSS).
const el = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
};

const dateFmt = new Intl.DateTimeFormat('de-DE', { dateStyle: 'medium' });
const kmFmt = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 });

export function formatDate(iso) {
  const d = iso ? new Date(iso) : null;
  return d && !Number.isNaN(d.getTime()) ? dateFmt.format(d) : 'Datum unbekannt';
}

/** „3,2 km“, bei geschütztem Standort „ca. 3,2 km“. Leer, wenn kein Ort bekannt ist. */
export function formatDistance(o) {
  if (o.distanceKm == null) return '';
  return `${o.obscured ? 'ca. ' : ''}${kmFmt.format(o.distanceKm)} km`;
}

const emptyMedia = () =>
  el('div', 'd-flex align-items-center justify-content-center text-body-secondary small', 'Kein Bild verfügbar');

export function createCard(o, index = 0) {
  const li = el('li', 'col result-item');
  li.dataset.id = o.id;
  li.style.setProperty('--i', index); // gestaffelte Einblend-Animation
  // Animationsklasse nach dem Einblenden entfernen, damit Filtern/Sortieren sie nicht erneut abspielt
  li.addEventListener('animationend', () => li.classList.remove('result-item'), { once: true });
  const card = el('article', 'card h-100 card-hover');

  const media = el('div', 'ratio ratio-4x3 overflow-hidden bg-moss card-media');
  if (o.imageUrl) {
    const img = el('img', 'object-fit-cover');
    img.src = o.imageUrl;
    img.alt = `${o.name}${o.scientificName ? ` (${o.scientificName})` : ''}`;
    img.loading = 'lazy';
    img.addEventListener('error', () => img.replaceWith(emptyMedia()));
    media.append(img);
  } else {
    media.append(emptyMedia());
  }

  const body = el('div', 'card-body d-flex flex-column');
  const meta = el('div', 'd-flex justify-content-between align-items-center gap-2 small text-body-secondary');
  meta.append(el('span', 'badge rounded-pill text-bg-moss', o.category), el('time', null, formatDate(o.date)));
  const title = el('h3', 'card-title h5 mt-3 mb-1', o.name);
  const latin = el('p', 'card-text fst-italic text-body-secondary', o.scientificName);
  body.append(meta, title, latin);

  const foot = el('div', 'card-footer bg-transparent d-flex justify-content-between align-items-center gap-2 small py-3');
  if (o.lat != null) {
    // Die ganze Kachel ist klickbar (stretched-link), per Tastatur über diesen Button erreichbar.
    const pick = el('button', 'btn btn-link p-0 text-start text-decoration-none stretched-link', `📍 ${formatDistance(o)} · Karte`);
    pick.type = 'button';
    pick.dataset.action = 'select';
    pick.setAttribute('aria-pressed', 'false');
    pick.setAttribute('aria-label', `${o.name} auf der Karte zeigen`);
    foot.append(pick);
  } else {
    foot.append(el('span', 'text-body-secondary', 'Ort unbekannt'));
  }
  const link = el('a', 'position-relative z-2 text-nowrap', 'Details →');
  link.href = o.url; // TODO ZF03: eigene Detailansicht
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.setAttribute('aria-label', `Details zu ${o.name} auf iNaturalist (neuer Tab)`);
  foot.append(link);

  card.append(media, body, foot);
  li.append(card);
  return li;
}

/** Kachel als ausgewählt markieren (Rahmen + aria-pressed am Button). */
export function setCardSelected(li, selected) {
  if (!li) return;
  li.querySelector('.card')?.classList.toggle('is-selected', selected);
  li.querySelector('[data-action="select"]')?.setAttribute('aria-pressed', String(selected));
}

/** Platzhalter-Kachel (Bootstrap „placeholder-glow“), solange die API antwortet. */
export function createSkeleton(index = 0) {
  const li = el('li', 'col result-item');
  li.style.setProperty('--i', index);
  li.setAttribute('aria-hidden', 'true');
  const card = el('div', 'card h-100 placeholder-glow');
  const media = el('div', 'ratio ratio-4x3');
  media.append(el('span', 'placeholder'));
  const body = el('div', 'card-body');
  for (const w of ['col-4', 'col-8', 'col-6']) {
    const p = el('p', 'card-text');
    p.append(el('span', `placeholder ${w}`));
    body.append(p);
  }
  card.append(media, body);
  li.append(card);
  return li;
}
