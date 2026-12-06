// TIDE-SKIFF — the world: state, chain, and what a click does.
// One job: the game's rules as pure data and pure functions. No DOM,
// no canvas, no clock. The render and the input layers call into here,
// and the self-test drives it the same way a player's clicks do, so a
// scripted playthrough exercises the real interaction path.
//
// The chain (dependency graph, from the spec):
//   window REVEALS key; padlock NEEDS key and CONSUMES it; padlock
//   UNLOCKS door; door REVEALS rope, bucket, oar; hull NEEDS bucket;
//   tide-gate NEEDS rope; skiff NEEDS oar; launch NEEDS hull bailed,
//   tide-gate open, and oar shipped. Branches A/B/C (rope, bucket,
//   oar) open together at the door and work in any order: no soft-lock.

import {
  HOTSPOTS,
  ITEMS,
  ITEM_LABEL,
  LINES,
  WREN_HOME_X,
} from './config.js';

// A fresh game: frame 1, goal stated, nothing taken, door locked.
export function createState() {
  return {
    doorLocked: true,
    doorOpen: false,
    inventory: [], // item ids, in the order taken
    hullBailed: false,
    gateOpen: false,
    oarShipped: false,
    launched: false,
    keyConsumed: false,
    dialogue: LINES.goal,
    wrenX: WREN_HOME_X,
    wrenTargetX: WREN_HOME_X,
    walking: false,
    // What the player has done, in order — Wren remembers it.
    done: [],
  };
}

export function hasItem(state, item) {
  return state.inventory.includes(item);
}

function takeItem(state, item, line) {
  if (hasItem(state, item)) return line;
  state.inventory.push(item);
  state.done.push(`take:${item}`);
  state.dialogue = line;
  return line;
}

// Which hotspots answer a click right now. The shed's rope, bucket,
// oar and workbench are inactive while the door is closed (they sit
// behind it); the door itself goes inactive once it is open, so no
// two active hotspots ever overlap.
export function activeHotspots(state) {
  const ids = ['window', 'key', 'tidegate', 'skiff', 'wren'];
  if (state.doorOpen) ids.push('rope', 'bucket', 'oar', 'workbench');
  else ids.push('door');
  return ids;
}

export function hotspotAt(state, x, y) {
  for (const id of activeHotspots(state)) {
    const [hx, hy, hw, hh] = HOTSPOTS[id];
    if (x >= hx && x < hx + hw && y >= hy && y < hy + hh) return id;
  }
  return null;
}

// Wren's line when the skiff is clicked: she remembers what is done.
function skiffLine(state) {
  if (state.launched) return LINES.launch;
  if (!state.hullBailed) return LINES.hullNeedsBucket;
  if (!state.gateOpen) return LINES.wrenAfterBail;
  if (!state.oarShipped) return LINES.almost;
  return LINES.launch;
}

