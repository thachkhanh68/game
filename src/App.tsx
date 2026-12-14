import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { LevelSelectModal } from './components/LevelSelectModal';
import { PauseModal, VictoryModal } from './components/OverlayModals';
import { TitleScreen } from './components/TitleScreen';
import { soundEngine } from './game/audio';
import { VoltPrismEngine } from './game/engine';
import { getLevelById, LEVELS } from './game/levels';
import { getLevelRecord, isLevelUnlocked, loadProgress, saveProgress } from './game/storage';
import type { GameProgress, GameScreen, HudSnapshot } from './game/types';

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<VoltPrismEngine | null>(null);

  const [progress, setProgress] = useState<GameProgress>(() => {
    const loaded = loadProgress();
    soundEngine.setMuted(loaded.muted);
    soundEngine.setPulseEnabled(loaded.musicPulse);
    return loaded;
  });

  const [screen, setScreen] = useState<GameScreen>('TITLE');
  const [currentLevelId, setCurrentLevelId] = useState<number>(progress.lastLevelId);
  const [victoryAttempts, setVictoryAttempts] = useState<number>(1);
  const [hud, setHud] = useState<HudSnapshot>({
    percent: 0,
    attempt: 1,
    gravityDir: 1,
    speedMultiplier: 1,
  });

  // Refs to access latest state cleanly inside engine callbacks & keyboard handlers
  const screenRef = useRef(screen);
  screenRef.current = screen;
  const levelIdRef = useRef(currentLevelId);
  levelIdRef.current = currentLevelId;
  const progressRef = useRef(progress);
  progressRef.current = progress;

  const updateProgress = useCallback((updater: (prev: GameProgress) => GameProgress) => {
    setProgress((prev) => {
      const next = updater(prev);
      saveProgress(next);
      return next;
    });
  }, []);

  // Mount isolated Canvas Engine once
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new VoltPrismEngine(canvas, {
      onHudUpdate: (snapshot) => {
        setHud(snapshot);
      },
      onCrash: (percent) => {
        const lvlId = levelIdRef.current;
        updateProgress((prev) => {
          const rec = getLevelRecord(prev, lvlId);
          return {
            ...prev,
            records: {
              ...prev.records,
              [lvlId]: {
                bestPercent: Math.max(rec.bestPercent, percent),
                completed: rec.completed,
                attempts: rec.attempts + 1,
              },
            },
          };
        });
      },
      onVictory: (lvlId, attempts) => {
        setVictoryAttempts(attempts);
        setScreen('VICTORY');
        updateProgress((prev) => {
          const rec = getLevelRecord(prev, lvlId);
          const nextUnlock = Math.min(LEVELS.length, Math.max(prev.highestUnlocked, lvlId + 1));
          return {
            ...prev,
            highestUnlocked: nextUnlock,
            records: {
              ...prev.records,
              [lvlId]: {
                bestPercent: 100,
                completed: true,
                attempts: rec.attempts + 1,
              },
            },
          };
        });
      },
    });

    engineRef.current = engine;
    engine.startDemo(levelIdRef.current);
    engine.start();

    const handleResize = () => engine.resize();
    const handleBlur = () => engine.clearInputs();
    const handleGlobalPointerUp = () => engine.onJumpRelease();

    window.addEventListener('resize', handleResize);
    window.addEventListener('blur', handleBlur);
    window.addEventListener('pointerup', handleGlobalPointerUp);

    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('blur', handleBlur);
      window.removeEventListener('pointerup', handleGlobalPointerUp);
      engine.destroy();
      engineRef.current = null;
    };
  }, [updateProgress]);

  const handleBrowseChapter = useCallback(
    (chapterId: number) => {
      soundEngine.playClick();
      setCurrentLevelId(chapterId);
      updateProgress((prev) => ({ ...prev, lastLevelId: chapterId }));
      engineRef.current?.previewLevel(chapterId);
    },
    [updateProgress]
  );

  const launchLevel = useCallback(
    (levelId: number) => {
      if (!isLevelUnlocked(progressRef.current, levelId)) return;
      soundEngine.unlock();
      soundEngine.playClick();
      setCurrentLevelId(levelId);
      setScreen('PLAYING');
      setHud({ percent: 0, attempt: 1, gravityDir: 1, speedMultiplier: 1 });
      updateProgress((prev) => ({ ...prev, lastLevelId: levelId }));
      engineRef.current?.startLevel(levelId, true);
    },
    [updateProgress]
  );

  const handleRestart = useCallback(() => {
    soundEngine.playClick();
    setScreen('PLAYING');
    engineRef.current?.restartNow();
  }, []);

  const handlePause = useCallback(() => {
    soundEngine.playClick();
    setScreen('PAUSED');
    engineRef.current?.setMode('PAUSED');
  }, []);

  const handleResume = useCallback(() => {
    soundEngine.playClick();
    setScreen('PLAYING');
    engineRef.current?.setMode('PLAYING');
  }, []);

  const handleGoTitle = useCallback(() => {
    soundEngine.playClick();
    setScreen('TITLE');
    engineRef.current?.startDemo(levelIdRef.current);
  }, []);

  const handleOpenLevels = useCallback(() => {
    soundEngine.playClick();
    setScreen('LEVEL_SELECT');
    engineRef.current?.startDemo(levelIdRef.current);
  }, []);

  const handleToggleMute = useCallback(() => {
    updateProgress((prev) => {
      const nextMuted = !prev.muted;
      soundEngine.setMuted(nextMuted);
      if (!nextMuted) {
        soundEngine.unlock();
        soundEngine.playClick();
      }
      return { ...prev, muted: nextMuted };
    });
  }, [updateProgress]);

  const handleTogglePulse = useCallback(() => {
    soundEngine.playClick();
    updateProgress((prev) => {
      const nextPulse = !prev.musicPulse;
      soundEngine.setPulseEnabled(nextPulse);
      return { ...prev, musicPulse: nextPulse };
    });
  }, [updateProgress]);

  const handleToggleUnlockAll = useCallback(() => {
    soundEngine.playClick();
    updateProgress((prev) => ({
      ...prev,
      unlockAll: !prev.unlockAll,
    }));
  }, [updateProgress]);

  // Global Keyboard Controls (Space/Up/W jump, Left/Right chapter swipe on Title, Enter start, R restart, Esc pause, M mute)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const key = e.code;

      if (screenRef.current === 'TITLE' && !e.repeat) {
        if (key === 'ArrowRight' || key === 'KeyD') {
          e.preventDefault();
          const nextId = Math.min(LEVELS.length, levelIdRef.current + 1);
          if (nextId !== levelIdRef.current) handleBrowseChapter(nextId);
          return;
        }
        if (key === 'ArrowLeft' || key === 'KeyA') {
          e.preventDefault();
          const prevId = Math.max(1, levelIdRef.current - 1);
          if (prevId !== levelIdRef.current) handleBrowseChapter(prevId);
          return;
        }
      }

      if (key === 'Space' || key === 'ArrowUp' || key === 'KeyW') {
        if (screenRef.current === 'PLAYING') {
          e.preventDefault();
          if (!e.repeat) {
            engineRef.current?.onJumpPress();
          }
        } else if (screenRef.current === 'TITLE' && key === 'Space' && !e.repeat) {
          e.preventDefault();
          launchLevel(levelIdRef.current);
        }
        return;
      }

      if (key === 'Enter' && !e.repeat) {
        if (screenRef.current === 'TITLE') {
          e.preventDefault();
          launchLevel(levelIdRef.current);
        } else if (screenRef.current === 'PAUSED') {
          e.preventDefault();
          handleResume();
        } else if (screenRef.current === 'VICTORY') {
          e.preventDefault();
          const nextId = levelIdRef.current < LEVELS.length ? levelIdRef.current + 1 : 1;
          launchLevel(nextId);
        }
        return;
      }

      if ((key === 'Escape' || key === 'KeyP') && !e.repeat) {
        if (screenRef.current === 'PLAYING') {
          e.preventDefault();
          handlePause();
        } else if (screenRef.current === 'PAUSED') {
          e.preventDefault();
          handleResume();
        } else if (screenRef.current === 'LEVEL_SELECT') {
          e.preventDefault();
          handleGoTitle();
        }
        return;
      }

      if (key === 'KeyR' && !e.repeat) {
        if (screenRef.current === 'PLAYING' || screenRef.current === 'PAUSED') {
          e.preventDefault();
          handleRestart();
        }
        return;
      }

      if (key === 'KeyM' && !e.repeat) {
        e.preventDefault();
        handleToggleMute();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        engineRef.current?.onJumpRelease();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [
    handleBrowseChapter,
    handleGoTitle,
    handlePause,
    handleRestart,
    handleResume,
    handleToggleMute,
    launchLevel,
  ]);

  const activeLevel = getLevelById(currentLevelId);
  const activeRecord = getLevelRecord(progress, activeLevel.id);

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#040d0a] select-none">
      {/* Isolated Full-Viewport HTML5 Canvas Container */}
      <div
        className="absolute inset-0 w-full h-full"
        onPointerDown={(e) => {
          if (screen === 'PLAYING' && e.button === 0) {
            engineRef.current?.onJumpPress();
          }
        }}
        onPointerUp={() => {
          if (screen === 'PLAYING') {
            engineRef.current?.onJumpRelease();
          }
        }}
        onPointerCancel={() => {
          engineRef.current?.onJumpRelease();
        }}
        onContextMenu={(e) => e.preventDefault()}
      >
        <canvas ref={canvasRef} className="block w-full h-full" />
      </div>

      {/* Swipeable Chapter Carousel Home Screen */}
      {screen === 'TITLE' && (
        <TitleScreen
          progress={progress}
          selectedChapterId={currentLevelId}
          onSelectChapter={handleBrowseChapter}
          onPlayChapter={launchLevel}
          onOpenAllChapters={handleOpenLevels}
          onToggleUnlockAll={handleToggleUnlockAll}
          onToggleMute={handleToggleMute}
        />
      )}

      {/* Full 10-Chapter Grid Overlay */}
      {screen === 'LEVEL_SELECT' && (
        <LevelSelectModal
          progress={progress}
          onSelectLevel={launchLevel}
          onToggleUnlockAll={handleToggleUnlockAll}
          onBack={handleGoTitle}
        />
      )}

      {/* Minimal Low-Occlusion HUD During Active Play */}
      {screen === 'PLAYING' && (
        <GameHud
          level={activeLevel}
          hud={hud}
          bestPercent={Math.max(activeRecord.bestPercent, hud.percent)}
          muted={progress.muted}
          onToggleMute={handleToggleMute}
          onRestart={handleRestart}
          onPause={handlePause}
        />
      )}

      {/* Pause Modal */}
      {screen === 'PAUSED' && (
        <PauseModal
          level={activeLevel}
          hud={hud}
          bestPercent={Math.max(activeRecord.bestPercent, hud.percent)}
          muted={progress.muted}
          musicPulse={progress.musicPulse}
          onResume={handleResume}
          onRestart={handleRestart}
          onOpenLevels={handleOpenLevels}
          onGoTitle={handleGoTitle}
          onToggleMute={handleToggleMute}
          onTogglePulse={handleTogglePulse}
        />
      )}

      {/* Victory Modal */}
      {screen === 'VICTORY' && (
        <VictoryModal
          level={activeLevel}
          attempts={victoryAttempts}
          hasNextLevel={activeLevel.id < LEVELS.length}
          onNextLevel={() => launchLevel(activeLevel.id < LEVELS.length ? activeLevel.id + 1 : 1)}
          onReplay={() => launchLevel(activeLevel.id)}
          onOpenLevels={handleOpenLevels}
        />
      )}
    </main>
  );
}
