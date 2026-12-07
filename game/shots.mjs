// SILT LANTERN — screenshot shot presets.
// Each shot is a deterministic action sequence applied to a fresh state,
// plus display overrides (dialogue line, burst, journal +1 badge).
// The same sequences drive the in-game ?shot= param and the Node screenshot tool.

import { initialState, applyAction, DIALOGUE } from './logic.mjs';

const SEQUENCES = {
  // 1-hero: yard, goal dialogue, 5 actions, oil + key held, glass open.
  hero: ['takeKey', 'unlockShed', 'openShed', 'goShed', 'takeOil', 'goYard', 'openLanternGlass'],
  // 2-feedback: shed interior, oil + wick just collected, 5 actions.
  feedback: ['takeKey', 'unlockShed', 'openShed', 'goShed', 'takeOil', 'takeWick'],
  // 3-dialogue: yard, Miso offer open (3 replies), rope tied, 14 actions.
  dialogue: [
    'takeKey', 'unlockShed', 'openShed', 'goShed', 'takeOil', 'takeWick', 'takeRope', 'takeCrank',
    'goYard', 'openLanternGlass', 'pourOil', 'fitWick', 'lightLantern',
    'goGate', 'tieRope', 'goYard', 'talkMiso', 'chooseShow',
  ],
  // 4-climax: optimal Miso-haul win, 15 actions, gate scene.
  // Rope is CONSUMED by the haul; NO LUCK NOTE; flame ends LOW.
  climax: [
    'takeKey', 'unlockShed', 'openShed', 'openLanternGlass', 'goShed',
    'takeOil', 'takeWick', 'takeRope', 'goYard', 'pourOil', 'fitWick', 'lightLantern',
    'goGate', 'tieRope', 'goYard', 'talkMiso', 'chooseHaul', 'signalHaul',
    'goGate', 'ringBell',
  ],
  // 5-climax-crank: crank-route win, 18 actions, gate scene.
  // LUCK NOTE earned (Miso's hint); flame ends STEADY.
  'climax-crank': [
    'takeKey', 'unlockShed', 'openShed', 'openLanternGlass', 'goShed',
    'takeOil', 'takeWick', 'takeCrank', 'goYard', 'pourOil', 'fitWick', 'lightLantern',
    'goGate', 'attachCrank', 'liftSluice', 'takeUpSlack',
    'crankTurn', 'crankTurn', 'crankTurn', 'lockGateOpen', 'ringBell',
  ],
};

const OVERRIDES = {
  hero: {
    dialogue: { ...DIALOGUE.goal, replies: [] },
    burst: null,
    journalPlus: false,
  },
  feedback: {
    dialogue: {
      speaker: 'NIA',
      text: 'Got it — oil and wick both. Now the lantern.',
      replies: [],
    },
    burst: '+ OIL FLASK',
    journalPlus: true,
  },
  dialogue: {
    dialogue: null, // keep the dialogue produced by chooseShow (misoExplain, 3 replies)
    burst: '+ CRANK HANDLE',
    journalPlus: false,
  },
  climax: {
    dialogue: null, // keep winHaul from ringBell
    burst: null,
    journalPlus: false,
  },
  'climax-crank': {
    dialogue: null, // keep winCrank from ringBell (includes the hint line)
    burst: null,
    journalPlus: false,
  },
};

export function buildShot(name) {
  const seq = SEQUENCES[name];
  if (!seq) throw new Error(`Unknown shot: ${name}`);
  let state = initialState();
  for (const actionId of seq) {
    const res = applyAction(state, actionId);
    if (!res.ok) throw new Error(`Shot ${name}: action ${actionId} failed (${res.note}) at actions=${state.actions}`);
    state = res.state;
  }
  const ov = OVERRIDES[name];
  if (ov.dialogue) state.dialogue = ov.dialogue;
  // Burst: override wins; otherwise keep the last action's burst only for feedback-style shots.
  state.burst = ov.burst;
  return { state, journalPlus: ov.journalPlus, actions: state.actions };
}

export const SHOT_NAMES = Object.keys(SEQUENCES);
