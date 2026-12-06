// TIDE-SKIFF — the painter: every pixel of the boathouse, on canvas.
// One job: draw the game state. Pure function of (state, t); t is a
// fixed frame time the shot freezes, never wall time, so two runs of
// the same state render byte-identical pixels.
//
// The scene is one 768x480 boathouse interior at dusk. Left: a lit
// window and the oversized brass key on its hook. Centre: the big
// double door, padlocked until the key opens it, revealing the shed
// behind (workbench, rope, bucket, oar). Right: the tide-gate wheel
// and the skiff on the slipway, its hull leaking until it is bailed.
// Wren, the boatwright, stands on the floor and walks to what you
// click. When the skiff launches, the whole frame becomes dawn water.

import {
  CANVAS_W,
  CANVAS_H,
  WALL_BOTTOM,
  FLOOR_BOTTOM,
  DIALOGUE_Y,
  DIALOGUE_H,
  INVENTORY_Y,
  INVENTORY_H,
  PALETTE,
  HOTSPOTS,
  ITEMS,
} from './config.js';
import { shimmerPhase } from './random.js';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function plankWall(ctx) {
  const g = ctx.createLinearGradient(0, 0, 0, WALL_BOTTOM);
  g.addColorStop(0, PALETTE.wallTop);
  g.addColorStop(1, PALETTE.wallBottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, CANVAS_W, WALL_BOTTOM);
  // Horizontal planks, darker seams.
  ctx.strokeStyle = PALETTE.wallPlank;
  ctx.lineWidth = 2;
  for (let y = 42; y < WALL_BOTTOM; y += 42) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(CANVAS_W, y);
    ctx.stroke();
  }
  // Vertical joints, staggered.
  ctx.lineWidth = 1;
  for (let y = 0; y < WALL_BOTTOM; y += 42) {
    const off = (y / 42) % 2 === 0 ? 90 : 420;
    for (let x = off; x < CANVAS_W; x += 260) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, Math.min(y + 42, WALL_BOTTOM));
      ctx.stroke();
    }
  }
}

function plankFloor(ctx) {
  const g = ctx.createLinearGradient(0, WALL_BOTTOM, 0, FLOOR_BOTTOM);
  g.addColorStop(0, PALETTE.floorTop);
  g.addColorStop(1, PALETTE.floorBottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, WALL_BOTTOM, CANVAS_W, FLOOR_BOTTOM - WALL_BOTTOM);
  ctx.strokeStyle = PALETTE.floorPlank;
  ctx.lineWidth = 2;
  for (let x = 48; x < CANVAS_W; x += 96) {
    ctx.beginPath();
    ctx.moveTo(x, WALL_BOTTOM);
    ctx.lineTo(x - 18, FLOOR_BOTTOM);
    ctx.stroke();
  }
  // The slipway groove the skiff slides down, centre-right.
  ctx.strokeStyle = '#2c1c0e';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(600, WALL_BOTTOM);
  ctx.lineTo(640, FLOOR_BOTTOM);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(700, WALL_BOTTOM);
  ctx.lineTo(720, FLOOR_BOTTOM);
  ctx.stroke();
}

function drawWindow(ctx, t) {
  const [x, y, w, h] = HOTSPOTS.window;
  // Warm dusk light spilling from the river window.
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, PALETTE.windowGlow);
  g.addColorStop(1, PALETTE.windowDeep);
  ctx.fillStyle = '#0a141f';
  ctx.fillRect(x - 6, y - 6, w + 12, h + 12);
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
  // Mullions: one vertical, two horizontal.
  ctx.fillStyle = '#0a141f';
  ctx.fillRect(x + w / 2 - 4, y, 8, h);
  ctx.fillRect(x, y + h / 3 - 3, w, 6);
  ctx.fillRect(x, y + (2 * h) / 3 - 3, w, 6);
  // A slow, fixed-phase shimmer on the glass (deterministic in t).
  const a = 0.10 + 0.06 * Math.sin(t * 0.8 + shimmerPhase(7, 1));
  ctx.fillStyle = `rgba(255, 233, 168, ${a.toFixed(3)})`;
  ctx.fillRect(x + 8, y + 8, w - 16, h / 3 - 8);
}

