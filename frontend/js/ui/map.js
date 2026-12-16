/* Leaflet-Karte: Suchstandort, Suchradius, Marker mit Popup und Hervorhebung.
   Leaflet liegt als globale Variable `L` vor (vendor/leaflet/leaflet.js, vor den Modulen geladen).
   Dieses Modul kennt weder Kacheln noch Filter, es bekommt nur Daten und meldet Klicks zurück. */
import { CONFIG } from '../config.js';
import { formatDate, formatDistance } from './cards.js';

const el = (tag, className, text) => {
  const n = document.createElement(tag);
  if (className) n.className = className;
  if (text != null) n.textContent = text;
  return n;
};

/** Popup-Inhalt (DOM statt HTML-String, damit API-Texte nie als HTML interpretiert werden). */
function buildPopup(o, onShowInList) {
  const wrap = el('div', 'map-popup');
  if (o.imageUrl) {
    const img = el('img', 'map-popup__img');
    img.src = o.imageUrl;
    img.alt = `${o.name}${o.scientificName ? ` (${o.scientificName})` : ''}`;
    wrap.append(img);
  }
  wrap.append(el('h3', 'h6 mb-0', o.name));
  if (o.scientificName) wrap.append(el('p', 'fst-italic small text-body-secondary', o.scientificName));
  wrap.append(el('p', 'small', `${formatDate(o.date)} · ${formatDistance(o) || 'Entfernung unbekannt'}`));
  if (o.obscured) wrap.append(el('p', 'small text-body-secondary', 'Der Standort ist vom Beobachter geschützt und nur ungefähr.'));

  const actions = el('div', 'd-flex flex-wrap gap-2 mt-2');
  const link = el('a', 'btn btn-sm btn-outline-primary', 'Details');
  link.href = o.url;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  const show = el('button', 'btn btn-sm btn-link', 'In Liste anzeigen');
  show.type = 'button';
  show.addEventListener('click', () => onShowInList(o.id));
  actions.append(link, show);
  wrap.append(actions);
  return wrap;
}

/**
 * handlers: onSelect(id), onDeselect(id), onShowInList(id), onTileError()
 * Rückgabe: setSearch, setMarkers, highlight, clearHighlight, invalidate
 */
export function createMap(container, { onSelect, onDeselect, onShowInList, onTileError }) {
  const L = window.L;
  const map = L.map(container, { center: CONFIG.MAP_DEFAULT.center, zoom: CONFIG.MAP_DEFAULT.zoom });

  const tiles = L.tileLayer(CONFIG.TILE_URL, { maxZoom: 19, attribution: CONFIG.TILE_ATTRIBUTION }).addTo(map);
  let tileFailed = false;
  tiles.on('tileerror', () => {
    if (!tileFailed) onTileError?.();
    tileFailed = true;
  });

  // Kartengröße nachführen, wenn sich das Layout ändert (Karte ein-/ausblenden, Drehen des Geräts …)
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(() => map.invalidateSize()).observe(container);

  const pinIcon = (active) =>
    L.divIcon({
      className: `map-pin${active ? ' is-active' : ''}`,
      html: '<span class="map-pin__body"></span>',
      iconSize: [30, 42], iconAnchor: [15, 37], popupAnchor: [0, -34],
    });
  const icons = { normal: pinIcon(false), active: pinIcon(true) };
  const searchIcon = L.divIcon({
    className: 'map-pin map-pin--search',
    html: '<span class="map-pin__dot"></span>',
    iconSize: [26, 26], iconAnchor: [13, 13], popupAnchor: [0, -14],
  });

  const searchLayer = L.layerGroup().addTo(map);
  const markerLayer = L.layerGroup().addTo(map);
  const markers = new Map(); // id -> L.Marker
  let activeId = null;
  let pendingBounds = null; // Suche lief, während die Karte ausgeblendet war

  const resetActiveIcon = () => {
    const prev = markers.get(activeId);
    if (prev) {
      prev.setIcon(icons.normal);
      prev.setZIndexOffset(0);
    }
  };

  return {
    /** Neue Suche: alte Marker entfernen, Standortmarker + Radiuskreis setzen, Ausschnitt anpassen. */
    setSearch(center, radiusKm) {
      map.closePopup();
      markerLayer.clearLayers();
      markers.clear();
      activeId = null;
      searchLayer.clearLayers();

      const circle = L.circle([center.lat, center.lng], {
        radius: radiusKm * 1000, color: '#54745a', weight: 2, fillColor: '#a5b49a', fillOpacity: 0.15, interactive: false,
      });
      const pin = L.marker([center.lat, center.lng], { icon: searchIcon, title: 'Suchstandort', zIndexOffset: 500 });
      const text = el('div', 'map-popup');
      text.append(el('h3', 'h6 mb-1', 'Suchstandort'), el('p', 'small', `${center.label} · Radius ${radiusKm} km`));
      pin.bindPopup(text, { maxWidth: 240 });
      searchLayer.addLayer(circle).addLayer(pin);

      map.invalidateSize();
      map.fitBounds(circle.getBounds(), { padding: [16, 16] });
      // Ohne sichtbare Fläche stimmt der Zoom nicht -> beim Einblenden nachholen
      pendingBounds = container.clientWidth ? null : circle.getBounds();
    },

    /** Marker mit der übergebenen (gefilterten) Liste abgleichen: fehlende entfernen, neue anlegen. */
    setMarkers(items) {
      const wanted = new Set();
      for (const o of items) {
        if (o.lat == null || o.lng == null) continue;
        wanted.add(o.id);
        if (markers.has(o.id)) continue;
        const m = L.marker([o.lat, o.lng], {
          icon: o.id === activeId ? icons.active : icons.normal,
          title: o.name, alt: o.name, riseOnHover: true,
        });
        m.bindPopup(() => buildPopup(o, onShowInList), { maxWidth: 240, minWidth: 200, autoPanPadding: [24, 24] });
        // popupopen deckt Klick und programmatisches Öffnen ab (der Klick selbst öffnet das Popup)
        m.on('popupopen', () => onSelect(o.id));
        m.on('popupclose', () => onDeselect(o.id));
        markerLayer.addLayer(m);
        markers.set(o.id, m);
      }
      for (const [id, m] of markers) {
        if (wanted.has(id)) continue;
        markerLayer.removeLayer(m);
        markers.delete(id);
      }
    },

    /** Marker hervorheben und Popup öffnen; pan: Karte auf den Marker verschieben. */
    highlight(id, { pan = true } = {}) {
      if (id !== activeId) resetActiveIcon();
      activeId = id;
      const m = markers.get(id);
      if (!m) return;
      m.setIcon(icons.active);
      m.setZIndexOffset(1000);
      if (pan) map.panTo(m.getLatLng(), { animate: true });
      if (!m.isPopupOpen()) m.openPopup();
    },

    clearHighlight() {
      resetActiveIcon();
      activeId = null;
      map.closePopup();
    },

    invalidate() {
      map.invalidateSize();
      if (pendingBounds && container.clientWidth) {
        map.fitBounds(pendingBounds, { padding: [16, 16], animate: false });
        pendingBounds = null;
      }
    },
  };
}
