// SILT LANTERN — BFS solver over src/logic.mjs.
// Verifies: (1) shortest win path overall (Miso-haul route),
//           (2) shortest win path with the haul disabled (crank route),
//           (3) no soft-lock: every reachable state can still reach the win.
// Deterministic: fixed action order, no randomness, no wall clock.

import {
  initialState,
  availableActions,
  applyAction,
  stateKey,
  ACTIONS,
} from './logic.mjs';

function bfs({ disable = new Set(), maxDepth = 40 } = {}) {
  const start = initialState();
  const queue = [{ state: start, path: [] }];
  const seen = new Set([stateKey(start)]);
  let visited = 0;
  while (queue.length > 0) {
    const { state, path } = queue.shift();
    visited += 1;
    if (state.flags.won) {
      return { found: true, path, actions: state.actions, visited, finalState: state };
    }
    if (path.length >= maxDepth) continue;
    for (const a of availableActions(state)) {
      if (disable.has(a.id)) continue;
      // Skip free movement loops that revisit the same key (handled by seen set).
      const res = applyAction(state, a.id);
      if (!res.ok) continue;
      const key = stateKey(res.state);
      if (seen.has(key)) continue;
      seen.add(key);
      queue.push({ state: res.state, path: [...path, a.id] });
    }
  }
  return { found: false, path: [], actions: -1, visited, finalState: null };
}

// Soft-lock check: BFS the full reachable set (haul allowed), then from each
// sampled reachable state confirm a win path exists. Full check over every
// reachable state would be expensive; we check all states up to a cap by
// re-running BFS-win from each distinct reachable state key.
function softLockCheck(cap = 4000) {
  const start = initialState();
  const queue = [start];
  const seen = new Set([stateKey(start)]);
  const states = [start];
  while (queue.length > 0 && states.length < cap) {
    const state = queue.shift();
    for (const a of availableActions(state)) {
      const res = applyAction(state, a.id);
      if (!res.ok) continue;
      const key = stateKey(res.state);
      if (seen.has(key)) continue;
      seen.add(key);
      queue.push(res.state);
      states.push(res.state);
    }
  }
  // For each reachable state, BFS to win (bounded).
  let dead = 0;
  const deadExamples = [];
  for (const st of states) {
    if (st.flags.won) continue;
    // Quick BFS from this state.
    const q = [{ state: st, depth: 0 }];
    const seen2 = new Set([stateKey(st)]);
    let canWin = false;
    while (q.length > 0) {
      const cur = q.shift();
      if (cur.state.flags.won) { canWin = true; break; }
      if (cur.depth >= 40) continue;
      for (const a of availableActions(cur.state)) {
        const res = applyAction(cur.state, a.id);
        if (!res.ok) continue;
        const key = stateKey(res.state);
        if (seen2.has(key)) continue;
        seen2.add(key);
        q.push({ state: res.state, depth: cur.depth + 1 });
      }
    }
    if (!canWin) {
      dead += 1;
      if (deadExamples.length < 3) deadExamples.push(stateKey(st));
    }
  }
  return { reachable: states.length, capped: states.length >= cap, dead, deadExamples };
}

function main() {
  const overall = bfs();
  const crankOnly = bfs({ disable: new Set(['chooseHaul', 'signalHaul']) });
  const noRope = bfs({ disable: new Set(['takeRope', 'tieRope', 'chooseHaul', 'signalHaul']) });
  const soft = softLockCheck();

  // Tradeoff verification (trio review): the haul is fast but costly.
  const haulWin = overall.finalState;
  const crankWin = crankOnly.finalState;
  const tradeoff = {
    haul: haulWin ? {
      actions: haulWin.actions,
      route: haulWin.flags.winRoute,
      ropeConsumed: !haulWin.inv.includes('rope'),
      luckNote: haulWin.flags.luckNote,
      flameState: haulWin.flags.flameState,
      stars: haulWin.actions <= 15 ? 3 : haulWin.actions <= 18 ? 2 : 1,
    } : null,
    crank: crankWin ? {
      actions: crankWin.actions,
      route: crankWin.flags.winRoute,
      luckNote: crankWin.flags.luckNote,
      flameState: crankWin.flags.flameState,
      stars: crankWin.actions <= 15 ? 3 : crankWin.actions <= 18 ? 2 : 1,
    } : null,
  };
  const tradeoffPass =
    tradeoff.haul && tradeoff.haul.actions === 15 && tradeoff.haul.route === 'haul' &&
    tradeoff.haul.ropeConsumed === true && tradeoff.haul.luckNote === false &&
    tradeoff.haul.flameState === 'low' &&
    tradeoff.crank && tradeoff.crank.actions === 18 && tradeoff.crank.route === 'crank' &&
    tradeoff.crank.luckNote === true && tradeoff.crank.flameState === 'steady';

  const report = {
    tradeoff,
    tradeoffPass,
    overall: {
      found: overall.found,
      actions: overall.actions,
      path: overall.path,
      visited: overall.visited,
      route: overall.finalState ? overall.finalState.flags.winRoute : null,
      log: overall.finalState ? overall.finalState.log : [],
    },
    crankOnly: {
      found: crankOnly.found,
      actions: crankOnly.actions,
      path: crankOnly.path,
      visited: crankOnly.visited,
      route: crankOnly.finalState ? crankOnly.finalState.flags.winRoute : null,
      log: crankOnly.finalState ? crankOnly.finalState.log : [],
    },
    noRope: {
      found: noRope.found,
      actions: noRope.actions,
      path: noRope.path,
      visited: noRope.visited,
    },
    softLock: soft,
  };

  console.log(JSON.stringify(report, null, 2));
}

main();
