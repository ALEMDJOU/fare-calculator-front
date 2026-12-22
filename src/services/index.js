/**
 * @fileoverview Export centralisé de tous les services
 * 
 * Permet des imports simplifiés :
 * import { estimatePrice, addTrajet, getCurrentPosition } from './services';
 * 
 * Au lieu de :
 * import { estimatePrice } from './services/estimateService';
 * import { addTrajet } from './services/trajetService';
 * etc.
 */

// Services API Backend
export * from './estimateService';
export * from './trajetService';
export * from './pointService';
export * from './authService';
export * from './tarifService';

// Services externes
export * from './geolocationService';
export * from './maasService';
export * from './weatherService';

// Service localStorage (historique anonyme)
export * from './localStorageService';

// Exports par défaut groupés (optionnel)
import estimateService from './estimateService';
import trajetService from './trajetService';
import pointService from './pointService';
import authService from './authService';
import geolocationService from './geolocationService';
import maasService from './maasService';
import weatherService from './weatherService';
import tarifService from './tarifService';

export default {
  estimate: estimateService,
  trajet: trajetService,
  point: pointService,
  auth: authService,
  geolocation: geolocationService,
  maas: maasService,
  weather: weatherService,
  tarif: tarifService,
};
