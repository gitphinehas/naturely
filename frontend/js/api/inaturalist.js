import { CONFIG } from '../config.js';
import { fetchJson, ApiError } from './http.js';

// API v2 liefert nur die angeforderten Felder (Rison-Syntax).
const CORE_FIELDS =
  'id:!t,uri:!t,observed_on:!t,time_observed_at:!t,location:!t,' +
  'photos:(url:!t,attribution:!t),' +
  'taxon:(name:!t,preferred_common_name:!t,iconic_taxon_name:!t)';
// geoprivacy/taxon_geoprivacy: bei „obscured“ liegt der Kartenpunkt nur ungefähr (Schutz seltener Arten).
const FIELDS = `(${CORE_FIELDS},geoprivacy:!t,taxon_geoprivacy:!t)`;
const FIELDS_FALLBACK = `(${CORE_FIELDS})`;

const CATEGORIES = {
  Aves: 'Vogel', Insecta: 'Insekt', Plantae: 'Pflanze', Fungi: 'Pilz',
  Mammalia: 'Säugetier', Reptilia: 'Reptil', Amphibia: 'Amphibie',
  Arachnida: 'Spinnentier', Mollusca: 'Weichtier', Actinopterygii: 'Fisch',
};

/** Entfernung in km (Haversine). */
export function distanceKm(lat1, lng1, lat2, lng2) {
  const rad = (d) => (d * Math.PI) / 180;
  const a =
    Math.sin(rad(lat2 - lat1) / 2) ** 2 +
    Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lng2 - lng1) / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(a));
}

/** Rohdaten der API -> einheitliches Objekt für die Darstellung. Toleriert fehlende Felder. */
function normalize(obs, center) {
  const [lat, lng] = String(obs.location ?? '').split(',').map(Number);
  const hasLoc = Number.isFinite(lat) && Number.isFinite(lng);
  const photo = obs.photos?.[0];
  return {
    id: obs.id,
    url: obs.uri ?? `https://www.inaturalist.org/observations/${obs.id}`,
    name: obs.taxon?.preferred_common_name ?? obs.taxon?.name ?? 'Unbekannte Art',
    scientificName: obs.taxon?.name ?? '',
    category: CATEGORIES[obs.taxon?.iconic_taxon_name] ?? 'Sonstiges',
    date: obs.observed_on ?? null,
    imageUrl: photo?.url ? photo.url.replace('/square.', '/medium.') : null,
    attribution: photo?.attribution ?? '',
    obscured: [obs.geoprivacy, obs.taxon_geoprivacy].some((v) => v === 'obscured' || v === 'obscured_private'),
    lat: hasLoc ? lat : null,
    lng: hasLoc ? lng : null,
    distanceKm: hasLoc ? distanceKm(center.lat, center.lng, lat, lng) : null,
  };
}

/** Eine Ergebnisseite abrufen. radius in km, since: frühester Beobachtungszeitpunkt. */
export async function fetchObservations({ lat, lng, radius, page = 1, perPage = CONFIG.PER_PAGE_DESKTOP, since, exactTime = false }) {
  const query = (fields) =>
    `${CONFIG.INAT_URL}?${new URLSearchParams({
      lat, lng, radius, page,
      per_page: perPage,
      photos: 'true',
      quality_grade: 'research',
      order_by: 'observed_on',
      order: 'desc',
      locale: 'de',
      ...(since && { d1: since.toISOString() }),
      fields,
    })}`;

  let data;
  try {
    data = await fetchJson(query(FIELDS));
  } catch (err) {
    // Schutz: Lehnt die API die optionalen Datenschutz-Felder ab (4xx außer 429), mit den Kernfeldern wiederholen.
    const clientError = err.kind === 'http' && err.status >= 400 && err.status < 500 && err.status !== 429;
    if (!clientError) throw err;
    data = await fetchJson(query(FIELDS_FALLBACK));
  }
  if (!data || !Array.isArray(data.results)) {
    throw new ApiError('Die Antwort des Dienstes war ungültig.', 'parse');
  }
  return {
    total: Number(data.total_results) || 0,
    // Unter 1 Tag zählt die Uhrzeit: Beobachtungen ohne oder mit älterer Uhrzeit aussortieren
    items: data.results
      .filter((o) => !exactTime || new Date(o.time_observed_at ?? 0) >= since)
      .map((o) => normalize(o, { lat, lng })),
  };
}