// TIDE-SKIFF — the entry point: boot, loop, and the shot harness.
// One job: wire the world, the painter and the input together, and
// run the frame loop on a fixed clock. The clock advances in fixed
// 1/60 steps from zero, never from wall time, so a state renders the
// same pixels on any run.
//
// Modes, by URL query (the starter's shots.json pattern):
//   ?shot=start|mid|bail|launch — freeze one deterministic state for
//     a screenshot, at that shot's fixed frame time.
//   ?selftest=1 — run the scripted nine-step playthrough and write
//     its JSON verdict into #selftest, so a headless run can read it.
//   (no query) — the playable game: click hotspots, Wren walks, the
//     chain answers.

import { CANVAS_W, CANVAS_H } from './config.js';
import { createState } from './world.js';
import { render } from './render.js';
import { makeInput, stepWalk } from './input.js';
import { applyShot, SHOT_TIME, selfTest } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const wantSelfTest = params.get('selftest') === '1';
// ?bare=1 hides the help text and the self-test line, so the canvas
// fills a 768x480 capture viewport exactly. The game is unchanged.
if (params.get('bare') === '1') {
  for (const id of ['help', 'selftest']) {
    const el = document.getElementById(id);
    if (el) el.style.display = 'none';
  }
}

const canvas = document.getElementById('game');
canvas.width = CANVAS_W;
canvas.height = CANVAS_H;
const ctx = canvas.getContext('2d');

const state = createState();
const input = makeInput();

// A shot freezes the game in one state at one frame time.
let frozenTime = null;
if (shotName && SHOT_TIME[shotName] !== undefined) {
  applyShot(state, shotName);
  frozenTime = SHOT_TIME[shotName];
}

// The self-test runs the chain through the real click handlers and
// reports into the page, so a headless capture can read the verdict
// without a human clicking.
if (wantSelfTest) {
  const result = selfTest();
  const el = document.getElementById('selftest');
  if (el) el.textContent = JSON.stringify(result);
  // Also draw the launch frame behind the verdict, for the record.
  const launchState = createState();
  applyShot(launchState, 'launch');
  render(ctx, launchState, SHOT_TIME.launch);
} else {
  render(ctx, state, frozenTime ?? 0);
}

// Pointer: hover sets the cursor, click sends Wren walking.
function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = CANVAS_W / rect.width;
  const scaleY = CANVAS_H / rect.height;
  return [
    (event.clientX - rect.left) * scaleX,
    (event.clientY - rect.top) * scaleY,
  ];
}

canvas.addEventListener('mousemove', (event) => {
  const [x, y] = canvasPoint(event);
  const cursor = input.cursor(state, x, y);
  canvas.style.cursor =
    cursor === 'grab' ? 'grab' : cursor === 'pointer' ? 'pointer' : 'default';
});

canvas.addEventListener('click', (event) => {
  if (shotName || wantSelfTest) return; // shots and tests are frozen
  const [x, y] = canvasPoint(event);
  input.click(state, x, y);
});

window.addEventListener('keydown', (event) => {
  if (shotName || wantSelfTest) return;
  input.key(state, event.code);
});

// Fixed-step loop: 1/60 s per step, from t = 0. A frozen shot draws
// once and never advances; the live game advances its own clock.
let t = frozenTime ?? 0;
let last = 0;
function frame(now) {
  if (frozenTime !== null || wantSelfTest) return;
  const dt = Math.min((now - last) / 1000 || 0, 0.05);
  last = now;
  t += dt;
  stepWalk(state, dt);
  input.update(state);
  render(ctx, state, t);
  requestAnimationFrame(frame);
}
if (frozenTime === null && !wantSelfTest) requestAnimationFrame(frame);
