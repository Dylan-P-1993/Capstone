// Dungeon maps: floor squares on a parchment grid, things in the rooms, and fog that hides unexplored parts from players.

export const MAP_W = 48;
export const MAP_H = 32;
export const MAX_THINGS = 400;
export const NOTE_MAX = 200;

// Everything a GM can put in a room. Players only ever see the ones marked players: true.
export const THINGS = {
  door: { label: 'Door', players: true },
  secret: { label: 'Secret door', players: false },
  'stairs-up': { label: 'Stairs up', players: true },
  'stairs-down': { label: 'Stairs down', players: true },
  pillar: { label: 'Pillar', players: true },
  statue: { label: 'Statue', players: true },
  chest: { label: 'Chest', players: true },
  altar: { label: 'Altar', players: true },
  trap: { label: 'Trap', players: false },
  fight: { label: 'Fight', players: false },
  note: { label: 'Note', players: false },
};

// Up, right, down, left.
export const STEPS = [[0, -1], [1, 0], [0, 1], [-1, 0]];

/** The name of one square, like "3,4". */
export const cellKey = (x, y) => `${x},${y}`;
/** The x and y of a square's name. */
export const parseKey = (key) => key.split(',').map(Number);
/** Whether a square is inside the grid. */
export const onGrid = (x, y) => Number.isInteger(x) && Number.isInteger(y) && x >= 0 && x < MAP_W && y >= 0 && y < MAP_H;

/** A blank sheet of parchment. */
export const emptyMap = () => ({ floor: [], features: [], revealed: [] });

/** Keeps only real squares inside the grid, each once. */
function cleanCells(list) {
  const out = new Set();
  if (!Array.isArray(list)) return out;
  for (const key of list.slice(0, MAP_W * MAP_H)) {
    if (typeof key !== 'string') continue;
    const [x, y] = parseKey(key);
    if (onGrid(x, y)) out.add(cellKey(x, y));
  }
  return out;
}

/**
 * Tidies a map sent by the browser: squares inside the grid, known things on floor squares only (one per square),
 * and fog lifted only from floor. Anything else is dropped rather than refused, so one bad square can't lose a save.
 */
export function cleanMap(data) {
  const floor = cleanCells(data?.floor);
  const revealed = [...cleanCells(data?.revealed)].filter((key) => floor.has(key));
  const taken = new Set();
  const features = [];
  for (const f of Array.isArray(data?.features) ? data.features : []) {
    if (features.length >= MAX_THINGS) break;
    if (!f || !Object.hasOwn(THINGS, f.kind) || !onGrid(f.x, f.y)) continue;
    const key = cellKey(f.x, f.y);
    if (!floor.has(key) || taken.has(key)) continue;
    taken.add(key);
    const thing = { x: f.x, y: f.y, kind: f.kind };
    if (f.kind === 'note') thing.label = String(f.label ?? '').slice(0, NOTE_MAX);
    if (f.kind === 'fight' && Number.isInteger(f.encounterId) && f.encounterId > 0) thing.encounterId = f.encounterId;
    features.push(thing);
  }
  return { floor: [...floor], features, revealed };
}

/**
 * The room a square belongs to: every floor square you can walk to from it without passing a door.
 * Doors are part of the room but not looked through, and secret doors count as wall. Starting on a door opens both sides.
 */
export function roomAt(map, x, y) {
  const floor = new Set(map.floor);
  const start = cellKey(x, y);
  if (!floor.has(start)) return [];
  const kinds = new Map(map.features.map((f) => [cellKey(f.x, f.y), f.kind]));
  const room = new Set([start]);
  const queue = [[x, y]];
  while (queue.length) {
    const [cx, cy] = queue.pop();
    if ((cx !== x || cy !== y) && kinds.get(cellKey(cx, cy)) === 'door') continue;
    for (const [dx, dy] of STEPS) {
      const next = cellKey(cx + dx, cy + dy);
      if (!floor.has(next) || room.has(next) || kinds.get(next) === 'secret') continue;
      room.add(next);
      queue.push([cx + dx, cy + dy]);
    }
  }
  return [...room];
}

/**
 * What players are allowed to see: only floor the GM has revealed, and only the things players can see on it.
 * openings are hidden floor squares right next to revealed ones, so the map shows a way on instead of a wall there.
 * A secret door stays wall until the GM reveals it, and then it shows as a plain door.
 */
export function playerView(map) {
  const floor = new Set(map.floor);
  const shown = new Set(map.revealed.filter((key) => floor.has(key)));
  const secret = new Set(map.features.filter((f) => f.kind === 'secret').map((f) => cellKey(f.x, f.y)));
  const openings = new Set();
  for (const key of shown) {
    const [x, y] = parseKey(key);
    for (const [dx, dy] of STEPS) {
      const next = cellKey(x + dx, y + dy);
      if (floor.has(next) && !shown.has(next) && !secret.has(next)) openings.add(next);
    }
  }
  const features = map.features
    .filter((f) => shown.has(cellKey(f.x, f.y)) && (THINGS[f.kind].players || f.kind === 'secret'))
    .map((f) => ({ x: f.x, y: f.y, kind: f.kind === 'secret' ? 'door' : f.kind }));
  return { floor: [...shown], features, revealed: [...shown], openings: [...openings] };
}
