/**
 * @fileoverview Constantes globales du projet Fare Calculator
 * 
 * Ce fichier contient toutes les constantes utilisées dans l'application :
 * - Mappings météo (codes 0-3 → labels/emojis)
 * - Tranches horaires (matin/après-midi/soir/nuit)
 * - Types de zones (urbaine/mixte/rurale)
 * - Codes statut API (exact/similaire/inconnu)
 * - Configuration carte MAAS-Yowyob (modes, style, paramètres isochrones)
 * 
 * Utilisé par : Services, Components, Pages
 */

// ===========================================
// MÉTÉO - Mappings codes API → labels/icônes
// ===========================================
export const METEO_CODES = {
  0: { labelKey: 'constants.weather.0', emoji: '☀️', color: 'text-yellow-500', bg: 'bg-yellow-50' },
  1: { labelKey: 'constants.weather.1', emoji: '🌦️', color: 'text-blue-400', bg: 'bg-blue-50' },
  2: { labelKey: 'constants.weather.2', emoji: '🌧️', color: 'text-blue-600', bg: 'bg-blue-100' },
  3: { labelKey: 'constants.weather.3', emoji: '⛈️', color: 'text-purple-600', bg: 'bg-purple-100' },
};

export const METEO_OPTIONS = Object.entries(METEO_CODES).map(([code, data]) => ({
  value: parseInt(code),
  ...data,
}));

// ===========================================
// TRANCHES HORAIRES - Mappings API → labels/icônes
// ===========================================
export const HEURE_TRANCHES = {
  matin: { labelKey: 'constants.time.matin', range: '6h-12h', emoji: '🌅', color: 'text-orange-500', bg: 'bg-orange-50' },
  'apres-midi': { labelKey: 'constants.time.apres-midi', range: '12h-18h', emoji: '☀️', color: 'text-yellow-600', bg: 'bg-yellow-50' },
  soir: { labelKey: 'constants.time.soir', range: '18h-22h', emoji: '🌆', color: 'text-indigo-500', bg: 'bg-indigo-50' },
  nuit: { labelKey: 'constants.time.nuit', range: '22h-6h', emoji: '🌙', color: 'text-blue-700', bg: 'bg-blue-100' },
};

export const HEURE_OPTIONS = Object.entries(HEURE_TRANCHES).map(([key, data]) => ({
  value: key,
  ...data,
}));

// Fonction helper : Détecter tranche horaire depuis heure (0-23)
export const getHeureTrancheFromTime = (heure) => {
  if (heure >= 6 && heure < 12) return 'matin';
  if (heure >= 12 && heure < 18) return 'apres-midi';
  if (heure >= 18 && heure < 22) return 'soir';
  return 'nuit';
};

// ===========================================
// TYPES DE ZONES - Mappings codes 0-2 → labels
// ===========================================
export const TYPE_ZONE_CODES = {
  0: { labelKey: 'constants.zone.0.label', descriptionKey: 'constants.zone.0.description', emoji: '🏙️', color: 'text-gray-700', bg: 'bg-gray-50' },
  1: { labelKey: 'constants.zone.1.label', descriptionKey: 'constants.zone.1.description', emoji: '🏘️', color: 'text-green-600', bg: 'bg-green-50' },
  2: { labelKey: 'constants.zone.2.label', descriptionKey: 'constants.zone.2.description', emoji: '🌾', color: 'text-amber-600', bg: 'bg-amber-50' },
};

export const TYPE_ZONE_OPTIONS = Object.entries(TYPE_ZONE_CODES).map(([code, data]) => ({
  value: parseInt(code),
  ...data,
}));

// ===========================================
// STATUTS API - Pour réponses /estimate
// ===========================================
export const STATUT_ESTIMATION = {
  exact: {
    labelKey: 'constants.status.exact.label',
    descriptionKey: 'constants.status.exact.description',
    color: 'text-green-600',
    bg: 'bg-green-100',
    icon: '✅',
  },
  similaire: {
    labelKey: 'constants.status.similaire.label',
    descriptionKey: 'constants.status.similaire.description',
    color: 'text-blue-600',
    bg: 'bg-blue-100',
    icon: '≈',
  },
  inconnu: {
    labelKey: 'constants.status.inconnu.label',
    descriptionKey: 'constants.status.inconnu.description',
    color: 'text-orange-600',
    bg: 'bg-orange-100',
    icon: '⚠️',
  },
};

// ===========================================
// CONGESTION UTILISATEUR - Échelle 1-10
// ===========================================
export const CONGESTION_SCALE = Array.from({ length: 10 }, (_, i) => {
  const value = i + 1;
  let labelKey, emoji, color;
  
  if (value <= 3) {
    labelKey = 'constants.congestion.low';
    emoji = '🟢';
    color = 'text-green-600';
  } else if (value <= 6) {
    labelKey = 'constants.congestion.moderate';
    emoji = '🟡';
    color = 'text-yellow-600';
  } else if (value <= 8) {
    labelKey = 'constants.congestion.dense';
    emoji = '🟠';
    color = 'text-orange-600';
  } else {
    labelKey = 'constants.congestion.blocked';
    emoji = '🔴';
    color = 'text-red-600';
  }
  
  return { value, labelKey, emoji, color };
});

