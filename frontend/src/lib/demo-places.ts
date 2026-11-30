import type { PlaceSummary } from '@locavia/shared';

/**
 * DỮ LIỆU DEMO để dựng giao diện khi backend chưa có quán.
 * Không phải quán thật – tên, địa chỉ, giá đều là giả và được gắn nhãn "Demo" trên UI.
 * Chỉ dùng ở môi trường dev (xem MapScreen). Xoá khi đã import dữ liệu thật.
 */
const p = (
  id: string,
  dish: string,
  name: string,
  district: string,
  lat: number,
  lng: number,
  min: number | null,
  max: number | null,
  rating: number | null,
): PlaceSummary => ({
  id: `demo-${id}`,
  name: `Demo · ${name}`,
  address: `Địa chỉ demo, ${district}, Đà Nẵng`,
  district,
  location: { lat, lng },
  dishType: dish,
  iconKey: dish,
  priceMinVnd: min,
  priceMaxVnd: max,
  ratingAvg: rating,
});

export const DEMO_PLACES: PlaceSummary[] = [
  p('1', 'mi-quang', 'Mì Quảng', 'Hải Châu', 16.0679, 108.2186, 30000, 50000, 4.6),
  p('2', 'bun-cha-ca', 'Bún chả cá', 'Hải Châu', 16.0712, 108.2215, 25000, 40000, 4.4),
  p('3', 'banh-trang-kep', 'Bánh tráng kẹp', 'Thanh Khê', 16.0646, 108.2071, 15000, 30000, 4.2),
  p('4', 'ca-phe', 'Cà phê muối', 'Hải Châu', 16.0611, 108.2238, 20000, 35000, null),
  p('5', 'hai-san', 'Hải sản', 'Sơn Trà', 16.0697, 108.2453, 80000, 300000, 4.5),
  p('6', 'banh-xeo', 'Bánh xèo', 'Hải Châu', 16.0558, 108.2152, 30000, 60000, 4.3),
  p('7', 'che', 'Chè', 'Hải Châu', 16.0745, 108.2232, 15000, 25000, 4.7),
  p('8', 'bun-thit-nuong', 'Bún thịt nướng', 'Sơn Trà', 16.0609, 108.2398, 30000, 45000, null),
  p('9', 'mi-quang', 'Mì Quảng gà', 'Ngũ Hành Sơn', 16.0378, 108.2475, 35000, 55000, 4.1),
  p('10', 'ca-phe', 'Cà phê view sông', 'Hải Châu', 16.0762, 108.2247, null, null, null),
];
