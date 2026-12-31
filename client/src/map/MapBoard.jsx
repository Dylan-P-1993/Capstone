import { useId, useRef } from 'react';
import { MAP_H, MAP_W, THINGS, cellKey, parseKey } from '../../../shared/dungeon.js';

// The size of one square in the drawing. The board scales to fit the page.
export const S = 24;
// A margin around the grid, so walls on the edge aren't cut off.
const PAD = 8;
// How long a finger stays still before its stroke erases.
const HOLD_MS = 500;
const AROUND = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];

/** A view framing the squares with 2 spare all round, at least 16 by 10, so a few rooms fill the page. */
function fitBox(floor) {
  const cells = [...floor].map(parseKey);
  const xs = cells.map(([x]) => x);
  const ys = cells.map(([, y]) => y);
  const frame = (lo, hi, least) => {
    const size = Math.max(hi - lo + 5, least);
    return [Math.floor((lo + hi + 1) / 2 - size / 2), size];
  };
  const [x, w] = frame(Math.min(...xs), Math.max(...xs), 16);
  const [y, h] = frame(Math.min(...ys), Math.max(...ys), 10);
  return `${x * S - PAD} ${y * S - PAD} ${w * S + PAD * 2} ${h * S + PAD * 2}`;
}

/** One path made of many squares, so a big room is one shape instead of hundreds. */
const squaresPath = (keys) => {
  let d = '';
  for (const key of keys) {
    const [x, y] = parseKey(key);
    d += `M${x * S} ${y * S}h${S}v${S}h-${S}z`;
  }
  return d;
};

/** The ink lines around the floor: every square edge that has no floor (or way on) beyond it. */
function wallsPath(floor, openings) {
  const open = (x, y) => floor.has(cellKey(x, y)) || openings.has(cellKey(x, y));
  let d = '';
  for (const key of floor) {
    const [x, y] = parseKey(key);
    const left = x * S;
    const top = y * S;
    if (!open(x, y - 1)) d += `M${left} ${top}h${S}`;
    if (!open(x + 1, y)) d += `M${left + S} ${top}v${S}`;
    if (!open(x, y + 1)) d += `M${left} ${top + S}h${S}`;
    if (!open(x - 1, y)) d += `M${left} ${top}v${S}`;
  }
  return d;
}

/** The empty squares right around the floor, which get the hatched stone look. */
function stoneAround(floor, openings) {
  const out = new Set();
  for (const key of floor) {
    const [x, y] = parseKey(key);
    for (const [dx, dy] of AROUND) {
      const next = cellKey(x + dx, y + dy);
      if (x + dx < 0 || y + dy < 0 || x + dx >= MAP_W || y + dy >= MAP_H) continue;
      if (!floor.has(next) && !openings.has(next)) out.add(next);
    }
  }
  return out;
}

/**
 * The dungeon drawn on parchment: hatched stone, floor squares, ink walls and the things in each room.
 * hidden is the GM's fog (floor players can't see yet). openings are ways on into fog, on the players' map.
 * When editable, onStart/onMove/onEnd get the square under the pointer, and onHover the square it rests on.
 * On a touch screen one finger draws and two fingers scroll; onCancel takes back a stroke when a second finger lands.
 * Holding one finger still, then dragging, erases, like dragging with the right mouse button.
 */
