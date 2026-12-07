// SILT LANTERN — Canvas 2D renderer (deterministic).
// Draws the full 1024x1024 frame: top bar, scene, dialogue, inventory.
// Rain uses a fixed-seed PRNG; every render of the same state is byte-identical
// (same shapes, same positions). No Date, no Math.random in drawing.
// Fresh implementation written from the prose spec.

import { THREE_STAR_MAX, ITEM_LABEL, journalCount, starsFor } from './logic.mjs';

// --- Seeded PRNG (mulberry32) — deterministic rain -----------------------
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Fixed rain drops (generated once from the seed — identical every render).
const RAIN = (() => {
  const rnd = mulberry32(20261207);
  const drops = [];
  for (let i = 0; i < 90; i++) {
    drops.push({
      x: rnd() * 1024,
      y: rnd() * 640,
      len: 14 + rnd() * 22,
      sp: 0.6 + rnd() * 0.9,
      a: 0.10 + rnd() * 0.16,
    });
  }
  return drops;
})();

// --- Palette --------------------------------------------------------------
export const C = {
  skyTop: '#0d2b33',
  skyMid: '#123a44',
  skyBot: '#0a2027',
  ground: '#16262b',
  groundLine: '#1f363d',
  rain: 'rgba(190,225,235,1)',
  gold: '#e8b93a',
  goldBright: '#f2c531',
  goldDeep: '#c99a26',
  cream: '#f2ede2',
  muted: '#9fb8bd',
  ink: '#0f2a33',
  pill: '#102e38',
  pillEdge: 'rgba(255,255,255,0.28)',
  wood: '#6b4a2f',
  woodDark: '#54371f',
  woodLight: '#7d5a3a',
  lanternGlass: '#cfe3e8',
  lanternDark: '#5a6d72',
  glow: '#ffd76a',
  white: '#f5f2ea',
  red: '#c65a3c',
  teal: '#2e6b74',
};

const W = 1024;
const H = 1024;

// --- Small drawing helpers -------------------------------------------------
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function pill(ctx, x, y, text, opts = {}) {
  const {
    font = 'bold 24px sans-serif',
    fg = C.cream,
    bg = C.pill,
    edge = C.pillEdge,
    padX = 18,
    padY = 10,
    gold = false,
    tag = null,
    tagBg = C.red,
  } = opts;
  ctx.font = font;
  const tw = ctx.measureText(text).width;
  const tagW = tag ? ctx.measureText(tag).width + 22 : 0;
  const w = tw + tagW + padX * 2 + (tag ? 10 : 0);
  const h = 44;
  ctx.fillStyle = gold ? C.gold : bg;
  ctx.strokeStyle = gold ? C.goldDeep : edge;
  ctx.lineWidth = 2;
  rr(ctx, x, y, w, h, 22);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = gold ? C.ink : fg;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + padX, y + h / 2 + 1);
  if (tag) {
    ctx.font = 'bold 19px sans-serif';
    const tx = x + padX + tw + 10;
    ctx.fillStyle = tagBg;
    rr(ctx, tx, y + 9, ctx.measureText(tag).width + 20, 26, 13);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.fillText(tag, tx + 10, y + h / 2 + 1);
  }
  return { x, y, w, h };
}

function text(ctx, str, x, y, opts = {}) {
  const { font = '28px sans-serif', color = C.cream, align = 'left', baseline = 'alphabetic' } = opts;
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  ctx.fillText(str, x, y);
}

// --- Characters ------------------------------------------------------------
function drawNia(ctx, cx, baseY, s, opts = {}) {
  // Nia: mustard raincoat (trapezoid), big yellow triangular conical hat,
  // simple face peeking below the hat brim. s = scale (1 = ~300px tall).
  const hatW = 300 * s;
  const hatH = 150 * s;
  const hatY = baseY - 330 * s;
  // Coat
  ctx.fillStyle = '#d9a92e';
  ctx.beginPath();
  ctx.moveTo(cx - 95 * s, baseY);
  ctx.lineTo(cx - 70 * s, baseY - 190 * s);
  ctx.lineTo(cx + 70 * s, baseY - 190 * s);
  ctx.lineTo(cx + 95 * s, baseY);
  ctx.closePath();
  ctx.fill();
  // Coat shading + pocket
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  ctx.fillRect(cx + 28 * s, baseY - 170 * s, 42 * s, 150 * s);
  ctx.fillStyle = '#b8891f';
  rr(ctx, cx - 42 * s, baseY - 120 * s, 52 * s, 60 * s, 8 * s);
  ctx.fill();
  // Head (small, below hat)
  ctx.fillStyle = '#8a5a34';
  rr(ctx, cx - 26 * s, baseY - 225 * s, 52 * s, 46 * s, 12 * s);
  ctx.fill();
  // Eyes
  ctx.fillStyle = '#1c1c1c';
  ctx.beginPath(); ctx.arc(cx - 12 * s, baseY - 202 * s, 4.5 * s, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(cx + 12 * s, baseY - 202 * s, 4.5 * s, 0, Math.PI * 2); ctx.fill();
  // Red scarf/collar
  ctx.fillStyle = C.red;
  ctx.fillRect(cx - 34 * s, baseY - 196 * s, 68 * s, 16 * s);
  // Conical hat (big yellow triangle, the hero focal)
  ctx.fillStyle = C.goldBright;
  ctx.beginPath();
  ctx.moveTo(cx, hatY);
  ctx.lineTo(cx + hatW / 2, hatY + hatH);
  ctx.lineTo(cx - hatW / 2, hatY + hatH);
  ctx.closePath();
  ctx.fill();
  // Hat shading (right half slightly darker) + brim line
  ctx.fillStyle = 'rgba(0,0,0,0.10)';
  ctx.beginPath();
  ctx.moveTo(cx, hatY);
  ctx.lineTo(cx + hatW / 2, hatY + hatH);
  ctx.lineTo(cx - hatW / 2, hatY + hatH);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.18)';
  ctx.lineWidth = 3 * s;
  ctx.beginPath();
  ctx.moveTo(cx - hatW / 2, hatY + hatH);
  ctx.lineTo(cx + hatW / 2, hatY + hatH);
  ctx.stroke();
  // Hat highlight
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath();
  ctx.moveTo(cx, hatY);
  ctx.lineTo(cx - hatW / 2 + 40 * s, hatY + hatH);
  ctx.lineTo(cx - hatW / 2 + 90 * s, hatY + hatH);
  ctx.closePath();
  ctx.fill();
}

