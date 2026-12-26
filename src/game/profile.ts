export interface PlayerProfile {
  name: string;
  level: number;
  exp: number;
  wins: number;
  matches: number;
  bestWave?: number;
}

export interface MatchExpResult {
  gainedExp: number;
  baseExp: number;
  bonusExp: number;
  mode: 'vs_ai' | 'multiplayer' | 'wave';
  won: boolean;
  oldLevel: number;
  newLevel: number;
  leveledUp: boolean;
  prevExp: number;
  prevReq: number;
  newExp: number;
  newReq: number;
  updatedProfile: PlayerProfile;
}

const STORAGE_KEY = 'cursed_clash_profile_v1';

export const DEFAULT_PROFILE: PlayerProfile = {
  name: 'Sorcerer',
  level: 1,
  exp: 0,
  wins: 0,
  matches: 0,
  bestWave: 0,
};

export function expRequiredForLevel(level: number): number {
  const safeLevel = Math.max(1, Math.floor(level));
  return 100 + (safeLevel - 1) * 55;
}

export function sanitizeProfileName(raw: string): string {
  const cleaned = raw.trim().slice(0, 16);
  return cleaned.length > 0 ? cleaned : 'Sorcerer';
}

export function loadProfile(): PlayerProfile {
  if (typeof window === 'undefined') return { ...DEFAULT_PROFILE };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PROFILE };
    const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
    return {
      name: typeof parsed.name === 'string' ? sanitizeProfileName(parsed.name) : 'Sorcerer',
      level: typeof parsed.level === 'number' && parsed.level >= 1 ? Math.floor(parsed.level) : 1,
      exp: typeof parsed.exp === 'number' && parsed.exp >= 0 ? Math.floor(parsed.exp) : 0,
      wins: typeof parsed.wins === 'number' && parsed.wins >= 0 ? Math.floor(parsed.wins) : 0,
      matches: typeof parsed.matches === 'number' && parsed.matches >= 0 ? Math.floor(parsed.matches) : 0,
      bestWave: typeof parsed.bestWave === 'number' && parsed.bestWave >= 0 ? Math.floor(parsed.bestWave) : 0,
    };
  } catch {
    return { ...DEFAULT_PROFILE };
  }
}

export function saveProfile(profile: PlayerProfile): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota/privacy failures gracefully
  }
}

export function awardMatchExp(
  profile: PlayerProfile,
  params: {
    mode: 'vs_ai' | 'multiplayer' | 'wave';
    won: boolean;
    kos: number;
    damageDealt: number;
    waveReached?: number;
    bossesDefeated?: number;
  }
): MatchExpResult {
  const { mode, won, kos, damageDealt, waveReached = 0, bossesDefeated = 0 } = params;
  const isMp = mode === 'multiplayer';
  const isWave = mode === 'wave';

  let baseExp = 0;
  let bonusExp = 0;
  if (isWave) {
    baseExp = Math.max(30, waveReached * 28);
    bonusExp = Math.min(400, kos * 8 + bossesDefeated * 110);
  } else {
    // Multiplayer grants significantly more EXP than CPU matches
    baseExp = isMp ? (won ? 210 : 105) : won ? 90 : 40;
    bonusExp = isMp
      ? Math.min(90, kos * 22 + Math.floor(damageDealt / 30) * 8)
      : Math.min(45, kos * 10 + Math.floor(damageDealt / 35) * 4);
  }
  const gainedExp = baseExp + bonusExp;

  const oldLevel = profile.level;
  const prevExp = profile.exp;
  const prevReq = expRequiredForLevel(oldLevel);

  let newLevel = oldLevel;
  let newExp = prevExp + gainedExp;
  while (newExp >= expRequiredForLevel(newLevel)) {
    newExp -= expRequiredForLevel(newLevel);
    newLevel++;
  }
  const newReq = expRequiredForLevel(newLevel);

  const updatedProfile: PlayerProfile = {
    name: profile.name,
    level: newLevel,
    exp: newExp,
    wins: profile.wins + (won && !isWave ? 1 : 0),
    matches: profile.matches + 1,
    bestWave: Math.max(profile.bestWave ?? 0, isWave ? waveReached : 0),
  };
  saveProfile(updatedProfile);

  return {
    gainedExp,
    baseExp,
    bonusExp,
    mode,
    won,
    oldLevel,
    newLevel,
    leveledUp: newLevel > oldLevel,
    prevExp,
    prevReq,
    newExp,
    newReq,
    updatedProfile,
  };
}
