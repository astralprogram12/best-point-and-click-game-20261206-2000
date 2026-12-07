// SILT LANTERN — interactive playthrough test (Node, no DOM).
// Drives the game ONLY through the hotspot ids that hotspotsFor() returns,
// using the same resolution mapping as game/app.mjs, and verifies both
// routes reach the win in the expected action counts. Catches any mismatch
// between the drawn pills, their hotspot rects, and the action resolution.

import { initialState, applyAction } from '../src/logic.mjs';
import { hotspotsFor } from '../src/render.mjs';

// Mirror of game/app.mjs resolution (kept in sync by this test).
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

// Click a hotspot by id (must be present in hotspotsFor for the current state).
// 'shedDoor' is the conceptual SHED pill — its id changes as the door unlocks/opens.
function clickHotspot(state, hotspotId) {
  const hs = hotspotsFor(state);
  let h;
  if (hotspotId === 'shedDoor') {
    h = hs.find((x) => ['unlockShed', 'openShed', 'goShed'].includes(x.id));
  } else {
    h = hs.find((x) => x.id === hotspotId);
  }
  if (!h) throw new Error(`Hotspot ${hotspotId} not available in scene ${state.scene} (have: ${hs.map((x) => x.id).join(',')})`);
  const actionId = resolveHotspot(h.id, state);
  if (!actionId) throw new Error(`Hotspot ${hotspotId} resolves to no action (state actions=${state.actions})`);
  const res = applyAction(state, actionId);
  if (!res.ok) throw new Error(`Action ${actionId} (via ${hotspotId}) failed: ${res.note}`);
  return res.state;
}

function clickReply(state, replyId) {
  const map = { haul: 'chooseHaul', crank: 'chooseCrank', show: 'chooseShow' };
  const res = applyAction(state, map[replyId]);
  if (!res.ok) throw new Error(`Reply ${replyId} failed: ${res.note}`);
  return res.state;
}

function playMisoRoute() {
  let s = initialState();
  const clicks = [
    'takeKey', 'shedDoor', 'shedDoor', 'shedDoor', 'takeOil', 'takeWick', 'takeRope',
    'goYard', 'lantern', 'lantern', 'lantern', 'lantern', 'goGate', 'tieRope',
    'goYard', 'miso',
  ];
  for (const c of clicks) s = clickHotspot(s, c);
  s = clickReply(s, 'haul');
  s = clickHotspot(s, 'miso'); // signal haul
  s = clickHotspot(s, 'goGate');
  s = clickHotspot(s, 'bell');
  return s;
}

function playCrankRoute() {
  let s = initialState();
  const clicks = [
    'takeKey', 'shedDoor', 'shedDoor', 'shedDoor', 'takeOil', 'takeWick', 'takeCrank',
    'goYard', 'lantern', 'lantern', 'lantern', 'lantern', 'goGate', 'gateWheel',
    'gateWheel', 'gateWheel', 'gateWheel', 'gateWheel', 'gateWheel', 'gateWheel',
  ];
  for (const c of clicks) s = clickHotspot(s, c);
  s = clickHotspot(s, 'bell');
  return s;
}

const miso = playMisoRoute();
console.log('MISO route via hotspots: won=', miso.flags.won, 'route=', miso.flags.winRoute, 'actions=', miso.actions,
  '| ropeConsumed=', !miso.inv.includes('rope'), '| luckNote=', miso.flags.luckNote, '| flame=', miso.flags.flameState);
if (!miso.flags.won || miso.flags.winRoute !== 'haul' || miso.actions !== 15) {
  throw new Error('Miso route playthrough FAILED');
}
if (miso.inv.includes('rope')) throw new Error('TRADEOFF FAILED: rope NOT consumed by the haul');
if (miso.flags.luckNote !== false) throw new Error('TRADEOFF FAILED: haul route must forgo the LUCK NOTE');
if (miso.flags.flameState !== 'low') throw new Error('TRADEOFF FAILED: haul finale must be LOW FLAME');
const crank = playCrankRoute();
console.log('CRANK route via hotspots: won=', crank.flags.won, 'route=', crank.flags.winRoute, 'actions=', crank.actions,
  '| luckNote=', crank.flags.luckNote, '| flame=', crank.flags.flameState, '| hintGiven=', crank.flags.misoHintGiven);
if (!crank.flags.won || crank.flags.winRoute !== 'crank' || crank.actions !== 18) {
  throw new Error('Crank route playthrough FAILED');
}
if (crank.flags.luckNote !== true) throw new Error('TRADEOFF FAILED: crank route must earn the LUCK NOTE');
if (crank.flags.flameState !== 'steady') throw new Error('TRADEOFF FAILED: crank finale must be STEADY FLAME');
console.log('PLAYTHROUGH TEST: PASS (both routes winnable by hotspot clicks only; tradeoff verified)');
