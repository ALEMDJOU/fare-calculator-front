/**
 * @fileoverview Service cartographique MAAS-Yowyob (https://map.yowyob.com) - remplace Mapbox.
 *
 * Le navigateur n'appelle jamais MAAS directement : MAAS exige un jeton Bearer qui doit rester
 * côté serveur et n'envoie pas d'en-têtes CORS. Toutes les requêtes passent donc par le relais
 * du backend Django : `${VITE_API_BASE_URL}/maas/<chemin MAAS>` (protégé par la clé API).
 *
 * Fonctions :
 * - getBasemapStyle()      : style MapLibre du fond de carte MAAS (tuiles relayées par le backend)
 * - transformMaasRequest() : ajoute la clé API aux requêtes de tuiles/style de MapLibre
 * - searchSuggestions()    : auto-complétion (/places/autocomplete, repli /geocode/forward)
 * - retrieveSuggestionDetails(), forwardGeocode(), reverseGeocode()
 * - getDirections()        : itinéraire (/routing/route), renvoyé au format { routes: [{ distance, duration, geometry }] }
 * - getIsochrone(), getMatrix()
 */

import apiClient, { getApiBaseUrl } from '../config/api';
import { MAAS_CONFIG } from '../config/constants';

const API_KEY = import.meta.env.VITE_API_KEY || '';
const MAAS_PROXY_PATH = '/maas';

// Cache des recherches
const searchCache = new Map();
const CACHE_TTL = 3600000; // 1h

let basemapStylePromise = null;

/** URL absolue du relais MAAS du backend (ex. https://.../api/maas) */
export const getMaasProxyUrl = () => {
  const base = `${getApiBaseUrl().replace(/\/+$/, '')}${MAAS_PROXY_PATH}`;
  // MapLibre a besoin d'adresses absolues pour les tuiles
  return typeof window !== 'undefined' ? new URL(base, window.location.origin).href.replace(/\/+$/, '') : base;
};

/** Appel JSON vers MAAS via le relais backend */
const maasGet = async (path, params = {}) => {
  const response = await apiClient.get(`${MAAS_PROXY_PATH}/${path}`, { params });
  return response.data;
};

const maasPost = async (path, body) => {
  const response = await apiClient.post(`${MAAS_PROXY_PATH}/${path}`, body);
  return response.data;
};

