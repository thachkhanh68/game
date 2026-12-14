import type { LevelConfig, Obstacle } from './types';

/**
 * ============================================================================
 * CẤU HÌNH 10 MÀN CHƠI (LEVEL 1 -> LEVEL 10)
 * ============================================================================
 * HƯỚNG DẪN TINH CHỈNH NHANH:
 * - Hệ tọa độ dùng đơn vị Ô LƯỚI (Tile):
 *   + x: vị trí theo chiều ngang (nhân vật bắt đầu ở x = 0, chạy về phía bên phải).
 *   + y: độ cao tính từ mặt đất (y = 0 là mặt đất, y = 7.5 là trần nhà).
 *   + w, h: kích thước chiều rộng / chiều cao tính theo ô (mặc định là 1).
 *
 * - Các hàm hỗ trợ (Helper) bên dưới giúp bạn thêm hoặc sửa màn cực nhanh:
 *   + spike(x, y?)            : 1 gai nhọn chĩa lên tại (x, y)
 *   + spikes(x, count, y?)    : chuỗi gai liên tiếp
 *   + miniSpike(x, y?)        : gai thấp 0.6 ô
 *   + ceilSpike(x, y?)        : gai nhọn chĩa xuống (mặc định gắn trần y = 7.5)
 *   + ceilSpikes(x, count, y?): chuỗi gai trần chĩa xuống
 *   + block(x, y, w?, h?)     : bục/khối kính có thể đáp lên trên
 *   + pad(x, y?)              : bệ nhảy cao tự động (Jump Pad)
 *   + orb(x, y)               : vòng năng lượng giữa không trung (Jump Orb)
 *   + grav(x, dir)            : cổng đảo trọng lực (-1 = bay lên trần, 1 = về mặt đất)
 *   + speed(x, mult)          : cổng đổi tốc độ (VD: 0.85, 1.0, 1.2, 1.32)
 *
 * - Thông số vật lý tham chiếu để đặt khoảng cách hợp lý:
 *   + Nhảy thường cao tối đa ~2.58 ô, bay xa ~0.57 * baseSpeed ô (VD: tốc độ 9 -> ~5.1 ô).
 *   + Bệ nhảy (Jump Pad) cao tối đa ~4.65 ô, bay xa ~0.76 * baseSpeed ô.
 *   + Sau cổng đảo trọng lực (grav), luôn để trống khoảng 6-7 ô để nhân vật tiếp đất/trần an toàn.
 * ============================================================================
 */

const spike = (x: number, y = 0): Obstacle => ({ type: 'spike', x, y, w: 1, h: 1 });
const miniSpike = (x: number, y = 0): Obstacle => ({ type: 'miniSpike', x, y, w: 1, h: 0.62 });
const ceilSpike = (x: number, y = 7.5): Obstacle => ({ type: 'ceilingSpike', x, y: y - 1, w: 1, h: 1 });
const block = (x: number, y: number, w = 1, h = 1): Obstacle => ({ type: 'block', x, y, w, h });
const pad = (x: number, y = 0): Obstacle => ({ type: 'jumpPad', x, y, w: 1.1, h: 0.32 });
const orb = (x: number, y: number): Obstacle => ({ type: 'jumpOrb', x, y, w: 1.05, h: 1.05 });
const grav = (x: number, gravityDir: 1 | -1): Obstacle => ({
  type: 'gravityPortal',
  x,
  y: 0.3,
  w: 1.0,
  h: 6.9,
  gravityDir,
});
const speed = (x: number, speedMultiplier: number): Obstacle => ({
  type: 'speedPortal',
  x,
  y: 0.3,
  w: 1.0,
  h: 6.9,
  speedMultiplier,
});

function spikes(startX: number, count: number, y = 0): Obstacle[] {
  return Array.from({ length: count }, (_, i) => spike(startX + i, y));
}

function ceilSpikes(startX: number, count: number, ceilingY = 7.5): Obstacle[] {
  return Array.from({ length: count }, (_, i) => ceilSpike(startX + i, ceilingY));
}

