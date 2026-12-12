// Boot and frame loop for Lantern Deep: fit the canvas to the window, route
// menu keys and clicks, step the world, and paint maze, HUD and screens.
// ?seed=N replays a run; ?shot=play|title|deep|win stages a screenshot scene.
import { VIEW, DIFFICULTIES } from './config.js';
import { attachInput, consumePress, clearPresses, mouse } from './input.js';
import { createRun, loadDepth, updateWorld, nextDepth } from './world.js';
import { drawMaze, tileAtPixel } from './render.js';
import { drawTopBar, drawMinimap, drawMessage, drawTitle, drawClear, drawGameOver, drawPause, TITLE_BUTTONS, START_BUTTON } from './hud.js';
import { ensureAudio, toggleMute, updateMusic, sfx } from './audio.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || Math.floor(Math.random() * 1e9);
const shot = params.get('shot');
let run = createRun(seed, 1);
if (shot) { applyShot(run, shot); run.lastTile = Math.floor(run.player.x) + ',' + Math.floor(run.player.y); }
let paused = false;
let lastStatus = '';

function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  canvas.style.width = Math.floor(VIEW.width * scale) + 'px';
  canvas.style.height = Math.floor(VIEW.height * scale) + 'px';
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

function startRun() {
  const difficultyIndex = run.difficultyIndex;
  run = createRun(seed, difficultyIndex);
  run.screen = 'play';
  paused = false;
  sfx.click();
}

function handleMenus() {
  if (consumePress('m')) toggleMute();
  if (run.screen === 'title') {
    for (let i = 0; i < DIFFICULTIES.length; i++) {
      if (consumePress(String(i + 1))) {
        run.difficultyIndex = i;
        run.difficulty = DIFFICULTIES[i];
        run.hearts = DIFFICULTIES[i].hearts;
        sfx.click();
      }
    }
    if (mouse.clicked) {
      const { x, y } = mouse.clicked;
      const hit = TITLE_BUTTONS.find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
      if (hit) {
        run.difficultyIndex = hit.index;
        run.difficulty = DIFFICULTIES[hit.index];
        run.hearts = DIFFICULTIES[hit.index].hearts;
        mouse.clicked = null;
        sfx.click();
      } else if (x >= START_BUTTON.x && x <= START_BUTTON.x + START_BUTTON.w && y >= START_BUTTON.y && y <= START_BUTTON.y + START_BUTTON.h) {
        mouse.clicked = null;
        startRun();
      } else mouse.clicked = null;
    }
    if (consumePress('enter')) startRun();
    return;
  }
  if (run.screen === 'clear') {
    if (consumePress('enter')) { nextDepth(run); sfx.click(); }
    mouse.clicked = null;
    return;
  }
  if (run.screen === 'victory' || run.screen === 'gameover') {
    if (consumePress('enter')) { run.screen = 'title'; loadDepth(run, 0); run.score = 0; run.hearts = run.difficulty.hearts; }
    mouse.clicked = null;
    return;
  }
  if (consumePress('p') || consumePress('escape') || consumePress('h')) paused = !paused;
  if (consumePress('r') && run.screen === 'play') {
    const keepScore = run.score;
    loadDepth(run, run.depthIndex);
    run.score = keepScore;
    run.screen = 'play';
    paused = false;
  }
}

attachInput(canvas, () => ensureAudio());
canvas.addEventListener('mousedown', () => ensureAudio());

let last = performance.now() / 1000;
function frame() {
  const now = performance.now() / 1000;
  const dt = Math.min(0.05, now - last);
  last = now;
  handleMenus();
  if (!paused && !shot) updateWorld(run, dt, (px, py) => tileAtPixel(run, px, py));
  else if (shot) updateWorld(run, 0, (px, py) => tileAtPixel(run, px, py));
  updateMusic(dt, run.screen === 'play' && !paused);

  // Paint: deep-water backdrop, the maze, the counted run, the filling map.
  const bg = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  bg.addColorStop(0, '#0a2436');
  bg.addColorStop(1, '#050f18');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.save();
  if (run.shake > 0) {
    const s = run.shake * 14;
    ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
  }
  drawMaze(ctx, run, now);
  ctx.restore();
  drawTopBar(ctx, run, now);
  drawMinimap(ctx, run, now);
  if (run.screen === 'play') drawMessage(ctx, run, now);
  if (run.flash > 0) {
    ctx.fillStyle = 'rgba(220,50,40,' + (run.flash * 0.4).toFixed(3) + ')';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }
  if (run.screen === 'title') drawTitle(ctx, run, now);
  else if (run.screen === 'clear' || run.screen === 'victory') drawClear(ctx, run);
  else if (run.screen === 'gameover') drawGameOver(ctx, run);
  else if (paused) drawPause(ctx, run);

  const line = run.screen + ' ' + run.spec.name + ' score ' + run.score + ' time ' + Math.floor(run.time);
  if (line !== lastStatus) { lastStatus = line; status.textContent = line; }
  clearPresses();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
