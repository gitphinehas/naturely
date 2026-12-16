// Zentrale Konfiguration. Später hier die URL der eigenen REST-API ergänzen.
export const CONFIG = {
  INAT_URL: 'https://api.inaturalist.org/v2/observations',
  NOMINATIM_URL: 'https://nominatim.openstreetmap.org/search',
  // const OWN_API_URL = '/api'  <- Meilenstein 2
  // Weniger Ergebnisse pro Seite auf kleinen Bildschirmen: weniger Marker, übersichtlichere Karte und Liste.
  PER_PAGE_DESKTOP: 12,
  PER_PAGE_MOBILE: 8,
  MOBILE_QUERY: '(max-width: 767.98px)',
  TIMEOUT_MS: 10000,
  // Karte (Leaflet) mit OpenStreetMap-Kacheln. Die Quellenangabe ist Pflicht.
  TILE_URL: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
  TILE_ATTRIBUTION: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>-Mitwirkende',
  MAP_DEFAULT: { center: [51.1657, 10.4515], zoom: 6 }, // Deutschland
};

/** Ergebnisse pro Seite, abhängig von der Bildschirmbreite (wird pro Suche einmal bestimmt). */
export const perPage = () =>
  window.matchMedia(CONFIG.MOBILE_QUERY).matches ? CONFIG.PER_PAGE_MOBILE : CONFIG.PER_PAGE_DESKTOP;
