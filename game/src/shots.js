// Screenshot scenes (?shot=play|title|deep|win&seed=N): real game states, staged
// deterministically — a keeper mid-run with a half-filled map and a warden closing
// in, the title, a deeper violet maze, and the dawn victory. The maker renders
// these in a browser; nothing is composited or borrowed.
import { loadDepth, revealAround, say, burst } from './world.js';
import { findPath } from './maze.js';

// Walk the explored map along a route, the way a real run fills it.
function exploreAlong(run, path, radius) {
  if (!path) return;
  for (const [x, y] of path) revealAround(run, x + 0.5, y + 0.5, radius);
}

// Detours to gems and tools fill the corners a straight route never sees.
function exploreDetours(run, count, radius = 3.4) {
  const targets = [...run.gemTiles.slice(0, count), ...run.pickups.map((p) => p.tile)];
  for (const [x, y] of targets)
    exploreAlong(run, findPath(run.walls, run.start[0], run.start[1], x, y), radius);
}

function stageMidRun(run) {
  run.screen = 'play';
  const key = run.keyTiles[0];
  const toKey = findPath(run.walls, run.start[0], run.start[1], key[0], key[1]);
  exploreAlong(run, toKey, 3.8);
  exploreDetours(run, 6, 3.5);
  // The keeper has the key and is halfway to the portal, map half filled.
  run.keysTaken.add(0);
  run.keysHeld = 1;
  const toExit = findPath(run.walls, key[0], key[1], run.exit[0], run.exit[1]);
  exploreAlong(run, toExit, 3.6);
  const mid = toExit[Math.floor(toExit.length * 0.45)];
  run.player.x = mid[0] + 0.5;
  run.player.y = mid[1] + 0.5;
  run.player.face = 0.4;
  run.player.moving = true;
  run.player.walk = 2.1;
  run.path = toExit.slice(Math.floor(toExit.length * 0.45) + 1, Math.floor(toExit.length * 0.45) + 7);
  revealAround(run, run.player.x, run.player.y, 4.6);
  // Gems gathered on the way, a chalk mark at the last junction, a flare spent.
  run.gemTiles.forEach((tile, i) => { if (i < 5) run.gemsTaken.add(i); });
  run.gems = 5; run.gemsTotal = 5;
  const junction = toExit[Math.floor(toExit.length * 0.3)];
  run.chalkMarks.push(junction);
  run.chalk = 5; run.flares = 1; run.oil = 78; run.stamina = 72;
  run.time = 48.6; run.steps = 87; run.score = 1240; run.hearts = 3;
  // A warden closing in behind her, eyes burning.
  const behind = toExit[Math.max(0, Math.floor(toExit.length * 0.45) - 4)];
  if (run.wardens[0]) {
    run.wardens[0].x = behind[0] + 0.5;
    run.wardens[0].y = behind[1] + 0.5;
    run.wardens[0].alert = 0.9;
  }
  burst(run, run.player.x + 0.8, run.player.y - 0.4, '#7ef0d4', 10, 1.6);
  say(run, 'Portal open — follow the beacon of light!');
}

export function applyShot(run, shot) {
  if (shot === 'title') {
    run.screen = 'title';
    // Behind the title, a glimpse of the maze she is about to enter.
    const key = run.keyTiles[0];
    exploreAlong(run, findPath(run.walls, run.start[0], run.start[1], key[0], key[1]), 3.6);
    exploreAlong(run, findPath(run.walls, key[0], key[1], run.exit[0], run.exit[1]), 3.2);
    run.time = 0; run.steps = 0; run.score = 0;
    return;
  }
  if (shot === 'deep') {
    loadDepth(run, 3); // Violet Dark: bigger, darker, two keys, three wardens
    run.screen = 'play';
    const key = run.keyTiles[0];
    exploreAlong(run, findPath(run.walls, run.start[0], run.start[1], key[0], key[1]), 3.7);
    exploreDetours(run, 8, 3.4);
    const midPath = findPath(run.walls, run.start[0], run.start[1], run.exit[0], run.exit[1]);
    exploreAlong(run, midPath, 3.4);
    const mid = midPath[Math.floor(midPath.length * 0.4)];
    run.player.x = mid[0] + 0.5;
    run.player.y = mid[1] + 0.5;
    run.player.face = -0.5;
    run.player.moving = true;
    revealAround(run, run.player.x, run.player.y, 4.4);
    run.gemTiles.forEach((tile, i) => { if (i < 7) run.gemsTaken.add(i); });
    run.gems = 7; run.time = 96.4; run.steps = 154; run.score = 3860; run.hearts = 2;
    run.flares = 3; run.chalk = 4; run.oil = 64;
    // A fresh flare burning beside her, map filling around its light.
    run.flareLight = { x: run.player.x + 2.5, y: run.player.y - 1.5, until: performance.now() / 1000 + 60 };
    revealAround(run, run.flareLight.x, run.flareLight.y, 6.5);
    say(run, 'Flare! The map fills around the light');
    return;
  }
  if (shot === 'win') {
    loadDepth(run, 4);
    const key = run.keyTiles[0];
    exploreAlong(run, findPath(run.walls, run.start[0], run.start[1], key[0], key[1]), 3.6);
    exploreAlong(run, findPath(run.walls, key[0], key[1], run.exit[0], run.exit[1]), 3.4);
    run.keysHeld = run.keysNeeded;
    run.keyTiles.forEach((_, i) => run.keysTaken.add(i));
    run.player.x = run.exit[0] + 0.5;
    run.player.y = run.exit[1] + 0.5;
    run.gems = 13; run.time = 171.2; run.steps = 238; run.score = 9420; run.hearts = 2;
    run.screen = 'victory';
    run.won = true;
    return;
  }
  stageMidRun(run); // 'play', the cover
  run.lastTile = Math.floor(run.player.x) + ',' + Math.floor(run.player.y);
}
