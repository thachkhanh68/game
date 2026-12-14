import { ArrowDown, ArrowUp, Pause, RotateCcw, Volume2, VolumeX, Zap } from 'lucide-react';
import type { HudSnapshot, LevelConfig } from '../game/types';

interface GameHudProps {
  level: LevelConfig;
  hud: HudSnapshot;
  bestPercent: number;
  muted: boolean;
  onToggleMute: () => void;
  onRestart: () => void;
  onPause: () => void;
}

export function GameHud({
  level,
  hud,
  bestPercent,
  muted,
  onToggleMute,
  onRestart,
  onPause,
}: GameHudProps) {
  return (
    <div className="fixed inset-x-0 top-0 z-20 p-3 sm:p-5 pointer-events-none">
      <div className="max-w-6xl mx-auto flex items-center justify-between gap-3">
        {/* Left: Level Identity & Attempt */}
        <div className="liquid-glass-subtle rounded-2xl px-3.5 py-2 flex items-center gap-3 min-w-0">
          <div className="min-w-0">
            <div className="text-xs sm:text-sm font-bold text-white truncate leading-tight">
              <span className="font-mono tabular-nums text-emerald-300 mr-1.5">
                CH {String(level.id).padStart(2, '0')}
              </span>
              <span>{level.name}</span>
            </div>
            <div className="text-[11px] text-emerald-200/70 font-mono tabular-nums leading-tight mt-0.5 flex items-center gap-2">
              <span>Lượt {hud.attempt}</span>
              <span className="text-emerald-500/50" aria-hidden="true">·</span>
              <span>Kỷ lục {bestPercent}%</span>
            </div>
          </div>

          {/* Dynamic mechanic cues (paired with icons + text, never hue-only) */}
          {hud.gravityDir === -1 && (
            <div className="hidden md:flex items-center gap-1 text-xs font-semibold text-amber-300 border-l border-emerald-300/15 pl-3 whitespace-nowrap">
              <ArrowUp className="w-3.5 h-3.5" />
              <span>Đảo trọng lực</span>
            </div>
          )}
          {Math.abs(hud.speedMultiplier - 1) > 0.04 && (
            <div className="hidden md:flex items-center gap-1 text-xs font-mono tabular-nums font-semibold text-sky-300 border-l border-emerald-300/15 pl-3 whitespace-nowrap">
              {hud.speedMultiplier > 1 ? (
                <Zap className="w-3.5 h-3.5" />
              ) : (
                <ArrowDown className="w-3.5 h-3.5" />
              )}
              <span>{hud.speedMultiplier.toFixed(2)}×</span>
            </div>
          )}
        </div>

        {/* Center: Liquid Glass Real-Time Progress Bar */}
        <div className="flex-1 max-w-md hidden sm:flex items-center gap-3 liquid-glass-subtle rounded-2xl px-4 py-2.5">
          <div className="relative flex-1 h-2 rounded-full bg-emerald-950/90 overflow-hidden border border-emerald-300/20">
            {/* Best record marker line */}
            {bestPercent > 0 && bestPercent < 100 && (
              <div
                className="absolute top-0 bottom-0 w-0.5 bg-emerald-200/60 z-10"
                style={{ left: `${bestPercent}%` }}
                aria-hidden="true"
              />
            )}
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-500 via-emerald-300 to-teal-200 shadow-[0_0_12px_rgba(52,211,153,0.75)]"
              style={{ width: `${hud.percent}%` }}
            />
          </div>
          <span className="font-mono tabular-nums text-xs sm:text-sm font-bold text-emerald-100 w-10 text-right shrink-0">
            {hud.percent}%
          </span>
        </div>

        {/* Right: Compact Glass Action Controls */}
        <div className="flex items-center gap-2 pointer-events-auto shrink-0">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleMute();
            }}
            onPointerDown={(e) => e.stopPropagation()}
            aria-label={muted ? 'Bật âm thanh' : 'Tắt âm thanh'}
            className="liquid-glass-btn w-10 h-10 sm:w-11 sm:h-11 rounded-xl flex items-center justify-center text-emerald-100 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
          >
            {muted ? <VolumeX className="w-4 h-4 text-emerald-300/65" /> : <Volume2 className="w-4 h-4 text-emerald-300" />}
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onRestart();
            }}
            onPointerDown={(e) => e.stopPropagation()}
            aria-label="Chơi lại ngay"
            className="liquid-glass-btn w-10 h-10 sm:w-11 sm:h-11 rounded-xl flex items-center justify-center text-emerald-100 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
          >
            <RotateCcw className="w-4 h-4 text-emerald-200" />
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onPause();
            }}
            onPointerDown={(e) => e.stopPropagation()}
            aria-label="Tạm dừng"
            className="liquid-glass-btn w-10 h-10 sm:w-11 sm:h-11 rounded-xl flex items-center justify-center text-emerald-100 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
          >
            <Pause className="w-4 h-4 text-emerald-200" />
          </button>
        </div>
      </div>

      {/* Mobile Slim Progress Bar right underneath top strip */}
      <div className="sm:hidden mt-2 flex items-center gap-2.5 liquid-glass-subtle rounded-xl px-3 py-1.5">
        {hud.gravityDir === -1 && (
          <ArrowUp className="w-3.5 h-3.5 text-amber-300 shrink-0" aria-label="Đảo trọng lực" />
        )}
        {Math.abs(hud.speedMultiplier - 1) > 0.04 && (
          <span className="font-mono tabular-nums text-[11px] font-semibold text-sky-300 shrink-0">
            {hud.speedMultiplier.toFixed(1)}×
          </span>
        )}
        <div className="relative flex-1 h-1.5 rounded-full bg-emerald-950/90 overflow-hidden border border-emerald-300/15">
          <div
            className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-emerald-200"
            style={{ width: `${hud.percent}%` }}
          />
        </div>
        <span className="font-mono tabular-nums text-xs font-bold text-emerald-200 w-9 text-right">
          {hud.percent}%
        </span>
      </div>
    </div>
  );
}
