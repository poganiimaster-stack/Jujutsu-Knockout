import type { StageDef, StageId } from './types';

function makeSpawns(leftX: number, rightX: number, y: number): { x: number; y: number }[] {
  const out: { x: number; y: number }[] = [];
  const count = 10;
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    out.push({ x: Math.round(leftX + (rightX - leftX) * t), y });
  }
  return out;
}

export const STAGES: Record<StageId, StageDef> = {
  shibuya: {
    id: 'shibuya',
    name: 'Shibuya Crossing',
    subtitle: 'Balanced 3-platform arena',
    accentColor: '#38bdf8',
    platforms: [
      { id: 'main', x: -640, y: 120, w: 1280, h: 90, passthrough: false, style: 'steel' },
      { id: 'left_p', x: -460, y: -40, w: 240, h: 20, passthrough: true, style: 'steel' },
      { id: 'right_p', x: 220, y: -40, w: 240, h: 20, passthrough: true, style: 'steel' },
      { id: 'top_p', x: -120, y: -195, w: 240, h: 20, passthrough: true, style: 'steel' },
    ],
    blastBounds: { left: -1360, right: 1360, top: -880, bottom: 700 },
    spawns: makeSpawns(-500, 500, 120),
  },
  shrine: {
    id: 'shrine',
    name: 'Shattered Shrine',
    subtitle: 'Wide flat deck for duels & brawls',
    accentColor: '#ef4444',
    platforms: [
      { id: 'main', x: -720, y: 130, w: 1440, h: 100, passthrough: false, style: 'shrine' },
      { id: 'left_p', x: -540, y: -70, w: 220, h: 20, passthrough: true, style: 'shrine' },
      { id: 'right_p', x: 320, y: -70, w: 220, h: 20, passthrough: true, style: 'shrine' },
    ],
    blastBounds: { left: -1450, right: 1450, top: -900, bottom: 710 },
    spawns: makeSpawns(-560, 560, 130),
  },
  subway: {
    id: 'subway',
    name: 'Shibuya Station',
    subtitle: 'Split track platforms with center gap',
    accentColor: '#94a3b8',
    platforms: [
      { id: 'left_deck', x: -740, y: 130, w: 600, h: 96, passthrough: false, style: 'subway' },
      { id: 'right_deck', x: 140, y: 130, w: 600, h: 96, passthrough: false, style: 'subway' },
      { id: 'catwalk_mid', x: -175, y: -25, w: 350, h: 18, passthrough: true, style: 'subway' },
      { id: 'catwalk_l', x: -600, y: -115, w: 210, h: 18, passthrough: true, style: 'subway' },
      { id: 'catwalk_r', x: 390, y: -115, w: 210, h: 18, passthrough: true, style: 'subway' },
    ],
    blastBounds: { left: -1460, right: 1460, top: -880, bottom: 700 },
    spawns: [
      { x: -620, y: 130 }, { x: -500, y: 130 }, { x: -380, y: 130 }, { x: -260, y: 130 }, { x: -180, y: 130 },
      { x: 180, y: 130 }, { x: 260, y: 130 }, { x: 380, y: 130 }, { x: 500, y: 130 }, { x: 620, y: 130 },
    ],
  },
  beach: {
    id: 'beach',
    name: 'Horizon Beach',
    subtitle: 'Sunlit island with tiered reefs',
    accentColor: '#2dd4bf',
    platforms: [
      { id: 'island', x: -690, y: 135, w: 1380, h: 95, passthrough: false, style: 'sand' },
      { id: 'reef_l', x: -490, y: -15, w: 260, h: 18, passthrough: true, style: 'sand' },
      { id: 'reef_r', x: 230, y: -15, w: 260, h: 18, passthrough: true, style: 'sand' },
      { id: 'reef_top', x: -120, y: -170, w: 240, h: 18, passthrough: true, style: 'sand' },
    ],
    blastBounds: { left: -1420, right: 1420, top: -900, bottom: 700 },
    spawns: makeSpawns(-540, 540, 135),
  },
  void: {
    id: 'void',
    name: 'Infinite Void',
    subtitle: 'Pure flat astral arena with zero platforms',
    accentColor: '#e0f2fe',
    platforms: [
      { id: 'monolith', x: -680, y: 125, w: 1360, h: 72, passthrough: false, style: 'void' },
    ],
    blastBounds: { left: -1360, right: 1360, top: -900, bottom: 680 },
    spawns: makeSpawns(-530, 530, 125),
  },
  shinjuku: {
    id: 'shinjuku',
    name: 'Shinjuku Rooftops',
    subtitle: 'Ruined skyline ledges for 10-player chaos',
    accentColor: '#f97316',
    platforms: [
      { id: 'main', x: -820, y: 135, w: 1640, h: 95, passthrough: false, style: 'steel' },
      { id: 'tower_l', x: -660, y: -45, w: 270, h: 20, passthrough: true, style: 'steel' },
      { id: 'tower_mid', x: -175, y: -110, w: 350, h: 20, passthrough: true, style: 'steel' },
      { id: 'tower_r', x: 390, y: -45, w: 270, h: 20, passthrough: true, style: 'steel' },
      { id: 'peak', x: -110, y: -265, w: 220, h: 18, passthrough: true, style: 'steel' },
    ],
    blastBounds: { left: -1580, right: 1580, top: -960, bottom: 740 },
    spawns: makeSpawns(-680, 680, 135),
  },
  kyoto: {
    id: 'kyoto',
    name: 'Kyoto Bamboo',
    subtitle: 'Misty shrine steps with twin high decks',
    accentColor: '#22c55e',
    platforms: [
      { id: 'main', x: -740, y: 135, w: 1480, h: 92, passthrough: false, style: 'stone' },
      { id: 'low_l', x: -580, y: -20, w: 220, h: 18, passthrough: true, style: 'wood' },
      { id: 'low_r', x: 360, y: -20, w: 220, h: 18, passthrough: true, style: 'wood' },
      { id: 'high_l', x: -320, y: -165, w: 220, h: 18, passthrough: true, style: 'wood' },
      { id: 'high_r', x: 100, y: -165, w: 220, h: 18, passthrough: true, style: 'wood' },
    ],
    blastBounds: { left: -1480, right: 1480, top: -920, bottom: 720 },
    spawns: makeSpawns(-600, 600, 135),
  },
  school: {
    id: 'school',
    name: 'Jujutsu High',
    subtitle: 'Sunlit temple courtyard & eaves',
    accentColor: '#fbbf24',
    platforms: [
      { id: 'courtyard', x: -780, y: 130, w: 1560, h: 96, passthrough: false, style: 'stone' },
      { id: 'eave_l', x: -640, y: -35, w: 250, h: 18, passthrough: true, style: 'wood' },
      { id: 'eave_r', x: 390, y: -35, w: 250, h: 18, passthrough: true, style: 'wood' },
      { id: 'arch_mid', x: -195, y: -85, w: 390, h: 20, passthrough: true, style: 'stone' },
    ],
    blastBounds: { left: -1520, right: 1520, top: -940, bottom: 720 },
    spawns: makeSpawns(-640, 640, 130),
  },
  practice: {
    id: 'practice',
    name: 'Academy Grounds',
    subtitle: 'Huge training map with multiple pit holes',
    accentColor: '#f59e0b',
    isPractice: true,
    platforms: [
      { id: 'seg_1', x: -1680, y: 130, w: 500, h: 110, passthrough: false, style: 'stone' },
      { id: 'seg_2', x: -960, y: 130, w: 520, h: 110, passthrough: false, style: 'wood' },
      { id: 'seg_3', x: -240, y: 130, w: 520, h: 110, passthrough: false, style: 'stone' },
      { id: 'seg_4', x: 490, y: 130, w: 520, h: 110, passthrough: false, style: 'wood' },
      { id: 'seg_5', x: 1210, y: 130, w: 470, h: 110, passthrough: false, style: 'stone' },
      { id: 'p_left', x: -1460, y: -40, w: 240, h: 20, passthrough: true, style: 'wood' },
      { id: 'p_mid_l', x: -790, y: -60, w: 220, h: 20, passthrough: true, style: 'wood' },
      { id: 'p_center', x: -110, y: -50, w: 260, h: 20, passthrough: true, style: 'stone' },
      { id: 'p_center_high', x: -75, y: -210, w: 190, h: 20, passthrough: true, style: 'stone' },
      { id: 'p_mid_r', x: 640, y: -60, w: 220, h: 20, passthrough: true, style: 'wood' },
      { id: 'p_right', x: 1310, y: -40, w: 230, h: 20, passthrough: true, style: 'wood' },
    ],
    blastBounds: { left: -2300, right: 2300, top: -1050, bottom: 840 },
    spawns: [
      { x: -130, y: 130 }, { x: 140, y: 130 }, { x: -700, y: 130 }, { x: 700, y: 130 },
      { x: -1430, y: 130 }, { x: 1440, y: 130 }, { x: -45, y: 130 }, { x: 55, y: 130 },
      { x: -840, y: 130 }, { x: 840, y: 130 },
    ],
  },
};

export const STAGE_LIST: StageDef[] = [
  STAGES.shibuya,
  STAGES.shrine,
  STAGES.subway,
  STAGES.beach,
  STAGES.void,
  STAGES.shinjuku,
  STAGES.kyoto,
  STAGES.school,
  STAGES.practice,
];
