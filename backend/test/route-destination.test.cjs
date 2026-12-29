const assert = require('node:assert/strict');
const { test } = require('node:test');
const { RoutingService } = require('../dist/modules/routing/routing.service');

test('moving the destination a few meters invalidates its cached route', async t => {
  const service = new RoutingService();
  const destinations = [];
  t.mock.method(global, 'fetch', async (_url, options) => {
    const { locations } = JSON.parse(options.body);
    destinations.push(locations[1]);
    return Response.json({ trip: {
      summary: { length: 1, time: 100 },
      legs: [{ shape: '??AA', maneuvers: [] }],
    } });
  });
  const request = { mode: 'walk', from: { lat: 16, lng: 108 }, to: { lat: 16.01, lng: 108.01 } };
  await service.route(request);
  await service.route(request);
  await service.route({ ...request, to: { ...request.to, lng: 108.01003 } });
  assert.deepEqual(destinations, [{ lat: 16.01, lon: 108.01 }, { lat: 16.01, lon: 108.01003 }]);
});
