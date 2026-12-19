// Ready-made rooms and corridors to stamp onto the map. Each is a list of [x, y] squares.

const rect = (w, h) => {
  const out = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) out.push([x, y]);
  return out;
};

const round = (size) => {
  const mid = (size - 1) / 2;
  const reach = (size / 2) ** 2;
  return rect(size, size).filter(([x, y]) => (x - mid) ** 2 + (y - mid) ** 2 <= reach);
};

const line = (n) => rect(n, 1);

export const SHAPES = [
  { name: 'Small room', cells: rect(3, 3) },
  { name: 'Room', cells: rect(5, 5) },
  { name: 'Long room', cells: rect(7, 4) },
  { name: 'Great hall', cells: rect(9, 7) },
  { name: 'Round room', cells: round(7) },
  { name: 'Corridor', cells: line(6) },
  { name: 'Corner', cells: [...line(4), [3, 1], [3, 2], [3, 3]] },
  { name: 'T-junction', cells: [...line(7), [3, 1], [3, 2], [3, 3]] },
  { name: 'Crossroads', cells: [...line(7), [3, -3], [3, -2], [3, -1], [3, 1], [3, 2], [3, 3]] },
];

/** Turns a shape a quarter turn clockwise, as many times as asked. */
function turn(cells, turns) {
  let out = cells;
  for (let i = 0; i < turns % 4; i++) out = out.map(([x, y]) => [-y, x]);
  return out;
}

/** The squares a shape covers when centered on one square. */
export function placeShape(shape, turns, cx, cy) {
  const cells = turn(shape.cells, turns);
  const xs = cells.map(([x]) => x);
  const ys = cells.map(([, y]) => y);
  const ox = Math.floor((Math.min(...xs) + Math.max(...xs)) / 2);
  const oy = Math.floor((Math.min(...ys) + Math.max(...ys)) / 2);
  return cells.map(([x, y]) => [cx + x - ox, cy + y - oy]);
}

/** The squares on a straight line between two squares, so a fast drag doesn't leave gaps. */
export function squaresBetween([x0, y0], [x1, y1]) {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
  const out = [];
  for (let i = 1; i <= steps; i++) {
    out.push([Math.round(x0 + ((x1 - x0) * i) / steps), Math.round(y0 + ((y1 - y0) * i) / steps)]);
  }
  return out;
}