// ===========================================
// MAAS-YOWYOB - Configuration carte (https://map.yowyob.com, via le relais backend /api/maas/)
// ===========================================
export const MAAS_CONFIG = {
  // Modes d'itinéraire (POST /routing/route)
  PROFILES: {
    DRIVING: 'CAR',
    WALKING: 'PEDESTRIAN',
    CYCLING: 'BICYCLE',
    MOTORCYCLE: 'MOTORCYCLE',
  },

  // Style du fond de carte (GET /tiles/styles/by-name/basemap)
  BASEMAP_STYLE_PATH: 'tiles/styles/by-name/basemap',

  // Mention obligatoire (données OpenStreetMap)
  ATTRIBUTION: '© MAAS-Yowyob · © OpenStreetMap contributors',

  // Isochrones - Contours temporels (en minutes)
  ISOCHRONE_CONTOURS: {
    EXACT: 2,        // Périmètre "exact" (2 min)
    SIMILAIRE: 5,    // Périmètre "similaire élargi" (5 min)
  },
  
  // Centre par défaut - Yaoundé, Cameroun
  DEFAULT_CENTER: {
    lat: 3.8480,
    lon: 11.5021,
  },
  
  // Zoom par défaut
  DEFAULT_ZOOM: 13,
  
  // Bbox Yaoundé (pour filtres/recherches locales)
  YAOUNDE_BBOX: [11.4000, 3.7800, 11.6000, 3.9500], // [minLon, minLat, maxLon, maxLat]
};

// ===========================================
// NOMINATIM - Configuration API (Fallback Geocoding)
// ===========================================
export const NOMINATIM_CONFIG = {
  // Paramètres recherche par défaut
  DEFAULT_PARAMS: {
    format: 'json',
    addressdetails: 1,
    limit: 5,
    countrycodes: 'cm', // Cameroun uniquement
    bounded: 1,         // Limiter aux bbox
  },
  
  // Bbox Yaoundé (priorité résultats locaux)
  YAOUNDE_VIEWBOX: '11.4000,3.7800,11.6000,3.9500', // minLon,minLat,maxLon,maxLat
};

// ===========================================
// OPEN-METEO - Configuration API
// ===========================================
export const OPENMETEO_CONFIG = {
  // Variables demandées
  CURRENT_WEATHER_PARAMS: {
    current_weather: true,
    temperature_unit: 'celsius',
  },
  
  // Mapping code météo Open-Meteo → nos codes (simplifié)
  WEATHER_CODE_MAPPING: {
    0: 0,           // Clear sky → Soleil
    1: 0, 2: 0, 3: 0, // Mainly clear → Soleil
    45: 1, 48: 1,   // Fog → Pluie légère (approx)
    51: 1, 53: 1, 55: 1, // Drizzle → Pluie légère
    61: 1, 63: 2, 65: 2, // Rain → Pluie légère/forte
    71: 2, 73: 2, 75: 2, // Snow → Pluie forte (rare Cameroun)
    80: 2, 81: 2, 82: 2, // Rain showers → Pluie forte
    95: 3, 96: 3, 99: 3, // Thunderstorm → Orage
  },
};

// ===========================================
// UI - Constantes interface
// ===========================================
export const UI_CONFIG = {
  // Durée animations (ms)
  ANIMATION_DURATION: {
    SHORT: 200,
    MEDIUM: 300,
    LONG: 500,
  },
  
  // Debounce pour recherche auto-complétion (ms)
  SEARCH_DEBOUNCE: 300,
  
  // Pagination par défaut
  DEFAULT_PAGE_SIZE: 20,
  
  // Toasts notifications
  TOAST_DURATION: {
    SUCCESS: 3000,
    ERROR: 5000,
    INFO: 4000,
  },
  
  // Skeleton placeholders (nombre)
  SKELETON_ITEMS: 5,
};

// ===========================================
// MESSAGES UTILISATEUR - Templates (Key-based)
// ===========================================
export const MESSAGES = {
  // Erreurs
  ERROR_NETWORK: 'messages.error_network',
  ERROR_GEOLOCATION_DENIED: 'messages.error_geolocation_denied',
  ERROR_GEOLOCATION_UNAVAILABLE: 'messages.error_geolocation_unavailable',
  ERROR_API_KEY: 'messages.error_api_key',
  ERROR_SAME_POINTS: 'messages.error_same_points',
  
  // Succès
  SUCCESS_TRAJET_ADDED: 'messages.success_trajet_added',
  SUCCESS_COPIED: 'messages.success_copied',
  
  // Info
  INFO_LOADING_ESTIMATE: 'messages.info_loading_estimate',
  INFO_DETECTING_LOCATION: 'messages.info_detecting_location',
  INFO_NO_RESULTS: 'messages.info_no_results',
  
  // Invites ajout trajet
  INVITE_ADD_TRAJET: 'messages.invite_add_trajet',
};

// ===========================================
// ROUTES - Chemins navigation (pour React Router)
// ===========================================
export const ROUTES = {
  HOME: '/',
  ESTIMATE: '/estimate',
  ADD_TRAJET: '/add-trajet',
  HISTORY: '/history',
  ABOUT: '/about',
  STATS: '/stats',
};

// Export par défaut (pour imports simplifiés)
export default {
  METEO_CODES,
  METEO_OPTIONS,
  HEURE_TRANCHES,
  HEURE_OPTIONS,
  TYPE_ZONE_CODES,
  TYPE_ZONE_OPTIONS,
  STATUT_ESTIMATION,
  CONGESTION_SCALE,
  MAAS_CONFIG,
  NOMINATIM_CONFIG,
  OPENMETEO_CONFIG,
  UI_CONFIG,
  MESSAGES,
  ROUTES,
};
