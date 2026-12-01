/**
 * Cột mốc isometric đặt cố định trên bản đồ (thay cho khối nhà 3D tự động – dữ liệu OSM ở Đà Nẵng
 * không đầy đủ nên khối hiện chỗ có chỗ không). Nhóm tự chọn đặt cột mốc ở đâu → luôn đồng đều.
 *
 * - `image`: SVG isometric PROTOTYPE (nhóm thiết kế thay bằng bản hoàn chỉnh) trong public/landmarks/ (chưa có → emoji dự phòng).
 * - `size`: kích thước hiển thị (px) ở zoom 14; to/nhỏ theo mức phóng.
 * - Toạ độ là GẦN ĐÚNG, cần nhóm kiểm tra lại trên bản đồ trước khi ra mắt.
 */
export interface Landmark {
  id: string;
  vi: string;
  en: string;
  lat: number;
  lng: number;
  image: string;
  emoji: string;
  size: number;
}

export const LANDMARKS: Landmark[] = [
  { id: 'cau-rong', vi: 'Cầu Rồng', en: 'Dragon Bridge', lat: 16.0611, lng: 108.2273, image: '/landmarks/cau-rong.svg', emoji: '🐉', size: 120 },
  { id: 'cau-song-han', vi: 'Cầu sông Hàn', en: 'Han River Bridge', lat: 16.0721, lng: 108.2265, image: '/landmarks/cau-song-han.svg', emoji: '🌉', size: 96 },
  { id: 'cau-tran-thi-ly', vi: 'Cầu Trần Thị Lý', en: 'Tran Thi Ly Bridge', lat: 16.0466, lng: 108.2296, image: '/landmarks/cau-tran-thi-ly.svg', emoji: '🌉', size: 96 },
  { id: 'cho-han', vi: 'Chợ Hàn', en: 'Han Market', lat: 16.0682, lng: 108.2243, image: '/landmarks/cho-han.svg', emoji: '🏬', size: 84 },
  { id: 'trung-tam', vi: 'Trung tâm Hải Châu', en: 'Hai Chau downtown', lat: 16.0565, lng: 108.2195, image: '/landmarks/nha-cao-tang.svg', emoji: '🏙️', size: 110 },
  { id: 'my-khe', vi: 'Biển Mỹ Khê', en: 'My Khe Beach', lat: 16.0617, lng: 108.2475, image: '/landmarks/bien-my-khe.svg', emoji: '🏖️', size: 90 },
  { id: 'linh-ung', vi: 'Chùa Linh Ứng', en: 'Linh Ung Pagoda', lat: 16.1001, lng: 108.2776, image: '/landmarks/linh-ung.svg', emoji: '🛕', size: 96 },
  { id: 'ngu-hanh-son', vi: 'Ngũ Hành Sơn', en: 'Marble Mountains', lat: 16.0034, lng: 108.2637, image: '/landmarks/ngu-hanh-son.svg', emoji: '⛰️', size: 110 },
];
