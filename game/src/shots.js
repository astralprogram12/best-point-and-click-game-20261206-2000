// TIDE-SKIFF — shots and self-test.
// One job: the deterministic states the screenshots are taken from,
// and the scripted playthrough that proves the chain. A shot is a
// fixed game state plus a fixed frame time, so the render is the same
// every run; the self-test drives the real click handlers in order,
// so it proves the interaction path a player takes, not a shortcut.
//
// Shots (the four screenshots, first by name the cover):
//   mid    — the cover: door open, key spent, rope + bucket carried,
//            two objects in the inventory strip, goal dialogue up.
//   start  — frame 1: goal line, key on its hook, door padlocked.
//   bail   — the hull just bailed, bucket in hand, jet gone.
//   launch — the skiff afloat at dawn.

import { createState, clickHotspot, chainCheck, describeState } from './world.js';
import { WREN_STAND_X } from './config.js';

// Apply a shot's state on top of a fresh state. Each shot sets the
// dialogue it shows and parks Wren where the frame reads best.
export function applyShot(state, name) {
  const put = (id) => {
    state.wrenTargetX = WREN_STAND_X[id];
    state.wrenX = WREN_STAND_X[id];
    state.walking = false;
  };
  switch (name) {
    case 'start':
      state.dialogue = 'The tide is going out. Launch the skiff before the water leaves.';
      put('window');
      break;
    case 'mid':
      // Played: key taken and spent on the padlock, door open, rope
      // and bucket carried — the most complete single frame.
      clickHotspot(state, 'key');
      clickHotspot(state, 'door');
      clickHotspot(state, 'rope');
      clickHotspot(state, 'bucket');
      state.dialogue = 'Door’s open. Rope and bucket in hand — now the hull.';
      put('skiff');
      break;
    case 'bail':
      // Played: key spent, door open, rope carried, bucket spent
      // bailing — the hull just bailed, jet gone. Wren parks left of
      // the skiff so the dry hull, not her coat, is the focal.
      clickHotspot(state, 'key');
      clickHotspot(state, 'door');
      clickHotspot(state, 'rope');
      clickHotspot(state, 'bucket');
      clickHotspot(state, 'skiff');
      put('skiff');
      break;
    case 'launch':
      clickHotspot(state, 'key');
      clickHotspot(state, 'door');
      clickHotspot(state, 'rope');
      clickHotspot(state, 'bucket');
      clickHotspot(state, 'oar');
      clickHotspot(state, 'skiff');
      clickHotspot(state, 'tidegate');
      clickHotspot(state, 'skiff');
      clickHotspot(state, 'skiff');
      put('skiff');
      break;
    default:
      break;
  }
  return state;
}

// The fixed frame time each shot freezes at (seconds). One value per
// shot, so the glint and the water never depend on when the page ran.
export const SHOT_TIME = { start: 1.2, mid: 2.4, bail: 3.1, launch: 4.0 };

// The scripted playthrough: the nine steps of the critical path, in
// order, through the same clickHotspot a player's click calls. The
// branches A/B/C (rope, bucket, oar) are taken in a different order
// from the shot above, proving any order works.
export function selfTest() {
  const state = createState();
  const log = [];
  const step = (label, id) => {
    const before = describeState(state);
    clickHotspot(state, id);
    log.push(`${label}: ${id} -> ${describeState(state)} (was ${before})`);
  };
  step('1 goal', 'window');
  step('2 key', 'key');
  step('3 door', 'door');
  step('4 bucket first', 'bucket');
  step('5 oar second', 'oar');
  step('6 rope third', 'rope');
  step('7 bail', 'skiff');
  step('8 gate', 'tidegate');
  step('9 ship oar', 'skiff');
  step('10 launch', 'skiff');

  const check = chainCheck(state);
  const problems = [...check.problems];
  if (!state.launched) problems.push('launch did not happen');
  if (!state.doorOpen) problems.push('door never opened');
  // Every item is spent by its single use: the key on the padlock,
  // the bucket bailing the hull, the rope hauling the gate, the oar
  // shipped aboard. The pack is empty at launch — zero dead inventory.
  if (state.inventory.length !== 0) {
    problems.push(`inventory after launch should be empty, got [${state.inventory.join(', ')}]`);
  }
  if (state.dialogue !== 'She floats. The tide can take her now.') {
    problems.push(`final dialogue wrong: ${state.dialogue}`);
  }
  return { ok: problems.length === 0, problems, log, final: describeState(state) };
}
