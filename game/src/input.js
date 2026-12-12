// Keyboard and mouse, gathered into one small state the world reads each frame.
// WASD/arrows walk, Shift sprints, Space chalks a mark, F throws a flare,
// a left click pathfinds there, a right click flares where you point.
export const keys = new Set();
export const mouse = { x: 640, y: 360, down: false, clicked: null, rightClicked: null, movedAt: -9 };
const pressedOnce = new Set();

export function attachInput(canvas, onAnyKey) {
  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    if (!e.repeat) pressedOnce.add(k);
    keys.add(k);
    if (onAnyKey) onAnyKey(k);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
  window.addEventListener('blur', () => keys.clear());
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
    mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
    mouse.movedAt = performance.now() / 1000;
  });
  canvas.addEventListener('mousedown', (e) => {
    const r = canvas.getBoundingClientRect();
    const x = (e.clientX - r.left) * (canvas.width / r.width);
    const y = (e.clientY - r.top) * (canvas.height / r.height);
    if (e.button === 2) mouse.rightClicked = { x, y };
    else { mouse.down = true; mouse.clicked = { x, y }; }
  });
  window.addEventListener('mouseup', () => { mouse.down = false; });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
}

// Movement intent as a unit-ish vector; diagonals are normalised by the world.
export function moveIntent() {
  let dx = 0, dy = 0;
  if (keys.has('a') || keys.has('arrowleft')) dx -= 1;
  if (keys.has('d') || keys.has('arrowright')) dx += 1;
  if (keys.has('w') || keys.has('arrowup')) dy -= 1;
  if (keys.has('s') || keys.has('arrowdown')) dy += 1;
  return { dx, dy };
}

export function sprinting() { return keys.has('shift'); }

// True once per physical press, for chalk, flare, pause and menu keys.
export function consumePress(key) {
  if (!pressedOnce.has(key)) return false;
  pressedOnce.delete(key);
  return true;
}

export function clearPresses() { pressedOnce.clear(); }
