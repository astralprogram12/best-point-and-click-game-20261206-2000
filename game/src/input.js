// TIDE-SKIFF — input: mouse, keyboard, and Wren's walk.
// One job: turn a player's pointer into game actions. The cursor
// says what answers back: a ring over a hotspot, a hand over a
// takeable item, an arrow elsewhere. Clicking a hotspot sends Wren
// walking to it first; the action fires when she arrives, so walking
// and using answer at once instead of teleporting.
//
// The walk is deterministic: fixed speed, fixed start and end, and
// the clock advances in fixed steps, so a scripted playthrough
// reaches the same state every run.

import { HOTSPOTS, WREN_STAND_X, WREN_WALK_SPEED, WREN_FLOOR_Y } from './config.js';
import { hotspotAt, clickHotspot } from './world.js';

// Advance Wren's walk by dt seconds. Returns true when she arrives.
export function stepWalk(state, dt) {
  if (!state.walking) return true;
  const target = state.wrenTargetX;
  const dist = target - state.wrenX;
  const step = WREN_WALK_SPEED * dt;
  if (Math.abs(dist) <= step) {
    state.wrenX = target;
    state.walking = false;
    return true;
  }
  state.wrenX += Math.sign(dist) * step;
  return false;
}

// The action waiting for Wren to arrive. input.js owns the queue so
// a click during a walk replaces the pending action instead of
// stacking one.
export function makeInput() {
  let pending = null;
  return {
    pending: () => pending,
    // A click at canvas coordinates. Starts the walk; the action is
    // queued and fires on arrival.
    click(state, x, y) {
      const id = hotspotAt(state, x, y);
      if (!id) return null;
      state.wrenTargetX = WREN_STAND_X[id] ?? state.wrenX;
      state.walking = true;
      pending = id;
      return id;
    },
    // Called each frame after stepWalk. Fires the queued action once
    // Wren has arrived.
    update(state) {
      if (pending && !state.walking) {
        const id = pending;
        pending = null;
        return clickHotspot(state, id);
      }
      return null;
    },
    // What the cursor should be over this point right now.
    cursor(state, x, y) {
      const id = hotspotAt(state, x, y);
      if (!id) return 'default';
      if (id === 'key' || id === 'rope' || id === 'bucket' || id === 'oar') return 'grab';
      return 'pointer';
    },
    // Keyboard: arrows move Wren along the floor; Enter/Space uses
    // the nearest hotspot. A keyboard-only player can finish the game.
    key(state, code) {
      if (code === 'ArrowLeft' || code === 'ArrowRight') {
        const dir = code === 'ArrowLeft' ? -1 : 1;
        state.wrenTargetX = Math.max(60, Math.min(700, state.wrenX + dir * 60));
        state.walking = true;
        pending = null;
        return 'walk';
      }
      if (code === 'Enter' || code === 'Space') {
        let best = null;
        let bestD = Infinity;
        for (const id of ['window', 'key', 'door', 'rope', 'bucket', 'oar', 'tidegate', 'skiff', 'workbench']) {
          const [hx, hy, hw] = HOTSPOTS[id];
          const cx = hx + hw / 2;
          const d = Math.abs(cx - state.wrenX);
          if (d < bestD) {
            bestD = d;
            best = id;
          }
        }
        if (best && bestD < 130) {
          state.wrenTargetX = WREN_STAND_X[best];
          state.walking = true;
          pending = best;
          return best;
        }
      }
      return null;
    },
  };
}

export { WREN_FLOOR_Y };
