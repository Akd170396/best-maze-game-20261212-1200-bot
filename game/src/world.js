// The run itself: depths, the lantern keeper, wardens, pickups, traps, the
// filling map and the counted, timed score. Rendering only reads this state;
// every rule that can cost or earn the player something lives here.
import { DEPTHS, DIFFICULTIES, PLAYER, SCORE } from './config.js';
import { generateMaze, findPath, farthestTile, distanceField, openTiles, isOpen } from './maze.js';
import { makeRng, shuffle } from './random.js';
import { moveIntent, sprinting, consumePress, mouse } from './input.js';
import { sfx } from './audio.js';

export function createRun(seed, difficultyIndex = 1) {
  const run = {
    seed, difficulty: DIFFICULTIES[difficultyIndex], difficultyIndex,
    screen: 'title', depthIndex: 0, score: 0, gemsTotal: 0, stepsTotal: 0,
    timeTotal: 0, hearts: DIFFICULTIES[difficultyIndex].hearts,
    message: '', messageAt: -9, shake: 0, flash: 0, won: false,
  };
  loadDepth(run, 0);
  return run;
}

export function loadDepth(run, depthIndex) {
  const spec = DEPTHS[depthIndex];
  const rng = makeRng(run.seed * 7919 + depthIndex * 104729 + 17);
  const walls = generateMaze(rng, spec.cols, spec.rows);
  const start = [1, 1];
  const far = farthestTile(walls, start[0], start[1]);
  const exit = far.tile;
  const dist = far.dist;
  const open = openTiles(walls);
  const used = new Set([start.join(','), exit.join(',')]);
  const place = (minDist, maxDist = 999) => {
    const options = shuffle(rng, open.filter(([x, y]) =>
      !used.has(x + ',' + y) && dist[y][x] >= minDist && dist[y][x] <= maxDist));
    const tile = options[0] || [1, 3];
    used.add(tile.join(','));
    return tile;
  };
  // Keys sit in far corners of the maze, gems reward the detours, tools sit mid-route.
  const keyTiles = [];
  for (let i = 0; i < spec.keys; i++) keyTiles.push(place(Math.floor(far.distance * 0.45)));
  const gemTiles = [];
  for (let i = 0; i < spec.gems; i++) gemTiles.push(place(4));
  const trapTiles = [];
  for (let i = 0; i < spec.traps; i++) trapTiles.push(place(6));
  const waterTiles = [];
  for (let i = 0; i < spec.water; i++) waterTiles.push(place(3));
  const oilTile = place(5), flareTile = place(5), chalkTile = place(4), heartTile = place(8);
  const wardenTiles = [];
  for (let i = 0; i < spec.wardens; i++) wardenTiles.push(place(Math.floor(far.distance * 0.35)));

  run.depthIndex = depthIndex;
  run.spec = spec;
  run.walls = walls;
  run.cols = spec.cols; run.rows = spec.rows;
  run.start = start; run.exit = exit;
  run.explored = Array.from({ length: spec.rows }, () => Array(spec.cols).fill(false));
  run.player = { x: start[0] + 0.5, y: start[1] + 0.5, face: 0, walk: 0, moving: false, wet: false };
  run.path = null;
  run.keysHeld = 0; run.keysNeeded = spec.keys; run.keysTaken = new Set();
  run.keyTiles = keyTiles; run.gemTiles = gemTiles; run.gemsTaken = new Set();
  run.trapTiles = trapTiles; run.waterSet = new Set(waterTiles.map(([x, y]) => x + ',' + y));
  run.pickups = [
    { kind: 'oil', tile: oilTile, taken: false },
    { kind: 'flare', tile: flareTile, taken: false },
    { kind: 'chalk', tile: chalkTile, taken: false },
    { kind: 'heart', tile: heartTile, taken: false },
  ];
  run.wardens = wardenTiles.map(([x, y], i) => ({
    x: x + 0.5, y: y + 0.5, path: null, repath: i * 0.4, phase: rng() * 6.28, alert: 0,
  }));
  run.chalkMarks = [];
  run.flares = 2; run.chalk = 6; run.oil = 100;
  run.stamina = 100; run.invuln = 0; run.hurtCooldown = 0;
  run.time = 0; run.steps = 0; run.lastTile = start.join(',');
  run.gems = 0; run.particles = []; run.floaters = [];
  run.flareLight = null; run.exitWarned = false; run.stepSoundAt = 0;
  revealAround(run, run.player.x, run.player.y, PLAYER.lantern);
  say(run, spec.name + ' — find ' + spec.keys + (spec.keys > 1 ? ' brass keys' : ' the brass key'));
}

