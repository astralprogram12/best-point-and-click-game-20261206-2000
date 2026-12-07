// SILT LANTERN — pure deterministic game state machine.
// No DOM, no Math.random, no Date. Every action is a pure function of state.
// Shared by the browser game and the Node BFS solver.
// Fresh implementation written from the prose spec; no prior game code consulted.

export const PAR = 16;
export const THREE_STAR_MAX = 15; // <=15 actions => 3 stars (CLEAN SHIFT)
export const TWO_STAR_MAX = 18;   // 16..18 => 2 stars, >=19 => 1 star

export const ITEMS = ['key', 'oil', 'wick', 'rope', 'crank'];
export const ITEM_LABEL = {
  key: 'KEY',
  oil: 'OIL FLASK',
  wick: 'WICK TIN',
  rope: 'ROPE',
  crank: 'CRANK HANDLE',
};

export const JOURNAL_ENTRIES = [
  "Tide's in twenty minutes. Light the lantern, open the gate.",
  'Brass key in hand. The shed must hold the oil and wick.',
  'Oil flask and wick tin — the lantern can be lit.',
  'Lantern lit. Now the tide gate.',
  "Gate open. Ring the ferry bell.",
];

// Dialogue lines
export const DIALOGUE = {
  goal: {
    speaker: 'NIA',
    text: "Tide's in twenty minutes. I need that lantern lit — and the gate open.",
    replies: [],
  },
  misoHint: {
    speaker: 'MISO',
    text: "Mrrp. The shed's locked, keeper. The key hangs by the door.",
    replies: [],
  },
  // Miso's LUCK NOTE hint — only when she is free (lantern lit, rope NOT tied).
  // While she is hauling she cannot give it, so the haul route forgoes the LUCK NOTE.
  misoLuckHint: {
    speaker: 'MISO',
    text: "A steady flame likes a lucky draught, keeper — wick trimmed, glass clean, and she'll hold all night.",
    replies: [],
  },
  misoOffer: {
    speaker: 'MISO',
    text: "That rope's tied early, keeper. Ring the bell at the gate and I'll haul the chain — no third turn needed.",
    replies: [
      { id: 'crank', text: 'Three turns — got it.' },
      { id: 'show', text: 'Show me.' },
      { id: 'haul', text: 'Haul it, Miso.' },
    ],
  },
  misoExplain: {
    speaker: 'MISO',
    text: 'I brace on the post, you ring the bell, and the chain comes with me. One pull, gate open.',
    replies: [
      { id: 'crank', text: 'Three turns — got it.' },
      { id: 'show', text: 'Show me.' },
      { id: 'haul', text: 'Haul it, Miso.' },
    ],
  },
  misoReady: {
    speaker: 'MISO',
    text: "Ready when you are. Ring the bell at the gate and I'll haul.",
    replies: [],
  },
  winHaul: {
    speaker: 'NIA',
    text: "She hauls — gate's open! Safe channel, Miso.",
    replies: [],
  },
  winCrank: {
    speaker: 'NIA',
    text: "There she is. Safe channel, Miso — and the flame holds steady. Lucky draught.",
    replies: [],
  },
  // Flame states for the branching finale (set at win time).
  // haul  -> LOW FLAME (rushed haul leaves the flame low)
  // crank -> STEADY FLAME (slow crank + Miso's hint keeps it steady)
};

export function initialState() {
  return {
    scene: 'yard',
    inv: [], // array of item ids, insertion order
    flags: {
      shedUnlocked: false,
      shedOpen: false,
      lanternGlassOpen: false,
      lanternOiled: false,
      lanternWicked: false,
      lanternLit: false,
      ropeTied: false,
      misoHaulChosen: false,
      misoHauled: false,
      crankAttached: false,
      sluiceLifted: false,
      slackTaken: false,
      gateTurns: 0,
      gateLockedOpen: false,
      gateOpen: false,
      bellRung: false,
      won: false,
      winRoute: null, // 'haul' | 'crank'
      // Tradeoff flags (trio review): the haul is fast but costly.
      flameState: 'unlit', // 'unlit' | 'low' (haul finale) | 'steady' (crank finale)
      luckNote: false, // LUCK NOTE badge — crank route only (Miso's hint)
      misoHintGiven: false, // Miso gave the LUCK NOTE hint while free
    },
    actions: 0,
    dialogue: { ...DIALOGUE.goal, replies: [] },
    burst: null, // transient feedback label, e.g. '+ OIL FLASK'
    log: [], // deterministic action log: 'step:actionId:actions'
  };
}

