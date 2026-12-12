// Drawing the sunken maze: bevelled stone walls with moss and torchlight, flooded
// and spiked floor, the lantern keeper, shadow wardens, and a portal whose beacon
// keeps the way out findable through the fog. Pure canvas, no image files.
import { MAZE_BOX, PLAYER } from './config.js';
import { tileHash } from './random.js';
import { isOpen } from './maze.js';

export function mazeGeometry(run) {
  const tile = Math.floor(Math.min(MAZE_BOX.w / run.cols, MAZE_BOX.h / run.rows));
  const w = tile * run.cols, h = tile * run.rows;
  return { tile, x: MAZE_BOX.x + (MAZE_BOX.w - w) / 2, y: MAZE_BOX.y + (MAZE_BOX.h - h) / 2, w, h };
}

export function tileAtPixel(run, px, py) {
  const g = mazeGeometry(run);
  const tx = Math.floor((px - g.x) / g.tile), ty = Math.floor((py - g.y) / g.tile);
  if (tx < 0 || ty < 0 || tx >= run.cols || ty >= run.rows) return null;
  return [tx, ty];
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
export { roundRect };

function drawFloorTile(ctx, run, g, x, y, now) {
  const px = g.x + x * g.tile, py = g.y + y * g.tile, t = g.tile;
  const spec = run.spec;
  ctx.fillStyle = (x + y) % 2 ? spec.floor : spec.floorAlt;
  ctx.fillRect(px, py, t, t);
  ctx.strokeStyle = 'rgba(90,64,32,0.25)';
  ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, t - 1, t - 1);
  const h1 = tileHash(x, y, 3), h2 = tileHash(x, y, 7);
  if (h1 > 0.62) { // a crack wandering across the flagstone
    ctx.strokeStyle = 'rgba(80,58,30,0.45)';
    ctx.beginPath();
    ctx.moveTo(px + t * h2, py + 3);
    ctx.lineTo(px + t * (0.3 + h1 * 0.4), py + t * 0.5);
    ctx.lineTo(px + t * (1 - h2 * 0.7), py + t - 3);
    ctx.stroke();
  }
  if (h2 > 0.78) { // pebbles
    ctx.fillStyle = 'rgba(110,88,54,0.5)';
    ctx.beginPath(); ctx.ellipse(px + t * 0.3, py + t * 0.72, t * 0.09, t * 0.055, 0.4, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.ellipse(px + t * 0.42, py + t * 0.78, t * 0.06, t * 0.04, -0.3, 0, 6.29); ctx.fill();
  }
  if (run.waterSet.has(x + ',' + y)) {
    ctx.fillStyle = spec.waterCol;
    ctx.globalAlpha = 0.78;
    roundRect(ctx, px + 2, py + 2, t - 4, t - 4, 7); ctx.fill();
    ctx.globalAlpha = 0.55;
    ctx.strokeStyle = '#cfeeff'; ctx.lineWidth = 1.6;
    for (let i = 0; i < 2; i++) {
      const wy = py + t * (0.34 + i * 0.3) + Math.sin(now * 2.4 + x * 1.7 + y + i * 2) * 1.6;
      ctx.beginPath();
      ctx.moveTo(px + t * 0.18, wy);
      ctx.quadraticCurveTo(px + t * 0.5, wy - 3.4, px + t * 0.82, wy);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
}

function drawTrap(ctx, g, x, y, now) {
  const px = g.x + x * g.tile, py = g.y + y * g.tile, t = g.tile;
  const phase = (now % 2.4) / 2.4;
  const up = phase > 0.55 ? Math.min(1, (phase - 0.55) / 0.1) : phase > 0.45 ? (phase - 0.45) * 3 : 0;
  ctx.fillStyle = '#5a4632';
  roundRect(ctx, px + 3, py + 3, t - 6, t - 6, 5); ctx.fill();
  ctx.fillStyle = phase > 0.45 && phase <= 0.55 ? '#ffb347' : '#8a6a44';
  for (const fx of [0.26, 0.5, 0.74]) for (const fy of [0.3, 0.62]) {
    ctx.beginPath(); ctx.arc(px + t * fx, py + t * fy, 2.2, 0, 6.29); ctx.fill();
  }
  if (up > 0) {
    ctx.fillStyle = '#d9dee6';
    ctx.strokeStyle = '#7c8798'; ctx.lineWidth = 1;
    for (const fx of [0.26, 0.5, 0.74]) for (const fy of [0.3, 0.62]) {
      const bx = px + t * fx, by = py + t * fy + t * 0.16;
      const hgt = t * 0.34 * up;
      ctx.beginPath();
      ctx.moveTo(bx - t * 0.07, by); ctx.lineTo(bx, by - hgt); ctx.lineTo(bx + t * 0.07, by);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }
  }
}

function drawWallTile(ctx, run, g, x, y, now) {
  const px = g.x + x * g.tile, py = g.y + y * g.tile, t = g.tile;
  const spec = run.spec;
  const belowOpen = isOpen(run.walls, x, y + 1);
  ctx.fillStyle = spec.wallDark;
  ctx.fillRect(px, py, t, t);
  // Top face, lit like a stone slab seen from a little above.
  const inset = Math.max(2, t * 0.09);
  const lift = belowOpen ? t * 0.2 : t * 0.08;
  ctx.fillStyle = spec.wallTop;
  roundRect(ctx, px + inset, py + inset, t - inset * 2, t - inset * 2 - lift, 4); ctx.fill();
  ctx.fillStyle = spec.wall;
  roundRect(ctx, px + inset, py + t - inset - lift, t - inset * 2, lift, 3); ctx.fill();
  ctx.strokeStyle = 'rgba(8,24,28,0.55)'; ctx.lineWidth = 1.4;
  roundRect(ctx, px + inset, py + inset, t - inset * 2, t - inset * 2, 4); ctx.stroke();
  const h1 = tileHash(x, y, 11), h2 = tileHash(x, y, 13);
  if (h1 > 0.45) { // moss creeping over the slab
    ctx.fillStyle = 'rgba(84,160,84,0.55)';
    ctx.beginPath();
    ctx.ellipse(px + t * (0.25 + h2 * 0.5), py + t * (0.24 + h1 * 0.3), t * (0.13 + h2 * 0.1), t * 0.08, h1 * 3, 0, 6.29);
    ctx.fill();
  }
  if (h2 > 0.8) { // a carved rune that catches the light
    ctx.strokeStyle = 'rgba(255,233,163,0.75)'; ctx.lineWidth = 1.6;
    const cx = px + t / 2, cy = py + t * 0.38, s = t * 0.13;
    ctx.beginPath();
    ctx.moveTo(cx, cy - s); ctx.lineTo(cx + s * 0.7, cy); ctx.lineTo(cx, cy + s); ctx.lineTo(cx - s * 0.7, cy);
    ctx.closePath(); ctx.stroke();
  }
  // Torches on some walls that face a corridor.
  if (belowOpen && tileHash(x, y, 19) > 0.86) {
    const fx = px + t / 2, fy = py + t * 0.82;
    const flick = Math.sin(now * 11 + x * 3.1 + y) * 1.6;
    const glow = ctx.createRadialGradient(fx, fy - 6, 1, fx, fy - 6, t * 1.15);
    glow.addColorStop(0, 'rgba(255,180,80,0.5)');
    glow.addColorStop(1, 'rgba(255,180,80,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(fx - t * 1.2, fy - t * 1.2, t * 2.4, t * 2.4);
    ctx.fillStyle = '#6b4423';
    ctx.fillRect(fx - 1.8, fy - 2, 3.6, 8);
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.ellipse(fx + flick * 0.4, fy - 8, 4.4, 7.5 + flick, flick * 0.04, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#ffe9a3';
    ctx.beginPath(); ctx.ellipse(fx, fy - 6, 2.1, 3.8, 0, 0, 6.29); ctx.fill();
  }
}

function drawKey(ctx, cx, cy, s, now) {
  const bob = Math.sin(now * 3 + cx) * 2;
  ctx.save();
  ctx.translate(cx, cy + bob);
  ctx.rotate(-0.6);
  ctx.shadowColor = '#ffd34d'; ctx.shadowBlur = 12;
  ctx.strokeStyle = '#ffd34d'; ctx.lineWidth = s * 0.16; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(-s * 0.34, 0, s * 0.3, 0, 6.29); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-s * 0.08, 0); ctx.lineTo(s * 0.62, 0); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(s * 0.42, 0); ctx.lineTo(s * 0.42, s * 0.3); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(s * 0.62, 0); ctx.lineTo(s * 0.62, s * 0.38); ctx.stroke();
  ctx.restore();
}

function drawGem(ctx, cx, cy, s, now) {
  const bob = Math.sin(now * 2.6 + cx * 0.7 + cy) * 2.2;
  ctx.save();
  ctx.translate(cx, cy + bob);
  ctx.shadowColor = '#7ef0d4'; ctx.shadowBlur = 11;
  ctx.fillStyle = '#2fd8b8';
  ctx.beginPath();
  ctx.moveTo(0, -s * 0.55); ctx.lineTo(s * 0.42, -s * 0.1); ctx.lineTo(0, s * 0.58); ctx.lineTo(-s * 0.42, -s * 0.1);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#b8fff0';
  ctx.beginPath();
  ctx.moveTo(0, -s * 0.55); ctx.lineTo(s * 0.42, -s * 0.1); ctx.lineTo(-s * 0.42, -s * 0.1);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawPickup(ctx, kind, cx, cy, s, now) {
  const bob = Math.sin(now * 2.8 + cx) * 1.8;
  ctx.save();
  ctx.translate(cx, cy + bob);
  if (kind === 'oil') {
    ctx.shadowColor = '#ffb347'; ctx.shadowBlur = 10;
    ctx.fillStyle = '#c47a2e';
    roundRect(ctx, -s * 0.26, -s * 0.34, s * 0.52, s * 0.72, 5); ctx.fill();
    ctx.fillStyle = '#ffe9a3'; ctx.fillRect(-s * 0.1, -s * 0.52, s * 0.2, s * 0.2);
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath(); ctx.ellipse(0, 0, s * 0.13, s * 0.2, 0, 0, 6.29); ctx.fill();
  } else if (kind === 'flare') {
    ctx.shadowColor = '#ff8a5e'; ctx.shadowBlur = 10;
    ctx.rotate(0.5);
    ctx.fillStyle = '#d84a35'; ctx.fillRect(-s * 0.14, -s * 0.5, s * 0.28, s);
    ctx.fillStyle = '#ffd34d'; ctx.fillRect(-s * 0.14, -s * 0.5, s * 0.28, s * 0.24);
  } else if (kind === 'chalk') {
    ctx.shadowColor = '#ffffff'; ctx.shadowBlur = 7;
    ctx.rotate(-0.7);
    ctx.fillStyle = '#f4f6f8'; roundRect(ctx, -s * 0.13, -s * 0.48, s * 0.26, s * 0.96, 4); ctx.fill();
    ctx.fillStyle = '#c9d4de'; ctx.fillRect(-s * 0.13, s * 0.2, s * 0.26, s * 0.12);
  } else { // heart
    ctx.shadowColor = '#ff6b8a'; ctx.shadowBlur = 11;
    ctx.fillStyle = '#f24a6e';
    ctx.beginPath();
    ctx.moveTo(0, s * 0.5);
    ctx.bezierCurveTo(-s * 0.75, -s * 0.05, -s * 0.4, -s * 0.62, 0, -s * 0.28);
    ctx.bezierCurveTo(s * 0.4, -s * 0.62, s * 0.75, -s * 0.05, 0, s * 0.5);
    ctx.fill();
  }
  ctx.restore();
}

function drawPortal(ctx, run, g, now) {
  const [ex, ey] = run.exit;
  const cx = g.x + (ex + 0.5) * g.tile, cy = g.y + (ey + 0.5) * g.tile, t = g.tile;
  const unlocked = run.keysHeld >= run.keysNeeded;
  // Beacon: a column of light so the way out is always worth finding.
  const beam = ctx.createLinearGradient(0, g.y - 30, 0, cy);
  beam.addColorStop(0, 'rgba(140,230,255,0)');
  beam.addColorStop(1, unlocked ? 'rgba(140,230,255,0.5)' : 'rgba(140,190,255,0.28)');
  ctx.fillStyle = beam;
  const bw = t * (0.34 + Math.sin(now * 2.2) * 0.05);
  ctx.fillRect(cx - bw / 2, g.y - 30, bw, cy - g.y + 30);
  // Stone arch with a swirling doorway.
  ctx.save();
  ctx.shadowColor = unlocked ? '#7ee6ff' : '#5a7fa8';
  ctx.shadowBlur = unlocked ? 26 : 12;
  ctx.fillStyle = '#20384e';
  roundRect(ctx, cx - t * 0.46, cy - t * 0.62, t * 0.92, t * 1.24, t * 0.4); ctx.fill();
  const swirl = ctx.createRadialGradient(cx, cy, 2, cx, cy, t * 0.5);
  swirl.addColorStop(0, unlocked ? '#eaffff' : '#9fc4e0');
  swirl.addColorStop(0.55, unlocked ? '#3fc8e8' : '#4a7296');
  swirl.addColorStop(1, '#12304e');
  ctx.fillStyle = swirl;
  roundRect(ctx, cx - t * 0.34, cy - t * 0.5, t * 0.68, t * 1.0, t * 0.3); ctx.fill();
  ctx.strokeStyle = 'rgba(234,255,255,0.8)'; ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(cx, cy, t * (0.13 + i * 0.11), now * (1.6 + i * 0.5) + i * 2.1, now * (1.6 + i * 0.5) + i * 2.1 + 3.6);
    ctx.stroke();
  }
  ctx.restore();
  if (!unlocked) { // chains and the keyholes still waiting
    ctx.strokeStyle = '#2c2c34'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(cx - t * 0.42, cy - t * 0.34); ctx.lineTo(cx + t * 0.42, cy + t * 0.3); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + t * 0.42, cy - t * 0.34); ctx.lineTo(cx - t * 0.42, cy + t * 0.3); ctx.stroke();
    ctx.fillStyle = '#ffd34d';
    ctx.beginPath(); ctx.arc(cx, cy - t * 0.02, t * 0.13, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#20384e';
    ctx.beginPath(); ctx.arc(cx, cy - t * 0.05, t * 0.05, 0, 6.29); ctx.fill();
    ctx.fillRect(cx - 1.6, cy - t * 0.04, 3.2, t * 0.12);
  }
  ctx.font = '800 ' + Math.max(11, t * 0.34) + 'px Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = unlocked ? '#aee6ff' : '#cfe2f2';
  ctx.shadowColor = '#06121c'; ctx.shadowBlur = 5;
  ctx.fillText(unlocked ? 'EXIT ▸' : 'EXIT · SEALED', cx, cy - t * 0.78);
  ctx.shadowBlur = 0;
}

function drawWarden(ctx, run, g, w, now) {
  const cx = g.x + w.x * g.tile, cy = g.y + w.y * g.tile, t = g.tile;
  const hover = Math.sin(now * 3 + w.phase) * 2.4;
  ctx.save();
  ctx.translate(cx, cy + hover);
  ctx.fillStyle = 'rgba(4,8,18,0.45)';
  ctx.beginPath(); ctx.ellipse(0, t * 0.44 - hover, t * 0.3, t * 0.1, 0, 0, 6.29); ctx.fill();
  if (w.alert > 0.05) {
    ctx.strokeStyle = 'rgba(255,80,70,' + (0.35 + w.alert * 0.55) + ')';
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(0, 0, t * (0.52 + Math.sin(now * 8) * 0.04), 0, 6.29); ctx.stroke();
  }
  ctx.shadowColor = '#7a4ae8'; ctx.shadowBlur = 16;
  const body = ctx.createLinearGradient(0, -t * 0.55, 0, t * 0.5);
  body.addColorStop(0, '#3a2a63'); body.addColorStop(1, '#120e2a');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(-t * 0.34, t * 0.42);
  ctx.quadraticCurveTo(-t * 0.44, -t * 0.3, 0, -t * 0.56);
  ctx.quadraticCurveTo(t * 0.44, -t * 0.3, t * 0.34, t * 0.42);
  for (let i = 0; i < 4; i++) {
    const fx = t * (0.34 - i * 0.17);
    ctx.lineTo(fx - t * 0.085, t * (0.28 + ((i % 2) ? 0.14 : 0)));
    ctx.lineTo(fx - t * 0.17, t * 0.42);
  }
  ctx.closePath(); ctx.fill();
  ctx.shadowBlur = 0;
  // Horns and burning eyes.
  ctx.strokeStyle = '#cdbcf5'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-t * 0.22, -t * 0.42); ctx.quadraticCurveTo(-t * 0.42, -t * 0.62, -t * 0.34, -t * 0.78); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(t * 0.22, -t * 0.42); ctx.quadraticCurveTo(t * 0.42, -t * 0.62, t * 0.34, -t * 0.78); ctx.stroke();
  const eyeCol = w.alert > 0.4 ? '#ff5347' : '#ffb347';
  ctx.fillStyle = eyeCol;
  ctx.shadowColor = eyeCol; ctx.shadowBlur = 9;
  ctx.beginPath(); ctx.ellipse(-t * 0.14, -t * 0.18, t * 0.055, t * 0.085, 0.2, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.ellipse(t * 0.14, -t * 0.18, t * 0.055, t * 0.085, -0.2, 0, 6.29); ctx.fill();
  ctx.restore();
}

function drawKeeper(ctx, run, g, now) {
  const p = run.player;
  const cx = g.x + p.x * g.tile, cy = g.y + p.y * g.tile, t = g.tile;
  if (run.invuln > 0 && Math.floor(now * 9) % 2 === 0) ctx.globalAlpha = 0.45;
  const bob = p.moving ? Math.abs(Math.sin(p.walk * 3.2)) * -2.6 : Math.sin(now * 2.2) * 0.8;
  const flip = Math.cos(p.face) < -0.15 ? -1 : 1;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = 'rgba(4,10,16,0.5)';
  ctx.beginPath(); ctx.ellipse(0, t * 0.42, t * 0.3, t * 0.1, 0, 0, 6.29); ctx.fill();
  ctx.scale(flip, 1);
  ctx.translate(0, bob);
  // Cloak
  const cloak = ctx.createLinearGradient(0, -t * 0.5, 0, t * 0.45);
  cloak.addColorStop(0, '#1f8a80'); cloak.addColorStop(1, '#0d4a4e');
  ctx.fillStyle = cloak;
  ctx.beginPath();
  ctx.moveTo(-t * 0.3, t * 0.44);
  ctx.quadraticCurveTo(-t * 0.4, -t * 0.18, -t * 0.16, -t * 0.42);
  ctx.quadraticCurveTo(0, -t * 0.56, t * 0.18, -t * 0.42);
  ctx.quadraticCurveTo(t * 0.4, -t * 0.14, t * 0.3, t * 0.44);
  ctx.quadraticCurveTo(0, t * 0.32, -t * 0.3, t * 0.44);
  ctx.fill();
  ctx.strokeStyle = '#ffd98a'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-t * 0.28, t * 0.4); ctx.quadraticCurveTo(0, t * 0.28, t * 0.28, t * 0.4); ctx.stroke();
  // Hood and face
  ctx.fillStyle = '#14665e';
  ctx.beginPath(); ctx.arc(0, -t * 0.34, t * 0.27, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#f2c79b';
  ctx.beginPath(); ctx.arc(t * 0.04, -t * 0.3, t * 0.18, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#24303a';
  ctx.beginPath(); ctx.arc(t * 0.11, -t * 0.32, t * 0.032, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.arc(t * -0.03, -t * 0.32, t * 0.032, 0, 6.29); ctx.fill();
  ctx.strokeStyle = '#a86a44'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(t * 0.04, -t * 0.22, t * 0.06, 0.25, 2.7); ctx.stroke();
  // Scarf
  ctx.fillStyle = '#f2762e';
  roundRect(ctx, -t * 0.2, -t * 0.16, t * 0.42, t * 0.13, 4); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-t * 0.18, -t * 0.05);
  ctx.quadraticCurveTo(-t * 0.42, t * 0.08 + Math.sin(now * 5) * 2, -t * 0.36, t * 0.3);
  ctx.lineTo(-t * 0.2, t * 0.24);
  ctx.closePath(); ctx.fill();
  // Arm reaching to the lantern
  ctx.strokeStyle = '#14665e'; ctx.lineWidth = t * 0.13; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(t * 0.18, t * 0.02); ctx.lineTo(t * 0.44, t * 0.16); ctx.stroke();
  ctx.restore();
  // The lantern itself, swinging a little as she walks.
  const swing = Math.sin(p.walk * 3.2) * (p.moving ? 3.2 : 0.8);
  const lx = cx + flip * t * 0.52 + swing, ly = cy + t * 0.24 + bob;
  const glow = ctx.createRadialGradient(lx, ly, 2, lx, ly, t * 1.7);
  glow.addColorStop(0, 'rgba(255,205,110,0.55)');
  glow.addColorStop(1, 'rgba(255,205,110,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(lx - t * 1.8, ly - t * 1.8, t * 3.6, t * 3.6);
  ctx.strokeStyle = '#5a4632'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(lx, ly - t * 0.3); ctx.lineTo(lx, ly - t * 0.16); ctx.stroke();
  ctx.fillStyle = '#3a2c1c';
  roundRect(ctx, lx - t * 0.15, ly - t * 0.18, t * 0.3, t * 0.4, 4); ctx.fill();
  ctx.fillStyle = '#ffd98a';
  ctx.shadowColor = '#ffbe55'; ctx.shadowBlur = 14;
  roundRect(ctx, lx - t * 0.1, ly - t * 0.12, t * 0.2, t * 0.28, 3); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.globalAlpha = 1;
}

export function drawMaze(ctx, run, now) {
  const g = mazeGeometry(run);
  // Stone frame around the maze.
  ctx.fillStyle = '#0a1e2c';
  roundRect(ctx, MAZE_BOX.x - 8, MAZE_BOX.y - 8, MAZE_BOX.w + 16, MAZE_BOX.h + 16, 14); ctx.fill();
  ctx.strokeStyle = '#2e6f73'; ctx.lineWidth = 2.5;
  roundRect(ctx, MAZE_BOX.x - 8, MAZE_BOX.y - 8, MAZE_BOX.w + 16, MAZE_BOX.h + 16, 14); ctx.stroke();
  ctx.save();
  roundRect(ctx, g.x, g.y, g.w, g.h, 6); ctx.clip();
  ctx.fillStyle = '#08141f';
  ctx.fillRect(g.x, g.y, g.w, g.h);
  // Unexplored stone is still stone: a faint checker under the fog, never a void.
  for (let y = 0; y < run.rows; y++)
    for (let x = 0; x < run.cols; x++) {
      ctx.fillStyle = (x + y) % 2 ? '#10293d' : '#0c2133';
      ctx.fillRect(g.x + x * g.tile, g.y + y * g.tile, g.tile, g.tile);
    }
  const lantern = PLAYER.lantern * (0.55 + 0.45 * (run.oil / 100));
  for (let y = 0; y < run.rows; y++) {
    for (let x = 0; x < run.cols; x++) {
      if (!run.explored[y][x]) continue;
      if (run.walls[y][x]) drawWallTile(ctx, run, g, x, y, now);
      else drawFloorTile(ctx, run, g, x, y, now);
    }
  }
  for (const [x, y] of run.trapTiles) if (run.explored[y][x]) drawTrap(ctx, g, x, y, now);
  // Chalk marks the player left behind.
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
  for (const [x, y] of run.chalkMarks) {
    const cx = g.x + (x + 0.5) * g.tile, cy = g.y + (y + 0.5) * g.tile, s = g.tile * 0.22;
    ctx.beginPath();
    ctx.moveTo(cx - s, cy - s); ctx.lineTo(cx + s, cy + s);
    ctx.moveTo(cx + s, cy - s); ctx.lineTo(cx - s, cy + s);
    ctx.stroke();
  }
  // Click-to-walk route, dotted like a trail of lantern sparks.
  if (run.path && run.path.length) {
    ctx.fillStyle = 'rgba(255,217,138,0.85)';
    for (const [x, y] of run.path) {
      ctx.beginPath();
      ctx.arc(g.x + (x + 0.5) * g.tile, g.y + (y + 0.5) * g.tile, 3, 0, 6.29);
      ctx.fill();
    }
  }
  run.gemTiles.forEach(([x, y], i) => {
    if (!run.gemsTaken.has(i) && run.explored[y][x])
      drawGem(ctx, g.x + (x + 0.5) * g.tile, g.y + (y + 0.5) * g.tile, g.tile * 0.62, now);
  });
  for (const p of run.pickups)
    if (!p.taken && run.explored[p.tile[1]][p.tile[0]])
      drawPickup(ctx, p.kind, g.x + (p.tile[0] + 0.5) * g.tile, g.y + (p.tile[1] + 0.5) * g.tile, g.tile * 0.66, now);
  run.keyTiles.forEach(([x, y], i) => {
    if (!run.keysTaken.has(i) && run.explored[y][x])
      drawKey(ctx, g.x + (x + 0.5) * g.tile, g.y + (y + 0.5) * g.tile, g.tile * 0.8, now);
  });
  for (const w of run.wardens) {
    const d = Math.hypot(w.x - run.player.x, w.y - run.player.y);
    if (d < lantern + 1.6 || run.explored[Math.floor(w.y)][Math.floor(w.x)]) drawWarden(ctx, run, g, w, now);
  }
  drawKeeper(ctx, run, g, now);
  // Fog: explored stone dims with distance, the unknown stays deep blue-black.
  for (let y = 0; y < run.rows; y++) {
    for (let x = 0; x < run.cols; x++) {
      const d = Math.hypot(x + 0.5 - run.player.x, y + 0.5 - run.player.y);
      let alpha;
      if (!run.explored[y][x]) alpha = 0.9;
      else if (d <= lantern) alpha = Math.max(0, (d / lantern - 0.55)) * 0.5;
      else alpha = 0.4;
      if (run.flareLight && now < run.flareLight.until) {
        const fd = Math.hypot(x + 0.5 - run.flareLight.x, y + 0.5 - run.flareLight.y);
        if (fd < 6.5) alpha = Math.min(alpha, 0.12 + fd * 0.05);
      }
      if (alpha > 0.02) {
        ctx.fillStyle = 'rgba(5,14,26,' + alpha.toFixed(3) + ')';
        ctx.fillRect(g.x + x * g.tile, g.y + y * g.tile, g.tile + 0.5, g.tile + 0.5);
      }
      if (!run.explored[y][x] && tileHash(x, y, 23) > 0.9) {
        ctx.fillStyle = 'rgba(140,190,230,0.16)';
        ctx.beginPath();
        ctx.arc(g.x + (x + tileHash(x, y, 29)) * g.tile, g.y + (y + tileHash(x, y, 31)) * g.tile, 1.4, 0, 6.29);
        ctx.fill();
      }
    }
  }
  // The portal and its beacon shine through the fog: the way out is marked.
  drawPortal(ctx, run, g, now);
  // Warm lantern wash over everything near the keeper.
  const pcx = g.x + run.player.x * g.tile, pcy = g.y + run.player.y * g.tile;
  const wash = ctx.createRadialGradient(pcx, pcy, g.tile * 0.4, pcx, pcy, g.tile * lantern * 1.05);
  wash.addColorStop(0, 'rgba(255,196,100,0.20)');
  wash.addColorStop(0.7, 'rgba(255,170,80,0.07)');
  wash.addColorStop(1, 'rgba(255,170,80,0)');
  ctx.fillStyle = wash;
  ctx.fillRect(g.x, g.y, g.w, g.h);
  if (run.flareLight && now < run.flareLight.until) {
    const fx = g.x + run.flareLight.x * g.tile, fy = g.y + run.flareLight.y * g.tile;
    const fg = ctx.createRadialGradient(fx, fy, 4, fx, fy, g.tile * 6.5);
    fg.addColorStop(0, 'rgba(255,170,80,0.4)');
    fg.addColorStop(1, 'rgba(255,170,80,0)');
    ctx.fillStyle = fg;
    ctx.fillRect(g.x, g.y, g.w, g.h);
  }
  // Particles and score floaters.
  for (const p of run.particles) {
    ctx.globalAlpha = Math.min(1, p.life * 1.8);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(g.x + p.x * g.tile, g.y + p.y * g.tile, Math.max(1.4, p.size * g.tile), 0, 6.29);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.font = '800 15px Verdana, sans-serif';
  ctx.textAlign = 'center';
  for (const f of run.floaters) {
    const age = now - f.at;
    ctx.globalAlpha = Math.max(0, 1 - age / 1.4);
    ctx.fillStyle = '#ffe9a3';
    ctx.shadowColor = '#06121c'; ctx.shadowBlur = 4;
    ctx.fillText(f.text, g.x + f.x * g.tile, g.y + f.y * g.tile - age * 34);
  }
  ctx.globalAlpha = 1; ctx.shadowBlur = 0;
  ctx.restore();
  return g;
}
