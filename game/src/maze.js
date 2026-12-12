// Maze growing and route-finding. A recursive-backtracker carves the corridors,
// then a few walls are braided away so there is more than one way round — a wrong
// turn costs time, never the whole run. Breadth-first search powers mouse-click
// travel, the warden patrols, and placing keys far from the start.
import { shuffle } from './random.js';

export function generateMaze(rng, cols, rows) {
  const walls = Array.from({ length: rows }, () => Array(cols).fill(true));
  const stack = [[1, 1]];
  walls[1][1] = false;
  while (stack.length) {
    const [cx, cy] = stack[stack.length - 1];
    const next = shuffle(rng, [[2, 0], [-2, 0], [0, 2], [0, -2]])
      .map(([dx, dy]) => [cx + dx, cy + dy])
      .filter(([x, y]) => x > 0 && y > 0 && x < cols - 1 && y < rows - 1 && walls[y][x]);
    if (!next.length) { stack.pop(); continue; }
    const [nx, ny] = next[0];
    walls[(cy + ny) / 2][(cx + nx) / 2] = false;
    walls[ny][nx] = false;
    stack.push([nx, ny]);
  }
  // Braid: knock through some dead-end walls to make loops worth choosing between.
  let braided = 0;
  const target = Math.floor(cols * rows * 0.045);
  for (let tries = 0; tries < 600 && braided < target; tries++) {
    const x = 1 + Math.floor(rng() * (cols - 2));
    const y = 1 + Math.floor(rng() * (rows - 2));
    if (!walls[y][x]) continue;
    const horiz = !walls[y][x - 1] && !walls[y][x + 1] && walls[y - 1][x] && walls[y + 1][x];
    const vert = !walls[y - 1][x] && !walls[y + 1][x] && walls[y][x - 1] && walls[y][x + 1];
    if (horiz || vert) { walls[y][x] = false; braided++; }
  }
  return walls;
}

export function isOpen(walls, x, y) {
  return y >= 0 && y < walls.length && x >= 0 && x < walls[0].length && !walls[y][x];
}

export function openTiles(walls) {
  const out = [];
  for (let y = 0; y < walls.length; y++)
    for (let x = 0; x < walls[0].length; x++)
      if (!walls[y][x]) out.push([x, y]);
  return out;
}

// Distances from one tile to every reachable tile; -1 where a wall blocks the way.
export function distanceField(walls, sx, sy) {
  const rows = walls.length, cols = walls[0].length;
  const dist = Array.from({ length: rows }, () => Array(cols).fill(-1));
  const queue = [[sx, sy]];
  dist[sy][sx] = 0;
  for (let head = 0; head < queue.length; head++) {
    const [x, y] = queue[head];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (isOpen(walls, nx, ny) && dist[ny][nx] === -1) {
        dist[ny][nx] = dist[y][x] + 1;
        queue.push([nx, ny]);
      }
    }
  }
  return dist;
}

// Shortest corridor path as tile centres, or null when the target is sealed off.
export function findPath(walls, sx, sy, tx, ty) {
  if (!isOpen(walls, tx, ty)) return null;
  const rows = walls.length, cols = walls[0].length;
  const prev = new Map();
  const seen = new Set([sy * cols + sx]);
  const queue = [[sx, sy]];
  for (let head = 0; head < queue.length; head++) {
    const [x, y] = queue[head];
    if (x === tx && y === ty) break;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, key = ny * cols + nx;
      if (isOpen(walls, nx, ny) && !seen.has(key)) {
        seen.add(key);
        prev.set(key, [x, y]);
        queue.push([nx, ny]);
      }
    }
  }
  if (!seen.has(ty * cols + tx)) return null;
  const path = [];
  let cur = [tx, ty];
  while (cur) {
    path.push(cur);
    if (cur[0] === sx && cur[1] === sy) break;
    cur = prev.get(cur[1] * cols + cur[0]);
  }
  return path.reverse();
}

// The farthest reachable tile from a start: where the exit portal earns its keep.
export function farthestTile(walls, sx, sy) {
  const dist = distanceField(walls, sx, sy);
  let best = [sx, sy], bestD = -1;
  for (let y = 0; y < walls.length; y++)
    for (let x = 0; x < walls[0].length; x++)
      if (dist[y][x] > bestD) { bestD = dist[y][x]; best = [x, y]; }
  return { tile: best, distance: bestD, dist };
}