// The map fills as you go: lantern light reveals tiles, and they stay drawn.
export function revealAround(run, px, py, radius) {
  const x0 = Math.max(0, Math.floor(px - radius - 1)), x1 = Math.min(run.cols - 1, Math.ceil(px + radius + 1));
  const y0 = Math.max(0, Math.floor(py - radius - 1)), y1 = Math.min(run.rows - 1, Math.ceil(py + radius + 1));
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) {
      const d = Math.hypot(x + 0.5 - px, y + 0.5 - py);
      if (d <= radius) run.explored[y][x] = true;
    }
}

export function exploredPercent(run) {
  let seen = 0, total = 0;
  for (let y = 0; y < run.rows; y++)
    for (let x = 0; x < run.cols; x++)
      if (!run.walls[y][x]) { total++; if (run.explored[y][x]) seen++; }
  return total ? Math.round((seen / total) * 100) : 0;
}

export function objective(run) {
  if (run.keysHeld < run.keysNeeded) {
    const left = run.keyTiles.filter((_, i) => !run.keysTaken.has(i));
    return { label: 'Find the brass key', tile: left[0] || run.exit, kind: 'key' };
  }
  return { label: 'Reach the exit portal', tile: run.exit, kind: 'exit' };
}

export function say(run, text) { run.message = text; run.messageAt = performance.now() / 1000; }

function addScore(run, points, x, y, label) {
  const gained = Math.round(points * run.difficulty.scoreMul);
  run.score += gained;
  run.floaters.push({ x, y, text: label + ' +' + gained, at: performance.now() / 1000 });
}

export function burst(run, x, y, color, count = 16, speed = 2.2) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2, v = (0.3 + Math.random() * 0.7) * speed;
    run.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.6, life: 0.7 + Math.random() * 0.5, color, size: 0.05 + Math.random() * 0.07 });
  }
}

function collides(walls, x, y, r) {
  for (const [cx, cy] of [[x - r, y - r], [x + r, y - r], [x - r, y + r], [x + r, y + r]])
    if (!isOpen(walls, Math.floor(cx), Math.floor(cy))) return true;
  return false;
}

// Slide along walls axis by axis so corners feel forgiving, never sticky.
function moveBody(run, body, dx, dy, radius) {
  let bumped = false;
  if (!collides(run.walls, body.x + dx, body.y, radius)) body.x += dx; else if (dx) bumped = true;
  if (!collides(run.walls, body.x, body.y + dy, radius)) body.y += dy; else if (dy) bumped = true;
  return bumped;
}

function hurt(run, why) {
  if (run.invuln > 0 || run.screen !== 'play') return;
  run.hearts -= 1;
  run.invuln = 2.2;
  run.shake = 0.45; run.flash = 0.5;
  run.time += 10; // a wrong turn costs ten seconds on the clock
  burst(run, run.player.x, run.player.y, '#ff6b5e', 22, 3);
  sfx.hurt();
  if (run.hearts <= 0) {
    run.screen = 'gameover';
    say(run, 'The dark keeps this depth…');
    return;
  }
  say(run, why + '  −1 heart, +10s. Back to the steps!');
  run.player.x = run.start[0] + 0.5;
  run.player.y = run.start[1] + 0.5;
  run.path = null;
  revealAround(run, run.player.x, run.player.y, PLAYER.lantern);
}

function collectAt(run) {
  const tx = Math.floor(run.player.x), ty = Math.floor(run.player.y);
  const near = ([x, y]) => Math.hypot(x + 0.5 - run.player.x, y + 0.5 - run.player.y) < 0.62;
  run.keyTiles.forEach((tile, i) => {
    if (!run.keysTaken.has(i) && near(tile)) {
      run.keysTaken.add(i); run.keysHeld++;
      addScore(run, SCORE.key, tile[0] + 0.5, tile[1], 'KEY');
      burst(run, tile[0] + 0.5, tile[1] + 0.5, '#ffd34d', 24, 2.6);
      sfx.key();
      say(run, run.keysHeld >= run.keysNeeded ? 'The portal seal breaks — run for the light!' : 'Brass key ' + run.keysHeld + ' of ' + run.keysNeeded);
      if (run.keysHeld >= run.keysNeeded) sfx.unlock();
    }
  });
  run.gemTiles.forEach((tile, i) => {
    if (!run.gemsTaken.has(i) && near(tile)) {
      run.gemsTaken.add(i); run.gems++; run.gemsTotal++;
      addScore(run, SCORE.gem, tile[0] + 0.5, tile[1], 'GEM');
      burst(run, tile[0] + 0.5, tile[1] + 0.5, '#7ef0d4', 14, 2);
      sfx.gem();
    }
  });
  for (const p of run.pickups) {
    if (p.taken || !near(p.tile)) continue;
    p.taken = true;
    if (p.kind === 'oil') { run.oil = Math.min(100, run.oil + 55); addScore(run, SCORE.oil, p.tile[0] + 0.5, p.tile[1], 'OIL'); say(run, 'Lantern oil — your light burns wider'); }
    if (p.kind === 'flare') { run.flares += 2; addScore(run, SCORE.flarePickup, p.tile[0] + 0.5, p.tile[1], 'FLARES'); say(run, '+2 flares (F reveals the map)'); }
    if (p.kind === 'chalk') { run.chalk += 5; addScore(run, SCORE.chalkPickup, p.tile[0] + 0.5, p.tile[1], 'CHALK'); say(run, '+5 chalk marks (Space)'); }
    if (p.kind === 'heart') { run.hearts = Math.min(5, run.hearts + 1); say(run, '+1 heart'); }
    burst(run, p.tile[0] + 0.5, p.tile[1] + 0.5, '#ffe9a3', 14, 2);
    sfx.pickup();
  }
  if (tx === run.exit[0] && ty === run.exit[1]) {
    if (run.keysHeld >= run.keysNeeded) finishDepth(run);
    else if (!run.exitWarned) {
      run.exitWarned = true;
      sfx.locked();
      say(run, 'Sealed! The portal needs ' + (run.keysNeeded - run.keysHeld) + ' more brass key' + (run.keysNeeded - run.keysHeld > 1 ? 's' : ''));
    }
  } else run.exitWarned = false;
}

