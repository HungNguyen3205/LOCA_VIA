import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { matchesFilter, normalizeVi } from '@locavia/shared';
import { canOpenDirections, canRouteTo } from '../src/lib/place-directory.ts';
import { DEV_SHOP_SITE, architectureCallouts } from '../src/components/map/architecture-sites.ts';
import { devNoodleShop, isDevNoodleShop, focusMenuItem, mapSamples } from '../src/components/map/map-menu.ts';
import { MAP_DISHES, comicDishSrc, getDish, menuDish } from '../src/components/map/dish-icons.ts';

const data = JSON.parse(readFileSync(new URL('../../data/seed/places.json', import.meta.url), 'utf8'));
const samples = mapSamples(data, true);

test('each seed place gets one pin and every menu entry can be selected by name', () => {
  assert.equal(samples.length, data.length);
  assert.equal(new Set(samples.map(p => p.id)).size, data.length);
  for (const [i, place] of samples.entries()) {
    assert.equal(place.pendingPreview, data[i].status === 'PENDING');
    assert.deepEqual(place.location, { lng: data[i].lng, lat: data[i].lat });
    assert.equal(place.previewMenu.length, data[i].menu?.length ?? 0);
    for (const [j, item] of place.previewMenu.entries()) {
      const q = normalizeVi(item.name);
      assert.ok(matchesFilter(place, { q }), item.name);
      const selected = focusMenuItem(place, q, null);
      assert.equal(selected.matchedItem, item.name);
      assert.ok(canOpenDirections(selected), item.name);
      assert.deepEqual(selected.location, place.location);
      assert.equal(item.priceVnd, data[i].menu[j].price_vnd ?? null);
    }
  }
});

test('directions work across sample categories without promoting pending pins into the public directory', () => {
  for (const pin of samples) {
    assert.ok(canOpenDirections(pin), pin.name);
    assert.equal(canRouteTo(pin), !pin.pendingPreview);
  }
  const pending = samples.find(p => p.pendingPreview);
  assert.equal(canOpenDirections({ ...pending, id: 'not-a-preview' }), false);
  assert.equal(canOpenDirections({ ...pending, status: 'HIDDEN' }), false);
  assert.equal(canOpenDirections({ ...pending, location: { lat: 0, lng: 0 } }), false);
});

test('public samples exclude pending or hidden places and unpublished prices', () => {
  const publicPins = mapSamples(data, false);
  assert.deepEqual(publicPins.map(p => p.name), data.filter(p => p.status === 'APPROVED' && p.verified_at).map(p => p.name));
  assert.deepEqual(mapSamples([{ ...data[0], status: 'HIDDEN' }, { ...data[0], verified_at: null }], true), []);
  assert.doesNotMatch(JSON.stringify(samples), /unverified_price_vnd|\bnotes\b|\bsources\b/);
});

test('dish cards have local artwork and secondary dishes can replace the main illustration', () => {
  assert.equal(new Set(MAP_DISHES.map(d => d.key)).size, MAP_DISHES.length);
  for (const dish of MAP_DISHES) {
    assert.ok(existsSync(new URL('../public' + comicDishSrc(dish), import.meta.url)), dish.key);
  }
  for (const place of samples) assert.notEqual(getDish(place.iconKey).key, 'default');
  const stall = samples.find(p => p.iconKey === 'cao-lau');
  const match = focusMenuItem(stall, '', 'mi-quang');
  assert.equal(menuDish(getDish(stall.iconKey), match.matchedItem).key, 'mi-quang');
  assert.equal(menuDish(getDish('che'), 'Kem flan').key, 'flan');
});

test('map and list use the same area and meal filters without losing a menu selection', () => {
  const published = mapSamples(data, false);
  for (const place of published) {
    const row = data.find(p => p.name === place.name && p.address === place.address);
    assert.equal(place.mealCategory, row.meal_category);
    const filters = { mealCategory: row.meal_category, district: row.district };
    const visible = published.filter(p => matchesFilter(p, filters));
    assert.ok(visible.includes(place));
    assert.ok(visible.every(p => p.district === filters.district && p.mealCategory === filters.mealCategory));
    const item = place.menuNames?.[0];
    if (item) {
      const card = focusMenuItem(place, item, null);
      assert.equal(card.matchedItem, item);
      assert.deepEqual(card.location, place.location);
    }
  }
});

test('family noodle shop uses one map label, model anchor, 25k band and a routable card', () => {
  const shop = devNoodleShop(DEV_SHOP_SITE);
  assert.equal(shop.name, 'Quán bún nhà Dev');
  assert.deepEqual(shop.location, { lng: DEV_SHOP_SITE.lng, lat: DEV_SHOP_SITE.lat });
  assert.equal(architectureCallouts.some(c => c.id === DEV_SHOP_SITE.callout.id), false);
  assert.equal(shop.priceMinVnd, 25000);
  assert.equal(shop.priceMaxVnd, 25000);
  assert.ok(shop.openingHours == null && shop.ratingAvg == null);
  for (const q of ['bun nha dev', '35 cao son phao', 'hoa an 3']) {
    assert.ok(matchesFilter(shop, { q, price: 'under30', dish: shop.dishType }));
  }
  assert.equal(matchesFilter(shop, { price: '30to60' }), false);
  assert.equal(getDish(shop.dishType).vi, 'Bún nhà Dev');
  assert.ok(canOpenDirections(shop));
  assert.ok(isDevNoodleShop({ ...shop, id: 'published', name: 'Bun nha Dev', address: '35 Đường Cao Sơn Pháo' }));
  assert.equal(isDevNoodleShop({ ...shop, id: 'other', address: '135 Cao Sơn Pháo' }), false);
});