function drawKey(ctx, state, t) {
  if (state.keyConsumed || state.inventory.includes('key')) return;
  const [x, y, w, h] = HOTSPOTS.key;
  // A large hook on the wall.
  ctx.strokeStyle = '#0a141f';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(x + w / 2, y + 6, 12, Math.PI * 0.9, Math.PI * 2.1);
  ctx.stroke();
  // The oversized brass key: ~110px tall at 768 wide, so ~37px at 256.
  // Bow (ring) at the top, shaft, and two teeth at the bottom.
  const cx = x + w / 2;
  ctx.fillStyle = PALETTE.brass;
  ctx.strokeStyle = '#7a5a1a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, y + 26, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, y + 26, 7, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.wallBottom;
  ctx.fill();
  ctx.fillStyle = PALETTE.brass;
  ctx.fillRect(cx - 5, y + 38, 10, 52);
  ctx.fillRect(cx - 5, y + 82, 22, 8);
  // The lower tooth touches the shaft's foot (y + 90): a gap here
  // read as a detached gold rectangle floating under the key's tip.
  ctx.fillRect(cx - 5, y + 90, 15, 8);
  // Brass highlight down the shaft.
  ctx.fillStyle = PALETTE.brassBright;
  ctx.fillRect(cx - 3, y + 40, 3, 48);
  // The glint star: four points, bright, pulsing on a fixed phase.
  const gx = x + w - 2;
  const gy = y + 4;
  const pulse = 0.75 + 0.25 * Math.sin(t * 1.6 + shimmerPhase(11, 2));
  ctx.save();
  ctx.translate(gx, gy);
  ctx.scale(pulse, pulse);
  ctx.fillStyle = '#fff6cf';
  ctx.beginPath();
  ctx.moveTo(0, -11);
  ctx.lineTo(2.5, -2.5);
  ctx.lineTo(11, 0);
  ctx.lineTo(2.5, 2.5);
  ctx.lineTo(0, 11);
  ctx.lineTo(-2.5, 2.5);
  ctx.lineTo(-11, 0);
  ctx.lineTo(-2.5, -2.5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawDoor(ctx, state) {
  const [x, y, w, h] = HOTSPOTS.door;
  if (state.doorOpen) {
    // Open: the panels stand aside and the shed shows through.
    ctx.fillStyle = '#05090f';
    ctx.fillRect(x, y, w, h);
    drawShed(ctx, state);
    // The open panels, swung to the frame edges.
    ctx.fillStyle = PALETTE.doorWoodDark;
    ctx.fillRect(x - 4, y, 26, h);
    ctx.fillRect(x + w - 22, y, 26, h);
    ctx.strokeStyle = PALETTE.doorWoodLight;
    ctx.lineWidth = 2;
    ctx.strokeRect(x - 4, y, 26, h);
    ctx.strokeRect(x + w - 22, y, 26, h);
    return;
  }
  // Closed: two wide panels, iron bands, and the big padlock.
  const g = ctx.createLinearGradient(x, y, x + w, y);
  g.addColorStop(0, PALETTE.doorWood);
  g.addColorStop(0.5, PALETTE.doorWoodLight);
  g.addColorStop(1, PALETTE.doorWood);
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = PALETTE.doorWoodDark;
  ctx.lineWidth = 3;
  ctx.strokeRect(x, y, w, h);
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y);
  ctx.lineTo(x + w / 2, y + h);
  ctx.stroke();
  for (const by of [y + 46, y + h - 52]) {
    ctx.fillStyle = '#232a33';
    ctx.fillRect(x + 8, by, w - 16, 12);
  }
  // The padlock: a big brass silhouette on the door's centre seam.
  const px = x + w / 2 - 24;
  const py = y + 135;
  ctx.fillStyle = PALETTE.brass;
  ctx.strokeStyle = '#7a5a1a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x + w / 2, py + 6, 20, Math.PI, 0);
  ctx.stroke();
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(x + w / 2, py + 6, 20, Math.PI, 0);
  ctx.stroke();
  rr(ctx, px, py + 14, 48, 40, 6);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#2c1c0e';
  ctx.beginPath();
  ctx.arc(x + w / 2, py + 30, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(x + w / 2 - 3, py + 30, 6, 12);
}

function drawShed(ctx, state) {
  // The shed interior, seen through the open door: workbench, rope,
  // bucket, oar. Only drawn when the door is open. Warm brown, not
  // the wall's cold blue: the open doorway must read as a distinct
  // focal at thumbnail scale instead of matching the wall value.
  const [dx, dy, dw] = HOTSPOTS.door;
  ctx.fillStyle = '#3a2f1e';
  ctx.fillRect(dx + 22, dy, dw - 44, 290);
  // Workbench.
  const [bx, by, bw, bh] = HOTSPOTS.workbench;
  ctx.fillStyle = '#5a3d24';
  ctx.fillRect(bx, by, bw, 14);
  ctx.fillStyle = '#3a2716';
  ctx.fillRect(bx + 6, by + 14, 10, bh - 14);
  ctx.fillRect(bx + bw - 16, by + 14, 10, bh - 14);
  ctx.fillStyle = PALETTE.brassLight;
  ctx.fillRect(bx + 18, by - 12, 26, 12);
  ctx.fillRect(bx + 62, by - 8, 18, 8);
  // Rope peg and coil. Drawn only while the rope is still here:
  // once it is carried, or spent hauling the gate, it is gone.
  const [rx, ry] = HOTSPOTS.rope;
  if (!state.inventory.includes('rope') && !state.gateOpen) {
    ctx.strokeStyle = '#0a141f';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(rx + 30, ry - 8);
    ctx.lineTo(rx + 30, ry + 4);
    ctx.stroke();
    ctx.strokeStyle = '#c9a35a';
    ctx.lineWidth = 7;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(rx + 30, ry + 18 + i * 11, 20 - i * 3, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.strokeStyle = '#8a6d33';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(rx + 30, ry + 29, 14, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Bucket under the bench. Drawn only while the bucket is still
  // here: once it is carried, or spent bailing the hull, it is gone.
  const [kx, ky, kw, kh] = HOTSPOTS.bucket;
  if (!state.inventory.includes('bucket') && !state.hullBailed) {
    ctx.fillStyle = '#7a5a3a';
    ctx.beginPath();
    ctx.moveTo(kx + 4, ky);
    ctx.lineTo(kx + kw - 4, ky);
    ctx.lineTo(kx + kw - 10, ky + kh);
    ctx.lineTo(kx + 10, ky + kh);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#3a2716';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#4a3220';
    ctx.fillRect(kx + 4, ky, kw - 8, 7);
  }
  // Oar, diagonal across the shed's back wall.
  const [ox, oy, ow, oh] = HOTSPOTS.oar;
  if (!state.inventory.includes('oar') && !state.oarShipped) {
    ctx.save();
    ctx.translate(ox + ow / 2, oy + oh / 2);
    ctx.rotate(0.62);
    ctx.fillStyle = '#8a6238';
    rr(ctx, -7, -95, 14, 150, 6);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-13, 55);
    ctx.lineTo(13, 55);
    ctx.lineTo(9, 95);
    ctx.lineTo(-9, 95);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function drawTideGate(ctx, state) {
  const [x, y, w, h] = HOTSPOTS.tidegate;
  // The sluice channel runs down the right wall into the water.
  ctx.fillStyle = '#0d1b2a';
  ctx.fillRect(x + w / 2 - 16, y + h - 10, 32, 130);
  ctx.strokeStyle = PALETTE.doorWoodLight;
  ctx.lineWidth = 3;
  ctx.strokeRect(x + w / 2 - 16, y + h - 10, 32, 130);
  // The wheel: brass ring, spokes, hub. It turns when the gate opens.
  const cx = x + w / 2;
  const cy = y + h / 2;
  ctx.save();
  ctx.translate(cx, cy);
  if (state.gateOpen) ctx.rotate(0.9);
  ctx.strokeStyle = PALETTE.brass;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(0, 0, 34, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 5;
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * 34, Math.sin(a) * 34);
    ctx.stroke();
  }
  ctx.fillStyle = PALETTE.brassLight;
  ctx.beginPath();
  ctx.arc(0, 0, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // A green lamp above the wheel when the gate is open.
  ctx.fillStyle = state.gateOpen ? '#7dd87d' : '#3a4a3a';
  ctx.beginPath();
  ctx.arc(cx, y - 12, 6, 0, Math.PI * 2);
  ctx.fill();
}

function drawSkiff(ctx, state, t) {
  const [x, y, w, h] = HOTSPOTS.skiff;
  // Water at the slipway, dark teal with a light path.
  ctx.fillStyle = PALETTE.waterDark;
  ctx.fillRect(x - 14, y + h - 46, w + 28, 46);
  ctx.strokeStyle = 'rgba(191, 232, 255, 0.35)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    const wy = y + h - 34 + i * 12;
    const ph = shimmerPhase(31, i);
    const off = 8 * Math.sin(t * 0.7 + ph);
    ctx.beginPath();
    ctx.moveTo(x + 10 + off, wy);
    ctx.lineTo(x + w - 30 + off, wy);
    ctx.stroke();
  }
  // The hull: a long boat silhouette on the slipway.
  ctx.fillStyle = PALETTE.skiffHull;
  ctx.beginPath();
  ctx.moveTo(x, y + 62);
  ctx.lineTo(x + w, y + 62);
  ctx.lineTo(x + w - 18, y + h - 18);
  ctx.lineTo(x + 18, y + h - 18);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.skiffTrim;
  ctx.fillRect(x, y + 62, w, 7);
  // Benches inside the hull.
  ctx.fillStyle = '#5a3d24';
  ctx.fillRect(x + 30, y + 72, w - 60, 8);
  ctx.fillRect(x + 44, y + 88, w - 88, 8);
  // The leak: one bright diagonal jet until the hull is bailed.
  // Clipped to the hull interior so the streaks read as water inside
  // the boat, not glare lines crossing the bottom plank.
  if (!state.hullBailed) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x, y + 62);
    ctx.lineTo(x + w, y + 62);
    ctx.lineTo(x + w - 18, y + h - 18);
    ctx.lineTo(x + 18, y + h - 18);
    ctx.closePath();
    ctx.clip();
    ctx.strokeStyle = PALETTE.waterJet;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x + 52, y + 78);
    ctx.lineTo(x + 96, y + h - 8);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(191, 232, 255, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 62, y + 78);
    ctx.lineTo(x + 104, y + h - 10);
    ctx.stroke();
    ctx.restore();
  }
  // The oar, shipped aboard once it is taken to the skiff.
  if (state.oarShipped) {
    ctx.save();
    ctx.translate(x + w - 34, y + 30);
    ctx.rotate(0.5);
    ctx.fillStyle = '#8a6238';
    rr(ctx, -5, -52, 10, 84, 5);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-9, 32);
    ctx.lineTo(9, 32);
    ctx.lineTo(6, 56);
    ctx.lineTo(-6, 56);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function drawWren(ctx, state, t) {
  // Wren, the boatwright: a standing figure who reads by silhouette —
  // dark coat, warm rim light, wide-brim hat. She walks to a clicked
  // hotspot, then the action fires.
  const x = state.wrenX;
  const feetY = 400;
  const bob = state.walking ? Math.sin(t * 9) * 2 : 0;
  const topY = 252 + bob;
  ctx.save();
  ctx.translate(x, 0);
  // Rim light on the side facing the window: a short strip hugging
  // the coat's left edge, so it reads as light on the coat, not a
  // free-floating yellow pole behind her.
  ctx.fillStyle = PALETTE.wrenRim;
  ctx.fillRect(-30, topY + 34, 4, 76);
  // Coat: a long dark silhouette.
  ctx.fillStyle = PALETTE.wrenCoat;
  ctx.beginPath();
  ctx.moveTo(-30, topY + 30);
  ctx.lineTo(30, topY + 30);
  ctx.lineTo(38, feetY);
  ctx.lineTo(-38, feetY);
  ctx.closePath();
  ctx.fill();
  // Shoulders and arms.
  ctx.beginPath();
  ctx.arc(0, topY + 34, 26, 0, Math.PI * 2);
  ctx.fill();
  // Head and wide-brim hat.
  ctx.fillStyle = '#d9b48a';
  ctx.beginPath();
  ctx.arc(0, topY + 12, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.wrenCoat;
  ctx.beginPath();
  ctx.ellipse(0, topY + 2, 30, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(-13, topY - 12, 26, 14);
  // The scarf: one warm slash across the silhouette.
  ctx.fillStyle = PALETTE.wrenScarf;
  ctx.beginPath();
  ctx.moveTo(-14, topY + 40);
  ctx.lineTo(16, topY + 46);
  ctx.lineTo(12, topY + 56);
  ctx.lineTo(-18, topY + 50);
  ctx.closePath();
  ctx.fill();
  // Boots.
  ctx.fillStyle = '#0d141c';
  ctx.fillRect(-30, feetY - 8, 24, 8);
  ctx.fillRect(6, feetY - 8, 24, 8);
  ctx.restore();
}

function drawMarkers(ctx, state) {
  // Every active hotspot carries one small brass marker, so the
  // hotspots look usable without hovering: a ring with a dot.
  for (const id of ['window', 'key', 'door', 'tidegate', 'skiff', 'wren']) {
    if (id === 'key' && (state.keyConsumed || state.inventory.includes('key'))) continue;
    if (id === 'door' && state.doorOpen) continue;
    const [x, y, w, h] = HOTSPOTS[id];
    let mx = x + w - 12;
    let my = y + 12;
    // Key: the top-right corner collides with the glint star and the
    // bow's edge at 256x160 (one white cluster). Bottom-left is clear
    // wall, left of the shaft foot and clear of the teeth.
    if (id === 'key') { mx = x + 12; my = y + h - 12; }
    // Skiff: the default top-right corner (748, 282) floats ~50px
    // above the gunwale on blank wall. Anchor it on the hull's
    // stern, inside the hull polygon, clear of the leak jet
    // (x 617-661) and the benches.
    if (id === 'skiff') { mx = x + w - 20; my = y + 75; }
    // Wren: the rect is her START position, but she walks — in mid
    // and bail she stands at the skiff, so a marker pinned to the
    // static rect is orphaned on blank wall beneath the window.
    // Anchor it on her chest, which follows state.wrenX in every
    // state: below the scarf (ends y 308), on the plain coat, clear
    // of the hat and the oar blade.
    if (id === 'wren') { mx = state.wrenX; my = 320; }
    ctx.strokeStyle = PALETTE.brassBright;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(mx, my, 7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = PALETTE.brassBright;
    ctx.beginPath();
    ctx.arc(mx, my, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  if (state.doorOpen) {
    for (const id of ['rope', 'bucket', 'oar', 'workbench']) {
      // No marker for an item that is carried or already spent.
      if (id === 'rope' && (state.inventory.includes('rope') || state.gateOpen)) continue;
      if (id === 'bucket' && (state.inventory.includes('bucket') || state.hullBailed)) continue;
      if (id === 'oar' && (state.inventory.includes('oar') || state.oarShipped)) continue;
      const [x, y, w, h] = HOTSPOTS[id];
      const mx = x + w - 10;
      const my = y + 10;
      ctx.strokeStyle = PALETTE.brassBright;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(mx, my, 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = PALETTE.brassBright;
      ctx.beginPath();
      ctx.arc(mx, my, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawDialogue(ctx, state) {
  ctx.fillStyle = PALETTE.uiBar;
  ctx.fillRect(0, DIALOGUE_Y, CANVAS_W, DIALOGUE_H);
  ctx.strokeStyle = PALETTE.uiEdge;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, DIALOGUE_Y);
  ctx.lineTo(CANVAS_W, DIALOGUE_Y);
  ctx.stroke();
  ctx.fillStyle = PALETTE.ink;
  ctx.font = 'italic 17px Georgia, "Times New Roman", serif';
  ctx.textBaseline = 'middle';
  ctx.fillText(state.dialogue, 18, DIALOGUE_Y + DIALOGUE_H / 2 + 1, CANVAS_W - 36);
}

function drawItemIcon(ctx, item, x, y, s) {
  ctx.save();
  ctx.translate(x, y);
  if (item === 'key') {
    ctx.strokeStyle = PALETTE.brassLight;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, -8, 7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -1);
    ctx.lineTo(0, 12);
    ctx.moveTo(0, 8);
    ctx.lineTo(7, 8);
    ctx.stroke();
  } else if (item === 'rope') {
    ctx.strokeStyle = '#c9a35a';
    ctx.lineWidth = 4;
    for (let i = 0; i < 2; i++) {
      ctx.beginPath();
      ctx.arc(0, 0, 11 - i * 4, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (item === 'bucket') {
    ctx.fillStyle = '#7a5a3a';
    ctx.beginPath();
    ctx.moveTo(-11, -9);
    ctx.lineTo(11, -9);
    ctx.lineTo(7, 11);
    ctx.lineTo(-7, 11);
    ctx.closePath();
    ctx.fill();
  } else if (item === 'oar') {
    ctx.rotate(0.6);
    ctx.fillStyle = '#8a6238';
    rr(ctx, -3, -14, 6, 22, 3);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-5, 8);
    ctx.lineTo(5, 8);
    ctx.lineTo(3, 15);
    ctx.lineTo(-3, 15);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawInventory(ctx, state) {
  ctx.fillStyle = '#14100a';
  ctx.fillRect(0, INVENTORY_Y, CANVAS_W, INVENTORY_H);
  ctx.strokeStyle = PALETTE.uiEdge;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, INVENTORY_Y);
  ctx.lineTo(CANVAS_W, INVENTORY_Y);
  ctx.stroke();
  ctx.fillStyle = PALETTE.inkDim;
  ctx.font = '11px Verdana, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText('PACK', 16, INVENTORY_Y + INVENTORY_H / 2);
  ITEMS.forEach((item, i) => {
    const sx = 78 + i * 96;
    const sy = INVENTORY_Y + 4;
    ctx.strokeStyle = '#5a4a2a';
    ctx.lineWidth = 1;
    ctx.strokeRect(sx, sy, 88, INVENTORY_H - 8);
    if (state.inventory.includes(item)) {
      ctx.fillStyle = 'rgba(217, 164, 65, 0.16)';
      ctx.fillRect(sx, sy, 88, INVENTORY_H - 8);
      drawItemIcon(ctx, item, sx + 20, sy + (INVENTORY_H - 8) / 2, 1);
      // The label is the item's short id (key, rope, bucket, oar):
      // the full label ("coiled rope") is wider than a slot and
      // spilled into the next slot. The short id fits the 88 px slot.
      ctx.fillStyle = PALETTE.ink;
      ctx.font = '11px Verdana, sans-serif';
      ctx.fillText(item, sx + 36, sy + (INVENTORY_H - 8) / 2);
    }
  });
}

function drawLaunch(ctx, state, t) {
  // G:launch — the skiff afloat on open water at dawn. It must differ
  // from the boathouse skiff frame at thumbnail scale: warm dawn sky
  // and open water instead of a dark interior.
  const g = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
  g.addColorStop(0, PALETTE.dawnTop);
  g.addColorStop(0.55, PALETTE.dawnMid);
  g.addColorStop(0.56, PALETTE.dawnWater);
  g.addColorStop(1, '#16303c');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  // Low sun, big and warm, over the water.
  const sg = ctx.createRadialGradient(384, 210, 8, 384, 210, 150);
  sg.addColorStop(0, 'rgba(255, 240, 200, 0.95)');
  sg.addColorStop(0.35, 'rgba(247, 200, 115, 0.55)');
  sg.addColorStop(1, 'rgba(247, 200, 115, 0)');
  ctx.fillStyle = sg;
  ctx.fillRect(180, 40, 410, 340);
  ctx.fillStyle = '#fff3cf';
  ctx.beginPath();
  ctx.arc(384, 210, 34, 0, Math.PI * 2);
  ctx.fill();
  // The light path on the water.
  ctx.fillStyle = 'rgba(255, 233, 168, 0.35)';
  for (let i = 0; i < 5; i++) {
    const wy = 300 + i * 26;
    const wob = 6 * Math.sin(t * 0.6 + shimmerPhase(53, i));
    ctx.fillRect(340 + wob - i * 8, wy, 90 + i * 16, 5);
  }
  // Distant shore, dark against the dawn.
  ctx.fillStyle = '#1d2f3a';
  ctx.beginPath();
  ctx.moveTo(0, 268);
  ctx.lineTo(150, 252);
  ctx.lineTo(300, 266);
  ctx.lineTo(470, 250);
  ctx.lineTo(620, 264);
  ctx.lineTo(768, 254);
  ctx.lineTo(768, 300);
  ctx.lineTo(0, 300);
  ctx.closePath();
  ctx.fill();
  // The skiff, afloat, with Wren standing in it and the oar shipped.
  ctx.fillStyle = PALETTE.skiffHull;
  ctx.beginPath();
  ctx.moveTo(264, 330);
  ctx.lineTo(504, 330);
  ctx.lineTo(478, 372);
  ctx.lineTo(290, 372);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.skiffTrim;
  ctx.fillRect(264, 330, 240, 6);
  ctx.save();
  ctx.translate(392, 300);
  ctx.rotate(0.45);
  ctx.fillStyle = '#8a6238';
  rr(ctx, -5, -58, 10, 92, 5);
  ctx.fill();
  ctx.restore();
  // Wren aboard, small against the dawn.
  ctx.fillStyle = PALETTE.wrenCoat;
  ctx.beginPath();
  ctx.moveTo(348, 296);
  ctx.lineTo(372, 296);
  ctx.lineTo(376, 330);
  ctx.lineTo(344, 330);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#d9b48a';
  ctx.beginPath();
  ctx.arc(360, 288, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.wrenCoat;
  ctx.beginPath();
  ctx.ellipse(360, 283, 17, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  drawDialogue(ctx, state);
  drawInventory(ctx, state);
}

// The one render entry point. Launched state replaces the whole scene.
export function render(ctx, state, t) {
  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
  if (state.launched) {
    drawLaunch(ctx, state, t);
    return;
  }
  plankWall(ctx);
  plankFloor(ctx);
  drawWindow(ctx, t);
  drawKey(ctx, state, t);
  drawDoor(ctx, state);
  drawTideGate(ctx, state);
  drawSkiff(ctx, state, t);
  drawWren(ctx, state, t);
  drawMarkers(ctx, state);
  drawDialogue(ctx, state);
  drawInventory(ctx, state);
}