export const LEVELS: LevelConfig[] = [
  // ==========================================================================
  // LEVEL 1 — KHỞI NGUỒN (Dễ nhất, làm quen nhịp nhảy & bục kính)
  // ==========================================================================
  {
    id: 1,
    name: 'Khởi Nguồn',
    subtitle: 'Làm quen nhịp nhảy cơ bản và bục kính thấp',
    difficultyLabel: 'Rất dễ',
    difficultyRating: 1,
    baseSpeed: 7.6,
    bpm: 112,
    length: 118,
    accentHex: '#34d399',
    bgTopHex: '#030b08',
    bgBottomHex: '#071d15',
    obstacles: [
      // Khởi động với gai đơn thưa
      spike(14),
      spike(24),
      miniSpike(33),
      spike(42),
      // Làm quen bục kính cao 1 ô
      block(51, 0, 3, 1),
      spike(57),
      // Bậc thang 2 cấp nhẹ nhàng
      block(65, 0, 2, 1),
      block(69, 0, 3, 2),
      spike(77),
      // Cụm gai đôi đầu tiên với khoảng chạy đà thoáng
      ...spikes(87, 2),
      // Đích bằng một bục kính rộng có gai ở giữa
      block(96, 0, 9, 1),
      miniSpike(100, 1),
      spike(110),
    ],
  },

  // ==========================================================================
  // LEVEL 2 — MẠCH SÁNG (Bậc thang liên hoàn & bệ nhảy cao Jump Pad)
  // ==========================================================================
  {
    id: 2,
    name: 'Mạch Sáng',
    subtitle: 'Bậc thang kính và bệ nhảy cao năng lượng',
    difficultyLabel: 'Dễ',
    difficultyRating: 2,
    baseSpeed: 8.2,
    bpm: 118,
    length: 136,
    accentHex: '#10b981',
    bgTopHex: '#030c09',
    bgBottomHex: '#082118',
    obstacles: [
      spike(13),
      ...spikes(22, 2),
      // Chuỗi 3 bậc thang kính
      block(31, 0, 2, 1),
      block(35, 0, 2, 2),
      block(39, 0, 4, 2),
      spike(47),
      // Giới thiệu Jump Pad đầu tiên bay qua 4 gai
      pad(55, 0),
      ...spikes(57, 4),
      // Tiếp đất lên bục cao từ Jump Pad
      pad(69, 0),
      ...spikes(71, 3),
      block(74, 0, 5, 3),
      spike(84),
      // Nhịp nhảy đều qua bục & gai
      block(92, 0, 2, 1),
      ...spikes(94, 2),
      block(96, 0, 2, 1),
      ...spikes(98, 2),
      block(100, 0, 3, 2),
      // Đoạn kết thúc bệ bật cao
      pad(111, 0),
      ...spikes(113, 4),
      block(122, 0, 4, 1),
      spike(129),
    ],
  },

  // ==========================================================================
  // LEVEL 3 — XUNG NHỊP (Hỗ trợ giữ nút nhảy liên hoàn qua chuỗi trụ)
  // ==========================================================================
  {
    id: 3,
    name: 'Xung Nhịp',
    subtitle: 'Giữ nhảy liên hoàn trên chuỗi trụ tinh thể',
    difficultyLabel: 'Cơ bản',
    difficultyRating: 3,
    baseSpeed: 8.8,
    bpm: 124,
    length: 152,
    accentHex: '#34d399',
    bgTopHex: '#040e0b',
    bgBottomHex: '#09261c',
    obstacles: [
      ...spikes(13, 2),
      spike(22),
      // Chuỗi trụ giữ-nhảy đều tay
      block(30, 0, 2, 1),
      ...spikes(32, 2),
      block(34.5, 0, 2, 2),
      ...spikes(36.5, 2),
      block(39, 0, 2, 2),
      ...spikes(41, 2),
      block(43.5, 0, 3, 1),
      // Bệ nhảy cao nối tiếp trụ cao
      pad(53, 0),
      ...spikes(55, 4),
      block(59, 0, 4, 3),
      pad(62, 3),
      ...spikes(64, 5),
      block(70, 0, 4, 2),
      // Đoạn nhịp gai sát nhau
      spike(81),
      ...spikes(88, 2),
      spike(95),
      ...spikes(102, 2),
      // Cầu kính có gai xen kẽ
      block(111, 0, 14, 1),
      spike(115, 1),
      spike(121, 1),
      // Đích với cú nhảy Pad dài
      pad(132, 0),
      ...spikes(134, 5),
      block(142, 0, 3, 2),
    ],
  },

  // ==========================================================================
  // LEVEL 4 — QUỸ ĐẠO KÍNH (Giới thiệu Vòng Năng Lượng Jump Orb giữa không trung)
  // ==========================================================================
  {
    id: 4,
    name: 'Quỹ Đạo Kính',
    subtitle: 'Làm chủ vòng năng lượng bật giữa không trung',
    difficultyLabel: 'Trung bình',
    difficultyRating: 4,
    baseSpeed: 9.2,
    bpm: 128,
    length: 164,
    accentHex: '#2dd4bf',
    bgTopHex: '#030d0b',
    bgBottomHex: '#082622',
    obstacles: [
      ...spikes(13, 2),
      // Giới thiệu Jump Orb đầu tiên: nhảy từ bục rồi nhấn Orb vượt hố gai
      block(22, 0, 3, 1),
      ...spikes(25, 6),
      orb(27.5, 2.5),
      block(31, 0, 4, 2),
      // Nhảy tiếp qua 2 trụ
      ...spikes(35, 3),
      block(38, 0, 2, 1),
      spike(45),
      // Jump Pad -> Jump Orb trên cao
      pad(53, 0),
      ...spikes(55, 8),
      orb(60, 4.2),
      block(64, 0, 5, 3),
      // Nhịp cầu kính + gai đôi
      ...spikes(74, 2),
      block(82, 0, 2, 1),
      ...spikes(84, 5),
      orb(86.5, 2.3),
      block(89.5, 0, 3, 2),
      ...spikes(92.5, 5),
      orb(95, 3.0),
      block(98, 0, 4, 2),
      // Hầm kính có trần cao (an toàn nhưng tạo cảm giác tốc độ)
      block(108, 0, 14, 1),
      block(110, 4.4, 10, 1),
      miniSpike(113, 1),
      miniSpike(118, 1),
      // Kết màn bằng chuỗi 2 Orb liên tiếp
      block(129, 0, 3, 1),
      ...spikes(132, 11),
      orb(134.5, 2.4),
      orb(139.5, 3.2),
      block(144, 0, 5, 2),
      ...spikes(153, 2),
    ],
  },

  // ==========================================================================
  // LEVEL 5 — NGHỊCH CHUYỂN (Giới thiệu Cổng Đảo Trọng Lực Gravity Portal)
  // ==========================================================================
  {
    id: 5,
    name: 'Nghịch Chuyển',
    subtitle: 'Vượt cổng đảo trọng lực và chạy ngược trên trần',
    difficultyLabel: 'Trung bình+',
    difficultyRating: 5,
    baseSpeed: 9.5,
    bpm: 130,
    length: 174,
    accentHex: '#34d399',
    bgTopHex: '#040e0a',
    bgBottomHex: '#0b291e',
    obstacles: [
      ...spikes(13, 2),
      block(21, 0, 3, 1),
      ...spikes(24, 3),
      block(27, 0, 3, 2),
      // Cổng đảo trọng lực lên trần (để trống 7 ô tiếp trần an toàn)
      grav(36, -1),
      ceilSpike(45),
      ...ceilSpikes(54, 2),
      // Bục treo trên trần (nhân vật trượt ở mặt dưới bục y = 6.5)
      block(63, 6.5, 4, 1),
      ceilSpike(72),
      ...ceilSpikes(80, 2),
      // Trở lại trọng lực bình thường
      grav(88, 1),
      ...spikes(97, 2),
      pad(105, 0),
      ...spikes(107, 5),
      block(112, 0, 4, 3),
      // Đoạn đảo trọng lực lần 2 ngắn hơn, kết hợp bục
      grav(122, -1),
      ceilSpike(131),
      block(138, 6.5, 3, 1),
      ...ceilSpikes(141, 2),
      block(144, 6.5, 3, 1),
      grav(152, 1),
      // Đích an toàn + gai đôi chốt màn
      ...spikes(161, 2),
    ],
  },

  // ==========================================================================
  // LEVEL 6 — GIA TỐC (Cổng tăng/giảm tốc Speed Portal & nhịp phản xạ)
  // ==========================================================================
  {
    id: 6,
    name: 'Gia Tốc',
    subtitle: 'Chuyển nhịp tốc độ đột ngột với cổng tăng tốc',
    difficultyLabel: 'Khá khó',
    difficultyRating: 6,
    baseSpeed: 9.8,
    bpm: 136,
    length: 190,
    accentHex: '#38bdf8',
    bgTopHex: '#030b10',
    bgBottomHex: '#072227',
    obstacles: [
      ...spikes(13, 2),
      block(21, 0, 2, 1),
      ...spikes(23, 2),
      block(25.5, 0, 3, 2),
      // Tăng tốc 1.2x
      speed(34, 1.2),
      ...spikes(44, 2),
      ...spikes(53, 3),
      block(62, 0, 3, 1),
      ...spikes(65, 3),
      block(68.5, 0, 3, 2),
      pad(77, 0),
      ...spikes(79, 6),
      block(86, 0, 4, 3),
      // Giảm tốc 0.88x để qua cụm Orb chính xác
      speed(96, 0.88),
      block(104, 0, 3, 1),
      ...spikes(107, 9),
      orb(109.5, 2.4),
      orb(113.5, 3.0),
      block(117, 0, 4, 2),
      // Tăng tốc 1.24x cho đoạn nước rút cuối
      speed(126, 1.24),
      ...spikes(136, 3),
      block(145, 0, 3, 1),
      ...spikes(148, 3),
      block(151.5, 0, 3, 1),
      pad(160, 0),
      ...spikes(162, 7),
      block(170, 0, 4, 2),
      ...spikes(179, 2),
    ],
  },

  // ==========================================================================
  // LEVEL 7 — HẺM TINH THỂ (Địa hình hai tầng, Pad + Orb + Gai trần)
  // ==========================================================================
  {
    id: 7,
    name: 'Hẻm Tinh Thể',
    subtitle: 'Địa hình tầng cao kết hợp bệ bật và vòng năng lượng',
    difficultyLabel: 'Khó',
    difficultyRating: 7,
    baseSpeed: 10.4,
    bpm: 140,
    length: 198,
    accentHex: '#10b981',
    bgTopHex: '#030c09',
    bgBottomHex: '#0a291f',
    obstacles: [
      ...spikes(14, 2),
      pad(22, 0),
      ...spikes(24, 5),
      // Tầng cao y = 3
      block(29, 0, 12, 3),
      spike(34, 3),
      ...spikes(41, 6),
      orb(44, 4.2),
      block(48, 0, 5, 4),
      // Rơi xuống hành lang dưới có gai trần
      ...spikes(56, 2),
      block(63, 4.3, 16, 1),
      ...ceilSpikes(67, 2, 4.3),
      spike(65, 0),
      spike(73, 0),
      // Chuỗi trụ nhanh trên vực gai
      block(84, 0, 2, 1),
      ...spikes(86, 3),
      block(89.5, 0, 2, 2),
      ...spikes(91.5, 3),
      block(95, 0, 2, 3),
      ...spikes(97, 6),
      orb(100, 4.0),
      block(104, 0, 4, 2),
      // Đoạn đảo trọng lực xuyên hẻm
      grav(114, -1),
      ...ceilSpikes(124, 2),
      block(132, 6.5, 4, 1),
      ...ceilSpikes(136, 2),
      block(139, 6.5, 4, 1),
      grav(148, 1),
      // Nối tiếp Pad + Orb chốt màn
      pad(158, 0),
      ...spikes(160, 11),
      orb(166.5, 4.2),
      block(172, 0, 5, 3),
      ...spikes(183, 3),
    ],
  },

  // ==========================================================================
  // LEVEL 8 — TIA SÉT ĐÔI (Đảo trọng lực liên hoàn + Tăng tốc)
  // ==========================================================================
  {
    id: 8,
    name: 'Tia Sét Đôi',
    subtitle: 'Đảo trọng lực kép kết hợp bậc thang ngược tốc độ cao',
    difficultyLabel: 'Khó+',
    difficultyRating: 8,
    baseSpeed: 10.9,
    bpm: 144,
    length: 208,
    accentHex: '#6ee7b7',
    bgTopHex: '#040d0a',
    bgBottomHex: '#0c2e22',
    obstacles: [
      ...spikes(14, 3),
      block(23, 0, 2.5, 1),
      ...spikes(25.5, 3),
      block(29, 0, 2.5, 2),
      // Đảo trọng lực #1
      grav(37, -1),
      ...ceilSpikes(47, 2),
      block(55, 6.5, 3, 1),
      ...ceilSpikes(58, 3),
      block(61.5, 6.5, 3, 1),
      // Tăng tốc trong lúc đang đảo trọng lực!
      speed(70, 1.16),
      ...ceilSpikes(80, 3),
      block(89, 6.5, 4, 1),
      // Trở về mặt đất
      grav(98, 1),
      ...spikes(109, 3),
      pad(118, 0),
      ...spikes(120, 7),
      block(127.5, 0, 4, 3),
      ...spikes(131.5, 6),
      orb(134.5, 4.2),
      block(139, 0, 4, 2),
      // Đảo trọng lực #2 ngắn & sắc bén
      grav(148, -1),
      ...ceilSpikes(159, 3),
      ...ceilSpikes(169, 2),
      grav(177, 1),
      // Nước rút đích
      speed(185, 1.0),
      ...spikes(193, 3),
    ],
  },

  // ==========================================================================
  // LEVEL 9 — BÃO LỤC BẢO (Tốc độ cao, gai ba, chuỗi 3 Orb trên vực sâu)
  // ==========================================================================
  {
    id: 9,
    name: 'Bão Lục Bảo',
    subtitle: 'Nhịp tốc độ cao, gai ba liên tiếp và cầu vòng năng lượng',
    difficultyLabel: 'Rất khó',
    difficultyRating: 9,
    baseSpeed: 11.5,
    bpm: 150,
    length: 220,
    accentHex: '#34d399',
    bgTopHex: '#030b08',
    bgBottomHex: '#0d3125',
    obstacles: [
      ...spikes(15, 3),
      ...spikes(25, 3),
      // Chuỗi 4 trụ nhỏ liên tiếp (giữ nút nhảy cực mượt)
      block(34, 0, 2, 1),
      ...spikes(36, 3),
      block(39.5, 0, 2, 2),
      ...spikes(41.5, 3),
      block(45, 0, 2, 3),
      ...spikes(47, 3),
      block(50.5, 0, 3, 2),
      // Cầu 3 Jump Orb trên hố gai sâu
      ...spikes(53.5, 17),
      orb(57, 3.0),
      orb(62, 3.7),
      orb(67, 3.0),
      block(71, 0, 4, 2),
      // Tăng tốc 1.18x + đường đua gai & bệ bật
      speed(80, 1.18),
      ...spikes(91, 3),
      pad(100, 0),
      ...spikes(102, 8),
      block(110.5, 0, 4, 3),
      pad(113.5, 3),
      ...spikes(115, 9),
      block(125, 0, 5, 2),
      // Đảo trọng lực tốc độ cao
      grav(135, -1),
      ...ceilSpikes(147, 3),
      block(156, 6.5, 3, 1),
      ...ceilSpikes(159, 3),
      block(163, 6.5, 3, 1),
      grav(172, 1),
      // Chuỗi chốt hạ
      speed(180, 1.05),
      ...spikes(189, 3),
      block(198, 0, 3, 1),
      ...spikes(201, 6),
      orb(204, 2.6),
      block(208, 0, 4, 2),
    ],
  },

  // ==========================================================================
  // LEVEL 10 — ĐỈNH CAO QUANG PHỔ (Thử thách tối thượng tổng hợp mọi cơ chế)
  // ==========================================================================
  {
    id: 10,
    name: 'Đỉnh Cao Quang Phổ',
    subtitle: 'Tổng hợp toàn bộ cơ chế ở nhịp độ cực hạn',
    difficultyLabel: 'Cực hạn',
    difficultyRating: 10,
    baseSpeed: 12.0,
    bpm: 158,
    length: 242,
    accentHex: '#6ee7b7',
    bgTopHex: '#020907',
    bgBottomHex: '#0d3427',
    obstacles: [
      // Khai màn sắc bén
      ...spikes(15, 3),
      block(24, 0, 2, 1),
      ...spikes(26, 3),
      block(29.5, 0, 2, 2),
      ...spikes(31.5, 3),
      block(35, 0, 2.5, 3),
      // Bay qua vực bằng 2 Orb
      ...spikes(37.5, 13),
      orb(41, 3.8),
      orb(46.5, 3.2),
      block(51, 0, 4, 2),
      // Chế độ Turbo 1.25x
      speed(60, 1.25),
      ...spikes(72, 3),
      ...spikes(83, 3),
      pad(93, 0),
      ...spikes(95, 9),
      block(104.5, 0, 4, 3),
      ...spikes(108.5, 8),
      orb(112.5, 4.1),
      block(117.5, 0, 4, 2),
      // Đảo trọng lực ở tốc độ Turbo
      grav(127, -1),
      ...ceilSpikes(140, 3),
      block(150, 6.5, 3.5, 1),
      ...ceilSpikes(153.5, 3),
      block(157.5, 6.5, 3.5, 1),
      ...ceilSpikes(168, 3),
      // Trở về mặt đất & hạ nhẹ tốc độ 1.1x cho chuỗi bục kỹ thuật
      grav(177, 1),
      speed(182, 1.1),
      ...spikes(191, 3),
      block(200, 0, 2, 1),
      ...spikes(202, 3),
      block(205.5, 0, 2, 2),
      pad(206.5, 2),
      ...spikes(208, 12),
      orb(215.5, 4.8),
      block(221, 0, 5, 3),
      // Cổng về đích
      ...spikes(232, 3),
    ],
  },
];

export function getLevelById(id: number): LevelConfig {
  return LEVELS.find((lvl) => lvl.id === id) ?? LEVELS[0];
}
