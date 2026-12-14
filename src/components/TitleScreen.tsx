import { useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Grid2x2,
  Lock,
  Play,
  Unlock,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { LEVELS } from '../game/levels';
import { getLevelRecord, isLevelUnlocked } from '../game/storage';
import type { GameProgress } from '../game/types';
import { BrandLogo } from './BrandLogo';

interface TitleScreenProps {
  progress: GameProgress;
  selectedChapterId: number;
  onSelectChapter: (chapterId: number) => void;
  onPlayChapter: (chapterId: number) => void;
  onOpenAllChapters: () => void;
  onToggleUnlockAll: () => void;
  onToggleMute: () => void;
}

export function TitleScreen({
  progress,
  selectedChapterId,
  onSelectChapter,
  onPlayChapter,
  onOpenAllChapters,
  onToggleUnlockAll,
  onToggleMute,
}: TitleScreenProps) {
  const activeIndex = Math.max(
    0,
    Math.min(LEVELS.length - 1, LEVELS.findIndex((l) => l.id === selectedChapterId))
  );

  // Smooth touch & mouse swipe state
  const [dragOffset, setDragOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const pointerStartRef = useRef<{ x: number; y: number; time: number; lockedAxis: 'x' | 'y' | null } | null>(null);
  const didSwipeRef = useRef(false);
  const wheelLockRef = useRef(0);

  const completedCount = Object.values(progress.records).filter((r) => r.completed).length;

  const goToIndex = (nextIdx: number) => {
    const clamped = Math.max(0, Math.min(LEVELS.length - 1, nextIdx));
    if (clamped !== activeIndex) {
      onSelectChapter(LEVELS[clamped].id);
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    pointerStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      time: performance.now(),
      lockedAxis: null,
    };
    didSwipeRef.current = false;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = pointerStartRef.current;
    if (!start) return;

    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;

    if (!start.lockedAxis) {
      if (Math.abs(dx) > 8 && Math.abs(dx) >= Math.abs(dy)) {
        start.lockedAxis = 'x';
        setIsDragging(true);
        didSwipeRef.current = true;
      } else if (Math.abs(dy) > 10) {
        start.lockedAxis = 'y';
        return;
      } else {
        return;
      }
    }

    if (start.lockedAxis === 'x') {
      const atLeftEdge = activeIndex === 0 && dx > 0;
      const atRightEdge = activeIndex === LEVELS.length - 1 && dx < 0;
      const damped = atLeftEdge || atRightEdge ? dx * 0.28 : dx;
      setDragOffset(damped);
    }
  };

  const finishDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = pointerStartRef.current;
    if (!start) return;

    const dx = e.clientX - start.x;
    const elapsed = Math.max(1, performance.now() - start.time);
    const velocity = Math.abs(dx) / elapsed;

    if (start.lockedAxis === 'x') {
      const shouldSnap = Math.abs(dx) > 48 || (Math.abs(dx) > 22 && velocity > 0.35);
      if (shouldSnap) {
        if (dx < 0 && activeIndex < LEVELS.length - 1) {
          goToIndex(activeIndex + 1);
        } else if (dx > 0 && activeIndex > 0) {
          goToIndex(activeIndex - 1);
        }
      }
    }

    pointerStartRef.current = null;
    setIsDragging(false);
    setDragOffset(0);
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    const dominant = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (Math.abs(dominant) < 22) return;
    const now = performance.now();
    if (now - wheelLockRef.current < 260) return;
    wheelLockRef.current = now;
    if (dominant > 0 && activeIndex < LEVELS.length - 1) {
      goToIndex(activeIndex + 1);
    } else if (dominant < 0 && activeIndex > 0) {
      goToIndex(activeIndex - 1);
    }
  };

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between p-4 sm:p-7 short:px-4 short:py-2.5 pointer-events-none">
      {/* Top Bar: Quiet completion status + compact glass controls */}
      <header className="w-full max-w-6xl mx-auto flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <BrandLogo className="w-10 h-9 sm:w-12 sm:h-11 short:w-9 short:h-8" alt="FC Volt Prism Logo" />

          <div className="min-w-0">
            <div
              className="text-base sm:text-lg short:text-sm font-extrabold tracking-tight text-white leading-none whitespace-nowrap"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              VOLT <span className="text-emerald-300">PRISM</span>
            </div>
            <div className="mt-1 short:mt-0.5 text-[11px] sm:text-xs text-emerald-200/70 font-mono tabular-nums whitespace-nowrap">
              {completedCount}/10 Chapter hoàn thành
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 pointer-events-auto shrink-0">
          <button
            type="button"
            onClick={onToggleUnlockAll}
            className={`liquid-glass-btn h-10 sm:h-11 short:h-9 px-3 sm:px-4 rounded-xl flex items-center gap-1.5 text-xs sm:text-sm short:text-xs font-semibold whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 ${
              progress.unlockAll ? 'border-emerald-300/60 text-emerald-200' : 'text-emerald-100/85'
            }`}
          >
            {progress.unlockAll ? (
              <Unlock className="w-4 h-4 text-emerald-300 shrink-0" />
            ) : (
              <Lock className="w-4 h-4 text-emerald-300/80 shrink-0" />
            )}
            <span className="hidden sm:inline">
              {progress.unlockAll ? 'Đã mở tất cả' : 'Mở khóa tất cả'}
            </span>
            <span className="sm:hidden">{progress.unlockAll ? 'Đã mở' : 'Mở tất cả'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenAllChapters}
            aria-label="Xem lưới 10 Chapter"
            className="liquid-glass-btn h-10 sm:h-11 short:h-9 px-3 sm:px-3.5 rounded-xl flex items-center gap-1.5 text-xs sm:text-sm short:text-xs font-semibold text-emerald-100 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
          >
            <Grid2x2 className="w-4 h-4 text-emerald-300 shrink-0" />
            <span className="hidden md:inline">Danh sách</span>
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={progress.muted ? 'Bật âm thanh' : 'Tắt âm thanh'}
            className="liquid-glass-btn w-10 h-10 sm:w-11 sm:h-11 short:w-9 short:h-9 rounded-xl flex items-center justify-center text-emerald-100 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
          >
            {progress.muted ? (
              <VolumeX className="w-4 h-4 sm:w-5 sm:h-5 text-emerald-300/65" />
            ) : (
              <Volume2 className="w-4 h-4 sm:w-5 sm:h-5 text-emerald-300" />
            )}
          </button>
        </div>
      </header>

      {/* Center: Swipeable Chapter Carousel */}
      <section
        aria-label="Chọn Chapter bằng cách vuốt ngang"
        className="w-full max-w-6xl mx-auto my-auto flex flex-col items-center pointer-events-auto min-h-0"
      >
        {/* Full Hero Header (hidden on very short mobile landscape viewports so entire Chapter card fits cleanly) */}
        <div className="flex flex-col items-center text-center mb-3 sm:mb-5 short:hidden pointer-events-none px-4">
          <BrandLogo className="w-16 h-14 sm:w-20 sm:h-[72px] mb-2" alt="FC Volt Prism Emblem" />
          <h1
            className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white text-balance"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Chọn <span className="text-emerald-300">Chapter</span>
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-emerald-100/70">
            Vuốt sang trái hoặc phải để chuyển giữa 10 đường đua tinh thể lục bảo
          </p>
        </div>

        {/* Interactive Swipe Stage */}
        <div
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishDrag}
          onPointerCancel={finishDrag}
          onWheel={handleWheel}
          className={`relative w-full flex items-center justify-center touch-pan-y select-none ${
            isDragging ? 'cursor-grabbing' : 'cursor-grab'
          }`}
        >
          {/* Left Arrow Button */}
          <button
            type="button"
            disabled={activeIndex === 0}
            onClick={() => goToIndex(activeIndex - 1)}
            aria-label="Chapter trước"
            className="hidden sm:flex z-20 liquid-glass-btn w-12 h-12 short:w-10 short:h-10 rounded-2xl short:rounded-xl items-center justify-center text-emerald-100 shrink-0 mr-3 lg:mr-6 disabled:opacity-25 disabled:pointer-events-none cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
          >
            <ChevronLeft className="w-6 h-6 short:w-5 short:h-5 text-emerald-300" />
          </button>

          {/* 3-Slot Spatial Carousel Viewport */}
          <div className="relative w-full max-w-[100vw] lg:max-w-[920px] h-[335px] sm:h-[360px] short:h-[212px] flex items-center justify-center overflow-hidden">
            {LEVELS.map((chapter, idx) => {
              const offset = idx - activeIndex;
              if (Math.abs(offset) > 2) return null;

              const isActive = offset === 0;
              const unlocked = isLevelUnlocked(progress, chapter.id);
              const record = getLevelRecord(progress, chapter.id);

              const baseTranslatePercent = offset * 106;
              const scale = isActive ? 1 : Math.abs(offset) === 1 ? 0.88 : 0.76;
              const opacity = isActive ? 1 : Math.abs(offset) === 1 ? 0.45 : 0;

              return (
                <div
                  key={chapter.id}
                  onClick={() => {
                    if (!isActive && !didSwipeRef.current) {
                      goToIndex(idx);
                    }
                  }}
                  style={{
                    transform: `translate3d(calc(${baseTranslatePercent}% + ${dragOffset}px), 0, 0) scale(${scale})`,
                    opacity,
                    transition: isDragging
                      ? 'none'
                      : 'transform 320ms cubic-bezier(0.16, 1, 0.3, 1), opacity 260ms ease',
                    zIndex: isActive ? 10 : 5 - Math.abs(offset),
                  }}
                  className={`absolute w-[84vw] max-w-[420px] sm:w-[440px] short:w-[min(78vw,500px)] short:max-w-[500px] ${
                    isActive ? 'pointer-events-auto' : 'pointer-events-auto cursor-pointer'
                  }`}
                >
                  <div
                    className={`liquid-glass rounded-3xl short:rounded-2xl p-6 sm:p-7 short:px-5 short:py-4 flex flex-col justify-between min-h-[305px] sm:min-h-[325px] short:min-h-[192px] ${
                      isActive
                        ? 'border-emerald-300/35 shadow-[0_24px_60px_-14px_rgba(0,0,0,0.82),0_0_40px_-10px_rgba(16,185,129,0.3)]'
                        : 'border-emerald-300/15'
                    }`}
                  >
                    {/* Card Header */}
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs sm:text-sm short:text-xs font-medium text-emerald-200/85">
                          <span className="font-mono tabular-nums font-bold text-emerald-300">
                            Chapter {String(chapter.id).padStart(2, '0')}
                          </span>
                          <span className="text-emerald-500/50" aria-hidden="true">·</span>
                          <span>{chapter.difficultyLabel}</span>
                        </div>

                        {record.completed ? (
                          <span className="flex items-center gap-1 text-xs font-semibold text-emerald-300">
                            <CheckCircle2 className="w-4 h-4" />
                            <span>Hoàn thành</span>
                          </span>
                        ) : unlocked ? (
                          <span className="font-mono tabular-nums text-xs text-emerald-200/70">
                            {chapter.bpm} BPM
                          </span>
                        ) : (
                          <span className="flex items-center gap-1 text-xs font-medium text-emerald-200/55">
                            <Lock className="w-3.5 h-3.5" />
                            <span>Đang khóa</span>
                          </span>
                        )}
                      </div>

                      <div className="mt-2.5 short:mt-1 flex items-baseline justify-between gap-3">
                        <h2
                          className="text-2xl sm:text-3xl short:text-xl font-extrabold text-white tracking-tight truncate"
                          style={{ fontFamily: 'var(--font-display)' }}
                        >
                          {chapter.name}
                        </h2>
                        <span className="hidden short:inline font-mono tabular-nums text-xs text-emerald-200/75 shrink-0">
                          {chapter.difficultyRating}/10
                        </span>
                      </div>

                      <p className="mt-1.5 short:mt-0.5 text-sm short:text-xs text-emerald-100/75 leading-relaxed line-clamp-2 short:line-clamp-1">
                        {chapter.subtitle}
                      </p>

                      {/* Difficulty Intensity Ticks */}
                      <div className="mt-5 short:mt-2.5 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-1" aria-label={`Độ khó ${chapter.difficultyRating} trên 10`}>
                          {Array.from({ length: 10 }, (_, barIdx) => (
                            <span
                              key={barIdx}
                              className={`h-2 short:h-1.5 w-2.5 short:w-2 rounded-[3px] transition-colors ${
                                barIdx < chapter.difficultyRating
                                  ? chapter.difficultyRating >= 8
                                    ? 'bg-emerald-300 shadow-[0_0_8px_rgba(110,231,183,0.65)]'
                                    : 'bg-emerald-400'
                                  : 'bg-emerald-950/90 border border-emerald-400/15'
                              }`}
                            />
                          ))}
                        </div>
                        <span className="short:hidden font-mono tabular-nums text-xs text-emerald-200/75">
                          Độ khó {chapter.difficultyRating}/10
                        </span>
                      </div>
                    </div>

                    {/* Progress & Primary Action (stacks on tall screens, side-by-side on compact landscape mobile!) */}
                    <div className="mt-6 pt-5 short:mt-3 short:pt-3 border-t border-emerald-300/15 flex flex-col short:flex-row short:items-center short:gap-4">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between text-xs text-emerald-200/75 mb-2 short:mb-1.5">
                          <span className="truncate">
                            Kỷ lục
                            {record.attempts > 0 ? ` · ${record.attempts} lượt` : ''}
                          </span>
                          <span className="font-mono tabular-nums font-bold text-emerald-300 ml-2 shrink-0">
                            {record.bestPercent}%
                          </span>
                        </div>

                        <div className="w-full h-2 short:h-1.5 rounded-full bg-emerald-950/90 overflow-hidden border border-emerald-300/20">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-emerald-500 via-emerald-300 to-teal-200 shadow-[0_0_12px_rgba(52,211,153,0.65)]"
                            style={{ width: `${record.bestPercent}%` }}
                          />
                        </div>
                      </div>

                      <div className="mt-5 short:mt-0 short:shrink-0">
                        {unlocked ? (
                          <button
                            type="button"
                            onClick={() => onPlayChapter(chapter.id)}
                            className="liquid-glass-cta w-full short:w-auto h-12 short:h-10 short:px-5 rounded-2xl short:rounded-xl flex items-center justify-center gap-2 text-sm sm:text-base short:text-sm font-bold text-[#02120c] whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-200"
                          >
                            <Play className="w-4 h-4 fill-current" />
                            <span>Chơi Chapter {String(chapter.id).padStart(2, '0')}</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={onToggleUnlockAll}
                            className="liquid-glass-btn w-full short:w-auto h-12 short:h-10 short:px-4 rounded-2xl short:rounded-xl flex items-center justify-center gap-2 text-sm short:text-xs font-semibold text-emerald-100/85 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
                          >
                            <Lock className="w-4 h-4 text-emerald-300/80" />
                            <span>Mở khóa Chapter {String(chapter.id).padStart(2, '0')}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Right Arrow Button */}
          <button
            type="button"
            disabled={activeIndex === LEVELS.length - 1}
            onClick={() => goToIndex(activeIndex + 1)}
            aria-label="Chapter tiếp theo"
            className="hidden sm:flex z-20 liquid-glass-btn w-12 h-12 short:w-10 short:h-10 rounded-2xl short:rounded-xl items-center justify-center text-emerald-100 shrink-0 ml-3 lg:ml-6 disabled:opacity-25 disabled:pointer-events-none cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
          >
            <ChevronRight className="w-6 h-6 short:w-5 short:h-5 text-emerald-300" />
          </button>
        </div>

        {/* Interactive Chapter Strip Indicator (01 -> 10) */}
        <div className="mt-5 sm:mt-6 short:mt-2 flex items-center justify-center gap-1.5 sm:gap-2 px-2">
          {LEVELS.map((chapter, idx) => {
            const isCurrent = idx === activeIndex;
            const rec = getLevelRecord(progress, chapter.id);
            const unlocked = isLevelUnlocked(progress, chapter.id);
            return (
              <button
                key={chapter.id}
                type="button"
                onClick={() => goToIndex(idx)}
                aria-label={`Chọn Chapter ${chapter.id}: ${chapter.name}`}
                className={`h-8 short:h-7 min-w-[26px] sm:min-w-[34px] short:min-w-[28px] px-1.5 rounded-lg font-mono tabular-nums text-[11px] sm:text-xs font-semibold transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 ${
                  isCurrent
                    ? 'bg-emerald-400 text-[#02120c] shadow-[0_0_16px_rgba(52,211,153,0.65)] scale-105'
                    : rec.completed
                      ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/35 hover:bg-emerald-500/35'
                      : unlocked
                        ? 'bg-[#082219]/75 text-emerald-100/75 border border-emerald-300/15 hover:border-emerald-300/40'
                        : 'bg-[#04120d]/60 text-emerald-100/35 border border-emerald-300/10 hover:text-emerald-100/60'
                }`}
              >
                {String(chapter.id).padStart(2, '0')}
              </button>
            );
          })}
        </div>
      </section>

      {/* Bottom single-line control hint (hidden on ultra-short landscape mobile to give full breathing room) */}
      <footer className="w-full text-center text-xs sm:text-sm text-emerald-100/65 tracking-wide short:hidden">
        <span>Vuốt trái / phải để đổi Chapter</span>
        <span className="mx-2 text-emerald-500/50" aria-hidden="true">·</span>
        <span>Space / Click / Chạm để nhảy</span>
        <span className="hidden sm:inline mx-2 text-emerald-500/50" aria-hidden="true">·</span>
        <span className="hidden sm:inline">← → chọn Chapter · Enter bắt đầu</span>
      </footer>
    </div>
  );
}