/** Profils hérités ('mapbox/driving-traffic', 'driving', 'walking'...) -> mode MAAS */
export const toMaasMode = (profile = 'driving') => {
  const p = String(profile).toLowerCase().replace(/^mapbox\//, '');
  if (p.startsWith('walk') || p === 'pedestrian') return 'PEDESTRIAN';
  if (p.startsWith('cycl') || p === 'bicycle') return 'BICYCLE';
  if (p.startsWith('motor')) return 'MOTORCYCLE';
  return 'CAR';
};

/** 'PT3M0.571S' -> 180.571 secondes */
export const parseIsoDuration = (value) => {
  if (typeof value === 'number') return value;
  const m = /^P(?:([\d.]+)D)?(?:T(?:([\d.]+)H)?(?:([\d.]+)M)?(?:([\d.]+)S)?)?$/.exec(String(value || '').trim());
  if (!m) return Number(value) || 0;
  const [, d = 0, h = 0, min = 0, s = 0] = m;
  return Number(d) * 86400 + Number(h) * 3600 + Number(min) * 60 + Number(s);
};

// ===========================================
// FOND DE CARTE (MapLibre)
// ===========================================

/** Réécrit une adresse MAAS (relative "/maas-api/v1/..." ou absolue) vers le relais backend */
const toProxyUrl = (url) => {
  if (typeof url !== 'string') return url;
  const idx = url.indexOf('/maas-api/v1/');
  if (idx === -1) return url;
  return `${getMaasProxyUrl()}/${url.slice(idx + '/maas-api/v1/'.length)}`;
};

/**
 * Récupère le style du fond de carte MAAS (GET /tiles/styles/by-name/basemap) et fait passer
 * ses tuiles, polices et sprites par le relais backend.
 * @returns {Promise<Object>} Style MapLibre (version 8)
 */
export const getBasemapStyle = () => {
  if (!basemapStylePromise) {
    basemapStylePromise = (async () => {
      const data = await maasGet(MAAS_CONFIG.BASEMAP_STYLE_PATH);
      const style = typeof data?.styleJson === 'string' ? JSON.parse(data.styleJson) : (data?.styleJson || data);
      style.version = style.version || 8;
      Object.values(style.sources || {}).forEach((source) => {
        if (Array.isArray(source.tiles)) source.tiles = source.tiles.map(toProxyUrl);
        if (source.url) source.url = toProxyUrl(source.url);
        // Mention obligatoire (données OpenStreetMap)
        source.attribution = source.attribution || MAAS_CONFIG.ATTRIBUTION;
      });
      if (style.glyphs) style.glyphs = toProxyUrl(style.glyphs);
      if (style.sprite && typeof style.sprite === 'string') style.sprite = toProxyUrl(style.sprite);
      return style;
    })().catch((error) => {
      basemapStylePromise = null; // réessayer au prochain chargement
      console.error('[MAAS] Fond de carte indisponible:', error);
      return { version: 8, sources: {}, layers: [{ id: 'background', type: 'background', paint: { 'background-color': '#eef0f2' } }] };
    });
  }
  return basemapStylePromise;
};

/**
 * À passer en `transformRequest` à maplibregl.Map : ajoute la clé API aux requêtes vers le relais.
 */
export const transformMaasRequest = (url) => {
  if (API_KEY && url.startsWith(getMaasProxyUrl())) {
    return { url, headers: { Authorization: `ApiKey ${API_KEY}` } };
  }
  return { url };
};

// ===========================================
// RECHERCHE / GÉOCODAGE
// ===========================================

const toSuggestion = (item) => {
  const loc = item.location || {};
  const name = item.label || item.name || (item.matchedAddress || '').split(',')[0];
  return {
    id: item.ref || item.placeId?.value || `${loc.lat},${loc.lon}`,
    ref: item.ref || null,
    name,
    place_formatted: item.address || item.matchedAddress || name,
    category: item.category || null,
    coordinates: [loc.lon, loc.lat],
    longitude: loc.lon,
    latitude: loc.lat,
    context: {},
  };
};

/**
 * Auto-complétion de lieux (GET /places/autocomplete), repli sur /geocode/forward.
 * @param {string} query
 * @param {{proximity?: [number, number], limit?: number}} options - proximity en [lon, lat]
 */
export const searchSuggestions = async (query, options = {}) => {
  if (!query || query.trim().length < 2) return [];

  const cacheKey = `search_${query}_${JSON.stringify(options)}`;
  const cached = searchCache.get(cacheKey);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL) return cached.data;

  const { proximity = [MAAS_CONFIG.DEFAULT_CENTER.lon, MAAS_CONFIG.DEFAULT_CENTER.lat], limit = 5 } = options;

  try {
    let results = await maasGet('places/autocomplete', { prefix: query.trim(), lon: proximity[0], lat: proximity[1] });
    if (!Array.isArray(results) || results.length === 0) {
      results = await maasGet('geocode/forward', { query: query.trim() });
    }
    const suggestions = (Array.isArray(results) ? results : [])
      .filter((r) => r?.location && r.location.lat != null && r.location.lon != null)
      .slice(0, limit)
      .map(toSuggestion);
    searchCache.set(cacheKey, { data: suggestions, timestamp: Date.now() });
    return suggestions;
  } catch (error) {
    console.error('[searchSuggestions] Erreur MAAS:', error);
    return [];
  }
};

/** Fiche complète d'un lieu (GET /places/{ref}) */
export const retrieveSuggestionDetails = async (ref) => {
  if (!ref || !/^(osm|yowyob):/i.test(ref)) return null;
  try {
    return await maasGet(`places/${encodeURIComponent(ref)}`);
  } catch (error) {
    console.error('[retrieveSuggestionDetails] Erreur:', error);
    return null;
  }
};

/** Adresse -> positions (GET /geocode/forward), au format suggestion */
export const forwardGeocode = async (placeName, options = {}) => {
  try {
    const results = await maasGet('geocode/forward', { query: placeName });
    return (Array.isArray(results) ? results : []).slice(0, options.limit || 5).map(toSuggestion);
  } catch (error) {
    console.error('[forwardGeocode] Erreur:', error);
    return [];
  }
};

