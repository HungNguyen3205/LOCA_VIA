import assert from 'node:assert/strict';
import { test } from 'node:test';
import { classifyFix, pointAlong, prepareRoute, progressOn, splitAt } from '../src/lib/navigation.ts';

const path = prepareRoute({
  geometry: [[0, 0], [0.001, 0], [0.001, 0.001]],
  steps: [
    { beginIndex: 0, distanceMeters: 111.32, durationSeconds: 20 },
    { beginIndex: 1, distanceMeters: 111.32, durationSeconds: 30 },
    { beginIndex: 2, distanceMeters: 0, durationSeconds: 0 },
  ],
});

test('route preview and guidance agree on the remaining line, turn and ETA', () => {
  const before = progressOn(path, pointAlong(path, 55.66));
  assert.equal(before.nextStep, 1);
  assert.equal(Math.round(before.bearing), 90);
  assert.equal(Math.round(before.distanceToNext), 56);
  assert.equal(Math.round(before.remainingSeconds), 40);
  const after = progressOn(path, pointAlong(path, 166.98), before.segment);
  assert.equal(after.nextStep, 2);
  assert.equal(Math.round(after.bearing), 0);
  assert.equal(Math.round(after.remainingSeconds), 15);
  const { done, rest } = splitAt(path, after);
  assert.deepEqual(done.at(-1), rest[0]);
  assert.deepEqual(rest.at(-1), path.route.geometry.at(-1));
});

test('snapping to the last point from a distant street does not imply arrival', () => {
  const projected = progressOn(path, { lng: 0.003, lat: 0.001 });
  assert.equal(projected.remainingMeters, 0);
  assert.equal(classifyFix(8, 222, projected.offRoute), 'offRoute');
  assert.equal(classifyFix(8, 50, 0), 'arrived');
});

test('noisy GPS cannot trigger arrival or recalculation', () => {
  assert.equal(classifyFix(90, 0, 0), 'lowAccuracy');
  assert.equal(classifyFix(61, 300, 150), 'lowAccuracy');
  assert.equal(classifyFix(NaN, 0, 0), 'lowAccuracy');
  assert.equal(classifyFix(15, 300, 54), 'onRoute');
  assert.equal(classifyFix(15, 300, 56), 'offRoute');
});
