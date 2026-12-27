import type { CharacterId } from './types';

export type DomainEffectKind =
  | 'void_stun'
  | 'shrine_slash'
  | 'shadow_garden'
  | 'soul_domain'
  | 'magma_domain'
  | 'blossom_domain'
  | 'ocean_domain'
  | 'mutual_love'
  | 'death_gamble'
  | 'granite_domain'
  | 'sky_domain';

export interface DomainDef {
  id: CharacterId;
  name: string;
  effect: DomainEffectKind;
  radius: number;
  duration: number;
  primary: string;
  secondary: string;
  tickInterval: number;
}

/**
 * Canonical Domain Expansions (activated with T when Domain meter hits 100%).
 * Fighters NOT listed here have hasDomain = false and show NO T-ability UI.
 */
export const DOMAIN_DEFS: Partial<Record<CharacterId, DomainDef>> = {
  gojo: {
    id: 'gojo',
    name: 'Infinite Void',
    effect: 'void_stun',
    radius: 300,
    duration: 6.5,
    primary: '#38bdf8',
    secondary: '#c084fc',
    tickInterval: 0.25,
  },
  sukuna: {
    id: 'sukuna',
    name: 'Malevolent Shrine',
    effect: 'shrine_slash',
    radius: 310,
    duration: 6.5,
    primary: '#ef4444',
    secondary: '#09090b',
    tickInterval: 0.34,
  },
  megumi: {
    id: 'megumi',
    name: 'Chimera Shadow Garden',
    effect: 'shadow_garden',
    radius: 285,
    duration: 6.2,
    primary: '#2dd4bf',
    secondary: '#0f172a',
    tickInterval: 0.52,
  },
  mahito: {
    id: 'mahito',
    name: 'Self-Embodiment of Perfection',
    effect: 'soul_domain',
    radius: 270,
    duration: 6.0,
    primary: '#67e8f9',
    secondary: '#1e293b',
    tickInterval: 0.55,
  },
  jogo: {
    id: 'jogo',
    name: 'Coffin of the Iron Mountain',
    effect: 'magma_domain',
    radius: 285,
    duration: 6.0,
    primary: '#f97316',
    secondary: '#7c2d12',
    tickInterval: 0.5,
  },
  hanami: {
    id: 'hanami',
    name: 'Shining Sea of Growing Branches',
    effect: 'blossom_domain',
    radius: 280,
    duration: 6.0,
    primary: '#4ade80',
    secondary: '#14532d',
    tickInterval: 0.65,
  },
  dagon: {
    id: 'dagon',
    name: 'Horizon of the Captivating Skandha',
    effect: 'ocean_domain',
    radius: 295,
    duration: 6.0,
    primary: '#38bdf8',
    secondary: '#0c4a6e',
    tickInterval: 0.42,
  },
  yuta: {
    id: 'yuta',
    name: 'Authentic Mutual Love',
    effect: 'mutual_love',
    radius: 290,
    duration: 6.4,
    primary: '#e879f9',
    secondary: '#581c87',
    tickInterval: 0.45,
  },
  hakari: {
    id: 'hakari',
    name: 'Idle Death Gamble',
    effect: 'death_gamble',
    radius: 280,
    duration: 5.5,
    primary: '#10b981',
    secondary: '#facc15',
    tickInterval: 0.75,
  },
  ryu: {
    id: 'ryu',
    name: 'Threefold Affliction',
    effect: 'granite_domain',
    radius: 280,
    duration: 6.0,
    primary: '#22d3ee',
    secondary: '#1e3a8a',
    tickInterval: 0.58,
  },
  uro: {
    id: 'uro',
    name: 'Skyfold Sanctum',
    effect: 'sky_domain',
    radius: 275,
    duration: 6.0,
    primary: '#93c5fd',
    secondary: '#312e81',
    tickInterval: 0.55,
  },
};

export function characterHasDomain(character: CharacterId): boolean {
  return Boolean(DOMAIN_DEFS[character]);
}
