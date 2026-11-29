// TUMBLEWORKS — Gravity Workshop: tuning constants and the workshop palette.
// One job: every number the rest of the game reads, in one place.

export const FIELD_WIDTH = 1280;
export const FIELD_HEIGHT = 720;
export const GROUND_Y = 664;
export const GOAL_LINE_Y = 240;
export const FLAG_X = 1150;
export const STAR_PERCH_X = 180;
export const STAR_REST_Y = 274;
export const RAMP_CENTER_X = 1010;
export const RAMP_TOP_Y = 560;

// Physics tuning: pixels, seconds, kilograms-ish mass units.
export const PHYSICS = {
  gravityNormal: 1400,
  gravityMoon: 480,
  gravityZero: 0,
  airDrag: 0.12,
  angularDrag: 0.25,
  velocityIterations: 30,
  positionIterations: 4,
  // Baumgarte-style positional correction strength (0..1).
  positionCorrection: 0.6,
  // Allowed penetration before correction pushes bodies apart (px).
  penetrationSlop: 0.5,
  // A body slower than this is treated as resting for goal checks.
  restSpeed: 32,
  // Impact speed that counts as a hard hit (dust, sound).
  hardImpactSpeed: 260,
  // Bomb blast reach and kick.
  bombRadius: 190,
  bombImpulse: 900,
  // Mouse grab spring strength.
  grabStiffness: 900,
  grabDamping: 24,
};

export const PART_LIMITS = {
  maxBodies: 120,
  maxParticles: 400,
};

export const SCORE = {
  perPart: 10,
  perGoal: 100,
};

export const GOAL_IDS = ['tower', 'star', 'flight'];

export const GRAVITY_MODES = ['normal', 'moon', 'zero'];
export const GRAVITY_LABELS = { normal: 'Earth', moon: 'Moon', zero: 'Zero-G' };

// Warm workshop palette: sunny yard, wood, metal, rubber, gold.
export const PALETTE = {
  skyTop: '#7ec8ee',
  skyBottom: '#ffe9b8',
  sun: '#ffd94d',
  sunGlow: 'rgba(255, 217, 77, 0.35)',
  cloud: 'rgba(255, 255, 255, 0.92)',
  hillFar: '#a8d18d',
  hillNear: '#7fb069',
  floorWood: '#b07a45',
  floorWoodDark: '#8a5c2e',
  floorTop: '#c98f4e',
  rampWood: '#a9713d',
  rampEdge: '#7c4f24',
  plank: '#d9a05b',
  plankEdge: '#a4712f',
  plankGrain: '#b57e35',
  crate: '#8d99ae',
  crateEdge: '#5a6577',
  crateRivet: '#e9edf2',
  ball: '#e4572e',
  ballDark: '#b23a17',
  ballHighlight: 'rgba(255, 255, 255, 0.55)',
  wheel: '#2b2d42',
  wheelHub: '#edf2f4',
  wheelSpoke: '#8d99ae',
  star: '#ffc300',
  starEdge: '#d99400',
  pole: '#6c757d',
  flag: '#e63946',
  flagPole: '#4a4e69',
  goalLine: 'rgba(230, 57, 70, 0.85)',
  dust: 'rgba(214, 186, 150, 0.8)',
  spark: '#ffea00',
  banner: '#2a9d8f',
  bannerText: '#ffffff',
  hudPanel: 'rgba(20, 33, 61, 0.82)',
  hudText: '#f1faee',
  hudAccent: '#ffd166',
};

// Tool list, in toolbar order. Keys 1..0 map to these in order.
export const TOOLS = [
  { id: 'ball', label: 'Ball', key: '1' },
  { id: 'crate', label: 'Crate', key: '2' },
  { id: 'plank', label: 'Plank', key: '3' },
  { id: 'wheel', label: 'Wheel', key: '4' },
  { id: 'spring', label: 'Spring', key: '5' },
  { id: 'weld', label: 'Weld', key: '6' },
  { id: 'pin', label: 'Pin', key: '7' },
  { id: 'bomb', label: 'Bomb', key: '8' },
  { id: 'grab', label: 'Grab', key: '9' },
  { id: 'eraser', label: 'Eraser', key: '0' },
];
