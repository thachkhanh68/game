import { ArrowLeft, CheckCircle2, Lock, Play, Unlock } from 'lucide-react';
import { LEVELS } from '../game/levels';
import { getLevelRecord, isLevelUnlocked } from '../game/storage';
import type { GameProgress } from '../game/types';

interface LevelSelectModalProps {
  progress: GameProgress;
  onSelectLevel: (levelId: number) => void;
  onToggleUnlockAll: () => void;
  onBack: () => void;
}

export function LevelSelectModal({
  progress,
  onSelectLevel,
  onToggleUnlockAll,
  onBack,
}: LevelSelectModalProps) {
  const completedCount = Object.values(progress.records).filter((r) => r.completed).length;

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 sm:p-6 bg-[#020a07]/55 backdrop-blur-sm">
      <div className="liquid-glass rounded-3xl w-full max-w-5xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header Row */}
        <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 sm:px-7 sm:py-5 border-b border-emerald-300/15">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBack}
              aria-label="Quay lại"
              className="liquid-glass-btn w-10 h-10 rounded-xl flex items-center justify-center text-emerald-100 shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h2
                className="text-xl sm:text-2xl font-bold text-white tracking-tight truncate"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Tất Cả Chapter
              </h2>
              <p className="text-xs sm:text-sm text-emerald-200/70">
                <span>10 Chapter tăng dần độ khó</span>
                <span className="mx-1.5 text-emerald-500/50" aria-hidden="true">·</span>
                <span className="font-mono tabular-nums text-emerald-300">
                  Đã vượt {completedCount}/10
                </span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onToggleUnlockAll}
            className={`liquid-glass-btn h-10 px-4 rounded-xl flex items-center gap-2 text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 ${
              progress.unlockAll
                ? 'border-emerald-300/60 text-emerald-200'
                : 'text-emerald-100/85'
            }`}
          >
            {progress.unlockAll ? (
              <>
                <Unlock className="w-4 h-4 text-emerald-300" />
                <span>Đang mở khóa tất cả</span>
              </>
            ) : (
              <>
                <Lock className="w-4 h-4 text-emerald-300/80" />
                <span>Mở khóa tất cả Chapter</span>
              </>
            )}
          </button>
        </div>

        {/* 10 Levels Responsive Grid */}
        <div className="p-5 sm:p-7 overflow-y-auto glass-scroll">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5 sm:gap-4">
            {LEVELS.map((level) => {
              const unlocked = isLevelUnlocked(progress, level.id);
              const record = getLevelRecord(progress, level.id);
              const isSelected = progress.lastLevelId === level.id;

              return (
                <button
                  key={level.id}
                  type="button"
                  disabled={!unlocked}
                  onClick={() => onSelectLevel(level.id)}
                  className={`liquid-glass-card rounded-2xl p-4 text-left flex flex-col justify-between min-h-[164px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 ${
                    unlocked ? 'cursor-pointer' : 'opacity-45 cursor-not-allowed'
                  } ${
                    isSelected && unlocked
                      ? 'border-emerald-300/55 shadow-[0_0_24px_-8px_rgba(52,211,153,0.45)]'
                      : ''
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono tabular-nums text-xs font-semibold text-emerald-300/90">
                        Chapter {String(level.id).padStart(2, '0')}
                      </span>
                      {record.completed ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" aria-label="Đã hoàn thành" />
                      ) : unlocked ? (
                        <Play className="w-3.5 h-3.5 text-emerald-300/75 shrink-0" aria-hidden="true" />
                      ) : (
                        <Lock className="w-3.5 h-3.5 text-emerald-200/50 shrink-0" aria-label="Đang khóa" />
                      )}
                    </div>

                    <h3
                      className="mt-1.5 text-base font-bold text-white leading-snug"
                      style={{ fontFamily: 'var(--font-display)' }}
                    >
                      {level.name}
                    </h3>

                    <p className="mt-1 text-xs text-emerald-100/65 line-clamp-2 leading-relaxed">
                      {level.subtitle}
                    </p>
                  </div>

                  <div className="mt-4 pt-3 border-t border-emerald-300/10">
                    {/* Difficulty & Speed metadata (unboxed) */}
                    <div className="flex items-center justify-between text-[11px] text-emerald-200/75 mb-2">
                      <span>{level.difficultyLabel}</span>
                      <span className="font-mono tabular-nums text-emerald-300">
                        {record.bestPercent}%
                      </span>
                    </div>

                    {/* Liquid Glass Progress Track */}
                    <div className="w-full h-1.5 rounded-full bg-emerald-950/90 overflow-hidden border border-emerald-400/15">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-emerald-200 transition-transform duration-300 origin-left"
                        style={{ width: `${record.bestPercent}%` }}
                      />
                    </div>

                    {/* Difficulty bar ticks */}
                    <div className="mt-2.5 flex items-center justify-between gap-1">
                      <div className="flex items-center gap-0.5" aria-label={`Độ khó ${level.difficultyRating} trên 10`}>
                        {Array.from({ length: 10 }, (_, idx) => (
                          <span
                            key={idx}
                            className={`h-1.5 w-1.5 rounded-[2px] ${
                              idx < level.difficultyRating
                                ? level.difficultyRating >= 8
                                  ? 'bg-emerald-300'
                                  : 'bg-emerald-400/85'
                                : 'bg-emerald-950/90'
                            }`}
                          />
                        ))}
                      </div>
                      {record.attempts > 0 && (
                        <span className="font-mono tabular-nums text-[10px] text-emerald-200/50">
                          {record.attempts} lượt
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