export function finishDepth(run) {
  const parBonus = Math.max(0, Math.round((run.spec.par - run.time) * SCORE.parBonusPerSecond));
  addScore(run, SCORE.depthBonus + parBonus, run.exit[0] + 0.5, run.exit[1], 'DEPTH CLEAR');
  run.timeTotal += run.time;
  run.stepsTotal += run.steps;
  burst(run, run.exit[0] + 0.5, run.exit[1] + 0.5, '#aee6ff', 60, 4);
  sfx.portal();
  run.screen = run.depthIndex >= DEPTHS.length - 1 ? 'victory' : 'clear';
  run.won = run.screen === 'victory';
}

export function nextDepth(run) {
  loadDepth(run, run.depthIndex + 1);
  run.screen = 'play';
}

function throwFlare(run, tx, ty) {
  if (run.flares <= 0) { say(run, 'No flares left — find a flare bundle'); return; }
  run.flares--;
  run.flareLight = { x: tx + 0.5, y: ty + 0.5, until: performance.now() / 1000 + 3.2 };
  revealAround(run, tx + 0.5, ty + 0.5, 6.5);
  burst(run, tx + 0.5, ty + 0.5, '#ffb347', 30, 3.4);
  sfx.flare();
  say(run, 'Flare! The map fills around the light');
}

function updateWardens(run, dt) {
  const diff = run.difficulty;
  for (const w of run.wardens) {
    w.repath -= dt;
    const distToPlayer = Math.hypot(w.x - run.player.x, w.y - run.player.y);
    const hunting = distToPlayer < diff.sight && run.invuln <= 0;
    w.alert = hunting ? Math.min(1, w.alert + dt * 3) : Math.max(0, w.alert - dt * 1.5);
    if (hunting && Math.random() < dt * 0.7) sfx.wardenWarn();
    if (w.repath <= 0 || !w.path || !w.path.length) {
      w.repath = hunting ? 0.45 : 1.4;
      let target;
      if (hunting) target = [Math.floor(run.player.x), Math.floor(run.player.y)];
      else {
        const open = openTiles(run.walls).filter(([x, y]) => Math.hypot(x - w.x, y - w.y) < 9);
        target = open[Math.floor(Math.random() * open.length)] || [Math.floor(w.x), Math.floor(w.y)];
      }
      w.path = findPath(run.walls, Math.floor(w.x), Math.floor(w.y), target[0], target[1]);
      if (w.path) w.path.shift();
    }
    if (w.path && w.path.length) {
      const [tx, ty] = w.path[0];
      const dx = tx + 0.5 - w.x, dy = ty + 0.5 - w.y;
      const d = Math.hypot(dx, dy);
      const speed = diff.wardenSpeed * (hunting ? 1.18 : 0.72) * (1 + run.depthIndex * 0.05);
      if (d < 0.08) w.path.shift();
      else moveBody(run, w, (dx / d) * speed * dt, (dy / d) * speed * dt, 0.3);
    }
    if (distToPlayer < 0.58) hurt(run, 'A warden caught you!');
  }
}

