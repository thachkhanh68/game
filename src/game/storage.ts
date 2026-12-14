import type { GameProgress, LevelRecord } from './types';

const STORAGE_KEY = 'volt_prism_progress_v1';

const DEFAULT_PROGRESS: GameProgress = {
  records: {},
  highestUnlocked: 1,
  unlockAll: false,
  muted: false,
  musicPulse: true,
  lastLevelId: 1,
};

export function getLevelRecord(progress: GameProgress, levelId: number): LevelRecord {
  return (
    progress.records[levelId] ?? {
      bestPercent: 0,
      completed: false,
      attempts: 0,
    }
  );
}

export function loadProgress(): GameProgress {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PROGRESS, records: {} };
    const parsed = JSON.parse(raw) as Partial<GameProgress>;
    return {
      records: parsed.records && typeof parsed.records === 'object' ? parsed.records : {},
      highestUnlocked:
        typeof parsed.highestUnlocked === 'number'
          ? Math.max(1, Math.min(10, Math.floor(parsed.highestUnlocked)))
          : 1,
      unlockAll: Boolean(parsed.unlockAll),
      muted: Boolean(parsed.muted),
      musicPulse: parsed.musicPulse !== undefined ? Boolean(parsed.musicPulse) : true,
      lastLevelId:
        typeof parsed.lastLevelId === 'number'
          ? Math.max(1, Math.min(10, Math.floor(parsed.lastLevelId)))
          : 1,
    };
  } catch {
    return { ...DEFAULT_PROGRESS, records: {} };
  }
}

export function saveProgress(progress: GameProgress): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota or private-mode errors gracefully
  }
}

export function isLevelUnlocked(progress: GameProgress, levelId: number): boolean {
  return progress.unlockAll || levelId <= progress.highestUnlocked;
}
