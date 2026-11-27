// Langit Kurir configuration, tuning values, palettes, and mission constants.

export const VIEWPORT = { width: 1280, height: 720 };
export const STEP = 1 / 60;
export const BEST_SCORE_KEY = 'langit-kurir.best';

export const MISSION_TYPES = {
  PARCELS: 0,
  LANDING: 1,
  STORM: 2,
};

export const MISSION_NAMES = [
  'PARCEL RUN',
  'RUNWAY LANDING',
  'STORM DODGE',
];

export const MISSION_DESCRIPTIONS = [
  'Fly through all glowing delivery rings before fuel runs out.',
  'Descend through approach gates and land smoothly on the runway.',
  'Cross the stormy strait without letting turbulence destroy the plane.',
];

export const FLIGHT_PHYSICS = {
  minThrottle: 0.2,
  maxThrottle: 1.0,
  baseCruiseSpeed: 85,
  maxSpeed: 175,
  stallSpeed: 42,
  climbRate: 55,
  diveRate: 65,
  turnRateSluggish: 0.8,
  turnRateTwitchy: 2.2,
  pitchRate: 1.5,
  rollRate: 2.4,
  gravity: 12,
  fuelCapacity: 100,
  fuelBurnBase: 1.2,
  fuelBurnThrottleFactor: 3.5,
  maxHull: 100,
  stallLiftDeficit: 35,
};

export const PALETTE = {
  skyDuskZenith: '#0c1a2e',
  skyDuskHorizon: '#d66835',
  hazeSun: 'rgba(255, 179, 71, 0.35)',
  seaDeep: '#081726',
  seaShallow: '#11354d',
  seaWave: '#1b4d6e',
  seaSparkle: '#7dd3fc',
  islandSilhouetteFar: '#13232c',
  islandSilhouetteMid: '#1a3c39',
  islandSilhouetteNear: '#23523f',
  islandSand: '#c29a67',
  runwayBase: '#252930',
  runwayMarkings: '#facc15',
  runwayLightsGreen: '#4ade80',
  runwayLightsRed: '#f87171',
  ringGlow: '#00f2fe',
  ringCore: '#ffffff',
  ringPassed: '#22c55e',
  stormCloudDark: '#1e142b',
  stormCloudEdge: '#3b2554',
  stormLightning: '#c084fc',
  planeFuselage: '#ea580c',
  planeWing: '#c2410c',
  planeGlass: '#38bdf8',
  planeEngineCowling: '#334155',
  planePropeller: 'rgba(255, 255, 255, 0.75)',
  hudPanel: 'rgba(12, 19, 34, 0.82)',
  hudBorder: '#0284c7',
  hudText: '#f1f5f9',
  hudSubtext: '#94a3b8',
  hudGreen: '#10b981',
  hudWarning: '#eab308',
  hudDanger: '#ef4444',
  horizonGroundColor: '#172554',
  horizonSkyColor: '#0369a1',
};

export const FONTS = {
  main: 'ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
  mono: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
};