export default function MapBoard({
  floor, features, openings = new Set(), hidden = null, grid = false, preview = null, numbers = new Map(), titles = new Map(),
  editable = false, onStart, onMove, onEnd, onCancel, onHover, label, fit = false,
}) {
  const id = useId().replace(/:/g, '');
  const svg = useRef(null);
  const last = useRef(null);
  // Fingers on the map, by pointer, and whether two of them are scrolling it.
  const fingers = useRef(new Map());
  const panning = useRef(false);
  // A finger held still for a moment turns its stroke into erasing.
  const hold = useRef(null);
  const stopHold = () => {
    clearTimeout(hold.current);
    hold.current = null;
  };

  // Works out which square the pointer is over, from where it is on the scaled board.
  const cellAt = (e) => {
    const box = svg.current.getBoundingClientRect();
    const x = Math.floor((((e.clientX - box.left) / box.width) * (MAP_W * S + PAD * 2) - PAD) / S);
    const y = Math.floor((((e.clientY - box.top) / box.height) * (MAP_H * S + PAD * 2) - PAD) / S);
    return x >= 0 && y >= 0 && x < MAP_W && y < MAP_H ? [x, y] : null;
  };

  const handlers = editable && {
    onPointerDown: (e) => {
      if (e.pointerType === 'touch') {
        fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (fingers.current.size >= 2) {
          stopHold();
          // A second finger means scrolling, so whatever the first finger started drawing is taken back.
          if (last.current !== null) {
            last.current = null;
            onCancel?.();
          }
          panning.current = true;
          svg.current.setPointerCapture(e.pointerId);
          return;
        }
      }
      if (panning.current) return;
      const cell = cellAt(e);
      if (!cell || (e.button !== 0 && e.button !== 2)) return;
      e.preventDefault();
      svg.current.setPointerCapture(e.pointerId);
      last.current = cellKey(...cell);
      onStart?.(cell, e.button === 2);
      if (e.pointerType === 'touch') {
        const startKey = last.current;
        stopHold();
        hold.current = setTimeout(() => {
          hold.current = null;
          if (last.current !== startKey || panning.current) return;
          // Whatever the tap drew is taken back, and the stroke erases from here.
          onCancel?.();
          onStart?.(cell, true);
          navigator.vibrate?.(15);
        }, HOLD_MS);
      }
    },
    onPointerMove: (e) => {
      const finger = fingers.current.get(e.pointerId);
      if (finger) {
        fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (panning.current) {
          // Each finger counts for its share, so two moving together scroll as far as they moved:
          // sideways scrolls the map, up and down scrolls the page.
          const share = fingers.current.size;
          svg.current.parentElement.scrollBy({ left: -(e.clientX - finger.x) / share });
          window.scrollBy(0, -(e.clientY - finger.y) / share);
          return;
        }
      }
      const cell = cellAt(e);
      onHover?.(cell);
      if (!cell || last.current === null) return;
      const key = cellKey(...cell);
      if (key === last.current) return;
      stopHold();
      last.current = key;
      onMove?.(cell);
    },
    onPointerUp: (e) => {
      stopHold();
      fingers.current.delete(e.pointerId);
      // Drawing starts again only once every finger has been lifted.
      if (panning.current) {
        if (!fingers.current.size) panning.current = false;
        return;
      }
      if (last.current === null) return;
      last.current = null;
      onEnd?.();
    },
    onPointerCancel: (e) => {
      stopHold();
      fingers.current.delete(e.pointerId);
      if (panning.current) {
        if (!fingers.current.size) panning.current = false;
        return;
      }
      last.current = null;
      onEnd?.();
    },
    onPointerLeave: () => onHover?.(null),
    onContextMenu: (e) => e.preventDefault(),
  };

  const stone = stoneAround(floor, openings);
  const floorD = squaresPath(floor);
  const hiddenD = hidden ? squaresPath(hidden) : '';

  return (
    <svg
      ref={svg}
      className={`map-board ${editable ? 'editable' : ''}`}
      viewBox={fit && floor.size ? fitBox(floor) : `${-PAD} ${-PAD} ${MAP_W * S + PAD * 2} ${MAP_H * S + PAD * 2}`}
      role="img"
      aria-label={label}
      {...handlers}
    >
      <defs>
        <pattern id={`${id}-grid`} width={S} height={S} patternUnits="userSpaceOnUse">
          <path d={`M${S} 0H0V${S}`} fill="none" stroke="#b39770" strokeWidth="0.8" />
        </pattern>
        <pattern id={`${id}-hatch`} width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="7" stroke="#5b4636" strokeWidth="1.3" />
        </pattern>
        <pattern id={`${id}-fog`} width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)">
          <rect width="10" height="10" fill="rgba(43, 29, 20, 0.32)" />
          <line x1="0" y1="0" x2="0" y2="10" stroke="rgba(43, 29, 20, 0.35)" strokeWidth="3" />
        </pattern>
        <radialGradient id={`${id}-mist`}>
          <stop offset="0" stopColor="#fbf5e6" stopOpacity="1" />
          <stop offset="0.45" stopColor="#fbf5e6" stopOpacity="0.7" />
          <stop offset="1" stopColor="#fbf5e6" stopOpacity="0" />
        </radialGradient>
      </defs>

      {grid && <rect width={MAP_W * S} height={MAP_H * S} fill={`url(#${id}-grid)`} opacity="0.55" />}
      <path d={squaresPath(stone)} fill={`url(#${id}-hatch)`} opacity="0.5" />
      <path d={floorD} fill="#fbf5e6" />
      <path d={floorD} fill={`url(#${id}-grid)`} />
      {[...openings].map((key) => {
        const [x, y] = parseKey(key);
        return <rect key={key} x={x * S - S / 2} y={y * S - S / 2} width={S * 2} height={S * 2} fill={`url(#${id}-mist)`} />;
      })}

      {features.map((f) => (
        <Thing key={cellKey(f.x, f.y)} f={f} floor={floor} number={numbers.get(cellKey(f.x, f.y))}
          title={titles.get(cellKey(f.x, f.y)) ?? THINGS[f.kind].label} />
      ))}

      {hiddenD && <path d={hiddenD} fill={`url(#${id}-fog)`} pointerEvents="none" />}
      <path d={wallsPath(floor, openings)} fill="none" stroke="#2b1d14" strokeWidth="3.5" strokeLinecap="square" />

      {preview && (
        <path d={squaresPath(preview.cells)} pointerEvents="none"
          fill={preview.erase ? 'rgba(142, 43, 30, 0.3)' : 'rgba(47, 74, 107, 0.25)'}
          stroke={preview.erase ? '#8e2b1e' : '#2f4a6b'} strokeWidth="1" strokeDasharray="3 2" />
      )}
    </svg>
  );
}

