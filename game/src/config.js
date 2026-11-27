// MERIDIAN SKIES — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** 1 knot = 1.6878 ft/s. Distances and altitudes are in feet. */
export const KNOT_TO_FPS = 1.6878;

/** How far ahead the world is drawn, in feet. */
export const FAR = 12000;
/** Perspective focal length, in pixels. */
export const FOCAL = 430;

export const PLANE = {
  /** Knots. */
  maxSpeed: 225,
  cruiseSpeed: 150,
  stallSpeed: 55,
  /** Throttle percent per second when held. */
  throttleRate: 45,
  /** Degrees of bank per second toward the held input. */
  bankRate: 70,
  maxBank: 48,
  /** Degrees of pitch per second toward the held input. */
  pitchRate: 26,
  maxPitchUp: 16,
  maxPitchDown: -13,
  /** Turn rate, degrees per second, per degree of bank. */
  turnPerBank: 0.42,
  /** Fuel burn: units per second at full throttle, plus a base idle burn. */
  fuelBurnFull: 0.34,
  fuelBurnIdle: 0.06,
  fuelStart: 100,
  /** Damage from one hard landing. */
  hardLandingDamage: 40,
  /** Vertical speed (ft/min) above which a touchdown is hard. */
  hardLandingFpm: -620,
  /** Knots above which a touchdown is too fast and bounces hard. */
  fastLandingKnots: 105,
};

export const RING = {
  radius: 230,
  /** Feet of forward travel between rings. */
  spacing: 2300,
  points: 100,
  /** How far, in feet, the next ring may wander sideways or up from the last. */
  wanderX: 750,
  wanderY: 380,
  minY: 260,
  maxY: 1750,
};

export const RUNWAY = {
  length: 1500,
  width: 130,
  /** Knots: land slower than this with the gear down. */
  maxTouchdownKnots: 100,
};

export const MISSIONS = [
  {
    id: 'rings',
    name: 'Ring Run',
    blurb: 'Thread 10 golden rings over the archipelago before the fuel runs dry.',
    rings: 10,
    fuel: 100,
    storm: false,
  },
  {
    id: 'hop',
    name: 'Island Hop',
    blurb: 'Land on three island runways in order. Gentle touchdowns only — the old girl is fragile.',
    landings: 3,
    fuel: 100,
    storm: false,
  },
  {
    id: 'storm',
    name: 'Storm Rescue',
    blurb: 'A squall is rolling in. Reach the beacon island before the fuel gauge hits empty.',
    fuel: 70,
    storm: true,
  },
];

export const PALETTE = {
  skyTop: '#16224d',
  skyMid: '#4a5a8a',
  skyLow: '#e8825a',
  skyHorizon: '#f7b267',
  sun: '#ffd9a0',
  sunCore: '#fff3d6',
  seaDeep: '#22405e',
  seaShallow: '#3f6d8e',
  seaGlitter: '#ffd9a0',
  sand: '#e8c98a',
  grass: '#4f8f5a',
  grassLight: '#6aa96a',
  forest: '#2f6b46',
  town: '#f2e6c9',
  runway: '#3a3f4a',
  runwayLine: '#f5f1e6',
  ring: '#ffc53d',
  ringPass: '#7be382',
  planeCream: '#f5efe0',
  planeRed: '#d94f3d',
  planeTeal: '#2a7f7f',
  panel: '#14181f',
  panelEdge: '#2c3442',
  amber: '#ffb347',
  cyan: '#7fe3f0',
  red: '#ff5a4e',
  green: '#7be382',
  text: '#f5f1e6',
  muted: '#aab3c5',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score per mission is kept between visits (this browser only). */
export const BEST_KEY = 'meridian-skies.best.v1';
