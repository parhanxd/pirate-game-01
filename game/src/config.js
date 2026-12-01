// Every tuning number and colour for Salt & Smoke. The playfield is a fixed
// 1280x720 logical view over a 3200x2400 charted sea; the renderer scales it to
// the window, so no rule below depends on the screen size.

export const VIEW = { width: 1280, height: 720 };
export const SEA = { width: 3200, height: 2400 };
export const STEP = 1 / 60;

export const SHIP = {
  length: 92,
  beam: 34,
  turnRate: 1.5, // radians per second at full speed
  maxSpeed: 165, // px per second, full sail with a fair wind
  accel: 90,
  hull: 100,
  cannonRange: 330,
  cannonCooldown: 1.1, // seconds, shortened by crew
  ballSpeed: 520,
  ballDamage: 14,
};

export const WIND = {
  strength: 1, // 0.4 calm .. 1.6 gale
  shiftEvery: 26, // seconds between wind shifts
  maxShift: 0.9, // radians a shift can turn the wind
};

export const ENEMY = {
  maxAlive: 4,
  spawnEvery: 14, // seconds
  spawnDistance: 900,
  hull: 40,
  speed: 120,
  cannonRange: 300,
  cannonCooldown: 2.6,
  ballDamage: 8,
  gold: 45,
};

export const PORT = {
  repairCost: 12, // gold per 25 hull
  hireCost: 20, // gold per sailor
  maxCrew: 24,
  cargoCapacity: 40,
};

export const CARGO_TYPES = [
  { name: 'Rum', price: 6, colour: '#c98a2e' },
  { name: 'Spice', price: 11, colour: '#d95f43' },
  { name: 'Silk', price: 16, colour: '#7fb3d5' },
  { name: 'Powder', price: 9, colour: '#8a8f98' },
];

export const CREW_NAMES = [
  'Anne', 'Bartholomew', 'Calico', 'Diego', 'Eliza', 'Finn', 'Grace', 'Hector',
  'Isla', 'Jack', 'Kira', 'Lars', 'Mara', 'Nico', 'Opal', 'Pete', 'Quinn', 'Rosa',
  'Silas', 'Tessa', 'Umar', 'Vera', 'Will', 'Yara',
];

export const CREW_ROLES = ['Gunner', 'Rigger', 'Cook', 'Lookout', 'Carpenter', 'Sailmaker'];

export const WIN_GOLD = 1000;
export const START_GOLD = 40;
export const START_CREW = 9;

export const PALETTE = {
  seaDeep: '#0b3d5c',
  seaMid: '#14608a',
  seaLight: '#1d7ea6',
  foam: '#cfeef5',
  chart: 'rgba(207, 238, 245, 0.16)',
  parchment: '#e8d9a8',
  parchmentDark: '#c9b078',
  ink: '#2b1d0e',
  hull: '#6b4423',
  hullDark: '#4a2d16',
  deck: '#a9803e',
  sail: '#f4ead2',
  sailShade: '#d9c69a',
  enemySail: '#3a2b2b',
  enemyHull: '#2e1a1a',
  gold: '#f2c94c',
  red: '#d64545',
  green: '#4caf7d',
  panel: 'rgba(16, 32, 44, 0.88)',
  panelEdge: '#c9b078',
  text: '#f4ead2',
  muted: '#9fc3d4',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';
export const BEST_KEY = 'salt-and-smoke.best';