export function updateWorld(run, dt, tileAt) {
  const now = performance.now() / 1000;
  run.shake = Math.max(0, run.shake - dt);
  run.flash = Math.max(0, run.flash - dt * 1.6);
  run.particles = run.particles.filter((p) => (p.life -= dt) > 0);
  for (const p of run.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 2.4 * dt; }
  run.floaters = run.floaters.filter((f) => now - f.at < 1.4);
  if (run.screen !== 'play') return;

  run.time += dt;
  run.invuln = Math.max(0, run.invuln - dt);
  run.oil = Math.max(18, run.oil - dt * 0.55); // the lantern slowly dims; oil refills it
  const lanternRadius = PLAYER.lantern * (0.55 + 0.45 * (run.oil / 100));

  // Mouse: click a corridor and the keeper pathfinds there; right-click flares it.
  if (mouse.clicked) {
    const tile = tileAt(mouse.clicked.x, mouse.clicked.y);
    mouse.clicked = null;
    if (tile && isOpen(run.walls, tile[0], tile[1])) {
      run.path = findPath(run.walls, Math.floor(run.player.x), Math.floor(run.player.y), tile[0], tile[1]);
      if (run.path) run.path.shift();
      sfx.click();
    }
  }
  if (mouse.rightClicked) {
    const tile = tileAt(mouse.rightClicked.x, mouse.rightClicked.y);
    mouse.rightClicked = null;
    if (tile) throwFlare(run, tile[0], tile[1]);
  }
  if (consumePress(' ')) {
    if (run.chalk > 0) {
      run.chalk--;
      run.chalkMarks.push([Math.floor(run.player.x), Math.floor(run.player.y)]);
      revealAround(run, run.player.x, run.player.y, 1.6);
      sfx.chalk();
      say(run, 'Chalk mark left — it shows on your map');
    } else say(run, 'Out of chalk');
  }
  if (consumePress('f')) throwFlare(run, Math.floor(run.player.x), Math.floor(run.player.y));

  const intent = moveIntent();
  let vx = 0, vy = 0;
  if (intent.dx || intent.dy) {
    run.path = null; // keyboard always takes the lantern back
    const len = Math.hypot(intent.dx, intent.dy);
    vx = intent.dx / len; vy = intent.dy / len;
  } else if (run.path && run.path.length) {
    const [tx, ty] = run.path[0];
    const dx = tx + 0.5 - run.player.x, dy = ty + 0.5 - run.player.y;
    const d = Math.hypot(dx, dy);
    if (d < 0.09) run.path.shift();
    else { vx = dx / d; vy = dy / d; }
  }
  const tileKey = Math.floor(run.player.x) + ',' + Math.floor(run.player.y);
  run.player.wet = run.waterSet.has(tileKey);
  const wantSprint = sprinting() && (vx || vy) && run.stamina > 1;
  run.stamina = Math.max(0, Math.min(100, run.stamina + (wantSprint ? -34 : 22) * dt));
  const speed = PLAYER.speed * (wantSprint ? PLAYER.sprintMul : 1) * (run.player.wet ? 0.62 : 1);
  run.player.moving = Boolean(vx || vy);
  if (run.player.moving) {
    run.player.face = Math.atan2(vy, vx);
    run.player.walk += dt * speed * 2.4;
    const bumped = moveBody(run, run.player, vx * speed * dt, vy * speed * dt, PLAYER.radius);
    if (bumped && Math.random() < 0.08) sfx.bump();
    if (now - run.stepSoundAt > (wantSprint ? 0.24 : 0.34)) {
      run.stepSoundAt = now;
      sfx.step(run.player.wet);
      if (run.player.wet) burst(run, run.player.x, run.player.y + 0.25, '#9fd8ff', 3, 0.9);
    }
  }
  const newTile = Math.floor(run.player.x) + ',' + Math.floor(run.player.y);
  if (newTile !== run.lastTile) { run.lastTile = newTile; run.steps++; }
  revealAround(run, run.player.x, run.player.y, lanternRadius);
  if (run.flareLight && now < run.flareLight.until) revealAround(run, run.flareLight.x, run.flareLight.y, 6.5);

  // Spike traps breathe on a cycle; crossing while they are up costs a heart.
  run.hurtCooldown = Math.max(0, run.hurtCooldown - dt);
  const trapPhase = (now % 2.4) / 2.4;
  if (trapPhase > 0.55 && run.hurtCooldown <= 0) {
    for (const [tx, ty] of run.trapTiles)
      if (Math.floor(run.player.x) === tx && Math.floor(run.player.y) === ty) {
        run.hurtCooldown = 1.2;
        hurt(run, 'Spikes!');
        break;
      }
  }
  collectAt(run);
  updateWardens(run, dt);
}

export function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  const tenth = Math.floor((seconds % 1) * 10);
  return m + ':' + String(s).padStart(2, '0') + '.' + tenth;
}

export { distanceField };
