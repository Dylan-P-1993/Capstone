import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { ErrorNote } from '../components/Loading.jsx';
import MapBoard, { ThingIcon } from './MapBoard.jsx';
import { SHAPES, placeShape, squaresBetween } from './shapes.js';
import { THINGS, cellKey, onGrid, playerView, roomAt } from '../../../shared/dungeon.js';

const SAVE_AFTER_MS = 500;
const UNDO_STEPS = 60;
const MODES = [['build', 'Build'], ['things', 'Things'], ['fog', 'Fog of war']];
const BUILD_TOOLS = [['shape', 'Shapes'], ['paint', 'Paint squares'], ['erase', 'Erase']];
const FOG_TOOLS = [['room', 'Reveal a room'], ['reveal', 'Reveal squares'], ['hide', 'Hide squares']];

/** The map as sets, which are quick to change while drawing. */
const toState = (map) => ({
  floor: new Set(map.floor),
  things: new Map(map.features.map((f) => [cellKey(f.x, f.y), f])),
  revealed: new Set(map.revealed),
});
/** The map as plain lists, ready to save. */
const toData = (s) => ({ floor: [...s.floor], features: [...s.things.values()], revealed: [...s.revealed] });

/** Whether two copies of the map hold exactly the same squares and things. */
function sameMap(a, b) {
  if (a.floor.size !== b.floor.size || a.revealed.size !== b.revealed.size || a.things.size !== b.things.size) return false;
  for (const key of a.floor) if (!b.floor.has(key)) return false;
  for (const key of a.revealed) if (!b.revealed.has(key)) return false;
  for (const [key, f] of a.things) if (b.things.get(key) !== f) return false;
  return true;
}

/** Notes are numbered top to bottom, then left to right, like the key on an old map. */
function numberNotes(things) {
  const notes = [...things.values()].filter((f) => f.kind === 'note').sort((a, b) => a.y - b.y || a.x - b.x);
  return new Map(notes.map((f, i) => [cellKey(f.x, f.y), i + 1]));
}

/**
 * The GM's map editor: build rooms on the parchment, put things in them, and lift the fog as the party explores.
 * Every change saves by itself a moment later.
 */
