// SILT LANTERN — browser app (UI glue).
// Owns state, undo stack, click handling, render loop, and ?shot= presets.
// Deterministic: rain animation advances by frame counter only (no wall clock).

import {
  initialState,
  applyAction,
  availableActions,
  journalCount,
  cloneState,
  DIALOGUE,
} from './logic.mjs';
import {
  drawGame,
  hotspotsFor,
  dialogueReplyRects,
  topBarRects,
  W,
  H,
} from './render.mjs';
import { buildShot } from './shots.mjs';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

let state = initialState();
let undoStack = [];
let frame = 0;
let journalPlus = false;
let lastJournal = 1;

// Contextual action resolvers (hotspot -> concrete logic action id).
function lanternAction(s) {
  const f = s.flags;
  if (!f.lanternGlassOpen) return 'openLanternGlass';
  if (s.inv.includes('oil') && !f.lanternOiled) return 'pourOil';
  if (s.inv.includes('wick') && f.lanternOiled && !f.lanternWicked) return 'fitWick';
  if (f.lanternOiled && f.lanternWicked && !f.lanternLit) return 'lightLantern';
  return null;
}

function gateWheelAction(s) {
  const f = s.flags;
  if (s.inv.includes('crank') && !f.crankAttached) return 'attachCrank';
  if (f.crankAttached && !f.sluiceLifted) return 'liftSluice';
  if (f.sluiceLifted && !f.slackTaken) return 'takeUpSlack';
  if (f.slackTaken && f.gateTurns < 3) return 'crankTurn';
  if (f.gateTurns === 3 && !f.gateLockedOpen) return 'lockGateOpen';
  return null;
}

function shedDoorAction(s) {
  const f = s.flags;
  if (!f.shedUnlocked) return 'unlockShed';
  if (!f.shedOpen) return 'openShed';
  return 'goShed';
}

function misoAction(s) {
  const f = s.flags;
  if (f.misoHaulChosen && f.ropeTied && !f.misoHauled) return 'signalHaul';
  return 'talkMiso';
}

function resolveHotspot(id, s) {
  switch (id) {
    case 'takeKey': return 'takeKey';
    case 'unlockShed': case 'openShed': case 'goShed': return shedDoorAction(s);
    case 'lantern': return lanternAction(s);
    case 'miso': case 'signalHaul': return misoAction(s);
    case 'goGate': return 'goGate';
    case 'goYard': return 'goYard';
    case 'takeOil': return 'takeOil';
    case 'takeWick': return 'takeWick';
    case 'takeRope': return 'takeRope';
    case 'takeCrank': return 'takeCrank';
    case 'gateWheel': return gateWheelAction(s);
    case 'tieRope': return 'tieRope';
    case 'bell': return 'ringBell';
    default: return null;
  }
}

function doAction(actionId) {
  const res = applyAction(state, actionId);
  if (!res.ok) return false;
  undoStack.push(cloneState(state));
  if (undoStack.length > 200) undoStack.shift();
  state = res.state;
  const j = journalCount(state);
  journalPlus = j > lastJournal;
  lastJournal = j;
  return true;
}

function doUndo() {
  if (!undoStack.length) return;
  state = undoStack.pop();
  lastJournal = journalCount(state);
  journalPlus = false;
}

function doReset() {
  state = initialState();
  undoStack = [];
  lastJournal = 1;
  journalPlus = false;
}

function examine(text) {
  state.dialogue = { speaker: 'NIA', text, replies: [] };
}

function pointIn(r, x, y) {
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}

canvas.addEventListener('click', (ev) => {
  const rect = canvas.getBoundingClientRect();
  const x = ((ev.clientX - rect.left) / rect.width) * W;
  const y = ((ev.clientY - rect.top) / rect.height) * H;

  // Top bar: UNDO / RESET
  for (const r of topBarRects(ctx)) {
    if (pointIn(r, x, y)) {
      if (r.id === 'undo') doUndo();
      else doReset();
      render();
      return;
    }
  }
  // Dialogue replies
  for (const r of dialogueReplyRects(ctx, state)) {
    if (pointIn(r, x, y)) {
      const map = { haul: 'chooseHaul', crank: 'chooseCrank', show: 'chooseShow' };
      if (map[r.id]) doAction(map[r.id]);
      render();
      return;
    }
  }
  // Hotspots
  for (const h of hotspotsFor(state)) {
    if (pointIn(h, x, y)) {
      const actionId = resolveHotspot(h.id, state);
      if (actionId) doAction(actionId);
      render();
      return;
    }
  }
  // Examine points (free flavor, no action cost): fuse box / window in the shed.
  if (state.scene === 'shed') {
    if (x >= 110 && x <= 200 && y >= 340 && y <= 450) {
      examine('The fuse box hums. The light in here runs off the tide — best leave it be.');
      render();
      return;
    }
    if (x >= 830 && x <= 970 && y >= 150 && y <= 320) {
      examine('Dusk over the water. The ferry is waiting on the far side.');
      render();
      return;
    }
  }
  // Clicking the dialogue box with a plain line dismisses it.
  if (state.dialogue && state.dialogue.replies.length === 0) {
    if (x >= 24 && x <= W - 24 && y >= 656 && y <= 834) {
      doAction('closeDialogue');
      render();
    }
  }
});

function render() {
  drawGame(ctx, state, { frame, journalPlus, showTitle: true });
}

// Screenshot preset (?shot=hero|feedback|dialogue|climax) — deterministic frame 0.
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) {
  try {
    const built = buildShot(shot);
    state = built.state;
    journalPlus = built.journalPlus;
    lastJournal = journalCount(state);
    frame = 0;
    render();
  } catch (e) {
    document.title = 'SILT LANTERN — bad shot';
    console.error(e);
  }
} else {
  // Live game: gentle deterministic rain animation by frame counter.
  function loop() {
    frame = (frame + 1) % 100000;
    render();
    requestAnimationFrame(loop);
  }
  render();
  requestAnimationFrame(loop);
}

// Expose for debugging / automated checks.
window.SILT = {
  get state() { return state; },
  doAction,
  doUndo,
  doReset,
  buildShot,
};