function drawMiso(ctx, x, y, s, opts = {}) {
  // White cat: seated, curled tail, triangle ears. s = scale.
  const { flip = false } = opts;
  ctx.save();
  ctx.translate(x, y);
  if (flip) ctx.scale(-1, 1);
  ctx.scale(s, s);
  // Tail (curled)
  ctx.strokeStyle = C.white;
  ctx.lineWidth = 12;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(28, 18);
  ctx.quadraticCurveTo(58, 26, 52, -6);
  ctx.stroke();
  // Body (seated)
  ctx.fillStyle = C.white;
  ctx.beginPath();
  ctx.ellipse(0, 0, 34, 30, 0, 0, Math.PI * 2);
  ctx.fill();
  // Head
  ctx.beginPath();
  ctx.arc(6, -34, 24, 0, Math.PI * 2);
  ctx.fill();
  // Ears
  ctx.beginPath();
  ctx.moveTo(-12, -50); ctx.lineTo(-6, -72); ctx.lineTo(4, -52); ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(14, -52); ctx.lineTo(24, -72); ctx.lineTo(30, -48); ctx.closePath(); ctx.fill();
  // Face
  ctx.fillStyle = '#222';
  ctx.beginPath(); ctx.arc(-2, -36, 2.6, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(14, -36, 2.6, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#222';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(6, -28); ctx.quadraticCurveTo(6, -24, 2, -24); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(6, -28); ctx.quadraticCurveTo(6, -24, 10, -24); ctx.stroke();
  ctx.restore();
}

// --- Scene pieces ------------------------------------------------------------
function drawRain(ctx, frame) {
  ctx.save();
  ctx.strokeStyle = C.rain;
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  for (const d of RAIN) {
    const yy = 80 + ((d.y - 80 + frame * d.sp * 6) % 560);
    ctx.globalAlpha = d.a;
    ctx.beginPath();
    ctx.moveTo(d.x, yy);
    ctx.lineTo(d.x - 4, yy + d.len);
    ctx.stroke();
  }
  ctx.restore();
  ctx.globalAlpha = 1;
}

function drawSky(ctx, moon) {
  const g = ctx.createLinearGradient(0, 0, 0, 660);
  g.addColorStop(0, C.skyTop);
  g.addColorStop(0.55, C.skyMid);
  g.addColorStop(1, C.skyBot);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, 660);
  // Moon
  if (moon) {
    ctx.fillStyle = '#e9e4d2';
    ctx.beginPath(); ctx.arc(moon.x, moon.y, 34, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(13,43,51,0.35)';
    ctx.beginPath(); ctx.arc(moon.x - 12, moon.y - 8, 26, 0, Math.PI * 2); ctx.fill();
  }
  // Distant hills
  ctx.fillStyle = '#0e2830';
  ctx.beginPath();
  ctx.moveTo(0, 420);
  ctx.quadraticCurveTo(200, 360, 420, 410);
  ctx.quadraticCurveTo(650, 450, 820, 400);
  ctx.quadraticCurveTo(950, 375, 1024, 405);
  ctx.lineTo(1024, 660); ctx.lineTo(0, 660);
  ctx.closePath();
  ctx.fill();
  // Ground
  ctx.fillStyle = C.ground;
  ctx.fillRect(0, 560, W, 100);
  ctx.fillStyle = C.groundLine;
  ctx.fillRect(0, 560, W, 4);
}

function drawLanternPost(ctx, x, baseY, lit) {
  // Pole
  ctx.fillStyle = '#23383f';
  ctx.fillRect(x - 7, baseY - 330, 14, 330);
  // Lantern head
  ctx.fillStyle = '#3a4c52';
  ctx.fillRect(x - 46, baseY - 380, 92, 16);
  ctx.fillStyle = lit ? C.glow : '#31444a';
  ctx.fillRect(x - 34, baseY - 364, 68, 10);
  // Glass
  ctx.fillStyle = lit ? '#ffe9a8' : C.lanternDark;
  ctx.beginPath();
  ctx.moveTo(x - 30, baseY - 354);
  ctx.lineTo(x - 22, baseY - 268);
  ctx.lineTo(x + 22, baseY - 268);
  ctx.lineTo(x + 30, baseY - 354);
  ctx.closePath();
  ctx.fill();
  // Frame
  ctx.strokeStyle = '#2c3e44';
  ctx.lineWidth = 4;
  ctx.stroke();
  // Wick/flame
  if (lit) {
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath();
    ctx.ellipse(x, baseY - 310, 7, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    // Glow halo
    const halo = ctx.createRadialGradient(x, baseY - 310, 10, x, baseY - 310, 150);
    halo.addColorStop(0, 'rgba(255,215,106,0.45)');
    halo.addColorStop(1, 'rgba(255,215,106,0)');
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(x, baseY - 310, 150, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.fillStyle = '#7d8f94';
    ctx.beginPath();
    ctx.ellipse(x, baseY - 310, 5, 12, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Base
  ctx.fillStyle = '#1d2f35';
  ctx.fillRect(x - 18, baseY - 6, 36, 10);
}

// Gate lantern — the branching finale flame.
// LOW FLAME (haul win): short, dim, orange. STEADY FLAME (crank win): tall,
// bright, warm yellow with a wide glow. The difference must read at 256x160.
function drawGateLantern(ctx, x, baseY, flameState) {
  const steady = flameState === 'steady';
  // Post
  ctx.fillStyle = '#23383f';
  ctx.fillRect(x - 6, baseY - 170, 12, 170);
  // Lantern head: cap + glass
  const gy = baseY - 210; // glass top
  ctx.fillStyle = '#3a4c52';
  ctx.fillRect(x - 34, gy - 12, 68, 12);
  // Glass (trapezoid)
  ctx.fillStyle = steady ? '#ffe9a8' : '#e8c9a0';
  ctx.beginPath();
  ctx.moveTo(x - 26, gy);
  ctx.lineTo(x - 20, gy + 52);
  ctx.lineTo(x + 20, gy + 52);
  ctx.lineTo(x + 26, gy);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#2c3e44';
  ctx.lineWidth = 3;
  ctx.stroke();
  // Flame inside the glass
  const fx = x, fy = gy + 40;
  if (steady) {
    // Tall bright flame + wide warm glow
    const halo = ctx.createRadialGradient(fx, fy, 8, fx, fy, 110);
    halo.addColorStop(0, 'rgba(255,215,106,0.55)');
    halo.addColorStop(1, 'rgba(255,215,106,0)');
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(fx, fy, 110, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath(); ctx.ellipse(fx, fy - 2, 10, 20, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath(); ctx.ellipse(fx, fy - 2, 5, 13, 0, 0, Math.PI * 2); ctx.fill();
  } else {
    // Short dim orange flame + small glow
    const halo = ctx.createRadialGradient(fx, fy + 6, 4, fx, fy + 6, 48);
    halo.addColorStop(0, 'rgba(232,134,46,0.40)');
    halo.addColorStop(1, 'rgba(232,134,46,0)');
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(fx, fy + 6, 48, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e8862e';
    ctx.beginPath(); ctx.ellipse(fx, fy + 6, 7, 9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f2a54a';
    ctx.beginPath(); ctx.ellipse(fx, fy + 6, 3, 5, 0, 0, Math.PI * 2); ctx.fill();
  }
  // Base
  ctx.fillStyle = '#1d2f35';
  ctx.fillRect(x - 16, baseY - 4, 32, 8);
  // Flame-state label pill (above the lantern — unambiguous at thumbnail size)
  const label = steady ? 'STEADY FLAME' : 'LOW FLAME';
  pill(ctx, x - 88, gy - 64, label, {
    font: 'bold 20px sans-serif',
    bg: steady ? '#1d3a44' : '#3a2a1a',
    fg: steady ? C.goldBright : '#f2a54a',
    edge: steady ? C.gold : '#e8862e',
  });
}

function drawShed(ctx, x, y, open, unlocked) {
  // Shed body (right side of yard)
  ctx.fillStyle = C.wood;
  ctx.fillRect(x, y, 190, 300);
  ctx.fillStyle = C.woodLight;
  for (let i = 1; i < 5; i++) {
    ctx.fillRect(x + i * 38 - 2, y, 3, 300);
  }
  // Roof
  ctx.fillStyle = C.woodDark;
  ctx.beginPath();
  ctx.moveTo(x - 14, y);
  ctx.lineTo(x + 95, y - 46);
  ctx.lineTo(x + 204, y);
  ctx.closePath();
  ctx.fill();
  // Door
  if (open) {
    ctx.fillStyle = '#1a2b31';
    ctx.fillRect(x + 58, y + 90, 76, 210);
    ctx.fillStyle = C.woodDark;
    ctx.fillRect(x + 58, y + 90, 10, 210);
  } else {
    ctx.fillStyle = '#4a2f1c';
    ctx.fillRect(x + 58, y + 90, 76, 210);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(x + 58, y + 90, 76, 8);
    // Padlock
    ctx.fillStyle = unlocked ? '#8a8f94' : C.gold;
    rr(ctx, x + 82, y + 180, 28, 24, 5);
    ctx.fill();
    ctx.strokeStyle = unlocked ? '#8a8f94' : C.gold;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(x + 96, y + 180, 11, Math.PI, 0);
    ctx.stroke();
  }
  // Small window
  ctx.fillStyle = '#22383f';
  ctx.fillRect(x + 14, y + 60, 34, 34);
  ctx.strokeStyle = '#31444a';
  ctx.lineWidth = 3;
  ctx.strokeRect(x + 14, y + 60, 34, 34);
}

function drawTideClock(ctx, x, y, filled) {
  // Round gauge on a post, showing tide 3/5.
  ctx.fillStyle = '#23383f';
  ctx.fillRect(x - 5, y + 30, 10, 90);
  ctx.fillStyle = '#e9e4d2';
  ctx.beginPath(); ctx.arc(x, y, 42, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#31444a';
  ctx.lineWidth = 5;
  ctx.stroke();
  // 5 segment ticks
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + (i - 2) * 0.5;
    const x1 = x + Math.cos(a) * 32;
    const y1 = y + Math.sin(a) * 32;
    const x2 = x + Math.cos(a) * 38;
    const y2 = y + Math.sin(a) * 38;
    ctx.strokeStyle = i < filled ? C.gold : '#9fb8bd';
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  }
  // Needle
  const na = -Math.PI / 2 + (filled - 2.5) * 0.42;
  ctx.strokeStyle = '#22383f';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + Math.cos(na) * 26, y + Math.sin(na) * 26);
  ctx.stroke();
  ctx.fillStyle = '#22383f';
  ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fill();
}

// --- Top bar / UI ------------------------------------------------------------
function drawTopBar(ctx, state, opts) {
  const j = journalCount(state);
  const y = 18;
  // TIDE
  pill(ctx, 24, y, `TIDE  ${'■'.repeat(3)}${'□'.repeat(2)}  3/5`, { font: 'bold 24px sans-serif' });
  // JOURNAL (with +1 badge when just updated)
  const jp = pill(ctx, 300, y, `JOURNAL  ${j}/5`, { font: 'bold 24px sans-serif' });
  if (opts.journalPlus) {
    ctx.fillStyle = C.gold;
    ctx.beginPath(); ctx.arc(jp.x + jp.w - 6, jp.y + 4, 16, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = C.ink;
    ctx.font = 'bold 18px sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('+1', jp.x + jp.w - 6, jp.y + 5);
  }
  // ACTIONS — denominator is the 15-action 3-star bar (THREE_STAR_MAX), so the
  // HUD never conflicts with the CLEAN SHIFT banner (15/15, 18/15). Par (16)
  // is unchanged in logic/dossier; only the displayed denominator is 15.
  pill(ctx, 560, y, `ACTIONS  ${state.actions}/${THREE_STAR_MAX}`, { font: 'bold 24px sans-serif' });
  // UNDO / RESET (right)
  pill(ctx, 800, y, 'UNDO', { font: 'bold 22px sans-serif' });
  pill(ctx, 908, y, 'RESET', { font: 'bold 22px sans-serif' });
}

function drawInventory(ctx, state) {
  const y = 856;
  // Selected-item gold pill (left): shows last used item or the last held item.
  // Sized to fit its label.
  const lastUsed = state.burst && state.burst.startsWith('+') ? state.burst.slice(2) : null;
  const selLabel = lastUsed || (state.inv.length ? ITEM_LABEL[state.inv[state.inv.length - 1]] : '—');
  ctx.font = 'bold 22px sans-serif';
  const selW = Math.min(260, Math.max(150, ctx.measureText(selLabel).width + 48));
  ctx.fillStyle = C.gold;
  rr(ctx, 24, y + 22, selW, 64, 32);
  ctx.fill();
  ctx.fillStyle = C.ink;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(selLabel, 24 + selW / 2, y + 55);

  // 5 slots (short labels so they fit the 108px slot)
  const SLOT_LABEL = { oil: 'OIL FLASK', key: 'KEY', wick: 'WICK TIN', crank: 'CRANK', rope: 'ROPE' };
  const slotW = 108;
  const gap = 14;
  const totalW = 5 * slotW + 4 * gap;
  const startX = (W - totalW) / 2 + 60;
  const order = ['oil', 'key', 'wick', 'crank', 'rope'];
  order.forEach((item, i) => {
    const x = startX + i * (slotW + gap);
    const held = state.inv.includes(item);
    const isCrank = item === 'crank';
    const crankGone = isCrank && state.flags.crankAttached;
    ctx.save();
    if (held && !crankGone) {
      ctx.fillStyle = '#16323b';
      ctx.strokeStyle = C.gold;
      ctx.lineWidth = 3;
      rr(ctx, x, y, slotW, slotW, 14);
      ctx.fill(); ctx.stroke();
      drawItemIcon(ctx, item, x + slotW / 2, y + 44, 1);
      ctx.fillStyle = C.cream;
      ctx.font = 'bold 17px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(SLOT_LABEL[item], x + slotW / 2, y + 92);
      if (item === 'rope' && state.flags.ropeTied) {
        ctx.fillStyle = C.gold;
        rr(ctx, x + slotW - 34, y + 6, 52, 22, 11);
        ctx.fill();
        ctx.fillStyle = C.ink;
        ctx.font = 'bold 15px sans-serif';
        ctx.fillText('TIED', x + slotW - 8, y + 18);
      }
    } else {
      // Empty dashed slot
      ctx.strokeStyle = 'rgba(255,255,255,0.30)';
      ctx.lineWidth = 2;
      ctx.setLineDash([7, 7]);
      rr(ctx, x, y, slotW, slotW, 14);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
  });
}

function drawItemIcon(ctx, item, cx, cy, s) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(s, s);
  ctx.strokeStyle = C.goldBright;
  ctx.fillStyle = C.goldBright;
  ctx.lineWidth = 3;
  if (item === 'oil') {
    // Flask
    ctx.beginPath();
    ctx.moveTo(-8, -22); ctx.lineTo(8, -22); ctx.lineTo(8, -12);
    ctx.lineTo(14, 0); ctx.lineTo(14, 16); ctx.lineTo(-14, 16); ctx.lineTo(-14, 0); ctx.lineTo(-8, -12);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#8a6a1a';
    ctx.fillRect(-10, 2, 20, 10);
  } else if (item === 'key') {
    ctx.beginPath(); ctx.arc(-8, -6, 9, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(18, -6); ctx.moveTo(12, -6); ctx.lineTo(12, 2); ctx.moveTo(18, -6); ctx.lineTo(18, 2); ctx.stroke();
  } else if (item === 'wick') {
    ctx.fillRect(-14, -10, 28, 20);
    ctx.beginPath(); ctx.moveTo(-14, -10); ctx.lineTo(0, -24); ctx.lineTo(14, -10); ctx.closePath(); ctx.fill();
  } else if (item === 'crank') {
    ctx.beginPath(); ctx.arc(0, 0, 12, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(20, -14); ctx.stroke();
    ctx.beginPath(); ctx.arc(20, -14, 5, 0, Math.PI * 2); ctx.fill();
  } else if (item === 'rope') {
    ctx.beginPath(); ctx.arc(0, 0, 14, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();
}

function drawDialogue(ctx, state) {
  const boxY = 656;
  const boxH = 178;
  ctx.fillStyle = 'rgba(10,28,35,0.92)';
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 2;
  rr(ctx, 24, boxY, W - 48, boxH, 18);
  ctx.fill(); ctx.stroke();
  // Gold left edge
  ctx.fillStyle = C.gold;
  ctx.fillRect(24, boxY + 14, 5, boxH - 28);

  const d = state.dialogue;
  if (!d) {
    text(ctx, 'Click a hotspot to act. The tide is coming in.', 64, boxY + 60, { font: '26px sans-serif', color: C.muted });
    return;
  }
  // Speaker tag
  ctx.fillStyle = C.gold;
  rr(ctx, 56, boxY + 18, 92, 36, 8);
  ctx.fill();
  ctx.fillStyle = C.ink;
  ctx.font = 'bold 22px sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(d.speaker, 102, boxY + 37);
  // Text (wrap to two lines max). Text starts at x=168; box ends at W-48.
  const lines = wrapText(ctx, d.text, '27px sans-serif', W - 48 - 168 - 24);
  ctx.fillStyle = C.cream;
  ctx.font = '27px sans-serif';
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  lines.slice(0, 2).forEach((ln, i) => ctx.fillText(ln, 168, boxY + 58 + i * 34));

  // Reply buttons
  if (d.replies && d.replies.length) {
    const by = boxY + 108;
    let rx = 56;
    d.replies.forEach((r, i) => {
      ctx.font = 'bold 22px sans-serif';
      const w = ctx.measureText(r.text).width + 36;
      const isHaul = r.id === 'haul';
      ctx.fillStyle = isHaul ? C.gold : '#1d3a44';
      ctx.strokeStyle = isHaul ? C.goldDeep : 'rgba(255,255,255,0.30)';
      ctx.lineWidth = 2;
      rr(ctx, rx, by, w, 52, 26);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = isHaul ? C.ink : C.cream;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(r.text, rx + w / 2, by + 27);
      rx += w + 14;
    });
  }
}

function wrapText(ctx, str, font, maxW) {
  ctx.font = font;
  const words = str.split(' ');
  const lines = [];
  let cur = '';
  for (const w of words) {
    const test = cur ? cur + ' ' + w : w;
    if (ctx.measureText(test).width > maxW && cur) {
      lines.push(cur);
      cur = w;
    } else {
      cur = test;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

// --- Scene renderers ---------------------------------------------------------
function drawYardScene(ctx, state, opts) {
  const f = state.flags;
  // Moon in the upper-left sky (x=230, y=185) — clear of the Use OIL FLASK
  // prompt, of the CLEAN SHIFT pill (x~288-735), and of the top-row route
  // pills (MISO HAUL / CRANK ROUTE, y=100-146; moon top is y=151).
  drawSky(ctx, { x: 230, y: 185 });
  drawRain(ctx, opts.frame || 0);
  // Wooden rail (left) with Miso
  ctx.fillStyle = '#4a3220';
  ctx.fillRect(60, 470, 260, 12);
  ctx.fillRect(80, 482, 12, 78);
  ctx.fillRect(280, 482, 12, 78);
  drawMiso(ctx, 210, 452, 1.15);
  // Shed (right)
  drawShed(ctx, 830, 300, f.shedOpen, f.shedUnlocked);
  // Lantern post (right-center)
  drawLanternPost(ctx, 700, 560, f.lanternLit);
  // Tide clock (post near shed)
  drawTideClock(ctx, 800, 470, 3);
  // Key on hook (if not taken)
  if (!state.inv.includes('key')) {
    ctx.strokeStyle = C.goldBright;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(838, 380, 9, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(846, 380); ctx.lineTo(866, 380); ctx.stroke();
  }
  // Nia (hero focal, center)
  drawNia(ctx, 470, 640, 1.0);
  // Hotspot pills
  pill(ctx, 96, 300, '🐾 MISO — TALK', { font: 'bold 22px sans-serif' });
  pill(ctx, 590, 210, 'LANTERN POST', { font: 'bold 22px sans-serif', tag: f.lanternLit ? 'LIT' : 'DARK', tagBg: f.lanternLit ? '#3f8f4f' : C.red });
  pill(ctx, 848, 250, 'SHED', { font: 'bold 22px sans-serif' });
  if (!state.inv.includes('key')) pill(ctx, 800, 330, 'BRASS KEY', { font: 'bold 20px sans-serif' });
  // Contextual gold action pill: anchored directly above the LANTERN POST pill
  // (x=590, y=130) — beside the post itself, clear of the moon (upper-left).
  if (state.inv.includes('oil') && f.lanternGlassOpen && !f.lanternOiled) {
    pill(ctx, 590, 130, '🛢 Use OIL FLASK →', { font: 'bold 24px sans-serif', gold: true });
  } else if (state.inv.includes('wick') && f.lanternOiled && !f.lanternWicked) {
    pill(ctx, 590, 130, 'Fit WICK TIN →', { font: 'bold 24px sans-serif', gold: true });
  } else if (f.lanternOiled && f.lanternWicked && !f.lanternLit) {
    pill(ctx, 590, 130, '✦ Light the lantern →', { font: 'bold 24px sans-serif', gold: true });
  }
  // Scene nav: gate arrow (right edge)
  pill(ctx, 900, 600, 'GATE ›', { font: 'bold 22px sans-serif' });
  // Win badges
  if (state.flags.won) drawWinBadges(ctx, state);
  // MISO HAUL pill (during haul route, after choosing)
  if (f.misoHaulChosen && !f.won) {
    pill(ctx, 760, 96, 'MISO HAUL', { font: 'bold 22px sans-serif' });
  }
  // Burst feedback (large, center)
  if (opts.burst) drawBurst(ctx, opts.burst);
}

function drawShedScene(ctx, state, opts) {
  const f = state.flags;
  // Interior: dark teal walls. NO rain here — the shed is closed; rain renders
  // in outdoor scenes only (yard, gate).
  const g = ctx.createLinearGradient(0, 80, 0, 660);
  g.addColorStop(0, '#0e2a30');
  g.addColorStop(1, '#0a2027');
  ctx.fillStyle = g;
  ctx.fillRect(0, 80, W, 580);
  // Wall planks
  ctx.fillStyle = 'rgba(255,255,255,0.03)';
  for (let i = 0; i < 8; i++) ctx.fillRect(i * 128 + 60, 80, 4, 580);
  // Window (right, shows dusk + water)
  ctx.fillStyle = '#1d4a55';
  ctx.fillRect(830, 150, 140, 170);
  ctx.fillStyle = '#e8b93a';
  ctx.fillRect(830, 150, 140, 60);
  ctx.fillStyle = '#123a44';
  ctx.fillRect(830, 260, 140, 60);
  ctx.strokeStyle = '#4a3220';
  ctx.lineWidth = 8;
  ctx.strokeRect(830, 150, 140, 170);
  ctx.beginPath(); ctx.moveTo(900, 150); ctx.lineTo(900, 320); ctx.moveTo(830, 235); ctx.lineTo(970, 235); ctx.stroke();
  // Shelf (upper center-left) with wick tin — drawn ONLY while the wick tin is
  // still there. Once the wick is taken the bare shelf reads as a floating
  // brown bar behind the FUSE BOX pill, so it goes away with the tin.
  if (!state.inv.includes('wick')) {
    ctx.fillStyle = '#4a3220';
    ctx.fillRect(260, 268, 200, 12);
    ctx.fillStyle = C.goldBright;
    ctx.fillRect(330, 230, 44, 38);
    ctx.beginPath(); ctx.moveTo(330, 230); ctx.lineTo(352, 208); ctx.lineTo(374, 230); ctx.closePath(); ctx.fill();
  }
  // Table (center-right) with oil flask
  ctx.fillStyle = '#4a3220';
  ctx.fillRect(480, 430, 300, 16);
  ctx.fillRect(510, 446, 14, 114);
  ctx.fillRect(736, 446, 14, 114);
  if (!state.inv.includes('oil')) {
    ctx.fillStyle = C.goldBright;
    ctx.beginPath();
    ctx.moveTo(560, 380); ctx.lineTo(576, 380); ctx.lineTo(576, 396); ctx.lineTo(586, 412); ctx.lineTo(586, 430); ctx.lineTo(550, 430); ctx.lineTo(550, 412); ctx.lineTo(560, 396);
    ctx.closePath(); ctx.fill();
  }
  // Rope coil on hook (right wall)
  if (!state.inv.includes('rope')) {
    ctx.strokeStyle = C.goldBright;
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(790, 330, 34, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(790, 330, 20, 0, Math.PI * 2); ctx.stroke();
  }
  // Crank handle on right wall, below the rope
  if (!state.inv.includes('crank') && !f.crankAttached) {
    ctx.strokeStyle = C.goldBright;
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(790, 480, 20, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(790, 480); ctx.lineTo(824, 452); ctx.stroke();
    ctx.beginPath(); ctx.arc(824, 452, 8, 0, Math.PI * 2); ctx.fillStyle = C.goldBright; ctx.fill();
  }
  // Fuse box (left wall)
  ctx.fillStyle = '#2c4a55';
  ctx.fillRect(110, 340, 90, 110);
  ctx.strokeStyle = '#3f6b78';
  ctx.lineWidth = 3;
  ctx.strokeRect(110, 340, 90, 110);
  ctx.fillStyle = C.goldBright;
  ctx.beginPath();
  ctx.moveTo(162, 352); ctx.lineTo(142, 396); ctx.lineTo(156, 396); ctx.lineTo(148, 436); ctx.lineTo(170, 388); ctx.lineTo(156, 388); ctx.lineTo(168, 352);
  ctx.closePath(); ctx.fill();
  // Nia (smaller, left-center — clear of the fuse box and table)
  drawNia(ctx, 300, 640, 0.7);
  // Hotspot pills
  pill(ctx, 130, 250, '⚡ FUSE BOX', { font: 'bold 22px sans-serif' });
  pill(ctx, 830, 110, 'WINDOW', { font: 'bold 22px sans-serif' });
  if (!state.inv.includes('rope')) pill(ctx, 700, 266, '◎ ROPE — TAKE', { font: 'bold 22px sans-serif' });
  if (!state.inv.includes('oil')) pill(ctx, 500, 330, '+ OIL FLASK', { font: 'bold 22px sans-serif', gold: true });
  if (!state.inv.includes('wick')) pill(ctx, 260, 200, 'WICK TIN', { font: 'bold 22px sans-serif' });
  if (!state.inv.includes('crank') && !f.crankAttached) pill(ctx, 690, 520, 'CRANK HANDLE', { font: 'bold 22px sans-serif' });
  // Exit
  pill(ctx, 24, 600, '‹ YARD', { font: 'bold 22px sans-serif' });
  // Burst
  if (opts.burst) drawBurst(ctx, opts.burst);
}

function drawGateScene(ctx, state, opts) {
  const f = state.flags;
  // Sky + moon + water. Moon in the upper-left sky (x=230, y=185) — clear of
  // the CLEAN SHIFT pill (x~288-735) and the top-row route pills (y=100-146).
  drawSky(ctx, { x: 230, y: 185 });
  drawRain(ctx, opts.frame || 0);
  // Water
  ctx.fillStyle = '#123a44';
  ctx.fillRect(0, 520, W, 140);
  ctx.fillStyle = 'rgba(232,185,58,0.25)';
  ctx.fillRect(0, 520, W, 4);
  // Ferry (right, on water) — appears larger when gate is open
  const ferryScale = f.gateOpen ? 1.0 : 0.75;
  const fx = 700, fy = 500;
  ctx.save();
  ctx.translate(fx, fy);
  ctx.scale(ferryScale, ferryScale);
  ctx.fillStyle = '#1d3a44';
  ctx.fillRect(-110, -40, 220, 60);
  ctx.fillStyle = '#e8b93a';
  ctx.fillRect(-110, -40, 220, 10);
  ctx.fillStyle = '#ffe9a8';
  for (let i = 0; i < 4; i++) ctx.fillRect(-90 + i * 48, -28, 26, 20);
  ctx.fillStyle = '#1d3a44';
  ctx.beginPath(); ctx.moveTo(-110, 20); ctx.lineTo(110, 20); ctx.lineTo(80, 44); ctx.lineTo(-80, 44); ctx.closePath(); ctx.fill();
  ctx.restore();
  // Gate wheel (center)
  const wx = 420, wy = 400;
  ctx.fillStyle = '#2c3e44';
  ctx.beginPath(); ctx.arc(wx, wy, 92, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#4a3220';
  ctx.lineWidth = 12;
  ctx.beginPath(); ctx.arc(wx, wy, 78, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = '#6b4a2f';
  ctx.lineWidth = 10;
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + f.gateTurns * 0.5;
    ctx.beginPath();
    ctx.moveTo(wx, wy);
    ctx.lineTo(wx + Math.cos(a) * 78, wy + Math.sin(a) * 78);
    ctx.stroke();
  }
  ctx.fillStyle = '#e8b93a';
  ctx.beginPath(); ctx.arc(wx, wy, 20, 0, Math.PI * 2); ctx.fill();
  // Chain (from wheel to gate)
  ctx.strokeStyle = '#8a8f94';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(wx, wy + 80);
  ctx.lineTo(wx, 560);
  ctx.stroke();
  // Sluice bar
  ctx.fillStyle = f.sluiceLifted ? '#3f8f4f' : '#c65a3c';
  ctx.fillRect(wx - 60, 540, 120, 14);
  // Rope tie post (left). The rope coil shows only while tied and NOT yet hauled —
  // the haul CONSUMES the rope (gone after), so it vanishes from the post too.
  ctx.fillStyle = '#4a3220';
  ctx.fillRect(150, 380, 16, 180);
  if (f.ropeTied && !f.misoHauled) {
    ctx.strokeStyle = C.goldBright;
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(158, 420, 26, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(158, 420, 14, 0, Math.PI * 2); ctx.stroke();
  }
  // Ferry bell (hanging, right — clear of the top-right badges)
  ctx.strokeStyle = '#4a3220';
  ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(850, 180); ctx.lineTo(850, 220); ctx.stroke();
  ctx.fillStyle = C.goldBright;
  ctx.beginPath();
  ctx.moveTo(850, 220);
  ctx.lineTo(876, 280); ctx.lineTo(824, 280);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#c99a26';
  ctx.beginPath(); ctx.arc(850, 286, 7, 0, Math.PI * 2); ctx.fill();
  // Miso hauling (perched on the rope post, when hauling)
  if (f.misoHauled || (f.misoHaulChosen && f.ropeTied)) {
    drawMiso(ctx, 158, 372, 1.0, { flip: true });
  }
  // Gate lantern — shows the branching finale flame (LOW vs STEADY).
  // Visible once the lantern is lit; the flame state is set at the win.
  if (f.lanternLit) drawGateLantern(ctx, 600, 560, f.flameState);
  // Nia (smaller, left — clear of the wheel)
  drawNia(ctx, 190, 640, 0.7);
  // Hotspot pills
  pill(ctx, 320, 250, 'GATE WHEEL', {
    font: 'bold 22px sans-serif',
    tag: f.gateTurns > 0 ? `CRANK ${f.gateTurns}/3` : null,
    tagBg: '#3f8f4f',
  });
  if (f.ropeTied && !f.misoHauled) pill(ctx, 60, 290, 'ROPE — TIED', { font: 'bold 20px sans-serif' });
  else if (state.inv.includes('rope')) pill(ctx, 60, 290, 'TIE ROPE →', { font: 'bold 20px sans-serif', gold: true });
  pill(ctx, 770, 300, 'FERRY BELL', { font: 'bold 22px sans-serif' });
  pill(ctx, 24, 600, '‹ YARD', { font: 'bold 22px sans-serif' });
  // Win badges
  if (state.flags.won) drawWinBadges(ctx, state);
  if (f.misoHaulChosen && !f.won) pill(ctx, 700, 96, 'MISO HAUL', { font: 'bold 22px sans-serif' });
  if (opts.burst) drawBurst(ctx, opts.burst);
}

function drawBurst(ctx, burstText) {
  // Big gold feedback burst, pinned to a dedicated upper-center notification
  // slot (y=74) — safely above the LANTERN POST pill and MISO — TALK, and
  // clear of Nia's hat peak. Never drawn mid-scene (old y=300 clipped both).
  ctx.save();
  ctx.font = 'bold 44px sans-serif';
  const w = ctx.measureText(burstText).width + 60;
  const x = (W - w) / 2;
  const y = 74;
  ctx.fillStyle = 'rgba(232,185,58,0.95)';
  rr(ctx, x, y, w, 64, 32);
  ctx.fill();
  ctx.fillStyle = C.ink;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(burstText, W / 2, y + 33);
  // Star sparkle
  ctx.fillStyle = C.goldBright;
  ctx.beginPath();
  ctx.moveTo(W / 2 + w / 2 + 26, y + 10);
  ctx.lineTo(W / 2 + w / 2 + 34, y + 26);
  ctx.lineTo(W / 2 + w / 2 + 50, y + 26);
  ctx.lineTo(W / 2 + w / 2 + 38, y + 36);
  ctx.lineTo(W / 2 + w / 2 + 42, y + 52);
  ctx.lineTo(W / 2 + w / 2 + 26, y + 42);
  ctx.lineTo(W / 2 + w / 2 + 10, y + 52);
  ctx.lineTo(W / 2 + w / 2 + 14, y + 36);
  ctx.lineTo(W / 2 + w / 2 + 2, y + 26);
  ctx.lineTo(W / 2 + w / 2 + 18, y + 26);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawWinBadges(ctx, state) {
  const stars = starsFor(state.actions);
  const route = state.flags.winRoute;
  // CLEAN SHIFT pill (gold, center-top)
  const label = `CLEAN SHIFT ${'★'.repeat(stars)}${'☆'.repeat(3 - stars)} · ${state.actions}/${THREE_STAR_MAX}`;
  ctx.font = 'bold 30px sans-serif';
  const w = ctx.measureText(label).width + 56;
  const x = (W - w) / 2;
  const y = 96;
  ctx.fillStyle = C.gold;
  ctx.strokeStyle = C.goldDeep;
  ctx.lineWidth = 3;
  rr(ctx, x, y, w, 58, 29);
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = C.ink;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, W / 2, y + 30);
  // LUCK NOTE badge — crank route only (Miso's hint; the haul route forgoes it).
  if (state.flags.luckNote) {
    ctx.fillStyle = '#1d3a44';
    ctx.strokeStyle = C.gold;
    ctx.lineWidth = 2;
    const bw = 168;
    const bx = W / 2 - bw / 2;
    const by = y + 66;
    rr(ctx, bx, by, bw, 46, 23);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = C.goldBright;
    ctx.font = 'bold 22px sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('♪ LUCK NOTE', bx + bw / 2, by + 24);
  }
  // Replay prompt — STATE-AWARE: on a 3-star win show PERFECT, never "REPLAY FOR ★★★".
  const rp = stars === 3 ? '★ ★ ★ PERFECT' : 'REPLAY FOR ★★★';
  ctx.font = 'bold 22px sans-serif';
  const rw = ctx.measureText(rp).width + 40;
  ctx.fillStyle = stars === 3 ? C.gold : '#1d3a44';
  ctx.strokeStyle = stars === 3 ? C.goldDeep : 'rgba(255,255,255,0.30)';
  ctx.lineWidth = 2;
  rr(ctx, W - rw - 24, y + 4, rw, 46, 23);
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = stars === 3 ? C.ink : C.cream;
  ctx.fillText(rp, W - rw / 2 - 24, y + 28);
  // MISO HAUL badge (haul route) — left-hand route pill.
  if (route === 'haul') {
    ctx.font = 'bold 22px sans-serif';
    const mw = ctx.measureText('MISO HAUL').width + 40;
    ctx.fillStyle = '#1d3a44';
    ctx.strokeStyle = C.cream;
    ctx.lineWidth = 2;
    rr(ctx, 24, y + 4, mw, 46, 23);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = C.cream;
    ctx.fillText('MISO HAUL', 24 + mw / 2, y + 28);
  } else if (route === 'crank') {
    // CRANK ROUTE badge — matching left-hand route pill so the crank climax
    // is not asymmetric vs the haul climax (MISO HAUL).
    ctx.font = 'bold 22px sans-serif';
    const mw = ctx.measureText('CRANK ROUTE').width + 40;
    ctx.fillStyle = '#1d3a44';
    ctx.strokeStyle = C.cream;
    ctx.lineWidth = 2;
    rr(ctx, 24, y + 4, mw, 46, 23);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = C.cream;
    ctx.fillText('CRANK ROUTE', 24 + mw / 2, y + 28);
  }
}

// --- Hotspot geometry (shared with the app for click handling) -------------
// Returns [{id, x, y, w, h}] in canvas coordinates for the current state.
export function hotspotsFor(state) {
  const hs = [];
  const f = state.flags;
  if (state.scene === 'yard') {
    if (!state.inv.includes('key')) hs.push({ id: 'takeKey', x: 800, y: 330, w: 110, h: 60 });
    if (!f.shedUnlocked && state.inv.includes('key')) hs.push({ id: 'unlockShed', x: 848, y: 250, w: 130, h: 60 });
    else if (f.shedUnlocked && !f.shedOpen) hs.push({ id: 'openShed', x: 848, y: 250, w: 130, h: 60 });
    else if (f.shedOpen) hs.push({ id: 'goShed', x: 848, y: 250, w: 130, h: 60 });
    // Lantern hotspot covers the gold action pill (when shown) + the LANTERN POST pill.
    hs.push({ id: 'lantern', x: 560, y: 130, w: 350, h: 140 });
    hs.push({ id: 'miso', x: 96, y: 300, w: 210, h: 60 });
    hs.push({ id: 'goGate', x: 900, y: 600, w: 100, h: 50 });
    if (f.misoHaulChosen && !f.misoHauled) hs.push({ id: 'signalHaul', x: 96, y: 300, w: 210, h: 60 });
  } else if (state.scene === 'shed') {
    if (!state.inv.includes('oil')) hs.push({ id: 'takeOil', x: 500, y: 330, w: 150, h: 60 });
    if (!state.inv.includes('wick')) hs.push({ id: 'takeWick', x: 260, y: 200, w: 130, h: 60 });
    if (!state.inv.includes('rope')) hs.push({ id: 'takeRope', x: 700, y: 266, w: 180, h: 60 });
    if (!state.inv.includes('crank') && !f.crankAttached) hs.push({ id: 'takeCrank', x: 690, y: 520, w: 190, h: 60 });
    hs.push({ id: 'goYard', x: 24, y: 600, w: 110, h: 50 });
  } else if (state.scene === 'gate') {
    hs.push({ id: 'gateWheel', x: 320, y: 250, w: 220, h: 60 });
    if (state.inv.includes('rope') && !f.ropeTied) hs.push({ id: 'tieRope', x: 60, y: 290, w: 150, h: 60 });
    hs.push({ id: 'bell', x: 770, y: 300, w: 150, h: 60 });
    hs.push({ id: 'goYard', x: 24, y: 600, w: 110, h: 50 });
  }
  return hs;
}

// --- Click geometry (for the app's hit-testing; mirrors the drawing code) -----
export function dialogueReplyRects(ctx, state) {
  const d = state.dialogue;
  if (!d || !d.replies || !d.replies.length) return [];
  const by = 656 + 108;
  let rx = 56;
  const rects = [];
  for (const r of d.replies) {
    ctx.font = 'bold 22px sans-serif';
    const w = ctx.measureText(r.text).width + 36;
    rects.push({ id: r.id, x: rx, y: by, w, h: 52 });
    rx += w + 14;
  }
  return rects;
}

export function topBarRects(ctx) {
  ctx.font = 'bold 22px sans-serif';
  const undoW = ctx.measureText('UNDO').width + 36;
  const resetW = ctx.measureText('RESET').width + 36;
  return [
    { id: 'undo', x: 800, y: 18, w: undoW, h: 44 },
    { id: 'reset', x: 908, y: 18, w: resetW, h: 44 },
  ];
}

// --- Main entry ---------------------------------------------------------------
export function drawGame(ctx, state, opts = {}) {
  ctx.clearRect(0, 0, W, H);
  // Page background
  ctx.fillStyle = '#08181d';
  ctx.fillRect(0, 0, W, H);
  // Scene first (its sky fill covers y<80), then the top bar on top.
  const o = { ...opts, burst: state.burst != null ? state.burst : (opts.burst || null) };
  if (state.scene === 'yard') drawYardScene(ctx, state, o);
  else if (state.scene === 'shed') drawShedScene(ctx, state, o);
  else drawGateScene(ctx, state, o);
  drawTopBar(ctx, state, o);
  drawDialogue(ctx, state);
  drawInventory(ctx, state);
}

export { W, H };
