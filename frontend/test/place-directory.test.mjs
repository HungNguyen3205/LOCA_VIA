import assert from 'node:assert/strict';
import { test } from 'node:test';
import { canRouteTo, liveSelection, readDirectory, reconcileDirectory } from '../src/lib/place-directory.ts';

const shop = id => ({
  id: String(id), name: 'Test branch', address: 'Fixture ' + id, location: { lng: 108, lat: 16 },
});

test('a newly published shop beyond the first 200 is available exactly once', async () => {
  const rows = Array.from({ length: 201 }, (_, i) => shop(i));
  const offsets = [];
  const directory = await readDirectory(async (offset, limit) => {
    offsets.push(offset);
    return rows.slice(offset, offset + limit);
  });
  assert.deepEqual(offsets, [0, 200]);
  assert.equal(directory.length, 201);
  assert.equal(directory.at(-1).id, '200');
  const repeated = await readDirectory(async offset => offset ? rows.slice(199) : rows.slice(0, 200));
  assert.deepEqual(repeated, rows);
  await assert.rejects(readDirectory(async () => rows.slice(0, 200)), /Repeated place page/);
  await assert.rejects(readDirectory(async offset => {
    if (offset) throw Error('offline');
    return rows.slice(0, 200);
  }), /offline/);
});

test('public destinations are independent of the menu or artwork and reject invalid positions', () => {
  assert.ok(canRouteTo({ ...shop(1), status: 'APPROVED' }));
  for (const props of [{ isDemo: true }, { status: 'HIDDEN' }, { status: 'PENDING' }, { pendingPreview: true }]) {
    assert.equal(canRouteTo({ ...shop(1), ...props }), false);
  }
  for (const location of [null, {}, { lat: 0, lng: 0 }, { lat: Infinity, lng: 108 },
    { lat: 16, lng: NaN }, { lat: 108, lng: 16 }, { lat: 16, lng: 181 }, { lat: '16', lng: 108 }]) {
    assert.equal(canRouteTo({ ...shop(1), location }), false);
  }
});

test('directory refresh keeps unchanged pins, removes hidden shops and replaces moved coordinates', () => {
  const old = [shop(1), shop(2), shop(3)];
  assert.equal(reconcileDirectory(old, structuredClone(old)), old);
  const moved = { ...shop(2), location: { lng: 108.1, lat: 16.1 } };
  const updated = reconcileDirectory(old, [shop(1), moved, shop(4)]);
  assert.equal(updated[0], old[0]);
  assert.deepEqual(updated[1].location, moved.location);
  assert.deepEqual(updated.map(p => p.id), ['1', '2', '4']);
  assert.equal(liveSelection({ ...shop(2), id: 'preview-x' }, updated), '2');
  assert.equal(liveSelection(shop(3), updated), null);
});