export function journalCount(state) {
  const f = state.flags;
  let n = 1; // entry 1 at start
  if (state.inv.includes('key')) n = 2;
  if (state.inv.includes('oil') && state.inv.includes('wick')) n = 3;
  if (f.lanternLit) n = 4;
  if (f.gateOpen) n = 5;
  return n;
}

export function starsFor(actions) {
  if (actions <= THREE_STAR_MAX) return 3;
  if (actions <= TWO_STAR_MAX) return 2;
  return 1;
}

export function hasItem(state, item) {
  return state.inv.includes(item);
}

// Clone state (structured, no functions)
export function cloneState(s) {
  return JSON.parse(JSON.stringify(s));
}

function pushLog(state, actionId) {
  state.log.push(`${state.log.length + 1}:${actionId}:${state.actions}`);
}

function bump(state, actionId, burst) {
  state.actions += 1;
  state.burst = burst || null;
  pushLog(state, actionId);
}

// --- Action definitions -------------------------------------------------
// Each action: { id, label, when(state) -> bool, apply(state) -> {ok, note} }
// `when` gates availability; `apply` mutates a cloned state and returns a note.

export const ACTIONS = [
  {
    id: 'takeKey',
    label: 'Take brass key',
    when: (s) => s.scene === 'yard' && !hasItem(s, 'key'),
    apply: (s) => {
      s.inv.push('key');
      bump(s, 'takeKey', '+ BRASS KEY');
      return { ok: true, note: 'Brass key taken.' };
    },
  },
  {
    id: 'unlockShed',
    label: 'Unlock shed',
    when: (s) => s.scene === 'yard' && hasItem(s, 'key') && !s.flags.shedUnlocked,
    apply: (s) => {
      s.flags.shedUnlocked = true;
      bump(s, 'unlockShed', 'SHED UNLOCKED');
      return { ok: true, note: 'The padlock clicks open.' };
    },
  },
  {
    id: 'openShed',
    label: 'Open shed door',
    when: (s) => s.scene === 'yard' && s.flags.shedUnlocked && !s.flags.shedOpen,
    apply: (s) => {
      s.flags.shedOpen = true;
      bump(s, 'openShed', 'SHED OPEN');
      return { ok: true, note: 'The shed door swings open.' };
    },
  },
  {
    id: 'takeOil',
    label: 'Take oil flask',
    when: (s) => s.scene === 'shed' && !hasItem(s, 'oil'),
    apply: (s) => {
      s.inv.push('oil');
      bump(s, 'takeOil', '+ OIL FLASK');
      return { ok: true, note: 'Oil flask taken.' };
    },
  },
  {
    id: 'takeWick',
    label: 'Take wick tin',
    when: (s) => s.scene === 'shed' && !hasItem(s, 'wick'),
    apply: (s) => {
      s.inv.push('wick');
      bump(s, 'takeWick', '+ WICK TIN');
      return { ok: true, note: 'Wick tin taken.' };
    },
  },
  {
    id: 'takeRope',
    label: 'Take rope',
    when: (s) => s.scene === 'shed' && !hasItem(s, 'rope'),
    apply: (s) => {
      s.inv.push('rope');
      bump(s, 'takeRope', '+ ROPE');
      return { ok: true, note: 'Rope taken.' };
    },
  },
  {
    id: 'takeCrank',
    label: 'Take crank handle',
    when: (s) => s.scene === 'shed' && !hasItem(s, 'crank'),
    apply: (s) => {
      s.inv.push('crank');
      bump(s, 'takeCrank', '+ CRANK HANDLE');
      return { ok: true, note: 'Crank handle taken.' };
    },
  },
  {
    id: 'openLanternGlass',
    label: 'Open lantern glass',
    when: (s) => s.scene === 'yard' && !s.flags.lanternGlassOpen,
    apply: (s) => {
      s.flags.lanternGlassOpen = true;
      bump(s, 'openLanternGlass', 'GLASS OPEN');
      return { ok: true, note: 'The lantern glass swings open.' };
    },
  },
  {
    id: 'pourOil',
    label: 'Pour oil into lantern',
    when: (s) =>
      s.scene === 'yard' && hasItem(s, 'oil') && s.flags.lanternGlassOpen && !s.flags.lanternOiled,
    apply: (s) => {
      s.flags.lanternOiled = true;
      bump(s, 'pourOil', 'OIL POURED');
      return { ok: true, note: 'Oil glugs into the lantern reservoir.' };
    },
  },
  {
    id: 'fitWick',
    label: 'Fit the wick',
    when: (s) =>
      s.scene === 'yard' && hasItem(s, 'wick') && s.flags.lanternGlassOpen && s.flags.lanternOiled && !s.flags.lanternWicked,
    apply: (s) => {
      s.flags.lanternWicked = true;
      bump(s, 'fitWick', 'WICK FITTED');
      return { ok: true, note: 'The wick seats into the burner.' };
    },
  },
  {
    id: 'lightLantern',
    label: 'Light the lantern',
    when: (s) => s.scene === 'yard' && s.flags.lanternOiled && s.flags.lanternWicked && !s.flags.lanternLit,
    apply: (s) => {
      s.flags.lanternLit = true;
      s.flags.flameState = 'steady'; // the lantern burns steadily when first lit
      bump(s, 'lightLantern', 'LANTERN LIT');
      return { ok: true, note: 'The lantern blooms warm against the dusk.' };
    },
  },
  {
    id: 'tieRope',
    label: 'Tie rope to the gate',
    // Chain order: the lantern must be lit before gate work (too dark otherwise).
    when: (s) => s.scene === 'gate' && hasItem(s, 'rope') && s.flags.lanternLit && !s.flags.ropeTied,
    apply: (s) => {
      s.flags.ropeTied = true;
      bump(s, 'tieRope', 'ROPE TIED');
      return { ok: true, note: 'The rope is tied fast to the gate chain.' };
    },
  },
  {
    id: 'talkMiso',
    label: 'Talk to Miso',
    when: (s) => s.scene === 'yard' && !s.dialogue,
    apply: (s) => {
      if (s.flags.ropeTied && !s.flags.misoHaulChosen) {
        // Rope tied: Miso offers the haul, NOT the hint (she is about to work).
        s.dialogue = { ...DIALOGUE.misoOffer, replies: DIALOGUE.misoOffer.replies.map((r) => ({ ...r })) };
      } else if (s.flags.misoHaulChosen && !s.flags.misoHauled) {
        s.dialogue = { ...DIALOGUE.misoReady, replies: [] };
      } else if (s.flags.lanternLit && !s.flags.ropeTied) {
        // Lantern lit, rope NOT tied: Miso is free — she gives the LUCK NOTE hint.
        s.dialogue = { ...DIALOGUE.misoLuckHint, replies: [] };
        s.flags.misoHintGiven = true;
        s.flags.luckNote = true;
      } else {
        s.dialogue = { ...DIALOGUE.misoHint, replies: [] };
      }
      bump(s, 'talkMiso', 'MISO — TALK');
      return { ok: true, note: 'Miso listens, tail high.' };
    },
  },
  {
    id: 'chooseHaul',
    label: 'Reply: Haul it, Miso.',
    when: (s) =>
      !!s.dialogue && s.dialogue.replies.some((r) => r.id === 'haul') && !s.flags.misoHaulChosen,
    apply: (s) => {
      s.flags.misoHaulChosen = true;
      s.dialogue = { ...DIALOGUE.misoReady, replies: [] };
      bump(s, 'chooseHaul', 'HAUL IT, MISO.');
      return { ok: true, note: 'Miso braces on the post, ready to haul.' };
    },
  },
  {
    id: 'chooseCrank',
    label: 'Reply: Three turns — got it.',
    when: (s) => !!s.dialogue && s.dialogue.replies.some((r) => r.id === 'crank'),
    apply: (s) => {
      s.dialogue = null;
      bump(s, 'chooseCrank', null);
      return { ok: true, note: 'Miso nods. The crank it is.' };
    },
  },
  {
    id: 'chooseShow',
    label: 'Reply: Show me.',
    when: (s) => !!s.dialogue && s.dialogue.replies.some((r) => r.id === 'show'),
    apply: (s) => {
      s.dialogue = { ...DIALOGUE.misoExplain, replies: DIALOGUE.misoExplain.replies.map((r) => ({ ...r })) };
      bump(s, 'chooseShow', null);
      return { ok: true, note: 'Miso explains the haul.' };
    },
  },
  {
    id: 'signalHaul',
    label: 'Signal Miso to haul',
    when: (s) =>
      s.scene === 'yard' && s.flags.misoHaulChosen && s.flags.ropeTied && !s.flags.misoHauled,
    apply: (s) => {
      s.flags.misoHauled = true;
      s.flags.gateOpen = true;
      // TRADEOFF 1: the rope is CONSUMED by the haul (tied early, gone after).
      s.inv = s.inv.filter((i) => i !== 'rope');
      s.dialogue = { ...DIALOGUE.winHaul, replies: [] };
      bump(s, 'signalHaul', 'MISO HAUL');
      return { ok: true, note: 'Miso hauls — the gate swings open. The rope is spent.' };
    },
  },
  {
    id: 'attachCrank',
    label: 'Attach crank handle',
    // Chain order: the lantern must be lit before gate work (too dark otherwise).
    when: (s) => s.scene === 'gate' && hasItem(s, 'crank') && s.flags.lanternLit && !s.flags.crankAttached,
    apply: (s) => {
      s.flags.crankAttached = true;
      s.inv = s.inv.filter((i) => i !== 'crank'); // crank leaves inventory (slot empties)
      bump(s, 'attachCrank', 'CRANK ATTACHED');
      return { ok: true, note: 'The crank handle seats onto the wheel.' };
    },
  },
  {
    id: 'liftSluice',
    label: 'Lift the sluice bar',
    when: (s) => s.scene === 'gate' && s.flags.crankAttached && !s.flags.sluiceLifted,
    apply: (s) => {
      s.flags.sluiceLifted = true;
      bump(s, 'liftSluice', 'SLUICE LIFTED');
      return { ok: true, note: 'The sluice bar lifts clear.' };
    },
  },
  {
    id: 'takeUpSlack',
    label: 'Take up the slack',
    when: (s) => s.scene === 'gate' && s.flags.sluiceLifted && !s.flags.slackTaken,
    apply: (s) => {
      s.flags.slackTaken = true;
      bump(s, 'takeUpSlack', 'SLACK TAKEN UP');
      return { ok: true, note: 'The chain goes taut.' };
    },
  },
  {
    id: 'crankTurn',
    label: 'Crank the gate wheel',
    when: (s) =>
      s.scene === 'gate' && s.flags.crankAttached && s.flags.sluiceLifted && s.flags.slackTaken && s.flags.gateTurns < 3,
    apply: (s) => {
      s.flags.gateTurns += 1;
      bump(s, 'crankTurn', `CRANK ${s.flags.gateTurns}/3`);
      return { ok: true, note: `Crank turn ${s.flags.gateTurns} of 3.` };
    },
  },
  {
    id: 'lockGateOpen',
    label: 'Lock the gate open',
    when: (s) => s.scene === 'gate' && s.flags.gateTurns === 3 && !s.flags.gateLockedOpen,
    apply: (s) => {
      s.flags.gateLockedOpen = true;
      s.flags.gateOpen = true;
      bump(s, 'lockGateOpen', 'GATE OPEN');
      return { ok: true, note: 'The gate locks open. Safe channel.' };
    },
  },
  {
    id: 'ringBell',
    label: 'Ring the ferry bell',
    // The ferry cannot find the channel until the lantern is lit.
    when: (s) => s.scene === 'gate' && s.flags.gateOpen && s.flags.lanternLit && !s.flags.bellRung,
    apply: (s) => {
      s.flags.bellRung = true;
      s.flags.won = true;
      s.flags.winRoute = s.flags.misoHauled ? 'haul' : 'crank';
      // TRADEOFF 2 + 3 (branching finale, set at win time):
      // - haul:  fast (15) but NO LUCK NOTE (Miso was hauling, could not give the hint)
      //          and the flame ends LOW (rushed haul leaves it low).
      // - crank: slower (18) but Miso is free, so she gives the hint -> LUCK NOTE,
      //          and the flame ends STEADY.
      if (s.flags.winRoute === 'haul') {
        s.flags.flameState = 'low';
        s.flags.luckNote = false;
      } else {
        s.flags.flameState = 'steady';
        s.flags.luckNote = true;
        s.flags.misoHintGiven = true;
      }
      s.dialogue = s.flags.misoHauled
        ? { ...DIALOGUE.winHaul, replies: [] }
        : { ...DIALOGUE.winCrank, replies: [] };
      bump(s, 'ringBell', 'FERRY BELL');
      return { ok: true, note: 'The ferry bell rings. The ferry is coming.' };
    },
  },
  // --- Scene movement (free, no action cost) ---
  {
    id: 'goShed',
    label: 'Enter shed',
    free: true,
    when: (s) => s.scene === 'yard' && s.flags.shedOpen,
    apply: (s) => {
      s.scene = 'shed';
      s.dialogue = null;
      return { ok: true, note: 'Inside the shed.' };
    },
  },
  {
    id: 'goYard',
    label: 'Return to yard',
    free: true,
    when: (s) => s.scene !== 'yard',
    apply: (s) => {
      s.scene = 'yard';
      s.dialogue = null;
      return { ok: true, note: 'Back in the yard.' };
    },
  },
  {
    id: 'goGate',
    label: 'Go to the tide gate',
    free: true,
    when: (s) => s.scene === 'yard',
    apply: (s) => {
      s.scene = 'gate';
      s.dialogue = null;
      return { ok: true, note: 'At the tide gate.' };
    },
  },
  // --- Dialogue dismiss (free) ---
  {
    id: 'closeDialogue',
    label: 'Close dialogue',
    free: true,
    when: (s) => !!s.dialogue && s.dialogue.replies.length === 0,
    apply: (s) => {
      s.dialogue = null;
      return { ok: true, note: 'Dialogue closed.' };
    },
  },
];

