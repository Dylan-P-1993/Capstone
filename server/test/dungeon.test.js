import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanMap, roomAt, playerView, cellKey, MAP_W } from '../../shared/dungeon.js';

// Two 3x3 rooms joined by a one-square corridor with a door in it: room A at x 0-2, door at x 3, room B at x 4-6.
const rect = (x0, y0, w, h) => {
  const out = [];
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) out.push(cellKey(x, y));
  return out;
};
const twoRooms = (kind = 'door') => ({
  floor: [...rect(0, 0, 3, 3), '3,1', ...rect(4, 0, 3, 3)],
  features: [{ x: 3, y: 1, kind }, { x: 5, y: 1, kind: 'trap' }, { x: 1, y: 1, kind: 'chest' }],
  revealed: [],
});

test('cleaning a map drops squares off the grid, unknown things and things off the floor', () => {
  const map = cleanMap({
    floor: ['0,0', '1,0', '1,0', `${MAP_W},0`, '-1,2', 'x', 7],
    features: [
      { x: 0, y: 0, kind: 'chest' },
      { x: 0, y: 0, kind: 'statue' },
      { x: 1, y: 0, kind: 'dragon' },
      { x: 5, y: 5, kind: 'pillar' },
      { x: '1', y: 0, kind: 'pillar' },
    ],
    revealed: ['0,0', '9,9'],
  });
  assert.deepEqual(map.floor, ['0,0', '1,0']);
  assert.deepEqual(map.features, [{ x: 0, y: 0, kind: 'chest' }]);
  assert.deepEqual(map.revealed, ['0,0']);
  assert.deepEqual(cleanMap(null), { floor: [], features: [], revealed: [] });
});

test('notes keep their text and fights keep their encounter', () => {
  const map = cleanMap({
    floor: ['0,0', '1,0'],
    features: [{ x: 0, y: 0, kind: 'note', label: 'x'.repeat(500) }, { x: 1, y: 0, kind: 'fight', encounterId: 4, label: 'no' }],
  });
  assert.equal(map.features[0].label.length, 200);
  assert.deepEqual(map.features[1], { x: 1, y: 0, kind: 'fight', encounterId: 4 });
});

test('a room stops at doors and treats secret doors as wall', () => {
  const room = roomAt(twoRooms(), 0, 0);
  assert.equal(room.length, 10);
  assert.ok(room.includes('3,1'));
  assert.ok(!room.includes('4,1'));
  assert.equal(roomAt(twoRooms('secret'), 0, 0).length, 9);
  assert.deepEqual(roomAt(twoRooms(), 9, 9), []);
});

test('starting on a door opens the rooms on both sides', () => {
  assert.equal(roomAt(twoRooms(), 3, 1).length, 19);
});

test('players only see revealed floor and the things they are allowed to see', () => {
  const map = twoRooms();
  map.revealed = roomAt(map, 0, 0);
  const view = playerView(map);
  assert.equal(view.floor.length, 10);
  assert.deepEqual(view.features.map((f) => f.kind).sort(), ['chest', 'door']);
  // The square past the door is a way on, not a wall.
  assert.deepEqual(view.openings, ['4,1']);

  map.revealed = [...map.revealed, ...rect(4, 0, 3, 3)];
  assert.ok(!playerView(map).features.some((f) => f.kind === 'trap'));
});

test('a hidden secret door looks like wall to players, and like a door once revealed', () => {
  const map = twoRooms('secret');
  map.revealed = roomAt(map, 0, 0);
  const hidden = playerView(map);
  assert.deepEqual(hidden.openings, []);
  assert.ok(!hidden.features.some((f) => f.x === 3));

  map.revealed.push('3,1');
  const found = playerView(map);
  assert.deepEqual(found.features.find((f) => f.x === 3), { x: 3, y: 1, kind: 'door' });
  assert.deepEqual(found.openings, ['4,1']);
});
