// Lantern Deep tuning: five sunken depths, three difficulties, one palette per depth.
// Every depth is a fresh procedural maze; deeper means larger, darker, more keys,
// more wardens on patrol, and more flooded or spiked floor to route around.
export const VIEW = { width: 1280, height: 720 };
export const MAZE_BOX = { x: 22, y: 92, w: 884, h: 606 };
export const PANEL = { x: 926, y: 92, w: 332, h: 606 };

export const DEPTHS = [
  { name: 'Depth I · The Drowned Steps', cols: 21, rows: 15, keys: 1, gems: 8, wardens: 1, traps: 3, water: 10, par: 75,
    wall: '#2e6f73', wallTop: '#57a8a0', wallDark: '#173f46', floor: '#dec79c', floorAlt: '#d2ba8c', glow: '#ffd98a', waterCol: '#2b7fa8' },
  { name: 'Depth II · Mosslight Halls', cols: 25, rows: 17, keys: 1, gems: 10, wardens: 2, traps: 5, water: 14, par: 105,
    wall: '#3d7a4a', wallTop: '#6fae62', wallDark: '#1d4630', floor: '#e6d2a2', floorAlt: '#d8c08e', glow: '#ffe9a3', waterCol: '#2f8f9d' },
  { name: 'Depth III · The Ember Vault', cols: 27, rows: 17, keys: 2, gems: 12, wardens: 2, traps: 8, water: 8, par: 140,
    wall: '#8a4a3a', wallTop: '#c47a52', wallDark: '#4c271e', floor: '#eccfa2', floorAlt: '#ddba8c', glow: '#ffc46b', waterCol: '#7a5a8f' },
  { name: 'Depth IV · Violet Dark', cols: 29, rows: 19, keys: 2, gems: 14, wardens: 3, traps: 10, water: 18, par: 175,
    wall: '#5a4a8a', wallTop: '#8a74c4', wallDark: '#2e2450', floor: '#e2d0aa', floorAlt: '#d2be94', glow: '#e6d7ff', waterCol: '#3a6fb8' },
  { name: 'Depth V · Heart of the Deep', cols: 31, rows: 19, keys: 3, gems: 16, wardens: 4, traps: 13, water: 22, par: 220,
    wall: '#274b6e', wallTop: '#4a84b8', wallDark: '#12283e', floor: '#e8d4aa', floorAlt: '#d8c096', glow: '#aee6ff', waterCol: '#1f6f9f' },
];

export const DIFFICULTIES = [
  { id: 'wanderer', label: '1 · Wanderer', hearts: 4, wardenSpeed: 1.55, sight: 4.5, scoreMul: 1 },
  { id: 'keeper', label: '2 · Keeper', hearts: 3, wardenSpeed: 1.95, sight: 5.5, scoreMul: 1.5 },
  { id: 'nightmare', label: '3 · Nightmare', hearts: 2, wardenSpeed: 2.4, sight: 6.5, scoreMul: 2.5 },
];

export const SCORE = { gem: 100, key: 250, oil: 40, flarePickup: 40, chalkPickup: 25, depthBonus: 500, parBonusPerSecond: 8 };
export const PLAYER = { speed: 4.6, sprintMul: 1.55, radius: 0.32, lantern: 4.4 };
