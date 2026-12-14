export type GameScreen = 'TITLE' | 'LEVEL_SELECT' | 'PLAYING' | 'PAUSED' | 'VICTORY';

export type ObstacleType =
  | 'spike'          // Gai nhọn tam giác trên mặt đất hoặc trên bục (chĩa lên)
  | 'ceilingSpike'   // Gai nhọn gắn trần hoặc mặt dưới bục (chĩa xuống)
  | 'miniSpike'      // Gai thấp 0.6 ô (tạo nhịp nhanh)
  | 'block'          // Khối kính/đá có thể đáp lên trên hoặc trượt mặt dưới khi đảo trọng lực
  | 'jumpPad'        // Bệ nhảy cao tự động (phát sáng xanh ngọc-bạc hà)
  | 'jumpOrb'        // Vòng năng lượng giữa không trung (bấm/nhấn để bật thêm nhịp)
  | 'gravityPortal'  // Cổng đảo lực hút (dir: -1 = lên trần, 1 = về mặt đất)
  | 'speedPortal';   // Cổng thay đổi tốc độ (speedMultiplier: 0.85 | 1.0 | 1.2 | 1.35)

export interface Obstacle {
  type: ObstacleType;
  /** Vị trí ngang tính theo đơn vị ô lưới (1 ô = 1 tile). Màn chơi bắt đầu từ x = 0 */
  x: number;
  /** Độ cao tính từ mặt đất (y = 0 là mặt đất, y = 7.5 là trần nhà) */
  y: number;
  /** Chiều rộng tính theo ô lưới (mặc định 1) */
  w?: number;
  /** Chiều cao tính theo ô lưới (mặc định 1) */
  h?: number;
  /** Dành cho gravityPortal: -1 = đảo lên trần, 1 = trọng lực bình thường */
  gravityDir?: 1 | -1;
  /** Dành cho speedPortal: hệ số tốc độ mới (VD: 1.2 là nhanh hơn 20%) */
  speedMultiplier?: number;
}

export interface LevelConfig {
  id: number;
  name: string;
  subtitle: string;
  difficultyLabel: string;
  difficultyRating: number; // 1 -> 10
  /** Tốc độ cơ bản tính bằng số ô/giây (tiles/sec). Level 1: 7.6 -> Level 10: 12.2 */
  baseSpeed: number;
  /** Nhịp BPM cho hiệu ứng đèn nền và xung nhịp âm thanh Web Audio */
  bpm: number;
  /** Độ dài toàn màn chơi tính bằng ô lưới (vạch đích nằm tại length) */
  length: number;
  /** Tông màu điểm nhấn phụ cho bầu không khí từng màn (vẫn giữ hệ xanh ngọc chủ đạo) */
  accentHex: string;
  /** Màu nền trời sâu trên cùng */
  bgTopHex: string;
  /** Màu nền chân trời */
  bgBottomHex: string;
  /** Danh sách toàn bộ chướng ngại vật của màn */
  obstacles: Obstacle[];
}

export interface LevelRecord {
  bestPercent: number;
  completed: boolean;
  attempts: number;
}

export interface GameProgress {
  records: Record<number, LevelRecord>;
  highestUnlocked: number;
  unlockAll: boolean;
  muted: boolean;
  musicPulse: boolean;
  lastLevelId: number;
}

export interface HudSnapshot {
  percent: number;
  attempt: number;
  gravityDir: 1 | -1;
  speedMultiplier: number;
}

export const PHYSICS = {
  CEILING_Y: 7.5,
  PLAYER_SIZE: 0.9,
  GRAVITY: 64,
  JUMP_VELOCITY: 18.2,
  PAD_VELOCITY: 24.4,
  ORB_VELOCITY: 18.8,
  COYOTE_TIME: 0.085,    // 85ms cho phép nhảy nhẹ sau khi rời mép bục
  JUMP_BUFFER: 0.115,    // 115ms lưu thao tác bấm trước khi chạm đất
  FIXED_STEP: 1 / 120,   // Bước vật lý cố định 120Hz đảm bảo quỹ đạo chuẩn mọi màn hình
  RESTART_DELAY: 0.36,   // Tự động chơi lại trong 0.36s (< 0.5s) khi va chạm
  HITSTOP_DURATION: 0.055,
} as const;
