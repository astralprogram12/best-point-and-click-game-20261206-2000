// TIDE-SKIFF — configuration: canvas, palette, layout, dialogue.
// One job: every number the scene is built from, in one place.
// The game is a riverside boathouse at dusk. One room + jetty, 768x480.

export const CANVAS_W = 768;
export const CANVAS_H = 480;

// Layout bands (y).
export const WALL_BOTTOM = 340;   // back wall ends, floor begins
export const FLOOR_BOTTOM = 400;  // floor ends, dialogue bar begins
export const DIALOGUE_Y = 400;
export const DIALOGUE_H = 36;
export const INVENTORY_Y = 436;
export const INVENTORY_H = 44;

// Dusk palette: cold blue-teal interior, warm amber light, brass.
export const PALETTE = {
  wallTop: '#22384f',
  wallBottom: '#101f30',
  wallPlank: '#1b2c40',
  floorTop: '#5a3d24',
  floorBottom: '#3a2716',
  floorPlank: '#4a3018',
  doorWood: '#6b4a2f',
  doorWoodDark: '#4a3220',
  doorWoodLight: '#8a6238',
  brass: '#d9a441',
  brassLight: '#f2c14e',
  brassBright: '#ffe9a8',
  windowGlow: '#f5b942',
  windowDeep: '#e88f2a',
  waterDark: '#0f2a33',
  waterJet: '#bfe8ff',
  ink: '#f4ead2',
  inkDim: '#c9b896',
  uiBar: 'rgba(10, 18, 28, 0.88)',
  uiEdge: '#d9a441',
  wrenCoat: '#1c2733',
  wrenRim: '#f5b942',
  wrenScarf: '#c96a3b',
  dawnTop: '#f7c873',
  dawnMid: '#e88f6a',
  dawnWater: '#2a5a6a',
  skiffHull: '#3d2b1a',
  skiffTrim: '#8a6238',
};

// Hotspot rectangles [x, y, w, h] on the 768x480 surface.
// No two ACTIVE hotspots overlap (the shed items are inactive while the
// door is closed, and the door is inactive once it is open).
export const HOTSPOTS = {
  window: [36, 56, 132, 140],
  key: [186, 90, 54, 110],
  door: [280, 50, 275, 290],
  rope: [305, 115, 60, 60],
  bucket: [330, 290, 55, 50],
  oar: [435, 90, 120, 210],
  workbench: [300, 210, 125, 70],
  tidegate: [600, 80, 80, 100],
  skiff: [565, 270, 195, 125],
  wren: [100, 250, 70, 150],
};

// Where Wren stands when she walks to a hotspot (x on the floor line).
export const WREN_STAND_X = {
  window: 130,
  key: 210,
  door: 420,
  rope: 340,
  bucket: 360,
  oar: 490,
  workbench: 365,
  tidegate: 640,
  // Left of the skiff, not on top of it: Wren must not occlude the
  // hull, or the flooded-to-dry change is invisible at thumbnail.
  skiff: 520,
  wren: 135,
};
export const WREN_HOME_X = 135;
export const WREN_FLOOR_Y = 400;
export const WREN_WALK_SPEED = 260; // px per second

// Items, in the order they enter the inventory strip.
export const ITEMS = ['key', 'rope', 'bucket', 'oar'];
export const ITEM_LABEL = {
  key: 'brass key',
  rope: 'coiled rope',
  bucket: 'bucket',
  oar: 'oar',
};

// Dialogue. Frame 1 states the goal before any click. Wren remembers:
// her line when the skiff is clicked changes with what is already done.
export const LINES = {
  goal: 'The tide is going out. Launch the skiff before the water leaves.',
  lockedNoKey: 'Locked. Something glints in the window.',
  lockedHasKey: 'The key fits. The shed door swings open.',
  window: 'Dusk light through the river window. Something brass hangs by it.',
  keyTaken: 'A heavy brass key. It smells of river water and oil.',
  ropeTaken: 'Good hemp rope. Strong enough to haul a sluice.',
  bucketTaken: 'A stout bucket. It will hold the river out of the hull.',
  oarTaken: 'One long oar. The skiff needs it to steer.',
  workbench: 'Tools, tar, and a half-mended net. Nothing I need right now.',
  wrenIdle: 'Wren, boatwright. The tide waits for no one.',
  hullNeedsBucket: 'Water jets through the hull. I need the bucket first.',
  hullBailed: "Hull's dry. Now the gate — and the oar.",
  gateNeedsRope: 'The wheel is stiff as stone. I need the rope to haul it.',
  gateOpen: 'The sluice is open. The water can come in.',
  oarNeeded: 'No oar, no steering. Ship the oar first.',
  almost: 'Hull dry, gate open. Only the oar is missing.',
  launch: "She floats. The tide can take her now.",
  wrenAfterBail: "Hull's dry — I can feel it. Gate next.",
  wrenAfterGate: "Gate's open. Ship the oar and we go.",
};

// The nine steps of the critical path, for the self-test and the probe.
export const CRITICAL_PATH = [
  'goal',
  'window',
  'key',
  'door',
  'reveal',
  'rope',
  'bucket',
  'oar',
  'launch',
];