/** Position -> adresse la plus proche (GET /geocode/reverse) */
export const reverseGeocode = async (lon, lat) => {
  try {
    const data = await maasGet('geocode/reverse', { lat, lon });
    if (!data?.nearestAddress) return null;
    return {
      name: data.nearestAddress.split(',')[0].trim(),
      place_name: data.nearestAddress,
      center: [lon, lat],
      distance_meters: data.distanceMeters,
    };
  } catch (error) {
    console.error('[reverseGeocode] Erreur:', error);
    return null;
  }
};

// ===========================================
// ITINÉRAIRES
// ===========================================

/**
 * Itinéraire via POST /routing/route.
 * @param {Array<[number, number]>} coordinates - [[lon, lat], ...]
 * @param {{profile?: string}} options
 * @returns {Promise<{code: string, routes: Array<{distance: number, duration: number, geometry: Object, instructions: Array}>}|null>}
 */
export const getDirections = async (coordinates, options = {}) => {
  if (!coordinates || coordinates.length < 2) {
    throw new Error('Au moins 2 coordonnées requises');
  }
  try {
    const proposal = await maasPost('routing/route', {
      waypoints: coordinates.map(([lon, lat]) => ({ lat, lon })),
      mode: toMaasMode(options.profile),
    });
    const routes = (proposal?.routes || []).map((route) => {
      let coords = [];
      try {
        const geometry = typeof route.encodedGeometry === 'string' ? JSON.parse(route.encodedGeometry) : route.encodedGeometry;
        coords = geometry?.coordinates || [];
      } catch {
        coords = [];
      }
      if (coords.length === 0) {
        coords = (route.corridorPoints || []).map((p) => [p.longitude, p.latitude]);
      }
      return {
        distance: route.distanceMeters,
        duration: parseIsoDuration(route.duration),
        geometry: { type: 'LineString', coordinates: coords },
        instructions: route.instructions || [],
        corridorPoints: route.corridorPoints || [],
      };
    });
    return routes.length ? { code: 'Ok', routes } : null;
  } catch (error) {
    console.error('[getDirections] Erreur MAAS:', error);
    return null;
  }
};

/**
 * Isochrone(s) via POST /routing/isochrone (un appel par durée).
 * @param {[number, number]} center - [lon, lat]
 * @param {number[]} contours - minutes
 * @returns {Promise<Object|null>} FeatureCollection
 */
export const getIsochrone = async (center, contours, options = {}) => {
  try {
    const features = await Promise.all(contours.map(async (minutes) => {
      const feature = await maasPost('routing/isochrone', {
        origin: { lon: center[0], lat: center[1] },
        maxDurationSeconds: minutes * 60,
        mode: toMaasMode(options.profile),
      });
      return { ...feature, properties: { ...(feature?.properties || {}), contour: minutes, metric: 'minutes' } };
    }));
    return { type: 'FeatureCollection', features };
  } catch (error) {
    console.error('[getIsochrone] Erreur:', error);
    return null;
  }
};

/**
 * Distances/durées via POST /routing/matrix.
 * @param {Array<[number, number]>} coordinates - [[lon, lat], ...]
 * @param {{sources?: number[]|'all', destinations?: number[]|'all', profile?: string}} options
 */
export const getMatrix = async (coordinates, options = {}) => {
  const all = coordinates.map((_, i) => i);
  const sources = Array.isArray(options.sources) ? options.sources : all;
  const destinations = Array.isArray(options.destinations) ? options.destinations : all;
  try {
    const data = await maasPost('routing/matrix', {
      origins: sources.map((i) => ({ lon: coordinates[i][0], lat: coordinates[i][1] })),
      destinations: destinations.map((i) => ({ lon: coordinates[i][0], lat: coordinates[i][1] })),
      mode: toMaasMode(options.profile),
    });
    return { code: 'Ok', distances: data?.distancesMeters || [], durations: data?.durationsSeconds || [] };
  } catch (error) {
    console.error('[getMatrix] Erreur:', error);
    return null;
  }
};

/** Le relais MAAS est utilisable si l'URL du backend et la clé API sont configurées */
export const isMaasConfigured = () => Boolean(getApiBaseUrl() && API_KEY);

export default {
  getBasemapStyle,
  transformMaasRequest,
  searchSuggestions,
  retrieveSuggestionDetails,
  forwardGeocode,
  reverseGeocode,
  getDirections,
  getIsochrone,
  getMatrix,
  isMaasConfigured,
};