// The one entry point for a click. Returns the dialogue line shown.
// Walking is handled by input.js; this only applies the game rule.
export function clickHotspot(state, id) {
  if (!id || !activeHotspots(state).includes(id)) return state.dialogue;

  switch (id) {
    case 'window':
      state.dialogue = LINES.window;
      break;

    case 'key':
      if (state.keyConsumed) {
        state.dialogue = 'The hook is empty. The key is in the padlock.';
      } else {
        takeItem(state, 'key', LINES.keyTaken);
      }
      break;

    case 'door': {
      if (state.doorOpen) break;
      if (!state.doorLocked) break;
      if (hasItem(state, 'key')) {
        state.inventory = state.inventory.filter((i) => i !== 'key');
        state.keyConsumed = true;
        state.doorLocked = false;
        state.doorOpen = true;
        state.done.push('unlock:door');
        state.dialogue = LINES.lockedHasKey;
      } else {
        state.dialogue = LINES.lockedNoKey;
      }
      break;
    }

    case 'rope':
      takeItem(state, 'rope', LINES.ropeTaken);
      break;

    case 'bucket':
      takeItem(state, 'bucket', LINES.bucketTaken);
      break;

    case 'oar':
      takeItem(state, 'oar', LINES.oarTaken);
      break;

    case 'workbench':
      state.dialogue = LINES.workbench;
      break;

    case 'tidegate': {
      if (state.gateOpen) {
        state.dialogue = LINES.gateOpen;
      } else if (hasItem(state, 'rope')) {
        // Hauling the sluice uses the rope up: it is spent tying the
        // wheel off, so it leaves the pack (no dead inventory).
        state.inventory = state.inventory.filter((i) => i !== 'rope');
        state.gateOpen = true;
        state.done.push('haul:gate');
        state.dialogue = LINES.gateOpen;
      } else {
        state.dialogue = LINES.gateNeedsRope;
      }
      break;
    }

    case 'skiff': {
      if (state.launched) {
        state.dialogue = LINES.launch;
        break;
      }
      if (!state.hullBailed) {
        if (hasItem(state, 'bucket')) {
          // Bailing uses the bucket up: it is the bailing tool, so
          // it leaves the pack once the hull is dry (no dead inventory).
          state.inventory = state.inventory.filter((i) => i !== 'bucket');
          state.hullBailed = true;
          state.done.push('bail:hull');
          state.dialogue = LINES.hullBailed;
        } else {
          state.dialogue = LINES.hullNeedsBucket;
        }
        break;
      }
      if (!state.gateOpen) {
        state.dialogue = LINES.wrenAfterBail;
        break;
      }
      if (!state.oarShipped) {
        if (hasItem(state, 'oar')) {
          state.inventory = state.inventory.filter((i) => i !== 'oar');
          state.oarShipped = true;
          state.done.push('ship:oar');
          state.dialogue = LINES.almost;
        } else {
          state.dialogue = LINES.oarNeeded;
        }
        break;
      }
      state.launched = true;
      state.done.push('launch');
      state.dialogue = LINES.launch;
      break;
    }

    case 'wren': {
      if (state.launched) state.dialogue = LINES.launch;
      else if (state.hullBailed && state.gateOpen) state.dialogue = LINES.wrenAfterGate;
      else if (state.hullBailed) state.dialogue = LINES.wrenAfterBail;
      else state.dialogue = LINES.wrenIdle;
      break;
    }

    default:
      break;
  }
  return state.dialogue;
}

// Chain integrity, from the dependency graph. Used by the self-test
// and the probe: every item has exactly one use, every gate exactly
// one key path, the launch needs all three branches.
export function chainCheck(state) {
  const problems = [];
  const uses = { key: 0, rope: 0, bucket: 0, oar: 0 };
  if (state.keyConsumed) uses.key += 1;
  if (state.gateOpen) uses.rope += 1;
  if (state.hullBailed) uses.bucket += 1;
  if (state.oarShipped) uses.oar += 1;
  for (const item of ITEMS) {
    if (uses[item] > 1) problems.push(`${item} used ${uses[item]} times`);
  }
  if (state.launched && !(state.hullBailed && state.gateOpen && state.oarShipped)) {
    problems.push('launched without all three branches');
  }
  if (state.doorOpen && !state.keyConsumed) {
    problems.push('door open without the key being consumed');
  }
  return { ok: problems.length === 0, problems, uses };
}

// A compact, human-readable summary of the state (for the self-test).
export function describeState(state) {
  return [
    `door:${state.doorOpen ? 'open' : 'locked'}`,
    `inv:[${state.inventory.map((i) => ITEM_LABEL[i]).join(', ')}]`,
    `hull:${state.hullBailed ? 'dry' : 'leaking'}`,
    `gate:${state.gateOpen ? 'open' : 'shut'}`,
    `oar:${state.oarShipped ? 'shipped' : 'ashore'}`,
    `launched:${state.launched ? 'yes' : 'no'}`,
  ].join(' ');
}