export default function MapEditor({ campaignId, initial, fights }) {
  const path = `/campaigns/${campaignId}/maps/${initial.id}`;
  const [map, setMap] = useState(() => toState(initial));
  const mapRef = useRef(map);
  const [mode, setMode] = useState('build');
  const [buildTool, setBuildTool] = useState('shape');
  const [shapeIndex, setShapeIndex] = useState(1);
  const [turns, setTurns] = useState(0);
  const [thing, setThing] = useState('door');
  const [noteText, setNoteText] = useState('');
  const [fightId, setFightId] = useState('');
  const [fogTool, setFogTool] = useState('room');
  const [hover, setHover] = useState(null);
  const [peek, setPeek] = useState(false);
  const [message, setMessage] = useState(null);
  const [roomFound, setRoomFound] = useState(null);
  const [status, setStatus] = useState('saved');
  const [saveError, setSaveError] = useState(null);
  const history = useRef({ past: [], future: [] });
  const [steps, setSteps] = useState({ past: 0, future: 0 });
  const stroke = useRef(null);

  // ---------- Saving ----------
  const dirty = useRef(false);
  const saving = useRef(false);
  const timer = useRef(null);

  const save = useCallback(async () => {
    clearTimeout(timer.current);
    if (saving.current || !dirty.current) return;
    saving.current = true;
    dirty.current = false;
    setStatus('saving');
    try {
      await api(path, { method: 'PATCH', body: { data: toData(mapRef.current) } });
      setSaveError(null);
      setStatus(dirty.current ? 'unsaved' : 'saved');
    } catch (err) {
      dirty.current = true;
      setSaveError(err);
      setStatus('unsaved');
      return;
    } finally {
      saving.current = false;
    }
    if (dirty.current) timer.current = setTimeout(save, SAVE_AFTER_MS);
  }, [path]);

  const changed = useCallback(() => {
    dirty.current = true;
    setStatus('unsaved');
    clearTimeout(timer.current);
    timer.current = setTimeout(save, SAVE_AFTER_MS);
  }, [save]);

  // Saves anything left when the page closes, and warns before leaving the site with unsaved changes.
  useEffect(() => {
    const warn = (e) => {
      if (dirty.current) e.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => {
      window.removeEventListener('beforeunload', warn);
      clearTimeout(timer.current);
      if (dirty.current) api(path, { method: 'PATCH', body: { data: toData(mapRef.current) } }).catch(() => {});
    };
  }, [path]);

  // ---------- Changing the map ----------
  const show = (next) => {
    mapRef.current = next;
    setMap(next);
  };

  /** Changes the map as part of the current stroke. Undo takes back a whole stroke at once. */
  const edit = (change) => {
    const s = mapRef.current;
    const next = { floor: new Set(s.floor), things: new Map(s.things), revealed: new Set(s.revealed) };
    change(next);
    if (!sameMap(next, s)) show(next);
  };

  /** Remembers how the map looked before a change, for Undo. */
  const remember = (before) => {
    const h = history.current;
    h.past = [...h.past.slice(-UNDO_STEPS + 1), before];
    h.future = [];
    setSteps({ past: h.past.length, future: h.future.length });
  };

  const undo = useCallback(() => {
    const h = history.current;
    if (!h.past.length) return;
    h.future = [mapRef.current, ...h.future];
    const before = h.past[h.past.length - 1];
    h.past = h.past.slice(0, -1);
    mapRef.current = before;
    setMap(before);
    setSteps({ past: h.past.length, future: h.future.length });
    changed();
  }, [changed]);

  const redo = useCallback(() => {
    const h = history.current;
    if (!h.future.length) return;
    h.past = [...h.past, mapRef.current];
    const [after, ...rest] = h.future;
    h.future = rest;
    mapRef.current = after;
    setMap(after);
    setSteps({ past: h.past.length, future: h.future.length });
    changed();
  }, [changed]);

  /** A change that isn't a drag, like Reveal all. */
  const oneChange = (change) => {
    const before = mapRef.current;
    edit(change);
    if (mapRef.current !== before) {
      remember(before);
      changed();
    }
  };

  const addFloor = (next, cells) => {
    for (const [x, y] of cells) if (onGrid(x, y)) next.floor.add(cellKey(x, y));
  };
  const removeFloor = (next, cells) => {
    for (const [x, y] of cells) {
      const key = cellKey(x, y);
      next.floor.delete(key);
      next.things.delete(key);
      next.revealed.delete(key);
    }
  };
  const fog = (next, cells, reveal) => {
    for (const [x, y] of cells) {
      const key = cellKey(x, y);
      if (!next.floor.has(key)) continue;
      if (reveal) next.revealed.add(key);
      else next.revealed.delete(key);
    }
  };

  const fightName = (id) => fights.find((f) => f.id === id)?.name;

  /** Puts the chosen thing in a square, or takes it away if the same thing is already there. */
  const placeThing = (next, [x, y]) => {
    const key = cellKey(x, y);
    if (!next.floor.has(key)) {
      setMessage('Things go on floor squares. Build a room there first.');
      return;
    }
    const there = next.things.get(key);
    if (thing === 'fight' && !fightId) {
      setMessage('Pick which fight goes here first.');
      return;
    }
    const placed = { x, y, kind: thing };
    if (thing === 'note') placed.label = noteText.trim();
    if (thing === 'fight') placed.encounterId = Number(fightId);
    const same = there && there.kind === thing
      && (thing !== 'note' || there.label === placed.label)
      && (thing !== 'fight' || there.encounterId === placed.encounterId);
    if (same) next.things.delete(key);
    else next.things.set(key, placed);
  };

  /** Shows what's in a room the GM just revealed, so a fight there is one click away. */
  const noteRoom = (cells, revealed) => {
    const inside = new Set(cells);
    const found = [...mapRef.current.things.values()].filter(
      (f) => inside.has(cellKey(f.x, f.y)) && ['fight', 'trap', 'note', 'secret'].includes(f.kind));
    setRoomFound({ count: cells.length, revealed, things: found });
  };

  // ---------- Pointer strokes ----------
  const brush = (cells, erase) => {
    if (mode === 'build') {
      if (erase || buildTool === 'erase') edit((next) => removeFloor(next, cells));
      else if (buildTool === 'paint') edit((next) => addFloor(next, cells));
    } else if (mode === 'fog' && fogTool !== 'room') {
      const reveal = fogTool === 'reveal' ? !erase : erase;
      edit((next) => fog(next, cells, reveal));
    } else if (mode === 'things' && (erase || thing === 'remove')) {
      edit((next) => cells.forEach(([x, y]) => next.things.delete(cellKey(x, y))));
    }
  };

  const onStart = (cell, erase) => {
    setMessage(null);
    stroke.current = { before: mapRef.current, last: cell };
    if (mode === 'build' && buildTool === 'shape' && !erase) {
      edit((next) => addFloor(next, placeShape(SHAPES[shapeIndex], turns, ...cell)));
    } else if (mode === 'things' && !erase && thing !== 'remove') {
      edit((next) => placeThing(next, cell));
    } else if (mode === 'fog' && fogTool === 'room') {
      const room = roomAt(toData(mapRef.current), ...cell);
      if (!room.length) {
        setMessage('Click a room or corridor to reveal it.');
        return;
      }
      // A room that's already fully revealed gets hidden again.
      const reveal = erase ? false : !room.every((key) => mapRef.current.revealed.has(key));
      edit((next) => room.forEach((key) => (reveal ? next.revealed.add(key) : next.revealed.delete(key))));
      noteRoom(room, reveal);
    } else {
      brush([cell], erase);
    }
    stroke.current.erase = erase;
  };

  const onMove = (cell) => {
    const s = stroke.current;
    if (!s) return;
    const dragging = (mode === 'build' && (buildTool !== 'shape' || s.erase))
      || (mode === 'fog' && fogTool !== 'room')
      || (mode === 'things' && (s.erase || thing === 'remove'));
    if (dragging) brush([s.last, ...squaresBetween(s.last, cell)], s.erase);
    s.last = cell;
  };

  // A second finger landed to scroll the map, so the stroke the first one started is taken back.
  const onCancel = () => {
    const s = stroke.current;
    stroke.current = null;
    if (s) show(s.before);
  };

  const onEnd = () => {
    const s = stroke.current;
    stroke.current = null;
    if (!s || mapRef.current === s.before) return;
    remember(s.before);
    changed();
  };

  // ---------- Keys: Q and E change shape, R turns it, Ctrl+Z undoes ----------
  useEffect(() => {
    const onKey = (e) => {
      if (e.target.closest?.('input, textarea, select')) return;
      const key = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && key === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if ((e.ctrlKey || e.metaKey) && key === 'y') {
        e.preventDefault();
        redo();
      } else if (e.ctrlKey || e.metaKey || e.altKey) {
        return;
      } else if (key === 'q' || key === 'e') {
        setMode('build');
        setBuildTool('shape');
        setShapeIndex((i) => (i + (key === 'e' ? 1 : SHAPES.length - 1)) % SHAPES.length);
      } else if (key === 'r') {
        setTurns((t) => (t + 1) % 4);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [undo, redo]);

  // ---------- What to draw ----------
  const data = useMemo(() => toData(map), [map]);
  const view = useMemo(() => (peek ? playerView(data) : null), [peek, data]);
  const numbers = useMemo(() => numberNotes(map.things), [map.things]);
  const hidden = useMemo(() => new Set([...map.floor].filter((key) => !map.revealed.has(key))), [map]);

  const titles = new Map();
  for (const [key, f] of map.things) {
    if (f.kind === 'note') titles.set(key, `${numbers.get(key)}. ${f.label || 'Note'}`);
    if (f.kind === 'fight') titles.set(key, `Fight: ${fightName(f.encounterId) ?? 'no fight picked'}`);
  }

  let preview = null;
  if (hover && !peek) {
    if (mode === 'build' && buildTool === 'shape') {
      preview = { cells: placeShape(SHAPES[shapeIndex], turns, ...hover).filter(([x, y]) => onGrid(x, y)).map(([x, y]) => cellKey(x, y)) };
    } else if (mode === 'fog' && fogTool === 'room') {
      const room = roomAt(data, ...hover);
      if (room.length) preview = { cells: room };
    } else {
      const erase = (mode === 'build' && buildTool === 'erase') || (mode === 'things' && thing === 'remove') || (mode === 'fog' && fogTool === 'hide');
      preview = { cells: [cellKey(...hover)], erase };
    }
  }

  const notes = [...map.things.entries()].filter(([, f]) => f.kind === 'note').sort((a, b) => numbers.get(a[0]) - numbers.get(b[0]));
  const placedFights = [...map.things.entries()].filter(([, f]) => f.kind === 'fight');
  const setNote = (key, label) => oneChange((next) => next.things.set(key, { ...next.things.get(key), label: label.slice(0, 200) }));
  const removeThing = (key) => oneChange((next) => next.things.delete(key));
  const fightLink = (id) => `/campaigns/${campaignId}/combat?fight=${id}`;
  const revealedCount = [...map.floor].filter((key) => map.revealed.has(key)).length;

  return (
    <div className="map-editor">
      <div className="map-toolbar" role="toolbar" aria-label="Map tools">
        <div className="map-modes" role="group" aria-label="What to do">
          {MODES.map(([value, label]) => (
            <button key={value} type="button" className={`map-mode ${mode === value ? 'on' : ''}`} aria-pressed={mode === value}
              onClick={() => { setMode(value); setMessage(null); }} disabled={peek}>
              {label}
            </button>
          ))}
        </div>
        <div className="map-history">
          <button type="button" className="button small ghost" onClick={undo} disabled={!steps.past}>Undo</button>
          <button type="button" className="button small ghost" onClick={redo} disabled={!steps.future}>Redo</button>
          <label className="map-peek">
            <input type="checkbox" checked={peek} onChange={(e) => setPeek(e.target.checked)} /> Players’ view
          </label>
          <span className={`map-status ${status}`} role="status">
            {status === 'saved' ? 'Saved' : status === 'saving' ? 'Saving…' : 'Not saved yet'}
          </span>
        </div>
      </div>

      {!peek && mode === 'build' && (
        <div className="map-palette">
          <ToolButtons tools={BUILD_TOOLS} value={buildTool} onChange={setBuildTool} label="Build tools" />
          {buildTool === 'shape' && (
            <div className="shape-picker" role="group" aria-label="Shapes">
              {SHAPES.map((shape, i) => (
                <button key={shape.name} type="button" className={`chip-button ${i === shapeIndex ? 'on' : ''}`}
                  aria-pressed={i === shapeIndex} onClick={() => setShapeIndex(i)}>
                  {shape.name}
                </button>
              ))}
              <button type="button" className="chip-button" onClick={() => setTurns((t) => (t + 1) % 4)}>Turn ↻</button>
            </div>
          )}
          <p className="map-hint muted small">
            {/* A phone only gets the touch half, a computer only the mouse and keys half. */}
            <span className="mouse-only">
              {buildTool === 'shape' && 'Click to place the shape. Q and E change shape, R turns it. '}
              {buildTool === 'paint' && 'Click and drag to paint floor. '}
              {buildTool === 'erase' && 'Click and drag to erase. '}
              Right-click and drag erases with any tool.{' '}
            </span>
            <span className="touch-only">
              {buildTool === 'shape' && 'Tap to place the shape, and Turn ↻ turns it. '}
              {buildTool === 'paint' && 'Drag with one finger to paint floor. '}
              {buildTool === 'erase' && 'Drag with one finger to erase. '}
              Press and hold then drag to erase with any tool, and scroll the map with two fingers.{' '}
            </span>
            <button type="button" className="link-button" onClick={() => window.confirm('Clear the whole map? You can undo this.') && oneChange((next) => {
              next.floor.clear();
              next.things.clear();
              next.revealed.clear();
            })}>
              Clear the map
            </button>
          </p>
        </div>
      )}

      {!peek && mode === 'things' && (
        <div className="map-palette">
          <div className="thing-picker" role="group" aria-label="Things">
            {Object.entries(THINGS).map(([kind, t]) => (
              <button key={kind} type="button" className={`thing-button ${thing === kind ? 'on' : ''}`} aria-pressed={thing === kind}
                onClick={() => setThing(kind)} title={t.players ? 'Players can see this once revealed' : 'Only you can see this'}>
                <ThingIcon kind={kind} />
                <span>{t.label}{!t.players && <em className="gm-only"> (GM)</em>}</span>
              </button>
            ))}
            <button type="button" className={`thing-button ${thing === 'remove' ? 'on' : ''}`} aria-pressed={thing === 'remove'}
              onClick={() => setThing('remove')}>
              <span className="remove-x" aria-hidden="true">×</span>
              <span>Remove</span>
            </button>
          </div>
          {thing === 'note' && (
            <label className="map-field">
              Note text
              <input value={noteText} maxLength={200} onChange={(e) => setNoteText(e.target.value)}
                placeholder="What the party finds here" />
            </label>
          )}
          {thing === 'fight' && (
            fights.length ? (
              <label className="map-field">
                Which fight
                <select value={fightId} onChange={(e) => setFightId(e.target.value)}>
                  <option value="">Pick a fight…</option>
                  {fights.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
                </select>
              </label>
            ) : (
              <p className="muted small">
                No fights in this campaign yet. Make one on the <Link to={`/campaigns/${campaignId}/combat`}>Encounters</Link> page first.
              </p>
            )
          )}
          <p className="map-hint muted small">
            Click a floor square to put it there, and click it again to take it away. Things marked GM stay hidden from players.
          </p>
        </div>
      )}

      {!peek && mode === 'fog' && (
        <div className="map-palette">
          <ToolButtons tools={FOG_TOOLS} value={fogTool} onChange={setFogTool} label="Fog tools" />
          <button type="button" className="button small ghost" onClick={() => oneChange((next) => next.floor.forEach((key) => next.revealed.add(key)))}>
            Reveal all
          </button>
          <button type="button" className="button small ghost" onClick={() => oneChange((next) => next.revealed.clear())}>
            Hide all
          </button>
          <p className="map-hint muted small">
            {fogTool === 'room' ? 'Click a room to reveal it, up to its doors. Click it again to hide it. ' : 'Click and drag over squares. '}
            Shaded floor is hidden from players. {revealedCount} of {map.floor.size} squares revealed.
          </p>
        </div>
      )}

      {peek && <p className="map-hint muted small">This is what your players see. Untick Players’ view to keep editing.</p>}
      {message && <p className="map-message" role="alert">{message}</p>}
      {roomFound && mode === 'fog' && !peek && (
        <RoomFound found={roomFound} numbers={numbers} fightName={fightName} fightLink={fightLink} onClose={() => setRoomFound(null)} />
      )}
      <ErrorNote error={saveError} onRetry={save} />

      <div className="map-frame">
        <MapBoard
          floor={view ? new Set(view.floor) : map.floor}
          features={view ? view.features : data.features}
          openings={view ? new Set(view.openings) : undefined}
          hidden={view ? null : hidden}
          grid={!view}
          preview={preview}
          numbers={numbers}
          titles={titles}
          editable={!peek}
          onStart={onStart}
          onMove={onMove}
          onEnd={onEnd}
          onCancel={onCancel}
          onHover={setHover}
          label={`Dungeon map: ${map.floor.size} floor squares, ${revealedCount} revealed to players`}
        />
      </div>

      {(notes.length > 0 || placedFights.length > 0) && (
        <div className="map-key">
          {notes.length > 0 && (
            <section>
              <h2>Key</h2>
              <ol className="map-notes">
                {notes.map(([key, f]) => (
                  <li key={`${key}:${f.label}`} value={numbers.get(key)}>
                    <input aria-label={`Note ${numbers.get(key)}`} defaultValue={f.label} maxLength={200}
                      placeholder="What the party finds here" onBlur={(e) => e.target.value !== f.label && setNote(key, e.target.value)} />
                    <button type="button" className="link-button" onClick={() => removeThing(key)}>Remove</button>
                  </li>
                ))}
              </ol>
            </section>
          )}
          {placedFights.length > 0 && (
            <section>
              <h2>Fights on this map</h2>
              <ul className="plain-list">
                {placedFights.map(([key, f]) => (
                  <li key={key}>
                    {fightName(f.encounterId) ? (
                      <>{fightName(f.encounterId)} · <Link to={fightLink(f.encounterId)}>Open the fight</Link></>
                    ) : (
                      <span className="muted">A fight that was deleted</span>
                    )}
                    <button type="button" className="link-button" onClick={() => removeThing(key)}>Remove</button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </div>
  );
}

/** A row of buttons where one is chosen, like the build tools. */
function ToolButtons({ tools, value, onChange, label }) {
  return (
    <div className="tool-buttons" role="group" aria-label={label}>
      {tools.map(([v, text]) => (
        <button key={v} type="button" className={`chip-button ${value === v ? 'on' : ''}`} aria-pressed={value === v} onClick={() => onChange(v)}>
          {text}
        </button>
      ))}
    </div>
  );
}

/** After revealing a room: how big it was, and any fight, trap, note or secret door inside it. */
function RoomFound({ found, numbers, fightName, fightLink, onClose }) {
  const describe = (f) => {
    if (f.kind === 'fight') {
      const name = fightName(f.encounterId);
      return name ? <>Fight: {name} · <Link to={fightLink(f.encounterId)}>Open the fight</Link></> : 'A fight that was deleted';
    }
    if (f.kind === 'note') return `Note ${numbers.get(cellKey(f.x, f.y))}: ${f.label || 'no text'}`;
    return THINGS[f.kind].label;
  };
  return (
    <div className="room-found" role="status">
      <p>
        {found.revealed ? 'Revealed' : 'Hid'} {found.count} {found.count === 1 ? 'square' : 'squares'}.
        {found.revealed && found.things.length > 0 && ' In this room:'}
        <button type="button" className="notice-x" onClick={onClose} aria-label="Dismiss">×</button>
      </p>
      {found.revealed && found.things.length > 0 && (
        <ul className="plain-list">
          {found.things.map((f) => <li key={cellKey(f.x, f.y)}>{describe(f)}</li>)}
        </ul>
      )}
    </div>
  );
}
