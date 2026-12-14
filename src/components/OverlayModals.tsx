import { ArrowRight, Grid2x2, Home, Music, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import type { HudSnapshot, LevelConfig } from '../game/types';
import { BrandLogo } from './BrandLogo';

interface PauseModalProps {
  level: LevelConfig;
  hud: HudSnapshot;
  bestPercent: number;
  muted: boolean;
  musicPulse: boolean;
  onResume: () => void;
  onRestart: () => void;
  onOpenLevels: () => void;
  onGoTitle: () => void;
  onToggleMute: () => void;
  onTogglePulse: () => void;
}

export function PauseModal({
  level,
  hud,
  bestPercent,
  muted,
  musicPulse,
  onResume,
  onRestart,
  onOpenLevels,
  onGoTitle,
  onToggleMute,
  onTogglePulse,
}: PauseModalProps) {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-3 sm:p-4 bg-[#020a07]/60 backdrop-blur-sm">
      <div className="liquid-glass rounded-3xl short:rounded-2xl w-full max-w-md max-h-[92vh] overflow-y-auto glass-scroll p-6 sm:p-8 short:p-4 text-center">
        <p className="text-xs font-semibold text-emerald-300/90 tracking-wide">
          Chapter {String(level.id).padStart(2, '0')} · {level.name}
        </p>
        <h2
          className="mt-1 text-2xl sm:text-3xl short:text-xl font-extrabold text-white"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          Tạm Dừng
        </h2>

        {/* Clean Progress Readout */}
        <div className="mt-5 flex items-center justify-center gap-6 text-sm">
          <div>
            <div className="text-xs text-emerald-200/65">Hiện tại</div>
            <div className="font-mono tabular-nums text-xl font-bold text-emerald-300">
              {hud.percent}%
            </div>
          </div>
          <div className="w-px h-8 bg-emerald-300/15" aria-hidden="true" />
          <div>
            <div className="text-xs text-emerald-200/65">Kỷ lục</div>
            <div className="font-mono tabular-nums text-xl font-bold text-white">
              {bestPercent}%
            </div>
          </div>
          <div className="w-px h-8 bg-emerald-300/15" aria-hidden="true" />
          <div>
            <div className="text-xs text-emerald-200/65">Lượt thử</div>
            <div className="font-mono tabular-nums text-xl font-bold text-emerald-100">
              {hud.attempt}
            </div>
          </div>
        </div>

        {/* Audio Toggles */}
        <div className="mt-5 flex items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={onToggleMute}
            className="liquid-glass-btn h-10 px-3.5 rounded-xl flex items-center gap-2 text-xs font-semibold text-emerald-100 whitespace-nowrap cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4 text-emerald-300/65" /> : <Volume2 className="w-4 h-4 text-emerald-300" />}
            <span>{muted ? 'Âm thanh: Tắt' : 'Âm thanh: Bật'}</span>
          </button>

          <button
            type="button"
            onClick={onTogglePulse}
            className="liquid-glass-btn h-10 px-3.5 rounded-xl flex items-center gap-2 text-xs font-semibold text-emerald-100 whitespace-nowrap cursor-pointer"
          >
            <Music className={`w-4 h-4 ${musicPulse ? 'text-emerald-300' : 'text-emerald-300/45'}`} />
            <span>{musicPulse ? 'Nhịp nền: Bật' : 'Nhịp nền: Tắt'}</span>
          </button>
        </div>

        {/* Primary & Secondary Actions */}
        <div className="mt-6 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="liquid-glass-cta w-full h-12 rounded-2xl flex items-center justify-center gap-2 text-base font-bold text-[#02120c] whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-200"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>Tiếp tục</span>
          </button>

          <div className="grid grid-cols-3 gap-2.5">
            <button
              type="button"
              onClick={onRestart}
              className="liquid-glass-btn h-11 rounded-xl flex items-center justify-center gap-1.5 text-xs sm:text-sm font-semibold text-emerald-50 whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-4 h-4 text-emerald-300" />
              <span>Chơi lại</span>
            </button>
            <button
              type="button"
              onClick={onOpenLevels}
              className="liquid-glass-btn h-11 rounded-xl flex items-center justify-center gap-1.5 text-xs sm:text-sm font-semibold text-emerald-50 whitespace-nowrap cursor-pointer"
            >
              <Grid2x2 className="w-4 h-4 text-emerald-300" />
              <span>Chapter</span>
            </button>
            <button
              type="button"
              onClick={onGoTitle}
              className="liquid-glass-btn h-11 rounded-xl flex items-center justify-center gap-1.5 text-xs sm:text-sm font-semibold text-emerald-50 whitespace-nowrap cursor-pointer"
            >
              <Home className="w-4 h-4 text-emerald-300" />
              <span>Trang chủ</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

interface VictoryModalProps {
  level: LevelConfig;
  attempts: number;
  hasNextLevel: boolean;
  onNextLevel: () => void;
  onReplay: () => void;
  onOpenLevels: () => void;
}

export function VictoryModal({
  level,
  attempts,
  hasNextLevel,
  onNextLevel,
  onReplay,
  onOpenLevels,
}: VictoryModalProps) {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-3 sm:p-4 bg-[#020a07]/60 backdrop-blur-sm">
      <div className="liquid-glass rounded-3xl short:rounded-2xl w-full max-w-md max-h-[92vh] overflow-y-auto glass-scroll p-6 sm:p-8 short:p-4 text-center">
        <BrandLogo className="w-16 h-14 short:w-12 short:h-10 mx-auto" alt="FC Volt Prism Victory Logo" />

        <p className="mt-4 short:mt-2 text-xs font-semibold text-emerald-300 tracking-wide">
          Chapter {String(level.id).padStart(2, '0')} · {level.name}
        </p>
        <h2
          className="mt-1 text-2xl sm:text-3xl short:text-xl font-extrabold text-white"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          {hasNextLevel ? 'Hoàn Thành Chapter!' : 'Chinh Phục Toàn Bộ!'}
        </h2>
        <p className="mt-1.5 text-sm text-emerald-100/75">
          {hasNextLevel
            ? `Chapter ${level.id + 1} đã được mở khóa. Sẵn sàng tăng tốc tiếp chứ?`
            : 'Bạn đã vượt qua toàn bộ 10 Chapter thử thách của Volt Prism.'}
        </p>

        {/* Stats Row */}
        <div className="mt-6 flex items-center justify-center gap-6 py-4 border-y border-emerald-300/15">
          <div>
            <div className="text-xs text-emerald-200/65">Tiến độ</div>
            <div className="font-mono tabular-nums text-xl font-bold text-emerald-300">100%</div>
          </div>
          <div className="w-px h-8 bg-emerald-300/15" aria-hidden="true" />
          <div>
            <div className="text-xs text-emerald-200/65">Lượt thử</div>
            <div className="font-mono tabular-nums text-xl font-bold text-white">{attempts}</div>
          </div>
          <div className="w-px h-8 bg-emerald-300/15" aria-hidden="true" />
          <div>
            <div className="text-xs text-emerald-200/65">Độ khó</div>
            <div className="font-mono tabular-nums text-xl font-bold text-emerald-100">
              {level.difficultyRating}/10
            </div>
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onNextLevel}
            className="liquid-glass-cta w-full h-12 rounded-2xl flex items-center justify-center gap-2 text-base font-bold text-[#02120c] whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-200"
          >
            <span>{hasNextLevel ? `Qua Chapter ${level.id + 1}` : 'Chơi lại từ Chapter 1'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onReplay}
              className="liquid-glass-btn h-11 rounded-xl flex items-center justify-center gap-2 text-sm font-semibold text-emerald-50 whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-4 h-4 text-emerald-300" />
              <span>Chơi lại</span>
            </button>
            <button
              type="button"
              onClick={onOpenLevels}
              className="liquid-glass-btn h-11 rounded-xl flex items-center justify-center gap-2 text-sm font-semibold text-emerald-50 whitespace-nowrap cursor-pointer"
            >
              <Grid2x2 className="w-4 h-4 text-emerald-300" />
              <span>Chọn Chapter</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
