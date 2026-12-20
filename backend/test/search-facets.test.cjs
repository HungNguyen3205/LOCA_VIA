const assert = require('node:assert/strict');
const { test } = require('node:test');
const { facetCounts, matchesFilter } = require('@locavia/shared');

// Dữ liệu giả CHỈ dùng trong kiểm thử (không phải quán thật, không đưa vào DB)
const place = (id, extra) => ({ id, name: `[Fixture] ${id}`, location: { lat: 16, lng: 108 }, ...extra });
const PLACES = [
  place('a', { iconKey: 'mi-quang', mealCategory: 'bua-chinh', priceMinVnd: 25000, priceMaxVnd: 35000, district: 'Hải Châu', address: 'Đường Hoàng Diệu' }),
  place('b', { dishType: 'mi-quang', mealCategory: 'bua-chinh', district: 'Sơn Trà' }), // chưa có giá
  place('c', { iconKey: 'che', mealCategory: 'an-vat', priceMinVnd: 15000, priceMaxVnd: 20000, district: 'Hải Châu', menuNames: ['Chè bắp', 'Mì Quảng gà'] }),
  place('d', { iconKey: 'ca-phe', mealCategory: 'quan-nuoc', priceMinVnd: 20000, priceMaxVnd: 45000, district: 'hải châu' }),
  place('e', { iconKey: 'banh-xeo', mealCategory: 'an-vat', priceMinVnd: 70000, priceMaxVnd: 90000, district: 'Sơn Trà', localCharacteristics: ['local_experience'] }),
];
const DISHES = ['mi-quang', 'che', 'ca-phe', 'banh-xeo', 'pho'];
const MEALS = ['bua-chinh', 'an-vat', 'quan-nuoc'];

/** Số đếm phải đúng bằng số kết quả khi chọn giá trị đó (cùng một luật lọc) */
function assertConsistent(filter, facet, values) {
  const counts = facetCounts(PLACES, filter, facet, values);
  for (const v of values) {
    const expected = PLACES.filter((p) => matchesFilter(p, { ...filter, [facet]: v })).length;
    assert.equal(counts[v], expected, `${facet}=${v} với ${JSON.stringify(filter)}`);
  }
  return counts;
}

test('đếm theo món khi chưa lọc gì: tính cả món trong thực đơn, món không có quán = 0', () => {
  const counts = assertConsistent({}, 'dish', DISHES);
  assert.deepEqual(counts, { 'mi-quang': 3, che: 1, 'ca-phe': 1, 'banh-xeo': 1, pho: 0 }); // c có "Mì Quảng gà" trong thực đơn
});

test('đếm món áp dụng mọi điều kiện khác nhưng bỏ chính điều kiện món đang chọn', () => {
  const counts = assertConsistent({ dish: 'che', mealCategory: 'bua-chinh' }, 'dish', DISHES);
  assert.equal(counts['mi-quang'], 2); // loại quán vẫn áp dụng, món "che" đang chọn thì không
  assert.equal(counts.che, 0); // món đang chọn về 0 vì bộ lọc khác – vẫn đếm được, không đổi lựa chọn
});

test('kết hợp loại quán + món + giá + quận; quận so khớp không dấu/không phân biệt hoa thường', () => {
  const filter = { mealCategory: 'bua-chinh', price: 'under30', district: 'Hai Chau' };
  const counts = assertConsistent(filter, 'dish', DISHES);
  assert.equal(counts['mi-quang'], 1);
  const meals = assertConsistent({ price: '30to60', district: 'HẢI CHÂU' }, 'mealCategory', MEALS);
  assert.deepEqual(meals, { 'bua-chinh': 1, 'an-vat': 0, 'quan-nuoc': 1 });
});

test('quán chưa có giá không bao giờ được đếm dưới bộ lọc giá', () => {
  for (const price of ['under30', '30to60', 'over60']) {
    const counts = assertConsistent({ price }, 'dish', DISHES);
    const withoutPrice = PLACES.filter((p) => p.id === 'b' && matchesFilter(p, { price }));
    assert.equal(withoutPrice.length, 0);
    if (price === 'over60') assert.equal(counts['mi-quang'], 0);
  }
});

test('tìm kiếm không dấu được áp dụng khi đếm', () => {
  const counts = assertConsistent({ q: 'hoang dieu' }, 'dish', DISHES);
  assert.equal(counts['mi-quang'], 1);
  assert.equal(assertConsistent({ q: 'MÌ QUẢNG' }, 'mealCategory', MEALS)['an-vat'], 1); // tên món trong thực đơn
});

test('số đếm đổi theo dữ liệu được truyền vào (không cố định)', () => {
  const more = [...PLACES, place('f', { iconKey: 'pho', mealCategory: 'bua-chinh' })];
  assert.equal(facetCounts(more, {}, 'dish', ['pho']).pho, 1);
  assert.equal(facetCounts([], {}, 'dish', ['pho']).pho, 0);
});
