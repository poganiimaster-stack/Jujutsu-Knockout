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
    subtitle: 'Massive training grounds with wide pit gaps',
    accentColor: '#f59e0b',
    isPractice: true,
    platforms: [
      // 6 large island grounds spanning -3200 to +3200 with generous 440–480px pit holes!
      { id: 'seg_1', x: -3200, y: 130, w: 680, h: 120, passthrough: false, style: 'stone' },
      { id: 'seg_2', x: -2060, y: 130, w: 700, h: 120, passthrough: false, style: 'wood' },
      { id: 'seg_3', x: -900, y: 130, w: 720, h: 120, passthrough: false, style: 'stone' },
      { id: 'seg_4', x: 260, y: 130, w: 720, h: 120, passthrough: false, style: 'stone' },
      { id: 'seg_5', x: 1420, y: 130, w: 700, h: 120, passthrough: false, style: 'wood' },
      { id: 'seg_6', x: 2560, y: 130, w: 640, h: 120, passthrough: false, style: 'stone' },
      // Spread-out floating training decks above islands & pit bridges
      { id: 'p_far_l', x: -2990, y: -55, w: 280, h: 20, passthrough: true, style: 'wood' },
      { id: 'p_mid_l', x: -1860, y: -70, w: 280, h: 20, passthrough: true, style: 'wood' },
      { id: 'p_inner_l', x: -690, y: -50, w: 290, h: 20, passthrough: true, style: 'stone' },
      { id: 'p_inner_l_hi', x: -640, y: -225, w: 210, h: 20, passthrough: true, style: 'wood' },
      { id: 'p_bridge', x: -95, y: -35, w: 270, h: 20, passthrough: true, style: 'wood' },
      { id: 'p_bridge_hi', x: -60, y: -210, w: 200, h: 20, passthrough: true, style: 'stone' },
      { id: 'p_inner_r', x: 470, y: -50, w: 290, h: 20, passthrough: true, style: 'stone' },
      { id: 'p_inner_r_hi', x: 500, y: -225, w: 210, h: 20, passthrough: true, style: 'wood' },
      { id: 'p_mid_r', x: 1630, y: -70, w: 280, h: 20, passthrough: true, style: 'wood' },
      { id: 'p_far_r', x: 2740, y: -55, w: 280, h: 20, passthrough: true, style: 'wood' },
    ],
    blastBounds: { left: -3850, right: 3850, top: -1250, bottom: 960 },
    spawns: [
      { x: -580, y: 130 }, { x: 580, y: 130 }, { x: -1710, y: 130 }, { x: 1770, y: 130 },
      { x: -2860, y: 130 }, { x: 2880, y: 130 }, { x: -380, y: 130 }, { x: 420, y: 130 },
      { x: -1520, y: 130 }, { x: 1580, y: 130 },
    ],
  },
  testing: {
    id: 'testing',
    name: 'Testing Grounds',
    subtitle: 'Big white template arena with spread-out holes',
    accentColor: '#38bdf8',
    isPractice: true,
    platforms: [
      // Clean wide white template blocks with a few really spread-out holes
      { id: 't_1', x: -3000, y: 130, w: 1200, h: 110, passthrough: false, style: 'template' },
      { id: 't_2', x: -1380, y: 130, w: 1240, h: 110, passthrough: false, style: 'template' },
      { id: 't_3', x: 280, y: 130, w: 1240, h: 110, passthrough: false, style: 'template' },
      { id: 't_4', x: 1940, y: 130, w: 1060, h: 110, passthrough: false, style: 'template' },
      // Minimal crisp white template test ledges
      { id: 'tl_1', x: -900, y: -55, w: 300, h: 18, passthrough: true, style: 'template' },
      { id: 'tl_mid', x: -80, y: -65, w: 280, h: 18, passthrough: true, style: 'template' },
      { id: 'tl_2', x: 740, y: -55, w: 300, h: 18, passthrough: true, style: 'template' },
    ],
    blastBounds: { left: -3650, right: 3650, top: -1250, bottom: 960 },
    spawns: [
      { x: -720, y: 130 }, { x: 860, y: 130 }, { x: -2400, y: 130 }, { x: 2470, y: 130 },
      { x: -450, y: 130 }, { x: 540, y: 130 }, { x: -1100, y: 130 }, { x: 1200, y: 130 },
      { x: -2100, y: 130 }, { x: 2180, y: 130 },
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
  STAGES.testing,
];
