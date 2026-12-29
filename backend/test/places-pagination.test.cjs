const assert = require('node:assert/strict');
const { test } = require('node:test');
const { ValidationPipe } = require('@nestjs/common');
const { PlaceQueryDto } = require('../dist/modules/places/places.dto');
const { PlacesController } = require('../dist/modules/places/places.controller');
const { PlacesService } = require('../dist/modules/places/places.service');

test('public place pages have stable order and parameterized offsets', async () => {
  const db = { query: async (sql, values) => {
    assert.match(sql, /FROM studio_public_food_places/);
    assert.match(sql, /ORDER BY p.rating_count DESC, p.name ASC, p.id ASC LIMIT \$\d+ OFFSET \$\d+/);
    assert.deepEqual(values.slice(-2), [200, 200]);
    return [];
  } };
  const api = new PlacesController(new PlacesService(db, { getRelevanceWeights: () => ({}) }, {}));
  const pipe = new ValidationPipe({ transform: true, whitelist: true });
  const query = offset => pipe.transform({ offset }, { type: 'query', metatype: PlaceQueryDto });
  assert.deepEqual(await api.list(await query('200')), []);
  for (const offset of ['-1', '2.2', 'abc']) await assert.rejects(query(offset), { status: 400 });
});
