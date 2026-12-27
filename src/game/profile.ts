import type { CharacterId } from './types';

export interface PlayerProfile {
  name: string;
  level: number;
  exp: number;
  wins: number;
  matches: number;
  bestWave?: number;
  cash: number;
  ownedSkins: string[];
  equippedSkins: Partial<Record<CharacterId, string>>;
}

export interface MatchExpResult {
  gainedExp: number;
  gainedCash: number;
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
  cash: 150,
  ownedSkins: [],
  equippedSkins: {},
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
  if (typeof window === 'undefined') return { ...DEFAULT_PROFILE, ownedSkins: [], equippedSkins: {} };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PROFILE, ownedSkins: [], equippedSkins: {} };
    const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
    return {
      name: typeof parsed.name === 'string' ? sanitizeProfileName(parsed.name) : 'Sorcerer',
      level: typeof parsed.level === 'number' && parsed.level >= 1 ? Math.floor(parsed.level) : 1,
      exp: typeof parsed.exp === 'number' && parsed.exp >= 0 ? Math.floor(parsed.exp) : 0,
      wins: typeof parsed.wins === 'number' && parsed.wins >= 0 ? Math.floor(parsed.wins) : 0,
      matches: typeof parsed.matches === 'number' && parsed.matches >= 0 ? Math.floor(parsed.matches) : 0,
      bestWave: typeof parsed.bestWave === 'number' && parsed.bestWave >= 0 ? Math.floor(parsed.bestWave) : 0,
      cash: typeof parsed.cash === 'number' && parsed.cash >= 0 ? Math.floor(parsed.cash) : 150,
      ownedSkins: Array.isArray(parsed.ownedSkins)
        ? parsed.ownedSkins.filter((s): s is string => typeof s === 'string')
        : [],
      equippedSkins:
        parsed.equippedSkins && typeof parsed.equippedSkins === 'object'
          ? { ...parsed.equippedSkins }
          : {},
    };
  } catch {
    return { ...DEFAULT_PROFILE, ownedSkins: [], equippedSkins: {} };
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

export function purchaseSkin(profile: PlayerProfile, skinId: string, character: CharacterId, price: number): PlayerProfile {
  if (profile.ownedSkins.includes(skinId) || profile.cash < price) return profile;
  const next: PlayerProfile = {
    ...profile,
    cash: profile.cash - price,
    ownedSkins: [...profile.ownedSkins, skinId],
    equippedSkins: { ...profile.equippedSkins, [character]: skinId },
  };
  saveProfile(next);
  return next;
}

export function equipSkin(profile: PlayerProfile, character: CharacterId, skinId: string | null): PlayerProfile {
  const nextEquipped = { ...profile.equippedSkins };
  if (skinId === null) {
    delete nextEquipped[character];
  } else if (profile.ownedSkins.includes(skinId)) {
    nextEquipped[character] = skinId;
  } else {
    return profile;
  }
  const next: PlayerProfile = {
    ...profile,
    equippedSkins: nextEquipped,
  };
  saveProfile(next);
  return next;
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
  let gainedCash = 0;
  if (isWave) {
    baseExp = Math.max(30, waveReached * 28);
    bonusExp = Math.min(400, kos * 8 + bossesDefeated * 110);
    gainedCash = Math.max(25, waveReached * 30 + bossesDefeated * 120 + kos * 3);
  } else {
    // Multiplayer grants significantly more EXP and Cash than CPU matches
    baseExp = isMp ? (won ? 210 : 105) : won ? 90 : 40;
    bonusExp = isMp
      ? Math.min(90, kos * 22 + Math.floor(damageDealt / 30) * 8)
      : Math.min(45, kos * 10 + Math.floor(damageDealt / 35) * 4);
    gainedCash = isMp
      ? (won ? 220 : 85) + Math.min(120, kos * 25)
      : (won ? 120 : 35) + Math.min(60, kos * 12);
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
    ...profile,
    level: newLevel,
    exp: newExp,
    cash: (profile.cash ?? 0) + gainedCash,
    wins: profile.wins + (won && !isWave ? 1 : 0),
    matches: profile.matches + 1,
    bestWave: Math.max(profile.bestWave ?? 0, isWave ? waveReached : 0),
    ownedSkins: profile.ownedSkins ?? [],
    equippedSkins: profile.equippedSkins ?? {},
  };
  saveProfile(updatedProfile);

  return {
    gainedExp,
    gainedCash,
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