/** Which way a passage runs through a door square, so the door is drawn across it. */
function runsAcross(floor, x, y) {
  const sideways = floor.has(cellKey(x - 1, y)) || floor.has(cellKey(x + 1, y));
  const upDown = floor.has(cellKey(x, y - 1)) || floor.has(cellKey(x, y + 1));
  return sideways && !upDown;
}

/** One thing in a room, drawn in old map style inside its square. */
function Thing({ f, floor, number, title }) {
  const x = f.x * S;
  const y = f.y * S;
  const cx = x + S / 2;
  const cy = y + S / 2;
  const ink = '#2b1d14';
  const red = '#8e2b1e';
  let body;
  switch (f.kind) {
    case 'door':
    case 'secret': {
      const across = runsAcross(floor, f.x, f.y);
      const bar = across
        ? { x: cx - 3.5, y: y + 2, width: 7, height: S - 4 }
        : { x: x + 2, y: cy - 3.5, width: S - 4, height: 7 };
      body = f.kind === 'door'
        ? <rect {...bar} fill="#e8d6ad" stroke={ink} strokeWidth="1.6" />
        : (
          <>
            <rect {...bar} fill="none" stroke={red} strokeWidth="1.2" strokeDasharray="2 2" />
            <text x={cx} y={cy + 4.5} textAnchor="middle" fontSize="13" fontFamily="var(--caps)" fill={red}>S</text>
          </>
        );
      break;
    }
    case 'stairs-up':
    case 'stairs-down': {
      const up = f.kind === 'stairs-up';
      body = (
        <>
          {[0, 1, 2, 3, 4].map((i) => {
            const inset = up ? i * 1.6 : (4 - i) * 1.6;
            return <line key={i} x1={x + 3 + inset} x2={x + S - 3 - inset} y1={y + 4 + i * 4} y2={y + 4 + i * 4} stroke={ink} strokeWidth="1.4" />;
          })}
        </>
      );
      break;
    }
    case 'pillar':
      body = <circle cx={cx} cy={cy} r={S * 0.3} fill={ink} />;
      break;
    case 'statue':
      body = (
        <path fill="#e8d6ad" stroke={ink} strokeWidth="1.4" strokeLinejoin="round"
          d={`M${cx} ${y + 3}l2.6 6.2 6.6.5-5 4.3 1.6 6.5-5.8-3.5-5.8 3.5 1.6-6.5-5-4.3 6.6-.5z`} />
      );
      break;
    case 'chest':
      body = (
        <>
          <rect x={x + 5} y={y + 7} width={S - 10} height={S - 13} rx="1.5" fill="#9a6a3a" stroke={ink} strokeWidth="1.4" />
          <line x1={x + 5} x2={x + S - 5} y1={y + 11} y2={y + 11} stroke={ink} strokeWidth="1.2" />
        </>
      );
      break;
    case 'altar':
      body = (
        <>
          <rect x={x + 3} y={y + 6} width={S - 6} height={S - 12} fill="#c9b088" stroke={ink} strokeWidth="1.4" />
          <path d={`M${cx} ${y + 8}v8M${cx - 3} ${y + 11}h6`} stroke={ink} strokeWidth="1.4" />
        </>
      );
      break;
    case 'trap':
      body = (
        <>
          <rect x={x + 3} y={y + 3} width={S - 6} height={S - 6} fill="none" stroke={red} strokeWidth="1.2" strokeDasharray="2.5 2" />
          <text x={cx} y={cy + 5} textAnchor="middle" fontSize="14" fontFamily="var(--caps)" fill={red}>T</text>
        </>
      );
      break;
    case 'fight':
      body = (
        <g stroke={red} strokeWidth="2" strokeLinecap="round">
          <path d={`M${x + 5} ${y + 5}L${x + S - 5} ${y + S - 5}M${x + S - 5} ${y + 5}L${x + 5} ${y + S - 5}`} />
          <path d={`M${x + 4} ${y + S - 10}l6 6M${x + S - 4} ${y + S - 10}l-6 6`} strokeWidth="1.6" />
        </g>
      );
      break;
    case 'note':
      body = (
        <>
          <circle cx={cx} cy={cy} r={S * 0.38} fill={red} />
          <text x={cx} y={cy + 4.2} textAnchor="middle" fontSize="12" fontFamily="var(--body)" fontWeight="700" fill="#f6ecd4">
            {number ?? '?'}
          </text>
        </>
      );
      break;
    default:
      body = null;
  }
  return (
    <g className="map-thing">
      <title>{title}</title>
      {body}
    </g>
  );
}

/** A thing's picture on its own, for the buttons that choose what to place. */
export function ThingIcon({ kind }) {
  return (
    <svg className="thing-icon" viewBox={`0 0 ${S} ${S}`} width="24" height="24" aria-hidden="true">
      <Thing f={{ x: 0, y: 0, kind }} floor={new Set()} number={1} title={THINGS[kind].label} />
    </svg>
  );
}