export function availableActions(state) {
  return ACTIONS.filter((a) => a.when(state));
}

export function applyAction(state, actionId) {
  const def = ACTIONS.find((a) => a.id === actionId);
  if (!def) return { ok: false, note: `Unknown action ${actionId}` };
  if (!def.when(state)) return { ok: false, note: `Action ${actionId} not available now` };
  const next = cloneState(state);
  const res = def.apply(next);
  return { ok: res.ok, note: res.note, state: next };
}

// Deterministic state key for BFS (excludes log, burst, dialogue text —
// dialogue availability is derived from flags, so it is safe to exclude).
export function stateKey(s) {
  const f = s.flags;
  return [
    s.scene,
    s.inv.join(','),
    f.shedUnlocked ? 1 : 0,
    f.shedOpen ? 1 : 0,
    f.lanternGlassOpen ? 1 : 0,
    f.lanternOiled ? 1 : 0,
    f.lanternWicked ? 1 : 0,
    f.lanternLit ? 1 : 0,
    f.ropeTied ? 1 : 0,
    f.misoHaulChosen ? 1 : 0,
    f.misoHauled ? 1 : 0,
    f.crankAttached ? 1 : 0,
    f.sluiceLifted ? 1 : 0,
    f.slackTaken ? 1 : 0,
    f.gateTurns,
    f.gateLockedOpen ? 1 : 0,
    f.gateOpen ? 1 : 0,
    f.bellRung ? 1 : 0,
    f.won ? 1 : 0,
    f.flameState,
    f.luckNote ? 1 : 0,
    f.misoHintGiven ? 1 : 0,
    s.dialogue ? (s.dialogue.replies.map((r) => r.id).join('+') || 'line') : '-',
  ].join('|');
}
