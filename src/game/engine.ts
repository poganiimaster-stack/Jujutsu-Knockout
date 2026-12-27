import { characterHasDomain, DOMAIN_DEFS } from './domainData';
import { getNewFighterSpec } from './fighterConfigs';
import { SKIN_BY_ID } from './skins';
import { STAGES } from './stages';
import type {
  ActiveDomain,
  CharacterId,
  CurseKind,
  FighterState,
  FloatingText,
  GameMode,
  GameSnapshot,
  InputState,
  KoBeam,
  MoveId,
  Particle,
  Platform,
  Projectile,
  SlashEffect,
  SoundEventType,
  StageDef,
  StageId,
} from './types';

export const FIXED_DT = 1 / 60;
const GRAVITY = 2150;
const FAST_FALL_MULT = 1.68;
const MAX_FALL_SPEED = 980;
const MAX_FAST_FALL_SPEED = 1320;
const MATCH_DURATION = 180; // 3 minutes

export const EMPTY_INPUT: InputState = {
  left: false,
  right: false,
  up: false,
  down: false,
  jump: false,
  light: false,
  special: false,
  dodge: false,
  block: false,
  grabLeft: false,
  grabRight: false,
  finalSmash: false,
  domain: false,
};

interface CharStats {
  runSpeed: number;
  accel: number;
  airAccel: number;
  airMaxSpeed: number;
  jumpVel: number;
  doubleJumpVel: number;
  weight: number; // higher = takes slightly less knockback
  fallSpeed: number;
}

const CHAR_STATS: Record<CharacterId, CharStats> = {
  gojo: {
    runSpeed: 500,
    accel: 3400,
    airAccel: 2200,
    airMaxSpeed: 430,
    jumpVel: -820,
    doubleJumpVel: -760,
    weight: 1.0,
    fallSpeed: 1.0,
  },
  sukuna: {
    runSpeed: 470,
    accel: 3150,
    airAccel: 2050,
    airMaxSpeed: 410,
    jumpVel: -790,
    doubleJumpVel: -740,
    weight: 1.08,
    fallSpeed: 1.05,
  },
  yuji: {
    runSpeed: 525,
    accel: 3600,
    airAccel: 2250,
    airMaxSpeed: 440,
    jumpVel: -835,
    doubleJumpVel: -775,
    weight: 1.04,
    fallSpeed: 1.04,
  },
  megumi: {
    runSpeed: 485,
    accel: 3300,
    airAccel: 2150,
    airMaxSpeed: 425,
    jumpVel: -805,
    doubleJumpVel: -750,
    weight: 0.98,
    fallSpeed: 0.98,
  },
  nobara: {
    runSpeed: 505,
    accel: 3450,
    airAccel: 2200,
    airMaxSpeed: 435,
    jumpVel: -820,
    doubleJumpVel: -760,
    weight: 0.94,
    fallSpeed: 0.97,
  },
  mahito: {
    runSpeed: 515,
    accel: 3500,
    airAccel: 2250,
    airMaxSpeed: 440,
    jumpVel: -830,
    doubleJumpVel: -770,
    weight: 0.96,
    fallSpeed: 0.96,
  },
  jogo: {
    runSpeed: 520,
    accel: 3550,
    airAccel: 2300,
    airMaxSpeed: 445,
    jumpVel: -825,
    doubleJumpVel: -765,
    weight: 0.92,
    fallSpeed: 0.95,
  },
  hanami: {
    runSpeed: 445,
    accel: 3000,
    airAccel: 1950,
    airMaxSpeed: 395,
    jumpVel: -780,
    doubleJumpVel: -730,
    weight: 1.18,
    fallSpeed: 1.08,
  },
  dagon: {
    runSpeed: 470,
    accel: 3150,
    airAccel: 2100,
    airMaxSpeed: 415,
    jumpVel: -805,
    doubleJumpVel: -750,
    weight: 1.12,
    fallSpeed: 1.02,
  },
  todo: {
    runSpeed: 485,
    accel: 3300,
    airAccel: 2150,
    airMaxSpeed: 425,
    jumpVel: -820,
    doubleJumpVel: -760,
    weight: 1.15,
    fallSpeed: 1.04,
  },
  nanami: {
    runSpeed: 465,
    accel: 3200,
    airAccel: 2100,
    airMaxSpeed: 405,
    jumpVel: -800,
    doubleJumpVel: -745,
    weight: 1.06,
    fallSpeed: 1.02,
  },
  maki: {
    runSpeed: 545,
    accel: 3800,
    airAccel: 2550,
    airMaxSpeed: 475,
    jumpVel: -855,
    doubleJumpVel: -795,
    weight: 0.94,
    fallSpeed: 0.96,
  },
  yuta: {
    runSpeed: 510,
    accel: 3500,
    airAccel: 2350,
    airMaxSpeed: 450,
    jumpVel: -835,
    doubleJumpVel: -775,
    weight: 0.98,
    fallSpeed: 0.98,
  },
  ryu: { runSpeed: 465, accel: 3150, airAccel: 2050, airMaxSpeed: 405, jumpVel: -795, doubleJumpVel: -740, weight: 1.15, fallSpeed: 1.05 },
  uro: { runSpeed: 530, accel: 3650, airAccel: 2450, airMaxSpeed: 465, jumpVel: -845, doubleJumpVel: -790, weight: 0.92, fallSpeed: 0.92 },
  kurourushi: { runSpeed: 495, accel: 3400, airAccel: 2250, airMaxSpeed: 435, jumpVel: -820, doubleJumpVel: -765, weight: 1.06, fallSpeed: 1.0 },
  dhruv: { runSpeed: 445, accel: 3000, airAccel: 1950, airMaxSpeed: 395, jumpVel: -785, doubleJumpVel: -735, weight: 1.02, fallSpeed: 0.98 },
  geto: { runSpeed: 485, accel: 3300, airAccel: 2150, airMaxSpeed: 425, jumpVel: -815, doubleJumpVel: -760, weight: 1.08, fallSpeed: 1.02 },
  reggie: { runSpeed: 500, accel: 3450, airAccel: 2250, airMaxSpeed: 435, jumpVel: -820, doubleJumpVel: -765, weight: 0.98, fallSpeed: 0.98 },
  mai: { runSpeed: 495, accel: 3400, airAccel: 2200, airMaxSpeed: 430, jumpVel: -810, doubleJumpVel: -755, weight: 0.9, fallSpeed: 0.96 },
  inumaki: { runSpeed: 520, accel: 3550, airAccel: 2350, airMaxSpeed: 445, jumpVel: -830, doubleJumpVel: -775, weight: 0.94, fallSpeed: 0.97 },
  kashimo: { runSpeed: 550, accel: 3850, airAccel: 2550, airMaxSpeed: 480, jumpVel: -850, doubleJumpVel: -790, weight: 1.0, fallSpeed: 1.0 },
  hakari: { runSpeed: 515, accel: 3550, airAccel: 2300, airMaxSpeed: 445, jumpVel: -835, doubleJumpVel: -780, weight: 1.14, fallSpeed: 1.04 },
  mechamaru: { runSpeed: 440, accel: 3000, airAccel: 1950, airMaxSpeed: 390, jumpVel: -785, doubleJumpVel: -735, weight: 1.24, fallSpeed: 1.08 },
  miwa: { runSpeed: 520, accel: 3600, airAccel: 2350, airMaxSpeed: 450, jumpVel: -830, doubleJumpVel: -770, weight: 0.92, fallSpeed: 0.96 },
};

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function getSolidPlatforms(stage: StageDef): Platform[] {
  return stage.platforms.filter((p) => !p.passthrough);
}

function isOverSolidGround(x: number, stage: StageDef, margin = 0): Platform | null {
  for (const p of stage.platforms) {
    if (!p.passthrough && x >= p.x + margin && x <= p.x + p.w - margin) {
      return p;
    }
  }
  return null;
}

function findNearestSolidPlatformPoint(x: number, stage: StageDef): { x: number; y: number; plat: Platform } {
  const solids = getSolidPlatforms(stage);
  let best = solids[0];
  let bestX = best.x + best.w / 2;
  let bestDist = Infinity;

  for (const p of solids) {
    // Clamp target x safely inside the solid platform away from the pit lip
    const safeMargin = Math.min(55, p.w * 0.25);
    const clampedX = clamp(x, p.x + safeMargin, p.x + p.w - safeMargin);
    const dist = Math.abs(x - clampedX);
    if (dist < bestDist) {
      bestDist = dist;
      best = p;
      bestX = clampedX;
    }
  }

  return { x: bestX, y: best.y, plat: best };
}

function getAllWalkablePlatforms(stage: StageDef, tempPlatforms: Platform[]): Platform[] {
  return tempPlatforms.length > 0 ? [...stage.platforms, ...tempPlatforms] : stage.platforms;
}

function isOverWalkableGround(
  x: number,
  y: number,
  stage: StageDef,
  tempPlatforms: Platform[],
  margin = 0
): Platform | null {
  let best: Platform | null = null;
  let bestDy = Infinity;
  for (const p of getAllWalkablePlatforms(stage, tempPlatforms)) {
    if (x >= p.x + margin && x <= p.x + p.w - margin) {
      // Only treat platforms at or beneath the fighter's feet as walkable ground
      const dy = p.y - y;
      if (dy >= -24 && dy <= 240 && dy < bestDy) {
        bestDy = dy;
        best = p;
      }
    }
  }
  return best;
}

function getStageOuterBounds(stage: StageDef): { minX: number; maxX: number } {
  let minX = Infinity;
  let maxX = -Infinity;
  for (const p of getSolidPlatforms(stage)) {
    if (p.x < minX) minX = p.x;
    if (p.x + p.w > maxX) maxX = p.x + p.w;
  }
  return { minX, maxX };
}

function findNextPlatformAhead(
  x: number,
  y: number,
  dir: 1 | -1,
  stage: StageDef,
  tempPlatforms: Platform[],
  maxGap = 720
): Platform | null {
  let best: Platform | null = null;
  let bestDist = Infinity;
  for (const p of getAllWalkablePlatforms(stage, tempPlatforms)) {
    // Only consider platforms roughly reachable vertically
    if (p.y < y - 340 || p.y > y + 260) continue;
    const edgeDist = dir > 0 ? p.x - x : x - (p.x + p.w);
    if (edgeDist > -20 && edgeDist <= maxGap) {
      const score = Math.max(0, edgeDist) + (p.passthrough ? 25 : 0);
      if (score < bestDist) {
        bestDist = score;
        best = p;
      }
    }
  }
  return best;
}

export interface FighterSetup {
  label: string;
  character: CharacterId;
  isBot: boolean;
  isDummy?: boolean;
  team?: number; // 0 = Solo/FFA, 1-4 = Teams
}

const BOSS_NAMES = [
  'Finger Bearer',
  'Disaster Tide',
  'Calamity Sovereign',
  'Eclipse Monarch',
  'Abyssal Emperor',
];

export class GameSimulation {
  state: GameSnapshot;
  private nextId = 1;
  private nextFighterId = 0;
  private aiTimer = 0;
  private activeMoveOwnerId: number | undefined;

  private getSkinAttackColor(f: FighterState | undefined, fallback: string): string {
    if (!f?.skinId) return fallback;
    return SKIN_BY_ID[f.skinId]?.attackColor ?? fallback;
  }

  private isSilencedByDomain(f: FighterState): boolean {
    if (f.isCurse || f.pose === 'ko') return false;
    for (const d of this.state.domains) {
      if (d.effect !== 'blossom_domain' || d.startupTimer > 0) continue;
      if (d.ownerId === f.id) continue;
      const owner = this.findFighterById(d.ownerId);
      if (owner && f.team > 0 && owner.team === f.team) continue;
      if (Math.hypot(f.x - d.x, f.y - 38 - d.y) <= d.radius) {
        return true;
      }
    }
    return false;
  }

  private addTempPlatform(plat: Platform): void {
    if (this.state.tempPlatforms.length >= 16) {
      this.state.tempPlatforms.shift();
    }
    this.state.tempPlatforms.push(plat);
  }

  private distanceToSegment(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy;
    if (lenSq < 1) return Math.hypot(px - x1, py - y1);
    const t = clamp(((px - x1) * dx + (py - y1) * dy) / lenSq, 0, 1);
    return Math.hypot(px - (x1 + dx * t), py - (y1 + dy * t));
  }

  constructor(
    mode: GameMode,
    stageId: StageId,
    p1Char: CharacterId,
    p2Char: CharacterId,
    p1Name = 'P1',
    p2Name = 'P2',
    roster?: FighterSetup[]
  ) {
    const resolvedStageId: StageId = stageId;
    const stage = STAGES[resolvedStageId];

    const fighters: FighterState[] = [];
    if (roster && roster.length >= 1) {
      const cap = Math.min(10, roster.length);
      for (let i = 0; i < cap; i++) {
        const entry = roster[i];
        const sp = stage.spawns[i % stage.spawns.length];
        const facing: 1 | -1 = sp.x <= 0 ? 1 : -1;
        const resolvedTeam = mode === 'wave' ? 1 : (entry.team ?? (i === 0 ? 1 : 0));
        fighters.push(
          this.createFighter(
            this.nextFighterId++,
            entry.label,
            entry.character,
            entry.isBot,
            Boolean(entry.isDummy),
            sp.x,
            sp.y,
            facing,
            mode,
            resolvedTeam
          )
        );
      }
    } else if (mode === 'wave') {
      const p1 = this.createFighter(
        this.nextFighterId++,
        p1Name,
        p1Char,
        false,
        false,
        stage.spawns[0].x,
        stage.spawns[0].y,
        1,
        mode,
        1
      );
      fighters.push(p1);
    } else {
      fighters.push(
        this.createFighter(
          this.nextFighterId++,
          p1Name,
          p1Char,
          false,
          false,
          stage.spawns[0].x,
          stage.spawns[0].y,
          1,
          mode,
          1
        )
      );
      fighters.push(
        this.createFighter(
          this.nextFighterId++,
          mode === 'practice' ? 'Dummy' : p2Name,
          p2Char,
          mode === 'vs_ai',
          mode === 'practice',
          stage.spawns[1].x,
          stage.spawns[1].y,
          -1,
          mode,
          2
        )
      );
    }

    this.state = {
      tick: 0,
      mode,
      stageId: resolvedStageId,
      status: 'playing',
      winnerId: null,
      timeRemaining: mode === 'practice' || mode === 'wave' ? 9999 : MATCH_DURATION,
      hitstopTimer: 0,
      screenShake: 0,
      zoomTarget: null,
      fighters,
      projectiles: [],
      slashes: [],
      particles: [],
      floatingTexts: [],
      koBeams: [],
      soundEvents: [],
      autoResetPracticeDamage: false,
      finalFlashTimer: 0,
      finalBanner: null,
      domains: [],
      domainClash: null,
      domainBanner: null,
      toadTongues: [],
      tempPlatforms: [],
      waveNumber: mode === 'wave' ? 0 : 0,
      waveState: 'intermission',
      waveTimer: mode === 'wave' ? 0.6 : 0,
      cursesRemaining: 0,
      cursesSlain: 0,
      bossesDefeated: 0,
      waveBanner: null,
    };

    if (mode === 'wave') {
      this.startNextWave(stage);
    }
  }

  private findFighterById(id: number | null): FighterState | undefined {
    if (id === null) return undefined;
    return this.state.fighters.find((f) => f.id === id);
  }

  private getHostiles(f: FighterState): FighterState[] {
    return this.state.fighters.filter((other) => {
      if (other.id === f.id || other.pose === 'ko') return false;
      // Rogue Mahoraga attacks BOTH Megumi AND every opponent (and everyone attacks it back!)
      if (f.isMahoraga || other.isMahoraga) return true;
      // Never target or hurt your own Domain Shadow Clone (or vice versa)
      if (f.shadowOwnerId === other.id || other.shadowOwnerId === f.id) return false;
      if (f.shadowOwnerId !== undefined && other.shadowOwnerId === f.shadowOwnerId) return false;
      // Never target or hurt your own Transfigured Human summon (or vice versa)
      if (f.summonOwnerId === other.id || other.summonOwnerId === f.id) return false;
      if (f.summonOwnerId !== undefined && other.summonOwnerId === f.summonOwnerId) return false;
      if (this.state.mode === 'wave') {
        return Boolean(f.isCurse) !== Boolean(other.isCurse);
      }
      // Teammates on the same positive team never target or hit each other
      if (f.team > 0 && other.team === f.team) return false;
      return true;
    });
  }

  private findNearestOpponent(f: FighterState): FighterState {
    const hostiles = this.getHostiles(f).filter((o) => o.respawnTimer <= 0);
    if (hostiles.length === 0) {
      return this.state.fighters.find((o) => o.id !== f.id) ?? f;
    }
    let best = hostiles[0];
    let bestDist = Infinity;
    for (const o of hostiles) {
      const d = Math.hypot(o.x - f.x, o.y - f.y);
      if (d < bestDist) {
        bestDist = d;
        best = o;
      }
    }
    return best;
  }

  private createFighter(
    id: number,
    label: string,
    character: CharacterId,
    isBot: boolean,
    isDummy: boolean,
    x: number,
    y: number,
    facing: 1 | -1,
    mode: GameMode,
    team = 0
  ): FighterState {
    const maxStocks = mode === 'practice' ? 99 : mode === 'wave' ? 5 : 3;
    return {
      id,
      label,
      character,
      team,
      isBot,
      isDummy,
      x,
      y,
      vx: 0,
      vy: 0,
      w: 44,
      h: 78,
      facing,
      grounded: true,
      groundY: y,
      jumpsLeft: 2,
      maxJumps: 2,
      upSpecialAvailable: true,
      fastFalling: false,
      dropThroughTimer: 0,
      coyoteTimer: 0,
      percent: 0,
      stocks: maxStocks,
      maxStocks,
      invulnTimer: 0,
      respawnTimer: 0,
      hitstunTimer: 0,
      hitFlashTimer: 0,
      blueEscapeImmunity: 0,
      bluePullCount: 0,
      blueCooldown: 0,
      purpleCooldown: 0,
      rushCooldown: 0,
      specialCooldown: 0,
      rabbitCooldown: 0,
      dodgeTimer: 0,
      dodgeCooldown: 0,
      shielding: false,
      shieldHp: 100,
      shieldMaxHp: 100,
      shieldBreakTimer: 0,
      grabWhiffTimer: 0,
      grabCooldown: 0,
      grabbingTargetId: null,
      grabbedById: null,
      grabHoldTimer: 0,
      pummelCooldown: 0,
      finalMeter: 0,
      hasDomain: characterHasDomain(character),
      domainMeter: 0,
      jackpotTimer: 0,
      shockTimer: 0,
      nueRideActive: false,
      nailMarkTimer: 0,
      blackFlashChance: 0.22,
      blackFlashStreak: 0,
      transfigureMeter: 0,
      hudShakeTimer: 0,
      delayedHitTimer: 0,
      delayedHitBy: null,
      activeMove: null,
      moveTimer: 0,
      moveDuration: 0,
      moveHitTargets: [],
      jabComboStep: 0,
      jabResetTimer: 0,
      rush: null,
      pose: 'idle',
      animTime: 0,
      trailAlpha: 0,
      squashX: 1,
      squashY: 1,
      prevLeft: false,
      prevRight: false,
      prevUp: false,
      prevDown: false,
      prevJump: false,
      prevLight: false,
      prevSpecial: false,
      prevDodge: false,
      prevGrabLeft: false,
      prevGrabRight: false,
      prevFinalSmash: false,
      prevDomain: false,
      recovering: false,
      lastKnockbackBy: null,
      kos: 0,
      damageDealt: 0,
    };
  }

  setFighterSkin(fighterId: number, skinId: string | undefined): void {
    const f = this.findFighterById(fighterId);
    if (f) f.skinId = skinId;
  }

  resetPractice(): void {
    const stage = STAGES[this.state.stageId];
    const [p1, p2] = this.state.fighters;
    this.respawnFighterInstant(p1, stage.spawns[0].x, stage.spawns[0].y, 1);
    this.respawnFighterInstant(p2, stage.spawns[1].x, stage.spawns[1].y, -1);
    p1.finalMeter = 0;
    p2.finalMeter = 0;
    p1.domainMeter = 0;
    p2.domainMeter = 0;
    p1.jackpotTimer = 0;
    p2.jackpotTimer = 0;
    this.state.projectiles = [];
    this.state.slashes = [];
    this.state.particles = [];
    this.state.floatingTexts = [];
    this.state.koBeams = [];
    this.state.domains = [];
    this.state.domainClash = null;
    this.state.domainBanner = null;
    this.state.toadTongues = [];
    this.state.tempPlatforms = [];
    this.state.screenShake = 0;
    this.state.hitstopTimer = 0;
    this.state.finalFlashTimer = 0;
    this.state.finalBanner = null;
  }

  setStage(stageId: StageId): void {
    this.state.stageId = stageId;
    this.resetPractice();
  }

  swapPracticeCharacters(): void {
    const [p1, p2] = this.state.fighters;
    const temp = p1.character;
    p1.character = p2.character;
    p2.character = temp;
    this.resetPractice();
  }

  setFighterCharacter(slot: 0 | 1, char: CharacterId): void {
    const f = this.state.fighters[slot];
    if (!f) return;
    f.character = char;
    f.activeMove = null;
    f.rush = null;
  }

  toggleAutoResetPracticeDamage(): void {
    this.state.autoResetPracticeDamage = !this.state.autoResetPracticeDamage;
  }

  private respawnFighterInstant(f: FighterState, x: number, y: number, facing: 1 | -1): void {
    f.x = x;
    f.y = y;
    f.vx = 0;
    f.vy = 0;
    f.facing = facing;
    f.grounded = true;
    f.groundY = y;
    f.jumpsLeft = f.maxJumps;
    f.upSpecialAvailable = true;
    f.percent = 0;
    f.hitstunTimer = 0;
    f.hitFlashTimer = 0;
    f.invulnTimer = 0;
    f.respawnTimer = 0;
    f.blueEscapeImmunity = 0;
    f.bluePullCount = 0;
    f.blueCooldown = 0;
    f.purpleCooldown = 0;
    f.rushCooldown = 0;
    f.specialCooldown = 0;
    f.rabbitCooldown = 0;
    f.dodgeTimer = 0;
    f.dodgeCooldown = 0;
    f.shielding = false;
    f.shieldHp = f.shieldMaxHp;
    f.shieldBreakTimer = 0;
    f.grabWhiffTimer = 0;
    f.grabCooldown = 0;
    if (f.grabbingTargetId !== null) {
      const held = this.findFighterById(f.grabbingTargetId);
      if (held && held.grabbedById === f.id) held.grabbedById = null;
    }
    if (f.grabbedById !== null) {
      const holder = this.findFighterById(f.grabbedById);
      if (holder && holder.grabbingTargetId === f.id) {
        holder.grabbingTargetId = null;
        holder.grabHoldTimer = 0;
      }
    }
    f.grabbingTargetId = null;
    f.grabbedById = null;
    f.grabHoldTimer = 0;
    f.pummelCooldown = 0;
    f.shockTimer = 0;
    f.nueRideActive = false;
    f.nailMarkTimer = 0;
    f.delayedHitTimer = 0;
    f.delayedHitBy = null;
    f.activeMove = null;
    f.moveTimer = 0;
    f.moveHitTargets = [];
    f.rush = null;
    f.recovering = false;
    f.pose = 'idle';
    f.squashX = 1;
    f.squashY = 1;
  }

  private emitSound(type: SoundEventType, intensity = 1): void {
    this.state.soundEvents.push({ type, intensity });
  }

  private addSlash(slash: Omit<SlashEffect, 'id'>): void {
    this.state.slashes.push({
      ...slash,
      ownerId: slash.ownerId ?? this.activeMoveOwnerId,
      id: this.nextId++,
    });
  }

  private addParticle(p: Omit<Particle, 'id'>): void {
    if (this.state.particles.length > 320) {
      this.state.particles.shift();
    }
    this.state.particles.push({ ...p, id: this.nextId++ });
  }

  private addFloatingText(x: number, y: number, text: string, color: string, scale = 1): void {
    this.state.floatingTexts.push({
      id: this.nextId++,
      x,
      y,
      vy: -95,
      text,
      color,
      life: 0.65,
      maxLife: 0.65,
      scale,
    });
  }

  private spawnHitBurst(x: number, y: number, color: string, count: number, heavy = false): void {
    // Expanding shock ring
    this.addParticle({
      x,
      y,
      vx: 0,
      vy: 0,
      size: heavy ? 28 : 16,
      color,
      alpha: 0.9,
      life: heavy ? 0.28 : 0.18,
      maxLife: heavy ? 0.28 : 0.18,
      gravity: 0,
      kind: 'ring',
      stretch: heavy ? 115 : 64,
    });
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = (heavy ? 240 : 140) + Math.random() * (heavy ? 480 : 280);
      this.addParticle({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: heavy ? 4 + Math.random() * 5 : 2.5 + Math.random() * 3,
        color: i % 3 === 0 ? '#ffffff' : color,
        alpha: 1,
        life: 0.18 + Math.random() * 0.22,
        maxLife: 0.4,
        gravity: heavy ? 420 : 220,
        kind: i % 2 === 0 ? 'line' : 'spark',
        angle: ang,
      });
    }
  }

  private spawnDust(x: number, y: number, count = 5, dir = 0): void {
    for (let i = 0; i < count; i++) {
      this.addParticle({
        x: x + (Math.random() - 0.5) * 26,
        y: y - 4,
        vx: dir * (60 + Math.random() * 140) + (Math.random() - 0.5) * 110,
        vy: -30 - Math.random() * 90,
        size: 7 + Math.random() * 10,
        color: '#cbd5e1',
        alpha: 0.55,
        life: 0.28 + Math.random() * 0.24,
        maxLife: 0.52,
        gravity: -40,
        kind: 'smoke',
      });
    }
  }

  private spawnAfterimage(f: FighterState, color: string): void {
    this.addParticle({
      x: f.x,
      y: f.y,
      vx: 0,
      vy: 0,
      size: 1,
      color,
      alpha: 0.48,
      life: 0.22,
      maxLife: 0.22,
      gravity: 0,
      kind: 'afterimage',
      character: f.character,
      facing: f.facing,
    });
  }

  step(p1Input: InputState, p2Input: InputState): void {
    this.stepMany([p1Input, p2Input]);
  }

  stepMany(rawInputs: InputState[]): void {
    this.state.soundEvents = [];
    if (this.state.status !== 'playing') return;

    this.state.tick++;
    const dt = FIXED_DT;
    const stage = STAGES[this.state.stageId];

    // Decay screen shake & zoom
    this.state.screenShake = Math.max(0, this.state.screenShake - dt * 52);
    if (this.state.zoomTarget) {
      this.state.zoomTarget.strength = Math.max(0, this.state.zoomTarget.strength - dt * 2.1);
      if (this.state.zoomTarget.strength <= 0.01) this.state.zoomTarget = null;
    }

    // Update FX even during hitstop (feels snappy like Smash!)
    this.updateEffects(dt);

    // Hitstop freeze frames for juicy Smash Bros impact!
    if (this.state.hitstopTimer > 0) {
      this.state.hitstopTimer = Math.max(0, this.state.hitstopTimer - dt);
      return;
    }

    if (this.state.mode !== 'practice' && this.state.mode !== 'wave') {
      this.state.timeRemaining = Math.max(0, this.state.timeRemaining - dt);
      if (this.state.timeRemaining <= 0) {
        this.finishByTimeout();
        return;
      }
    }

    // Wave Mode intermission & next-wave trigger
    if (this.state.mode === 'wave') {
      const aliveCurses = this.state.fighters.filter((f) => f.isCurse && f.pose !== 'ko');
      this.state.cursesRemaining = aliveCurses.length;
      if (this.state.waveState === 'fighting' && aliveCurses.length === 0) {
        this.state.waveState = 'intermission';
        this.state.waveTimer = 2.0;
        const clearedBoss = this.state.waveNumber > 0 && this.state.waveNumber % 10 === 0;
        if (clearedBoss) {
          this.state.bossesDefeated++;
        }
        // Slight recovery between waves!
        for (const p of this.state.fighters) {
          if (!p.isCurse && p.pose !== 'ko') {
            p.percent = Math.max(0, p.percent - (clearedBoss ? 35 : 15));
            p.shieldHp = p.shieldMaxHp;
          }
        }
        this.state.waveBanner = {
          text: clearedBoss ? 'SPECIAL-GRADE EXORCISED!' : `WAVE ${this.state.waveNumber} CLEARED`,
          subtitle: clearedBoss ? '+35% Recovery · Next Wave Soon' : '+15% Recovery · Prepare',
          color: clearedBoss ? '#fde047' : '#34d399',
          timer: 1.85,
          maxTimer: 1.85,
        };
      } else if (this.state.waveState === 'intermission') {
        this.state.waveTimer -= dt;
        if (this.state.waveTimer <= 0) {
          this.startNextWave(stage);
        }
      }
    }

    // Snapshot active fighters list since defeated curses may be removed at end of step
    const currentFighters = [...this.state.fighters];
    let humanIdx = 0;

    for (let i = 0; i < currentFighters.length; i++) {
      const f = currentFighters[i];
      if (f.pose === 'ko') continue;

      if (f.isCurse) {
        this.updateCurse(f, stage, dt);
        continue;
      }

      const opp = this.findNearestOpponent(f);
      let input: InputState = EMPTY_INPUT;
      if (f.isDummy) {
        input = this.computeDummyInput(f, stage);
      } else if (f.isBot) {
        input = this.computeBotInput(f, opp, stage, dt);
      } else {
        input = rawInputs[humanIdx] ?? EMPTY_INPUT;
        humanIdx++;
      }
      this.activeMoveOwnerId = f.id;
      this.updateFighter(f, opp, input, stage, dt);
      this.activeMoveOwnerId = undefined;
    }

    // Update temporary platforms (Hanami walkable roots & upward branches)
    for (let i = this.state.tempPlatforms.length - 1; i >= 0; i--) {
      const plat = this.state.tempPlatforms[i];
      if (plat.life !== undefined) {
        plat.life -= dt;
        if (plat.life <= 0) {
          this.state.tempPlatforms.splice(i, 1);
        }
      }
    }

    // Resolve light body separation across all active fighters/curses
    this.resolveFighterSeparation();

    // Update projectiles across all hostiles
    this.updateProjectiles(stage, dt);

    // Update active Domain Expansions, Domain Clashes & Toad tongue pulls
    this.updateDomains(dt);
    this.enforceDomainBarriers(stage, dt);
    this.updateToadTongues(dt);

    // Check blast zones & curse HP KOs
    for (const f of [...this.state.fighters]) {
      if (f.pose === 'ko' || f.isShadowClone) continue;
      if (f.isCurse && (f.hp ?? 1) <= 0) {
        this.defeatCurse(f, false);
        continue;
      }
      this.checkBlastZone(f, stage);
    }

    // Remove Megumi Domain shadow clones whose Domain has ended, and remove KO'd summons (Transfigured Human / Mahoraga)
    const activeDomainIds = new Set(this.state.domains.map((d) => d.id));
    this.state.fighters = this.state.fighters.filter((f) => {
      if (f.isShadowClone) {
        return f.shadowDomainId !== undefined && activeDomainIds.has(f.shadowDomainId) && f.pose !== 'ko';
      }
      if (f.isTransfiguredHuman || f.isMahoraga) {
        return f.pose !== 'ko';
      }
      return true;
    });

    // Clean up KO'd curses from the active array to keep frame rate razor fast
    if (this.state.mode === 'wave') {
      this.state.fighters = this.state.fighters.filter((f) => !(f.isCurse && f.pose === 'ko'));
      this.state.cursesRemaining = this.state.fighters.filter((f) => f.isCurse).length;
    }

    // Auto-reset practice damage when target returns to calm grounded idle
    if (this.state.mode === 'practice' && this.state.autoResetPracticeDamage) {
      const dummy = this.state.fighters[1];
      if (dummy && dummy.grounded && dummy.hitstunTimer <= 0 && dummy.percent > 0 && !dummy.rush) {
        if (dummy.animTime > 1.2) {
          dummy.percent = Math.max(0, dummy.percent - dt * 120);
          if (dummy.percent < 1) dummy.percent = 0;
        }
      }
    }
  }

  private startNextWave(stage: StageDef): void {
    this.state.waveNumber++;
    this.state.waveState = 'fighting';
    const wave = this.state.waveNumber;
    const isBossWave = wave % 10 === 0;

    const solids = getSolidPlatforms(stage);
    const mainPlat = solids[Math.floor(solids.length / 2)] ?? solids[0];

    const allyCount = Math.max(1, this.state.fighters.filter((f) => !f.isCurse).length);
    const extraAllies = allyCount - 1;

    if (isBossWave) {
      const bossTier = Math.floor(wave / 10);
      const bossName = BOSS_NAMES[(bossTier - 1) % BOSS_NAMES.length];
      this.spawnCurse('boss', mainPlat.x + mainPlat.w * 0.72, mainPlat.y - 60, wave, bossName, extraAllies);
      // Spawn light flyheads as boss escorts (more with larger co-op squads)
      const escorts = Math.min(5, 2 + Math.floor(extraAllies / 2));
      for (let e = 0; e < escorts; e++) {
        const fx = mainPlat.x + 80 + ((mainPlat.w - 160) * e) / Math.max(1, escorts - 1);
        this.spawnCurse('flyhead', fx, mainPlat.y - 160 - (e % 2) * 30, wave, undefined, extraAllies);
      }
      this.state.waveBanner = {
        text: `WAVE ${wave} · ${bossName.toUpperCase()}`,
        subtitle: 'SPECIAL-GRADE CURSE DETECTED',
        color: '#ef4444',
        timer: 2.8,
        maxTimer: 2.8,
      };
      this.state.screenShake = 14;
      this.emitSound('boss_spawn', 1.45);
    } else {
      const count = Math.min(12, 2 + Math.floor(wave * 0.65) + Math.floor(extraAllies * 0.8));
      for (let i = 0; i < count; i++) {
        const roll = Math.random();
        let kind: CurseKind = 'flyhead';
        if (wave >= 5 && roll < 0.24) kind = 'brute';
        else if (wave >= 3 && roll < 0.48) kind = 'spitter';
        else if (wave >= 2 && roll < 0.76) kind = 'crawler';
        else kind = 'flyhead';

        const plat = solids[i % solids.length];
        const frac = 0.2 + ((i * 0.37) % 0.65);
        const sx = plat.x + plat.w * frac;
        const sy = kind === 'flyhead' || kind === 'spitter' ? plat.y - 140 - (i % 3) * 35 : plat.y;
        this.spawnCurse(kind, sx, sy, wave, undefined, extraAllies);
      }
      this.state.waveBanner = {
        text: `WAVE ${wave}`,
        subtitle: `${count} Curses Appeared`,
        color: '#c084fc',
        timer: 1.9,
        maxTimer: 1.9,
      };
      this.emitSound('wave_start', 1.15);
    }
    this.state.cursesRemaining = this.state.fighters.filter((f) => f.isCurse).length;
  }

  private spawnCurse(
    kind: CurseKind,
    x: number,
    y: number,
    wave: number,
    bossTitle?: string,
    extraAllies = 0
  ): void {
    const isBoss = kind === 'boss';
    const scale = 1 + (wave - 1) * 0.14;
    const allyHpScale = isBoss ? 1 + extraAllies * 0.32 : 1 + extraAllies * 0.12;
    const baseHp =
      (kind === 'boss'
        ? 260 * (1 + (Math.floor(wave / 10) - 1) * 0.65)
        : kind === 'brute'
        ? 62 * scale
        : kind === 'spitter'
        ? 38 * scale
        : kind === 'crawler'
        ? 34 * scale
        : 24 * scale) * allyHpScale;
    const sizeW = isBoss ? 86 : kind === 'brute' ? 62 : kind === 'crawler' ? 46 : 38;
    const sizeH = isBoss ? 124 : kind === 'brute' ? 92 : kind === 'crawler' ? 50 : 48;

    const curse = this.createFighter(
      this.nextFighterId++,
      isBoss ? (bossTitle ?? 'Special-Grade') : kind.charAt(0).toUpperCase() + kind.slice(1),
      'sukuna',
      true,
      false,
      x,
      y,
      x > 0 ? -1 : 1,
      'wave',
      99
    );
    curse.isCurse = true;
    curse.curseKind = kind;
    curse.isBoss = isBoss;
    curse.bossTitle = bossTitle;
    curse.maxHp = Math.round(baseHp);
    curse.hp = Math.round(baseHp);
    curse.w = sizeW;
    curse.h = sizeH;
    curse.stocks = 1;
    curse.maxStocks = 1;
    curse.curseAiTimer = Math.random() * 0.8;
    curse.curseActionCooldown = isBoss ? 1.4 : 0.7 + Math.random() * 0.9;
    // Randomize every curse's visual appearance (palette, eye color, horn/spike variant, scale)
    const bodyPalettes = isBoss
      ? ['#120816', '#1c0a0a', '#0c1622', '#17121e']
      : ['#1a1129', '#0d261d', '#2b1018', '#141b2d', '#261d0f', '#18181f', '#0f2428'];
    const rimPalettes = isBoss
      ? ['#ef4444', '#f97316', '#c084fc', '#fde047']
      : ['#a855f7', '#22c55e', '#f97316', '#f59e0b', '#38bdf8', '#f43f5e', '#84cc16', '#e879f9'];
    const eyePalettes = ['#fde047', '#ef4444', '#86efac', '#67e8f9', '#f472b6', '#fb923c'];
    curse.curseBodyColor = bodyPalettes[Math.floor(Math.random() * bodyPalettes.length)];
    curse.curseRimColor = rimPalettes[Math.floor(Math.random() * rimPalettes.length)];
    curse.curseEyeColor = eyePalettes[Math.floor(Math.random() * eyePalettes.length)];
    curse.curseStyle = Math.floor(Math.random() * 4);
    curse.curseScale = isBoss ? 1 : 0.86 + Math.random() * 0.34;
    this.state.fighters.push(curse);
    this.spawnHitBurst(x, y - sizeH * 0.5, curse.curseRimColor, isBoss ? 22 : 9, isBoss);
  }

  private defeatCurse(f: FighterState, blastedOff: boolean): void {
    f.pose = 'ko';
    this.state.cursesSlain++;
    const killer = this.findFighterById(f.lastKnockbackBy) ?? this.state.fighters.find((p) => !p.isCurse);
    if (killer) killer.kos++;
    this.spawnHitBurst(f.x, f.y - f.h * 0.5, f.isBoss ? '#ef4444' : '#a855f7', f.isBoss ? 34 : 16, true);
    this.addFloatingText(
      f.x,
      f.y - f.h - 14,
      f.isBoss ? 'EXORCISED!!' : blastedOff ? 'BANISHED!' : 'EXORCISED',
      f.isBoss ? '#fde047' : '#d8b4fe',
      f.isBoss ? 1.55 : 1.05
    );
    this.state.screenShake = Math.max(this.state.screenShake, f.isBoss ? 24 : 8);
    this.emitSound(f.isBoss ? 'ko' : 'curse_ko', f.isBoss ? 1.5 : 1.15);
  }

  private updateCurse(c: FighterState, stage: StageDef, dt: number): void {
    c.animTime += dt;
    c.invulnTimer = Math.max(0, c.invulnTimer - dt);
    c.hitFlashTimer = Math.max(0, c.hitFlashTimer - dt);
    c.shockTimer = Math.max(0, c.shockTimer - dt);
    c.nailMarkTimer = Math.max(0, c.nailMarkTimer - dt);
    c.blueEscapeImmunity = Math.max(0, c.blueEscapeImmunity - dt);
    c.curseActionCooldown = Math.max(0, (c.curseActionCooldown ?? 0) - dt);
    c.squashX += (1 - c.squashX) * Math.min(1, dt * 11);
    c.squashY += (1 - c.squashY) * Math.min(1, dt * 11);

    const target = this.findNearestOpponent(c);
    const kind = c.curseKind ?? 'flyhead';
    const isFlying = kind === 'flyhead' || kind === 'spitter';

    // Handle hitstun / shock / grabbed
    if (c.grabbedById !== null) {
      c.pose = 'grabbed';
      return;
    }

    if (c.hitstunTimer > 0) {
      c.hitstunTimer = Math.max(0, c.hitstunTimer - dt);
      c.pose = c.shockTimer > 0 ? 'shocked' : 'hitstun';
      this.integratePhysics(c, stage, CHAR_STATS.sukuna, dt, false, isFlying);
      return;
    }

    const dx = target.x - c.x;
    const dy = (target.y - 38) - (c.y - c.h * 0.5);
    const dist = Math.hypot(dx, dy) || 1;
    c.facing = dx >= 0 ? 1 : -1;

    if (isFlying) {
      // Hovering curses stay inside reachable stage bounds instead of camping the far left/right edges!
      c.grounded = false;
      const solids = getSolidPlatforms(stage);
      const minX = Math.min(...solids.map((p) => p.x)) + 90;
      const maxX = Math.max(...solids.map((p) => p.x + p.w)) - 90;
      const deckY = Math.min(...solids.map((p) => p.y));
      const clampedTargetX = clamp(target.x, minX, maxX);
      const desiredDist = kind === 'spitter' ? 210 : 38;
      const speed = kind === 'flyhead' ? 265 : 210;
      let goalX = clampedTargetX;
      let goalY = clamp(target.y - 54 + Math.sin(c.animTime * 4 + c.id) * 24, deckY - 210, deckY - 46);
      if (kind === 'spitter') {
        const side = c.x < clampedTargetX ? -1 : 1;
        goalX = clamp(clampedTargetX + side * desiredDist, minX, maxX);
        // If spitter is too close to an edge wall, pull it back toward the opposite playable side
        if (Math.abs(goalX - clampedTargetX) < 110) {
          goalX = clamp(clampedTargetX - side * desiredDist, minX, maxX);
        }
        goalY = clamp(target.y - 90 + Math.sin(c.animTime * 3 + c.id) * 26, deckY - 230, deckY - 72);
      }
      const gx = goalX - c.x;
      const gy = goalY - c.y;
      const gl = Math.hypot(gx, gy) || 1;
      c.vx += ((gx / gl) * speed - c.vx) * Math.min(1, dt * 5.2);
      c.vy += ((gy / gl) * speed - c.vy) * Math.min(1, dt * 5.2);
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      // Gently steer back if drifting outside the playable arena edges
      if (c.x < minX - 60) c.vx = Math.max(c.vx, 220);
      if (c.x > maxX + 60) c.vx = Math.min(c.vx, -220);
      c.pose = 'run';

      // Attack player!
      if (kind === 'flyhead' && dist < 54 && (c.curseActionCooldown ?? 0) <= 0 && target.invulnTimer <= 0) {
        c.curseActionCooldown = 1.15;
        this.applyHit(c, target, 6, c.facing * 290, -210, 0.24, false, '#a855f7');
        c.vx = -c.facing * 180;
        c.vy = -120;
      } else if (kind === 'spitter' && (c.curseActionCooldown ?? 0) <= 0 && dist < 640) {
        c.curseActionCooldown = 2.0;
        const aim = Math.atan2(dy, dx);
        this.projectilesPush({
          id: this.nextId++,
          ownerId: c.id,
          character: 'sukuna',
          kind: 'curse_orb',
          x: c.x + Math.cos(aim) * 28,
          y: c.y - c.h * 0.5 + Math.sin(aim) * 28,
          vx: Math.cos(aim) * 430,
          vy: Math.sin(aim) * 430,
          radius: 14,
          life: 2.2,
          maxLife: 2.2,
          angle: aim,
          hitCounts: {},
          hitCooldowns: {},
        });
        this.emitSound('blue_cast', 0.75);
      }
      return;
    }

    // Grounded curses: crawler, brute, and Special-Grade boss
    const moveSpeed = kind === 'crawler' ? 320 : kind === 'boss' ? 235 : 185;
    const desiredRange = kind === 'boss' ? 115 : kind === 'brute' ? 85 : 54;
    if (Math.abs(dx) > desiredRange) {
      c.vx += (c.facing * moveSpeed - c.vx) * Math.min(1, dt * 6);
      c.pose = 'run';
    } else {
      c.vx *= Math.pow(0.15, dt);
      c.pose = 'idle';
    }

    // Jump only while grounded when target is higher — no infinite mid-air jumps so curses can fall into the void!
    if (c.grounded && target.y < c.y - 95 && Math.random() < dt * 1.4) {
      c.vy = kind === 'boss' ? -820 : -720;
      c.grounded = false;
    }

    // Attacks per curse type
    if ((c.curseActionCooldown ?? 0) <= 0) {
      if (kind === 'crawler' && dist < 110) {
        c.curseActionCooldown = 1.2;
        c.vx = c.facing * 480;
        c.vy = -220;
        if (target.invulnTimer <= 0 && dist < 74) {
          this.applyHit(c, target, 8, c.facing * 380, -250, 0.28, false, '#22c55e');
        }
      } else if (kind === 'brute' && dist < 118) {
        c.curseActionCooldown = 1.85;
        this.spawnHitBurst(c.x + c.facing * 36, c.y - 16, '#ef4444', 14, true);
        this.state.screenShake = Math.max(this.state.screenShake, 8);
        if (target.invulnTimer <= 0 && dist < 112) {
          this.applyHit(c, target, 14, c.facing * 590, -410, 0.42, true, '#ef4444');
        }
      } else if (kind === 'boss') {
        const roll = Math.random();
        if (dist < 140 && roll < 0.52) {
          // Heavy colossal claw slam!
          c.curseActionCooldown = 1.5;
          this.addSlash({
            x: c.x + c.facing * 54,
            y: c.y - 54,
            angle: c.facing > 0 ? 0 : Math.PI,
            radius: 120,
            arc: 2.3,
            width: 26,
            life: 0.24,
            maxLife: 0.24,
            style: 'sukuna',
          });
          this.spawnHitBurst(c.x + c.facing * 48, c.y - 42, '#ef4444', 18, true);
          this.state.screenShake = Math.max(this.state.screenShake, 12);
          if (target.invulnTimer <= 0 && dist < 138) {
            this.applyHit(c, target, 18, c.facing * 720, -470, 0.48, true, '#ef4444');
          }
        } else {
          // Radial Special-Grade Cursed Orb Volley!
          c.curseActionCooldown = 2.3;
          const baseAim = Math.atan2(dy, dx);
          const count = 4;
          for (let i = 0; i < count; i++) {
            const ang = baseAim + (i - (count - 1) / 2) * 0.24;
            this.projectilesPush({
              id: this.nextId++,
              ownerId: c.id,
              character: 'sukuna',
              kind: 'curse_orb',
              x: c.x + c.facing * 38,
              y: c.y - 68,
              vx: Math.cos(ang) * 480,
              vy: Math.sin(ang) * 480,
              radius: 18,
              life: 2.6,
              maxLife: 2.6,
              angle: ang,
              hitCounts: {},
              hitCooldowns: {},
            });
          }
          this.emitSound('purple_boom', 0.9);
        }
      }
    }

    this.integratePhysics(c, stage, CHAR_STATS.sukuna, dt, false, false);
  }

  private resolveFighterSeparation(): void {
    const active = this.state.fighters;
    for (let i = 0; i < active.length; i++) {
      const a = active[i];
      if (a.pose === 'ko' || a.respawnTimer > 0 || a.dodgeTimer > 0) continue;
      if (a.rush && a.rush.phase !== 'dash') continue;
      for (let j = i + 1; j < active.length; j++) {
        const b = active[j];
        if (b.pose === 'ko' || b.respawnTimer > 0 || b.dodgeTimer > 0) continue;
        if (b.rush && b.rush.phase !== 'dash') continue;

        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const minDist = (a.w + b.w) * 0.36;
        if (Math.abs(dy) < 52 && Math.abs(dx) < minDist) {
          const push = (minDist - Math.abs(dx)) * 0.22;
          const dir = dx >= 0 ? 1 : -1;
          a.x -= dir * push;
          b.x += dir * push;
        }
      }
    }
  }

  private computeDummyInput(dummy: FighterState, stage: StageDef): InputState {
    const out: InputState = { ...EMPTY_INPUT };
    const overSolid = isOverSolidGround(dummy.x, stage, 14);
    const belowDeck = dummy.y > 136;

    // On solid ground and calm: STAND COMPLETELY STILL as requested!
    if ((dummy.grounded && overSolid) || (dummy.hitstunTimer > 0 && !belowDeck && overSolid)) {
      dummy.recovering = false;
      return out;
    }

    // If airborne over a HOLE or knocked offstage or below the main deck -> RECOVER BACK UP!
    const needRecovery = !overSolid || belowDeck;
    if (!needRecovery) {
      dummy.recovering = false;
      return out;
    }

    // Wait out heavy hitstun, then recover fiercely toward nearest solid ground!
    if (dummy.hitstunTimer > 0.08) {
      // Subtle DI toward nearest platform
      const target = findNearestSolidPlatformPoint(dummy.x, stage);
      out.left = target.x < dummy.x;
      out.right = target.x > dummy.x;
      return out;
    }

    dummy.recovering = true;
    const target = findNearestSolidPlatformPoint(dummy.x, stage);
    const dx = target.x - dummy.x;

    if (dx < -16) out.left = true;
    else if (dx > 16) out.right = true;

    // Jump whenever falling near or below the deck height
    if (dummy.jumpsLeft > 0 && (dummy.vy > 80 || dummy.y > target.y - 10)) {
      if (!dummy.prevJump) {
        out.jump = true;
      }
    } else if (dummy.jumpsLeft === 0 && dummy.y > target.y - 50 && !dummy.activeMove) {
      // Use Up Special to climb out of deep holes!
      out.up = true;
      if (!dummy.prevSpecial) {
        out.special = true;
      }
    }

    return out;
  }

  private computeBotInput(bot: FighterState, opp: FighterState, stage: StageDef, dt: number): InputState {
    this.aiTimer += dt;
    const out: InputState = { ...EMPTY_INPUT };

    // 1. Escape Lapse: Blue proactively!
    for (const proj of this.state.projectiles) {
      if (proj.kind === 'blue' && proj.ownerId !== bot.id) {
        const dist = Math.hypot(bot.x - proj.x, bot.y - 36 - proj.y);
        if (dist < (proj.pullRadius ?? 210) + 30) {
          out.left = bot.x < proj.x;
          out.right = bot.x >= proj.x;
          if (!bot.prevJump && bot.jumpsLeft > 0) out.jump = true;
          else if (bot.dodgeCooldown <= 0 && !bot.prevDodge) out.dodge = true;
          return out;
        }
      }
    }

    // 2. Smart Gap-Crossing & Off-Stage Recovery (never panic-turn back at a gap lip!)
    const dx = opp.x - bot.x;
    const dy = opp.y - bot.y;
    const dist = Math.hypot(dx, dy);
    const moveDir: 1 | -1 = dx >= 0 ? 1 : -1;

    const { minX: stageMinX, maxX: stageMaxX } = getStageOuterBounds(stage);
    const outsideStage = bot.x < stageMinX + 8 || bot.x > stageMaxX - 8;
    const underFootPlat = isOverWalkableGround(bot.x, bot.y, stage, this.state.tempPlatforms, -6);
    const nearSolid = isOverSolidGround(bot.x, stage, 4);
    const mainDeckY = 135;

    // Check if there is a reachable platform ahead toward the opponent (across a pit gap!)
    const platAhead = findNextPlatformAhead(bot.x, bot.y, moveDir, stage, this.state.tempPlatforms, 760);
    const crossingGapTowardOpp =
      !outsideStage &&
      Math.abs(dx) > 55 &&
      platAhead !== null &&
      bot.y <= mainDeckY + 75 &&
      (bot.jumpsLeft > 0 || bot.upSpecialAvailable);

    // True danger recovery: deep below the main deck, outside stage edges, or over void with no viable jump across
    const fallenDeep = bot.y > mainDeckY + 60 && !underFootPlat;
    const strandedOverVoid = !underFootPlat && !nearSolid && !crossingGapTowardOpp;
    if (fallenDeep || outsideStage || strandedOverVoid) {
      const target = findNearestSolidPlatformPoint(bot.x, stage);
      // If we're crossing toward a valid opposite platform while still near deck height, keep going forward!
      const goalX =
        crossingGapTowardOpp && platAhead && bot.y <= mainDeckY + 35
          ? clamp(opp.x, platAhead.x + 36, platAhead.x + platAhead.w - 36)
          : target.x;
      const goalY = crossingGapTowardOpp && platAhead && bot.y <= mainDeckY + 35 ? platAhead.y : target.y;

      out.left = goalX < bot.x - 10;
      out.right = goalX > bot.x + 10;
      if (bot.jumpsLeft > 0 && (bot.vy > 85 || bot.y > goalY - 14)) {
        if (!bot.prevJump) out.jump = true;
      } else if (bot.jumpsLeft === 0 && bot.y > goalY - 8 && !bot.activeMove && bot.vy > -120) {
        out.up = true;
        if (!bot.prevSpecial) out.special = true;
      }
      return out;
    }

    if (bot.hitstunTimer > 0) {
      // DI away from opponent
      out.left = bot.x < opp.x;
      out.right = bot.x > opp.x;
      return out;
    }

    // Move toward opponent
    if (Math.abs(dx) > 68) {
      out.left = dx < 0;
      out.right = dx > 0;
    }

    // Proactive Gap Crossing!
    // Grounded: right before walking off a gap lip toward opponent -> jump cleanly across!
    if (bot.grounded && !bot.activeMove && Math.abs(dx) > 55) {
      const groundAhead = isOverWalkableGround(
        bot.x + moveDir * 44,
        bot.y,
        stage,
        this.state.tempPlatforms,
        0
      );
      if (!groundAhead && platAhead && !bot.prevJump) {
        out.jump = true;
        out.left = moveDir < 0;
        out.right = moveDir > 0;
      }
    }

    // Airborne over a gap heading toward the opponent's platform -> double-jump cleanly across (no panic turn!)
    if (!bot.grounded && !underFootPlat && !bot.activeMove && platAhead && Math.abs(dx) > 40) {
      out.left = moveDir < 0;
      out.right = moveDir > 0;
      if (bot.jumpsLeft > 0 && (bot.vy > 75 || bot.y > platAhead.y - 6) && !bot.prevJump) {
        out.jump = true;
      } else if (
        bot.jumpsLeft === 0 &&
        bot.upSpecialAvailable &&
        bot.y > platAhead.y + 12 &&
        bot.vy > -60 &&
        !bot.prevSpecial
      ) {
        out.up = true;
        out.special = true;
      }
    }

    // Jump if opponent is above (or on a higher bridge platform)
    if (dy < -80 && bot.grounded && Math.sin(this.aiTimer * 3.1) > 0.25 && !bot.prevJump) {
      out.jump = true;
    }

    // Dodge incoming projectiles
    for (const proj of this.state.projectiles) {
      if (proj.ownerId !== bot.id && proj.kind !== 'blue') {
        const pd = Math.hypot(bot.x - proj.x, bot.y - 36 - proj.y);
        if (pd < 135 && bot.dodgeCooldown <= 0 && !bot.prevDodge) {
          out.dodge = true;
          out.up = true;
          return out;
        }
      }
    }

    // If holding a grabbed opponent, wait briefly then throw cleanly
    if (bot.grabbingTargetId !== null) {
      if (bot.grabHoldTimer > 0.35 && bot.grabHoldTimer < 0.48) {
        if (!bot.prevLight) out.light = true;
      } else if (bot.grabHoldTimer >= 0.72) {
        const toward = opp.x >= bot.x;
        if (toward && !bot.prevRight) out.right = true;
        else if (!toward && !bot.prevLeft) out.left = true;
      }
      return out;
    }

    // Use Domain Expansion (T) — prioritize clashing an active enemy Domain or trapping close foes!
    if (bot.hasDomain && bot.domainMeter >= 100 && !bot.activeMove && !bot.prevDomain) {
      const enemyDomainNear = this.state.domains.some(
        (d) => d.ownerId !== bot.id && Math.hypot(bot.x - d.x, bot.y - d.y) < d.radius + 260
      );
      if (enemyDomainNear && !this.state.domainClash) {
        out.domain = true;
        return out;
      }
      if (!this.state.domainClash && dist < 300 && Math.random() < 0.032) {
        out.domain = true;
        return out;
      }
    }

    // Use Final Smash (G) when meter is full and opponent is within striking distance!
    if (bot.finalMeter >= 100 && !bot.activeMove && !bot.prevFinalSmash && dist < 440 && Math.abs(dy) < 220) {
      if (Math.random() < 0.045) {
        out.finalSmash = true;
        return out;
      }
    }

    // CPU Grab — punish shielding opponents and mix up close-range offense!
    if (
      bot.grabCooldown <= 0 &&
      !bot.activeMove &&
      !bot.prevGrabLeft &&
      !bot.prevGrabRight &&
      Math.abs(dy) < 62 &&
      dist < 86 &&
      !opp.isCurse &&
      opp.grabbedById === null &&
      opp.grabbingTargetId === null
    ) {
      const wantGrab = opp.shielding ? Math.random() < 0.24 : Math.random() < 0.045;
      if (wantGrab) {
        if (dx >= 0) {
          out.right = true;
          out.grabRight = true;
        } else {
          out.left = true;
          out.grabLeft = true;
        }
        return out;
      }
    }

    // Attack rhythm
    const rhythm = Math.sin(this.aiTimer * 4.5 + bot.id);
    if (!bot.activeMove && Math.abs(dy) < 90) {
      if (dist < 88 && rhythm > 0.15) {
        if (Math.random() < 0.35) {
          out.down = true;
        } else if (Math.random() < 0.35) {
          out.right = dx > 0;
          out.left = dx < 0;
        }
        if (!bot.prevLight) out.light = true;
      } else if (dist >= 88 && dist < 290 && rhythm > 0.45 && Math.random() < 0.22) {
        out.right = dx > 0;
        out.left = dx < 0;
        if (!bot.prevSpecial) out.special = true;
      } else if (dist >= 290 && dist < 560 && Math.random() < 0.03) {
        if (!bot.prevSpecial) out.special = true;
      }
    }

    return out;
  }

  private releaseGrabPair(f: FighterState): void {
    if (f.grabbingTargetId !== null) {
      const held = this.findFighterById(f.grabbingTargetId);
      if (held && held.grabbedById === f.id) {
        held.grabbedById = null;
      }
      f.grabbingTargetId = null;
      f.grabHoldTimer = 0;
    }
    if (f.grabbedById !== null) {
      const holder = this.findFighterById(f.grabbedById);
      if (holder && holder.grabbingTargetId === f.id) {
        holder.grabbingTargetId = null;
        holder.grabHoldTimer = 0;
      }
      f.grabbedById = null;
    }
  }

  private triggerShieldBreak(f: FighterState): void {
    f.shielding = false;
    f.shieldHp = 0;
    f.shieldBreakTimer = 2.6;
    f.activeMove = null;
    f.rush = null;
    f.vy = -420;
    f.vx = -f.facing * 120;
    f.grounded = false;
    f.pose = 'shield_break';
    f.hudShakeTimer = 0.35;
    this.state.screenShake = Math.max(this.state.screenShake, 14);
    this.state.hitstopTimer = Math.max(this.state.hitstopTimer, 0.11);
    this.spawnHitBurst(f.x, f.y - 42, '#7dd3fc', 20, true);
    this.spawnHitBurst(f.x, f.y - 42, '#f8fafc', 12, true);
    this.addFloatingText(f.x, f.y - 108, 'SHIELD BREAK!', '#fca5a5', 1.25);
    this.emitSound('shield_break', 1.35);
  }

  private executeThrow(grabber: FighterState, target: FighterState, dir: 'up' | 'down' | 'left' | 'right'): void {
    this.releaseGrabPair(grabber);
    grabber.grabCooldown = 0.55;
    grabber.pose = 'attack';
    grabber.facing = dir === 'left' ? -1 : dir === 'right' ? 1 : grabber.facing;
    target.invulnTimer = 0;
    target.shielding = false;

    let damage = 8;
    let vx = 0;
    let vy = -360;
    let stun = 0.38;
    let label = 'THROW';

    if (dir === 'up') {
      damage = 8;
      vx = 0;
      vy = -940;
      stun = 0.44;
      label = 'UP THROW';
    } else if (dir === 'down') {
      damage = 7;
      vx = grabber.facing * 150;
      vy = 720;
      stun = 0.4;
      label = 'DOWN THROW';
    } else if (dir === 'left') {
      damage = 9;
      vx = -820;
      vy = -360;
      stun = 0.42;
      label = 'THROW';
    } else {
      damage = 9;
      vx = 820;
      vy = -360;
      stun = 0.42;
      label = 'THROW';
    }

    this.applyHit(grabber, target, damage, vx, vy, stun, true, '#fde047', true);
    this.addFloatingText(target.x, target.y - 104, label, '#fde047', 1.05);
    this.emitSound('grab_throw', 1.25);
  }

  private addFinalMeter(f: FighterState, amount: number): void {
    if (f.activeMove === 'final') return;
    f.finalMeter = Math.min(100, f.finalMeter + amount);
  }

  private startFinalSmash(f: FighterState): void {
    f.finalMeter = 0;
    f.activeMove = 'final';
    f.moveTimer = 0;
    f.moveHitTargets = [];
    f.shielding = false;
    f.nueRideActive = false;
    f.rush = null;
    f.invulnTimer = 1.65;
    f.pose = 'final_smash';
    f.animTime = 0;
    f.vx = 0;
    f.vy = Math.min(f.vy, 0);

    this.state.finalFlashTimer = 0.85;
    this.state.screenShake = Math.max(this.state.screenShake, 12);
    this.emitSound('final_smash_start', 1.4);

    if (f.character === 'gojo') {
      f.moveDuration = 1.15;
      this.state.finalBanner = {
        text: 'HOLLOW PURPLE: 200%',
        subtitle: f.label,
        color: '#c084fc',
        timer: 1.45,
        maxTimer: 1.45,
      };
    } else if (f.character === 'sukuna') {
      // Sukuna's G Final Smash is now FUGA: FIRE ARROW! (Malevolent Shrine moved to T Domain!)
      f.moveDuration = 1.45;
      this.emitSound('fire_arrow', 1.45);
      this.state.finalBanner = {
        text: 'FUGA: FIRE ARROW',
        subtitle: f.label,
        color: '#fb923c',
        timer: 1.55,
        maxTimer: 1.55,
      };
    } else if (f.character === 'yuji') {
      f.moveDuration = 1.35;
      this.state.finalBanner = {
        text: 'BLACK FLASH BARRAGE',
        subtitle: f.label,
        color: '#f87171',
        timer: 1.45,
        maxTimer: 1.45,
      };
    } else if (f.character === 'megumi') {
      f.moveDuration = 1.55;
      this.state.finalBanner = {
        text: 'WITH THIS TREASURE... MAHORAGA',
        subtitle: `${f.label} · Attacks Everyone!`,
        color: '#facc15',
        timer: 1.85,
        maxTimer: 1.85,
      };
    } else if (f.character === 'nobara') {
      f.moveDuration = 1.45;
      this.state.finalBanner = {
        text: 'HAIRPIN STORM',
        subtitle: f.label,
        color: '#f472b6',
        timer: 1.5,
        maxTimer: 1.5,
      };
    } else if (f.character === 'mahito') {
      f.moveDuration = 1.45;
      this.state.finalBanner = {
        text: 'SELF-EMBODIMENT OF PERFECTION',
        subtitle: f.label,
        color: '#67e8f9',
        timer: 1.55,
        maxTimer: 1.55,
      };
    } else if (f.character === 'jogo') {
      f.moveDuration = 1.55;
      this.state.finalBanner = {
        text: 'MAXIMUM: METEOR',
        subtitle: f.label,
        color: '#f97316',
        timer: 1.6,
        maxTimer: 1.6,
      };
    } else if (f.character === 'hanami') {
      f.moveDuration = 1.45;
      this.state.finalBanner = {
        text: 'SOLAR CURSED BEAM',
        subtitle: f.label,
        color: '#4ade80',
        timer: 1.55,
        maxTimer: 1.55,
      };
    } else if (f.character === 'dagon') {
      f.moveDuration = 1.55;
      this.state.finalBanner = {
        text: 'CAPTIVATING SKANDHA',
        subtitle: f.label,
        color: '#38bdf8',
        timer: 1.6,
        maxTimer: 1.6,
      };
    } else if (f.character === 'todo') {
      f.moveDuration = 1.48;
      this.state.finalBanner = {
        text: 'TITAN IMPACT: LEAP SLAM',
        subtitle: f.label,
        color: '#22d3ee',
        timer: 1.55,
        maxTimer: 1.55,
      };
    } else if (f.character === 'nanami') {
      f.moveDuration = 1.48;
      this.state.finalBanner = {
        text: 'OVERTIME: 7:3 COLLAPSE',
        subtitle: f.label,
        color: '#facc15',
        timer: 1.6,
        maxTimer: 1.6,
      };
    } else if (f.character === 'maki') {
      f.moveDuration = 1.45;
      this.state.finalBanner = {
        text: 'SPLIT SOUL: UNBOUND',
        subtitle: f.label,
        color: '#34d399',
        timer: 1.55,
        maxTimer: 1.55,
      };
    } else if (f.character === 'yuta') {
      f.moveDuration = 1.65;
      this.emitSound('rika_roar', 1.45);
      this.state.finalBanner = {
        text: 'RIKA: PURE LOVE BEAM',
        subtitle: f.label,
        color: '#e879f9',
        timer: 1.7,
        maxTimer: 1.7,
      };
    } else {
      const spec = getNewFighterSpec(f.character);
      f.moveDuration = spec?.finalKind === 'jackpot' ? 1.35 : 1.45;
      if (spec) this.emitSound(spec.finalSound, 1.45);
      this.state.finalBanner = {
        text: spec?.finalName ?? 'ULTIMATE CLASH',
        subtitle: f.label,
        color: spec?.accent ?? '#fde047',
        timer: 1.6,
        maxTimer: 1.6,
      };
    }
  }

  private updateFinalSmash(
    f: FighterState,
    opp: FighterState,
    prevT: number,
    t: number,
    dt: number,
    crossed: (mark: number) => boolean
  ): void {
    f.pose = 'final_smash';
    f.invulnTimer = Math.max(f.invulnTimer, 0.25);

    if (f.character === 'gojo') {
      f.vx *= Math.pow(0.05, dt);
      f.vy = Math.min(f.vy, 0) * Math.pow(0.1, dt);
      // Charge converging blue & red energy
      if (t < 0.48 && this.state.tick % 2 === 0) {
        const a = t * 18;
        this.addParticle({
          x: f.x + f.facing * 64 + Math.cos(a) * 65,
          y: f.y - 46 + Math.sin(a) * 65,
          vx: -Math.cos(a) * 180,
          vy: -Math.sin(a) * 180,
          size: 7,
          color: Math.sin(a) > 0 ? '#38bdf8' : '#ef4444',
          alpha: 0.95,
          life: 0.22,
          maxLife: 0.22,
          gravity: 0,
          kind: 'spark',
        });
      }
      if (crossed(0.5)) {
        this.projectilesPush({
          id: this.nextId++,
          ownerId: f.id,
          character: 'gojo',
          kind: 'hollow_200',
          x: f.x + f.facing * 92,
          y: f.y - 46,
          vx: f.facing * 880,
          vy: 0,
          radius: 108,
          life: 2.2,
          maxLife: 2.2,
          angle: 0,
          hitCounts: {},
          hitCooldowns: {},
        });
        this.state.screenShake = Math.max(this.state.screenShake, 22);
        this.state.zoomTarget = { x: f.x + f.facing * 120, y: f.y - 46, strength: 1.0 };
        this.emitSound('purple_boom', 1.45);
        this.spawnHitBurst(f.x + f.facing * 76, f.y - 46, '#c084fc', 24, true);
      }
    } else if (f.character === 'sukuna') {
      // SUKUNA: FUGA — DIVINE FLAME FIRE ARROW (reworked G Final Smash!)
      f.vx *= Math.pow(0.05, dt);
      f.vy = Math.min(f.vy, 0) * Math.pow(0.1, dt);
      if (t < 0.52 && this.state.tick % 2 === 0) {
        const a = t * 18;
        this.addParticle({
          x: f.x + f.facing * 42 + Math.cos(a) * 58,
          y: f.y - 46 + Math.sin(a) * 58,
          vx: -Math.cos(a) * 190,
          vy: -Math.sin(a) * 190,
          size: 8,
          color: Math.sin(a) > 0 ? '#f97316' : '#fef08a',
          alpha: 0.95,
          life: 0.24,
          maxLife: 0.24,
          gravity: 0,
          kind: 'spark',
        });
      }
      if (crossed(0.56)) {
        this.emitSound('fire_arrow', 1.5);
        this.state.screenShake = Math.max(this.state.screenShake, 22);
        this.state.zoomTarget = { x: f.x + f.facing * 110, y: f.y - 48, strength: 1.0 };
        this.addFloatingText(f.x, f.y - 110, 'OPEN: FUGA!', '#fb923c', 1.32);
        this.projectilesPush({
          id: this.nextId++,
          ownerId: f.id,
          character: 'sukuna',
          kind: 'fire_arrow',
          x: f.x + f.facing * 72,
          y: f.y - 46,
          vx: f.facing * 1120,
          vy: 0,
          radius: 44,
          life: 1.8,
          maxLife: 1.8,
          angle: f.facing > 0 ? 0 : Math.PI,
          hitCounts: {},
          hitCooldowns: {},
        });
        this.spawnHitBurst(f.x + f.facing * 64, f.y - 46, '#f97316', 24, true);
      }
    } else if (f.character === 'yuji') {
      // Dash barrage + colossal Black Flash finisher!
      if (t >= 0.22 && t < 0.96) {
        if (opp && opp.respawnTimer <= 0) {
          const dx = opp.x - f.x;
          f.facing = dx >= 0 ? 1 : -1;
          if (Math.abs(dx) > 64) {
            f.vx = f.facing * 880;
          } else {
            f.vx = f.facing * 180;
          }
        } else {
          f.vx = f.facing * 520;
        }
        if (this.state.tick % 2 === 0) {
          this.spawnAfterimage(f, '#ef4444');
        }
      } else {
        f.vx *= Math.pow(0.06, dt);
      }
      const hits = [0.36, 0.52, 0.68, 0.84];
      for (const hMark of hits) {
        if (crossed(hMark)) {
          this.addSlash({
            x: f.x + f.facing * 42,
            y: f.y - 40,
            angle: f.facing > 0 ? 0 : Math.PI,
            radius: 92,
            arc: 2.2,
            width: 24,
            life: 0.18,
            maxLife: 0.18,
            style: 'yuji_flash',
          });
          this.emitSound('hit_heavy', 1.15);
          if (opp && opp.respawnTimer <= 0 && Math.abs(opp.x - (f.x + f.facing * 48)) < 115 && Math.abs(opp.y - f.y) < 100) {
            this.applyHit(f, opp, 5, f.facing * 260, -190, 0.32, false, '#ef4444', true);
          }
        }
      }
      if (crossed(1.02)) {
        this.addSlash({
          x: f.x + f.facing * 64,
          y: f.y - 42,
          angle: f.facing > 0 ? 0 : Math.PI,
          radius: 175,
          arc: 2.95,
          width: 42,
          life: 0.36,
          maxLife: 0.36,
          style: 'yuji_flash',
        });
        this.spawnHitBurst(f.x + f.facing * 64, f.y - 42, '#ef4444', 28, true);
        this.spawnHitBurst(f.x + f.facing * 64, f.y - 42, '#090b10', 18, true);
        this.state.screenShake = Math.max(this.state.screenShake, 26);
        this.emitSound('black_flash', 1.5);
        this.addFloatingText(f.x + f.facing * 40, f.y - 116, 'BLACK FLASH!!', '#ef4444', 1.38);
        if (opp && opp.respawnTimer <= 0 && Math.abs(opp.x - (f.x + f.facing * 60)) < 150 && Math.abs(opp.y - f.y) < 120) {
          this.applyHit(f, opp, 24, f.facing * 1120, -490, 0.65, true, '#ef4444', true);
          this.state.zoomTarget = { x: opp.x, y: opp.y - 42, strength: 1.3 };
        }
      }
    } else if (f.character === 'megumi') {
      // Megumi: WITH THIS TREASURE I SUMMON... MAHORAGA! (Rogue CPU attacking BOTH Megumi & opponents!)
      f.vx *= Math.pow(0.06, dt);
      f.vy = Math.min(f.vy, 0) * Math.pow(0.1, dt);
      if (t > 0.14 && t < 0.72 && this.state.tick % 3 === 0) {
        this.addParticle({
          x: f.x + f.facing * 64 + (Math.random() - 0.5) * 140,
          y: f.y - 6,
          vx: 0,
          vy: -60 - Math.random() * 80,
          size: 32,
          color: Math.random() > 0.45 ? '#090b10' : '#facc15',
          alpha: 0.9,
          life: 0.36,
          maxLife: 0.36,
          gravity: 0,
          kind: 'ring',
          stretch: 165,
        });
      }
      if (crossed(0.55)) {
        // Replace any previous Mahoraga so arena stays readable
        this.state.fighters = this.state.fighters.filter((o) => !o.isMahoraga);
        const mx = f.x + f.facing * 92;
        const my = f.y;
        const maho = this.createFighter(
          this.nextFighterId++,
          'MAHORAGA',
          'todo',
          true,
          false,
          mx,
          my,
          f.facing,
          this.state.mode,
          0
        );
        maho.isMahoraga = true;
        maho.w = 58;
        maho.h = 98;
        maho.stocks = 1;
        maho.maxStocks = 1;
        maho.hasDomain = false;
        maho.domainMeter = 0;
        maho.finalMeter = 0;
        maho.invulnTimer = 0.55;
        this.state.fighters.push(maho);
        this.spawnHitBurst(mx, my - 48, '#facc15', 34, true);
        this.spawnHitBurst(mx, my - 48, '#090b10', 24, true);
        this.state.screenShake = Math.max(this.state.screenShake, 26);
        this.state.zoomTarget = { x: mx, y: my - 56, strength: 1.35 };
        this.addFloatingText(mx, my - 134, 'MAHORAGA!', '#fde047', 1.45);
        this.emitSound('boss_spawn', 1.55);
      }
    } else if (f.character === 'nobara') {
      // Nobara: HAIRPIN STORM — rains 8 cursed nails then detonates a colossal Resonance spike!
      f.vx *= Math.pow(0.06, dt);
      f.vy = Math.min(f.vy, 0) * Math.pow(0.12, dt);
      const nailMarks = [0.22, 0.31, 0.4, 0.49, 0.58, 0.67, 0.76, 0.85];
      for (let i = 0; i < nailMarks.length; i++) {
        if (crossed(nailMarks[i])) {
          const tx = opp && opp.respawnTimer <= 0 ? opp.x : f.x + f.facing * 180;
          const ty = opp && opp.respawnTimer <= 0 ? opp.y - 36 : f.y - 36;
          const spawnAngle = -Math.PI * 0.82 + (i / 7) * Math.PI * 0.64;
          const dist = 280;
          const sx = tx + Math.cos(spawnAngle) * dist;
          const sy = ty + Math.sin(spawnAngle) * dist;
          const aim = Math.atan2(ty - sy, tx - sx);
          this.projectilesPush({
            id: this.nextId++,
            ownerId: f.id,
            character: 'nobara',
            kind: 'nail',
            x: sx,
            y: sy,
            vx: Math.cos(aim) * 920,
            vy: Math.sin(aim) * 920,
            radius: 16,
            life: 0.9,
            maxLife: 0.9,
            angle: aim,
            hitCounts: {},
            hitCooldowns: {},
          });
          this.emitSound('nail_shot', 1.15);
        }
      }
      if (crossed(1.1)) {
        const fx = opp && opp.respawnTimer <= 0 ? opp.x : f.x + f.facing * 160;
        const fy = opp && opp.respawnTimer <= 0 ? opp.y - 36 : f.y - 36;
        this.addSlash({
          x: fx,
          y: fy,
          angle: -Math.PI / 2,
          radius: 170,
          arc: 3.1,
          width: 36,
          life: 0.36,
          maxLife: 0.36,
          style: 'nobara_rose',
          cross: true,
        });
        this.spawnHitBurst(fx, fy, '#f472b6', 28, true);
        this.spawnHitBurst(fx, fy, '#fdf2f8', 16, true);
        this.state.screenShake = Math.max(this.state.screenShake, 26);
        this.emitSound('resonance', 1.5);
        this.addFloatingText(fx, fy - 96, 'RESONANCE!!', '#f472b6', 1.38);
        if (opp && opp.respawnTimer <= 0) {
          opp.nailMarkTimer = 0;
          this.applyHit(f, opp, 20, (opp.x >= f.x ? 1 : -1) * 960, -560, 0.65, true, '#f472b6', true);
          this.state.zoomTarget = { x: opp.x, y: opp.y - 40, strength: 1.3 };
        }
      }
    } else if (f.character === 'mahito') {
      // Mahito: SELF-EMBODIMENT OF PERFECTION — giant soul domain burst hitting all nearby hostiles!
      f.vx *= Math.pow(0.05, dt);
      f.vy = Math.min(f.vy, 0) * Math.pow(0.1, dt);
      if (crossed(0.32) || crossed(0.68) || crossed(1.06)) {
        const finalHit = crossed(1.06);
        this.addSlash({
          x: f.x,
          y: f.y - 44,
          angle: t * 4,
          radius: finalHit ? 260 : 190,
          arc: Math.PI * 1.9,
          width: finalHit ? 38 : 24,
          life: 0.3,
          maxLife: 0.3,
          style: 'mahito_soul',
          cross: finalHit,
        });
        this.spawnHitBurst(f.x, f.y - 44, '#67e8f9', finalHit ? 30 : 16, finalHit);
        this.emitSound('soul_touch', finalHit ? 1.5 : 1.15);
        this.state.screenShake = Math.max(this.state.screenShake, finalHit ? 24 : 10);
        for (const h of this.getHostiles(f)) {
          if (Math.hypot(h.x - f.x, h.y - f.y) < (finalHit ? 290 : 230)) {
            const dir = h.x >= f.x ? 1 : -1;
            this.applyHit(
              f,
              h,
              finalHit ? 24 : 7,
              dir * (finalHit ? 940 : 180),
              finalHit ? -580 : -220,
              finalHit ? 0.65 : 0.28,
              finalHit,
              '#67e8f9',
              true
            );
          }
        }
      }
    } else if (f.character === 'jogo') {
      // Jogo: MAXIMUM: METEOR — colossal flaming meteor crashing down on target!
      f.vx *= Math.pow(0.05, dt);
      f.vy = Math.min(f.vy, 0) * Math.pow(0.1, dt);
      if (crossed(0.42)) {
        const tx = opp && opp.respawnTimer <= 0 ? opp.x : f.x + f.facing * 200;
        this.projectilesPush({
          id: this.nextId++,
          ownerId: f.id,
          character: 'jogo',
          kind: 'magma_meteor',
          x: tx - f.facing * 280,
          y: f.y - 540,
          vx: f.facing * 320,
          vy: 740,
          radius: 74,
          life: 1.5,
          maxLife: 1.5,
          angle: 0,
          hitCounts: {},
          hitCooldowns: {},
        });
        this.emitSound('fire_blast', 1.5);
        this.state.screenShake = Math.max(this.state.screenShake, 18);
      }
    } else if (f.character === 'hanami') {
      // Hanami: SOLAR CURSED BEAM — thick continuous golden-yellow laser beam, supercharged inside Hanami's Domain!
      f.vx *= Math.pow(0.05, dt);
      f.vy = Math.min(f.vy, 0) * Math.pow(0.1, dt);
      if (crossed(0.42)) {
        const inOwnDomain = this.state.domains.some(
          (d) =>
            d.ownerId === f.id &&
            d.effect === 'blossom_domain' &&
            d.startupTimer <= 0 &&
            Math.hypot(f.x - d.x, f.y - 38 - d.y) <= d.radius
        );
        const originX = f.x + f.facing * 26;
        const originY = f.y - 60;
        const beamLen = inOwnDomain ? 1320 : 1200;
        this.projectilesPush({
          id: this.nextId++,
          ownerId: f.id,
          character: 'hanami',
          kind: 'flower_beam',
          originX,
          originY,
          x: originX + f.facing * beamLen,
          y: originY,
          vx: f.facing * 1,
          vy: 0,
          radius: inOwnDomain ? 108 : 74,
          inDomain: inOwnDomain,
          life: inOwnDomain ? 1.25 : 1.05,
          maxLife: inOwnDomain ? 1.25 : 1.05,
          angle: f.facing > 0 ? 0 : Math.PI,
          hitCounts: {},
          hitCooldowns: {},
          tickTimer: 0,
        });
        if (inOwnDomain) {
          this.addFloatingText(f.x, f.y - 122, 'DOMAIN AMPLIFIED BEAM!', '#fde047', 1.28);
        }
        this.emitSound('cannon_beam', inOwnDomain ? 1.7 : 1.55);
        this.state.screenShake = Math.max(this.state.screenShake, inOwnDomain ? 30 : 22);
        this.spawnHitBurst(originX, originY, this.getSkinAttackColor(f, '#facc15'), inOwnDomain ? 36 : 26, true);
      }
    } else if (f.character === 'dagon') {
      // Dagon: HORIZON OF THE CAPTIVATING SKANDHA — torrential swarm of 9 snapping shikigami fish + wave!
      f.vx *= Math.pow(0.05, dt);
      f.vy = Math.min(f.vy, 0) * Math.pow(0.1, dt);
      const marks = [0.22, 0.34, 0.46, 0.58, 0.7, 0.82, 0.94, 1.06, 1.18];
      for (let i = 0; i < marks.length; i++) {
        if (crossed(marks[i])) {
          const offsetY = -120 + (i % 4) * 46;
          this.projectilesPush({
            id: this.nextId++,
            ownerId: f.id,
            character: 'dagon',
            kind: 'shinigami_fish',
            x: f.x + f.facing * 50,
            y: f.y + offsetY,
            vx: f.facing * 720,
            vy: (i % 2 === 0 ? 1 : -1) * 80,
            radius: 26,
            life: 1.2,
            maxLife: 1.2,
            angle: f.facing > 0 ? 0 : Math.PI,
            hitCounts: {},
            hitCooldowns: {},
          });
          this.emitSound('water_surge', 1.05);
        }
      }
      if (crossed(0.95)) {
        this.projectilesPush({
          id: this.nextId++,
          ownerId: f.id,
          character: 'dagon',
          kind: 'water_wave',
          x: f.x + f.facing * 60,
          y: f.y - 42,
          vx: f.facing * 660,
          vy: 0,
          radius: 56,
          life: 1.25,
          maxLife: 1.25,
          angle: f.facing > 0 ? 0 : Math.PI,
          hitCounts: {},
          hitCooldowns: {},
        });
      }
    } else if (f.character === 'todo') {
      // Todo: TITAN IMPACT: LEAP SLAM — massive skyward leap followed by a meteoric ground slam!
      if (crossed(0.06)) {
        const target = this.findNearestOpponent(f);
        const dirX = target ? clamp((target.x - f.x) * 1.45, -620, 620) : f.facing * 240;
        f.facing = dirX >= 0 ? 1 : -1;
        f.vx = dirX;
        f.vy = -1080;
        f.grounded = false;
        this.emitSound('dash', 1.4);
        this.spawnDust(f.x, f.y, 10, -f.facing);
        this.spawnHitBurst(f.x, f.y - 16, '#22d3ee', 18, false);
        this.addParticle({
          x: f.x,
          y: f.y - 12,
          vx: 0,
          vy: 0,
          size: 56,
          color: '#22d3ee',
          alpha: 0.9,
          life: 0.28,
          maxLife: 0.28,
          gravity: 0,
          kind: 'ring',
        });
        this.state.screenShake = Math.max(this.state.screenShake, 8);
      }

      if (t < 0.56) {
        // Rising leap trail
        if (this.state.tick % 2 === 0) {
          this.spawnAfterimage(f, '#22d3ee');
        }
        if (t > 0.36) {
          f.vy *= Math.pow(0.25, dt);
          f.vx *= Math.pow(0.25, dt);
        }
      } else if (!f.moveHitTargets.includes(-999)) {
        // Brief apex hang then meteoric slam downward!
        if (crossed(0.56)) {
          this.emitSound('clap', 1.45);
          this.addFloatingText(f.x, f.y - 110, 'SLAM!!', '#22d3ee', 1.3);
        }
        f.vx *= Math.pow(0.18, dt);
        f.vy = 1480;
        if (this.state.tick % 2 === 0) {
          this.spawnAfterimage(f, '#67e8f9');
        }
        // Trigger colossal impact on touching ground or reaching safety fallback mark
        if ((f.grounded && t >= 0.64) || crossed(1.04)) {
          f.moveHitTargets.push(-999);
          f.vx = 0;
          f.vy = 0;
          this.state.screenShake = 28;
          this.state.hitstopTimer = Math.max(this.state.hitstopTimer, 0.16);
          this.state.zoomTarget = { x: f.x, y: f.y - 36, strength: 1.36 };
          this.emitSound('rock_break', 1.6);
          this.emitSound('black_flash', 1.35);
          this.spawnDust(f.x - 16, f.y, 12, -1);
          this.spawnDust(f.x + 16, f.y, 12, 1);
          this.spawnHitBurst(f.x, f.y - 20, '#22d3ee', 34, true);
          this.spawnHitBurst(f.x, f.y - 18, '#f8fafc', 18, true);
          this.addSlash({
            x: f.x,
            y: f.y - 26,
            angle: 0,
            radius: 225,
            arc: Math.PI * 1.95,
            width: 34,
            life: 0.34,
            maxLife: 0.34,
            style: 'todo_clap',
            cross: true,
          });
          for (const rr of [95, 165, 240]) {
            this.addParticle({
              x: f.x,
              y: f.y - 12,
              vx: 0,
              vy: 0,
              size: rr,
              color: rr === 240 ? '#e0f2fe' : '#22d3ee',
              alpha: 0.92,
              life: 0.32 + rr * 0.0007,
              maxLife: 0.32 + rr * 0.0007,
              gravity: 0,
              kind: 'ring',
            });
          }
          this.addFloatingText(f.x, f.y - 118, 'IMPACT!!', '#22d3ee', 1.55);
          for (const h of this.getHostiles(f)) {
            if (Math.hypot(h.x - f.x, h.y - 34 - (f.y - 26)) < 295) {
              const dir = h.x >= f.x ? 1 : -1;
              this.applyHit(f, h, 29, dir * 1040, -720, 0.72, true, '#22d3ee', true);
            }
          }
        }
      } else {
        f.vx *= Math.pow(0.05, dt);
      }
    } else if (f.character === 'nanami') {
      // Nanami: OVERTIME 7:3 COLLAPSE — golden ratio cross slashes + shattering Collapse waves!
      f.vx *= Math.pow(0.05, dt);
      f.vy = Math.min(f.vy, 0) * Math.pow(0.1, dt);
      if (crossed(0.26) || crossed(0.56)) {
        const right = crossed(0.26);
        this.emitSound('ratio_crit', 1.35);
        this.addSlash({
          x: f.x + f.facing * 90,
          y: f.y - 40,
          angle: right ? -0.35 : 0.35,
          radius: 175,
          arc: Math.PI * 1.4,
          width: 28,
          life: 0.26,
          maxLife: 0.26,
          style: 'nanami_ratio',
          cross: true,
        });
        this.addFloatingText(f.x + f.facing * 90, f.y - 98, '7 : 3 CRIT!', '#facc15', 1.35);
        for (const h of this.getHostiles(f)) {
          if (Math.hypot(h.x - (f.x + f.facing * 85), h.y - 38 - (f.y - 40)) < 195) {
            this.applyHit(f, h, 12, f.facing * 380, -340, 0.36, true, '#facc15');
          }
        }
      }
      if (crossed(0.92)) {
        this.emitSound('rock_break', 1.5);
        this.emitSound('ratio_crit', 1.45);
        this.state.screenShake = Math.max(this.state.screenShake, 22);
        for (const dir of [-1, 1] as const) {
          this.projectilesPush({
            id: this.nextId++,
            ownerId: f.id,
            character: 'nanami',
            kind: 'ratio_wave',
            x: f.x + dir * 60,
            y: f.y - 40,
            vx: dir * 780,
            vy: 0,
            radius: 48,
            life: 1.0,
            maxLife: 1.0,
            angle: dir > 0 ? 0 : Math.PI,
            hitCounts: {},
            hitCooldowns: {},
          });
        }
        this.spawnHitBurst(f.x, f.y - 20, '#facc15', 28, true);
      }
    } else if (f.character === 'maki') {
      // Maki: SPLIT SOUL UNBOUND — lightning barrage of cursed blade cleaves!
      f.vx = f.facing * (t < 1.1 ? 360 : 40);
      f.vy = Math.min(f.vy, 0) * Math.pow(0.1, dt);
      const slashMarks = [0.18, 0.34, 0.5, 0.66, 0.82, 1.08];
      for (let i = 0; i < slashMarks.length; i++) {
        if (crossed(slashMarks[i])) {
          const heavy = i === slashMarks.length - 1;
          this.emitSound('blade_clang', heavy ? 1.5 : 1.15);
          this.addSlash({
            x: f.x + f.facing * (heavy ? 105 : 70),
            y: f.y - 42,
            angle: (i % 2 === 0 ? -0.45 : 0.45),
            radius: heavy ? 210 : 128,
            arc: Math.PI * (heavy ? 1.65 : 1.25),
            width: heavy ? 34 : 18,
            life: heavy ? 0.32 : 0.18,
            maxLife: heavy ? 0.32 : 0.18,
            style: 'maki_steel',
            cross: heavy,
          });
          for (const h of this.getHostiles(f)) {
            if (Math.hypot(h.x - (f.x + f.facing * 75), h.y - 38 - (f.y - 42)) < (heavy ? 225 : 145)) {
              this.applyHit(
                f,
                h,
                heavy ? 19 : 5,
                heavy ? f.facing * 1060 : f.facing * 260,
                heavy ? -560 : -160,
                heavy ? 0.66 : 0.24,
                heavy,
                '#34d399',
                heavy
              );
            }
          }
          if (heavy) {
            this.state.screenShake = Math.max(this.state.screenShake, 20);
            this.spawnHitBurst(f.x + f.facing * 95, f.y - 42, '#34d399', 26, true);
          }
        }
      }
    } else if (f.character === 'yuta') {
      // Yuta: RIKA PURE LOVE BEAM — massive magenta-white laser blast across the arena!
      f.vx *= Math.pow(0.04, dt);
      f.vy = Math.min(f.vy, 0) * Math.pow(0.1, dt);
      if (t < 0.46 && this.state.tick % 2 === 0) {
        this.spawnHitBurst(f.x + f.facing * 30, f.y - 52, '#e879f9', 3, false);
      }
      if (crossed(0.48)) {
        this.emitSound('love_beam', 1.5);
        this.state.screenShake = Math.max(this.state.screenShake, 24);
        this.projectilesPush({
          id: this.nextId++,
          ownerId: f.id,
          character: 'yuta',
          kind: 'love_beam',
          x: f.x + f.facing * 75,
          y: f.y - 52,
          vx: f.facing * 1080,
          vy: 0,
          radius: 76,
          life: 1.05,
          maxLife: 1.05,
          angle: f.facing > 0 ? 0 : Math.PI,
          hitCounts: {},
          hitCooldowns: {},
        });
        this.addSlash({
          x: f.x + f.facing * 60,
          y: f.y - 52,
          angle: f.facing > 0 ? 0 : Math.PI,
          radius: 155,
          arc: Math.PI * 1.4,
          width: 30,
          life: 0.34,
          maxLife: 0.34,
          style: 'yuta_love',
          cross: true,
        });
        this.spawnHitBurst(f.x + f.facing * 65, f.y - 52, '#e879f9', 30, true);
      }
    } else {
      const spec = getNewFighterSpec(f.character);
      f.vx *= Math.pow(0.05, dt);
      f.vy = Math.min(f.vy, 0) * Math.pow(0.1, dt);
      if (!spec) return;
      if (spec.finalKind === 'jackpot') {
        if (crossed(0.35)) {
          f.percent = Math.max(0, f.percent - 40);
          f.jackpotTimer = 8.0;
          this.addFloatingText(f.x, f.y - 115, '777 JACKPOT!! -40%', '#10b981', 1.4);
          this.spawnHitBurst(f.x, f.y - 42, '#10b981', 26, true);
          this.spawnHitBurst(f.x, f.y - 42, '#facc15', 18, true);
          this.emitSound('jackpot', 1.5);
          this.state.screenShake = Math.max(this.state.screenShake, 18);
          for (const h of this.getHostiles(f)) {
            if (Math.hypot(h.x - f.x, h.y - 38 - (f.y - 42)) < 270) {
              const dir = h.x >= f.x ? 1 : -1;
              this.applyHit(f, h, spec.finalDmg, dir * 920, -490, 0.56, true, '#10b981', true);
            }
          }
        }
      } else if (spec.finalKind === 'beam') {
        if (t < 0.44 && this.state.tick % 2 === 0) {
          this.spawnHitBurst(f.x + f.facing * 32, f.y - 48, spec.accent, 3, false);
        }
        if (crossed(0.48)) {
          this.emitSound(spec.finalSound, 1.5);
          this.state.screenShake = Math.max(this.state.screenShake, 22);
          this.projectilesPush({
            id: this.nextId++,
            ownerId: f.id,
            character: f.character,
            kind: spec.projKind,
            x: f.x + f.facing * 72,
            y: f.y - 48,
            vx: f.facing * 1120,
            vy: 0,
            radius: Math.max(58, spec.projRadius * 2.2),
            life: 1.15,
            maxLife: 1.15,
            angle: f.facing > 0 ? 0 : Math.PI,
            hitCounts: {},
            hitCooldowns: {},
          });
          this.addSlash({
            x: f.x + f.facing * 60,
            y: f.y - 48,
            angle: f.facing > 0 ? 0 : Math.PI,
            radius: 150,
            arc: Math.PI * 1.4,
            width: 30,
            life: 0.34,
            maxLife: 0.34,
            style: spec.slashStyle,
            cross: true,
          });
          this.spawnHitBurst(f.x + f.facing * 64, f.y - 48, spec.accent, 28, true);
        }
      } else {
        // Barrage Final Smash (burst hits + huge finisher)
        const marks = [0.28, 0.48, 0.68, 0.94];
        for (let i = 0; i < marks.length; i++) {
          if (crossed(marks[i])) {
            const heavy = i === marks.length - 1;
            const tx = opp && opp.respawnTimer <= 0 ? opp.x : f.x + f.facing * 120;
            const ty = opp && opp.respawnTimer <= 0 ? opp.y - 38 : f.y - 42;
            if (Math.hypot(tx - f.x, ty - f.y) < 420) {
              f.x = clamp(tx - f.facing * 52, -750, 750);
            }
            this.addSlash({
              x: f.x + f.facing * 58,
              y: f.y - 42,
              angle: (i - 1.5) * 0.5 + (f.facing > 0 ? 0 : Math.PI),
              radius: heavy ? 175 : 105,
              arc: heavy ? 2.9 : 2.1,
              width: heavy ? 34 : 22,
              life: heavy ? 0.34 : 0.2,
              maxLife: heavy ? 0.34 : 0.2,
              style: spec.slashStyle,
              cross: heavy,
            });
            this.emitSound(heavy ? spec.finalSound : 'hit_heavy', heavy ? 1.45 : 1.15);
            for (const h of this.getHostiles(f)) {
              if (Math.hypot(h.x - (f.x + f.facing * 58), h.y - 38 - (f.y - 42)) < (heavy ? 240 : 155)) {
                this.applyHit(
                  f,
                  h,
                  heavy ? Math.round(spec.finalDmg * 0.62) : 6,
                  heavy ? f.facing * 1080 : f.facing * 260,
                  heavy ? -540 : -150,
                  heavy ? 0.65 : 0.26,
                  heavy,
                  spec.accent,
                  heavy
                );
              }
            }
            if (heavy) {
              this.state.screenShake = Math.max(this.state.screenShake, 22);
              this.spawnHitBurst(f.x + f.facing * 72, f.y - 42, spec.accent, 28, true);
            }
          }
        }
      }
    }

    if (prevT < f.moveDuration && t >= f.moveDuration) {
      f.activeMove = null;
      f.pose = 'idle';
    }
  }

  private updateFighter(f: FighterState, opp: FighterState, input: InputState, stage: StageDef, dt: number): void {
    const stats = CHAR_STATS[f.character];
    const syncPrev = (): void => {
      f.prevLeft = input.left;
      f.prevRight = input.right;
      f.prevUp = input.up;
      f.prevDown = input.down;
      f.prevJump = input.jump;
      f.prevLight = input.light;
      f.prevSpecial = input.special;
      f.prevDodge = input.dodge;
      f.prevGrabLeft = input.grabLeft;
      f.prevGrabRight = input.grabRight;
      f.prevFinalSmash = input.finalSmash;
      f.prevDomain = input.domain;
    };

    // Timers
    f.animTime += dt;
    f.invulnTimer = Math.max(0, f.invulnTimer - dt);
    f.hitFlashTimer = Math.max(0, f.hitFlashTimer - dt);
    f.shockTimer = Math.max(0, f.shockTimer - dt);
    f.nailMarkTimer = Math.max(0, f.nailMarkTimer - dt);
    f.blueEscapeImmunity = Math.max(0, f.blueEscapeImmunity - dt);
    f.blueCooldown = Math.max(0, f.blueCooldown - dt);
    f.purpleCooldown = Math.max(0, f.purpleCooldown - dt);
    f.rushCooldown = Math.max(0, f.rushCooldown - dt);
    f.specialCooldown = Math.max(0, f.specialCooldown - dt);
    f.rabbitCooldown = Math.max(0, f.rabbitCooldown - dt);
    f.dodgeCooldown = Math.max(0, f.dodgeCooldown - dt);
    f.grabCooldown = Math.max(0, f.grabCooldown - dt);
    f.grabWhiffTimer = Math.max(0, f.grabWhiffTimer - dt);
    f.pummelCooldown = Math.max(0, f.pummelCooldown - dt);
    f.dropThroughTimer = Math.max(0, f.dropThroughTimer - dt);
    f.hudShakeTimer = Math.max(0, f.hudShakeTimer - dt);
    f.jabResetTimer = Math.max(0, f.jabResetTimer - dt);
    if (f.jabResetTimer <= 0) f.jabComboStep = 0;

    // Yuji & Todo Black Flash chance decays if you don't keep landing Black Flashes
    if ((f.character === 'yuji' || f.character === 'todo') && (f.blackFlashStreak ?? 0) > 0) {
      f.blackFlashDecayTimer = Math.max(0, (f.blackFlashDecayTimer ?? 0) - dt);
      if (f.blackFlashDecayTimer <= 0) {
        const nextStreak = Math.max(0, (f.blackFlashStreak ?? 0) - 1);
        f.blackFlashStreak = nextStreak;
        f.blackFlashChance = Math.max(0.22, 0.22 + nextStreak * 0.14);
        f.blackFlashDecayTimer = nextStreak > 0 ? 3.5 : 0;
      }
    }

    // Hakari Jackpot golden healing surge!
    if ((f.jackpotTimer ?? 0) > 0) {
      f.jackpotTimer = Math.max(0, (f.jackpotTimer ?? 0) - dt);
      f.percent = Math.max(0, f.percent - dt * 5.0);
      if (this.state.tick % 4 === 0) {
        this.addParticle({
          x: f.x + (Math.random() - 0.5) * 44,
          y: f.y - 40 + (Math.random() - 0.5) * 58,
          vx: (Math.random() - 0.5) * 40,
          vy: -80 - Math.random() * 60,
          size: 5 + Math.random() * 3,
          color: Math.random() > 0.45 ? '#10b981' : '#facc15',
          alpha: 0.9,
          life: 0.3,
          maxLife: 0.3,
          gravity: 0,
          kind: 'spark',
        });
      }
    }

    // Electric crackle sparks while shocked by Nue / Infinite Void
    if (f.shockTimer > 0 && this.state.tick % 3 === 0) {
      this.addParticle({
        x: f.x + (Math.random() - 0.5) * 42,
        y: f.y - 38 + (Math.random() - 0.5) * 54,
        vx: (Math.random() - 0.5) * 140,
        vy: (Math.random() - 0.5) * 140,
        size: 5 + Math.random() * 4,
        color: Math.random() > 0.4 ? '#facc15' : '#fef08a',
        alpha: 0.95,
        life: 0.16,
        maxLife: 0.16,
        gravity: 0,
        kind: 'spark',
      });
    }

    // Default shielding false each frame unless actively held below
    const wasShielding = f.shielding;
    f.shielding = false;

    // Delayed Divergent Fist echo detonation!
    if (f.delayedHitTimer > 0) {
      f.delayedHitTimer -= dt;
      if (f.delayedHitTimer <= 0 && f.delayedHitBy !== null && f.respawnTimer <= 0 && f.invulnTimer <= 0) {
        const attacker = this.findFighterById(f.delayedHitBy);
        f.delayedHitBy = null;
        if (attacker) {
          this.applyHit(attacker, f, 5, attacker.facing * 260, -470, 0.34, true, '#22d3ee');
          this.addFloatingText(f.x, f.y - 102, 'ECHO +5%', '#22d3ee', 1.15);
          this.emitSound('divergent_pop', 1.25);
        }
      }
    }

    // Squash & stretch recovery
    f.squashX += (1 - f.squashX) * Math.min(1, dt * 16);
    f.squashY += (1 - f.squashY) * Math.min(1, dt * 16);

    const silenced = this.isSilencedByDomain(f);
    if (silenced && f.activeMove) {
      f.activeMove = null;
    }

    const jumpPressed = input.jump && !f.prevJump;
    const lightPressed = !silenced && input.light && !f.prevLight;
    const specialPressed = !silenced && input.special && !f.prevSpecial;
    const dodgePressed = !silenced && input.dodge && !f.prevDodge;
    const grabLeftPressed = !silenced && input.grabLeft && !f.prevGrabLeft;
    const grabRightPressed = !silenced && input.grabRight && !f.prevGrabRight;
    const finalSmashPressed = !silenced && input.finalSmash && !f.prevFinalSmash;
    const domainPressed = !silenced && input.domain && !f.prevDomain;

    // Respawn floating platform
    if (f.respawnTimer > 0) {
      this.releaseGrabPair(f);
      f.respawnTimer -= dt;
      f.pose = 'respawn';
      f.invulnTimer = Math.max(f.invulnTimer, 0.9);
      const anyAction =
        input.left || input.right || input.down || jumpPressed || lightPressed || specialPressed;
      if (f.respawnTimer <= 0 || (anyAction && f.respawnTimer < 1.5)) {
        f.respawnTimer = 0;
        f.invulnTimer = 1.6;
        f.jumpsLeft = f.maxJumps;
      }
      syncPrev();
      return;
    }

    // Shield break dizzy stun
    if (f.shieldBreakTimer > 0) {
      this.releaseGrabPair(f);
      f.shieldBreakTimer = Math.max(0, f.shieldBreakTimer - dt);
      f.activeMove = null;
      f.vx *= Math.pow(0.18, dt);
      f.pose = 'shield_break';
      this.integratePhysics(f, stage, stats, dt, false, false);
      if (f.shieldBreakTimer <= 0) {
        f.shieldHp = 65;
      }
      syncPrev();
      return;
    }

    // Dagon Up Special Water Bubble Trap (traps enemy floating for 1s, then POPS!)
    if ((f.bubbleTrappedTimer ?? 0) > 0) {
      this.releaseGrabPair(f);
      f.bubbleTrappedTimer = Math.max(0, (f.bubbleTrappedTimer ?? 0) - dt);
      f.activeMove = null;
      f.rush = null;
      f.vx *= Math.pow(0.06, dt);
      f.vy = Math.sin(this.state.tick * 0.25 + f.id) * 24 - 16;
      f.y += f.vy * dt;
      f.grounded = false;
      f.pose = 'hitstun';
      if (this.state.tick % 4 === 0) {
        this.addParticle({
          x: f.x + (Math.random() - 0.5) * 34,
          y: f.y - 38 + (Math.random() - 0.5) * 34,
          vx: (Math.random() - 0.5) * 30,
          vy: -55 - Math.random() * 45,
          size: 5 + Math.random() * 4,
          color: '#bae6fd',
          alpha: 0.85,
          life: 0.28,
          maxLife: 0.28,
          gravity: -40,
          kind: 'ring',
          stretch: 12,
        });
      }
      if (f.bubbleTrappedTimer <= 0) {
        const bubbleOwner = this.findFighterById(f.bubbleTrappedBy ?? null);
        f.bubbleTrappedBy = null;
        this.spawnHitBurst(f.x, f.y - 38, '#38bdf8', 22, true);
        this.addParticle({
          x: f.x,
          y: f.y - 38,
          vx: 0,
          vy: 0,
          size: 46,
          color: '#bae6fd',
          alpha: 0.95,
          life: 0.26,
          maxLife: 0.26,
          gravity: 0,
          kind: 'ring',
          stretch: 128,
        });
        this.emitSound('wave_crash', 1.25);
        this.addFloatingText(f.x, f.y - 102, 'POP!', '#7dd3fc', 1.15);
        if (bubbleOwner) {
          const dir = f.x >= bubbleOwner.x ? 1 : -1;
          this.applyHit(bubbleOwner, f, 10, dir * 320, -640, 0.36, true, '#38bdf8', true);
        } else {
          f.vy = -520;
        }
      }
      syncPrev();
      return;
    }

    // Currently being held in opponent's grab
    if (f.grabbedById !== null) {
      const grabber = this.findFighterById(f.grabbedById);
      if (!grabber || grabber.respawnTimer > 0 || grabber.hitstunTimer > 0 || grabber.grabbingTargetId !== f.id) {
        f.grabbedById = null;
      } else {
        f.x = grabber.x + grabber.facing * 44;
        f.y = grabber.y;
        f.vx = 0;
        f.vy = 0;
        f.facing = (grabber.facing * -1) as 1 | -1;
        f.activeMove = null;
        f.pose = 'grabbed';
        syncPrev();
        return;
      }
    }

    // Currently holding opponent in a grab
    if (f.grabbingTargetId !== null) {
      const held = this.findFighterById(f.grabbingTargetId);
      if (!held || held.respawnTimer > 0 || held.grabbedById !== f.id) {
        f.grabbingTargetId = null;
        f.grabHoldTimer = 0;
      } else {
        f.grabHoldTimer += dt;
        f.vx = 0;
        f.vy = 0;
        f.pose = 'grab';

        // Pummel with Light attack (J)
        if (lightPressed && f.pummelCooldown <= 0) {
          f.pummelCooldown = 0.28;
          held.percent = Math.min(999, held.percent + 3);
          f.damageDealt += 3;
          this.addFinalMeter(f, 4);
          this.addFinalMeter(held, 2);
          held.hitFlashTimer = 0.11;
          held.hudShakeTimer = 0.12;
          held.squashX = 0.82;
          held.squashY = 1.18;
          this.spawnHitBurst(held.x, held.y - 42, '#fde047', 6, false);
          this.addFloatingText(held.x, held.y - 90, '+3%', '#f8fafc', 0.9);
          this.emitSound('grab_pummel', 1.05);
        }

        // Directional Throw ONLY on a fresh key press (waits if a movement key was already held during grab!)
        const upFresh = input.up && !f.prevUp;
        const downFresh = input.down && !f.prevDown;
        const leftFresh = input.left && !f.prevLeft;
        const rightFresh = input.right && !f.prevRight;
        if (upFresh) {
          this.executeThrow(f, held, 'up');
        } else if (downFresh) {
          this.executeThrow(f, held, 'down');
        } else if (leftFresh) {
          this.executeThrow(f, held, 'left');
        } else if (rightFresh) {
          this.executeThrow(f, held, 'right');
        } else if (f.grabHoldTimer >= 2.0) {
          this.executeThrow(f, held, f.facing > 0 ? 'right' : 'left');
        }

        syncPrev();
        return;
      }
    }

    // Active Rush cinematic sequence (Sukuna Forward Special)
    if (f.rush) {
      this.updateRush(f, opp, stage, dt);
      syncPrev();
      return;
    }

    // If this fighter is currently locked as the target of opponent's Rush chase/launch:
    const heldByRush =
      opp.rush && opp.rush.targetId === f.id && (opp.rush.phase === 'launch' || opp.rush.phase === 'chase');

    // Hitstun handling
    if (f.hitstunTimer > 0) {
      f.hitstunTimer = Math.max(0, f.hitstunTimer - dt);
      f.activeMove = null;
      f.nueRideActive = false;
      f.pose = f.shockTimer > 0 ? 'shocked' : Math.hypot(f.vx, f.vy) > 480 ? 'tumble' : 'hitstun';

      // Directional Influence (DI) while launched — also lets players escape combos & pits!
      if (!heldByRush) {
        const diAccel = 360;
        if (input.left) f.vx -= diAccel * dt;
        if (input.right) f.vx += diAccel * dt;
      }

      // Emit billowing Smash knockback smoke trail at high launch velocity
      const spd = Math.hypot(f.vx, f.vy);
      if (spd > 520 && this.state.tick % 2 === 0) {
        this.addParticle({
          x: f.x + (Math.random() - 0.5) * 14,
          y: f.y - 38 + (Math.random() - 0.5) * 14,
          vx: -f.vx * 0.08 + (Math.random() - 0.5) * 30,
          vy: -f.vy * 0.08 + (Math.random() - 0.5) * 30,
          size: 11 + Math.random() * 9,
          color: f.percent >= 100 ? '#fca5a5' : '#e2e8f0',
          alpha: 0.65,
          life: 0.36,
          maxLife: 0.36,
          gravity: -25,
          kind: 'smoke',
        });
      }

      this.integratePhysics(f, stage, stats, dt, input.down, false);
      syncPrev();
      return;
    }

    // Grab whiff recovery
    if (f.grabWhiffTimer > 0) {
      f.vx *= Math.pow(0.08, dt);
      f.pose = 'grab';
      this.integratePhysics(f, stage, stats, dt, false, false);
      syncPrev();
      return;
    }

    // Dodge / Roll / Air-Dodge (breaks Lapse Blue & Rabbit Escape cleanly!)
    if (f.dodgeTimer > 0) {
      f.dodgeTimer = Math.max(0, f.dodgeTimer - dt);
      f.invulnTimer = Math.max(f.invulnTimer, 0.05);
      f.pose = 'dodge';
      if (this.state.tick % 2 === 0) {
        this.spawnAfterimage(
          f,
          f.character === 'gojo'
            ? '#38bdf8'
            : f.character === 'megumi'
            ? '#2dd4bf'
            : f.character === 'nobara'
            ? '#f472b6'
            : f.character === 'todo'
            ? '#22d3ee'
            : f.character === 'nanami'
            ? '#facc15'
            : f.character === 'maki'
            ? '#34d399'
            : f.character === 'yuta'
            ? '#e879f9'
            : '#ef4444'
        );
      }
      f.vx *= Math.pow(0.2, dt);
      f.vy *= Math.pow(0.2, dt);
      this.integratePhysics(f, stage, stats, dt, false, true);
      syncPrev();
      return;
    }

    // Trigger Evade (Shift) — 20-second cooldown!
    if (dodgePressed && f.dodgeCooldown <= 0 && !f.activeMove) {
      f.dodgeTimer = 0.28;
      f.dodgeCooldown = 20.0;
      f.invulnTimer = 0.34;
      // Grant immediate Lapse: Blue escape immunity!
      f.blueEscapeImmunity = 1.1;
      f.bluePullCount = 0;
      const dirX = (input.right ? 1 : 0) - (input.left ? 1 : 0);
      const dirY = (input.down ? 1 : 0) - (input.up ? 1 : 0);
      if (dirX !== 0 || dirY !== 0) {
        const len = Math.hypot(dirX, dirY);
        f.vx = (dirX / len) * 720;
        f.vy = (dirY / len) * (f.grounded ? 0 : 500);
      } else {
        f.vx = f.facing * (f.grounded ? 640 : 0);
        f.vy = f.grounded ? 0 : -140;
      }
      this.emitSound('dodge', 1.2);
      this.addFloatingText(f.x, f.y - 98, 'EVADE', '#38bdf8', 1.1);
      this.spawnHitBurst(f.x, f.y - 38, '#38bdf8', 10, false);
      this.spawnDust(f.x, f.y, 4, -f.facing);
      syncPrev();
      return;
    }

    // Active attack move
    if (f.activeMove) {
      this.updateActiveMove(f, opp, stage, dt);
      this.integratePhysics(f, stage, stats, dt, input.down, f.activeMove === 'uspecial');
      syncPrev();
      return;
    }

    // Trigger Domain Expansion (T) when fighter HAS a Domain and Domain meter is FULL (humans AND CPUs!)
    if (domainPressed && f.hasDomain && f.domainMeter >= 100 && !f.activeMove) {
      this.tryCastDomain(f);
      syncPrev();
      return;
    }

    // Trigger Final Smash (G) when meter bar is FULL (100%) — humans AND CPUs!
    if (finalSmashPressed && f.finalMeter >= 100 && !f.activeMove) {
      this.startFinalSmash(f);
      syncPrev();
      return;
    }

    // Trigger Grab (Q or E) — grabs strictly in the direction you are facing! BEATS SHIELD!
    if ((grabLeftPressed || grabRightPressed) && f.grabCooldown <= 0) {
      f.vx = f.facing * 260;
      const grabX = f.x + f.facing * 48;
      const grabY = f.y - 40;
      const targetCanBeGrabbed =
        opp &&
        opp.respawnTimer <= 0 &&
        opp.invulnTimer <= 0 &&
        opp.grabbedById === null &&
        opp.grabbingTargetId === null &&
        !opp.rush;
      const hitDistX = targetCanBeGrabbed ? Math.abs(opp.x - grabX) : Infinity;
      const hitDistY = targetCanBeGrabbed ? Math.abs(opp.y - 40 - grabY) : Infinity;

      if (targetCanBeGrabbed && hitDistX <= 58 && hitDistY <= 52) {
        f.grabbingTargetId = opp.id;
        f.grabHoldTimer = 0;
        f.pummelCooldown = 0.2;
        f.vx = 0;
        opp.grabbedById = f.id;
        opp.shielding = false;
        opp.activeMove = null;
        opp.hitstunTimer = 0;
        opp.rush = null;
        opp.x = f.x + f.facing * 44;
        opp.y = f.y;
        opp.vx = 0;
        opp.vy = 0;
        opp.pose = 'grabbed';
        f.pose = 'grab';
        this.spawnHitBurst(opp.x, opp.y - 42, '#fde047', 8, false);
        this.addFloatingText(opp.x, opp.y - 98, 'GRABBED', '#fde047', 1.0);
        this.emitSound('grab_catch', 1.15);
      } else {
        f.grabWhiffTimer = 0.26;
        f.grabCooldown = 0.5;
        f.pose = 'grab';
        this.emitSound('dodge', 0.8);
      }
      syncPrev();
      return;
    }

    // Hold R to Block (Smash Bros-style shrinking shield bubble!)
    if (!silenced && input.block && f.grounded && f.shieldHp > 0) {
      f.shielding = true;
      f.pose = 'block';
      f.vx *= Math.pow(0.06, dt);
      f.shieldHp = Math.max(0, f.shieldHp - 22 * dt);
      if (f.shieldHp <= 0) {
        this.triggerShieldBreak(f);
      }
      this.integratePhysics(f, stage, stats, dt, false, false);
      syncPrev();
      return;
    } else if (!wasShielding) {
      f.shieldHp = Math.min(f.shieldMaxHp, f.shieldHp + 28 * dt);
    }

    // Trigger Light Attack (Button 1)
    if (lightPressed) {
      this.startLightAttack(f, input);
      syncPrev();
      return;
    }

    // Trigger Special Attack (Button 2)
    if (specialPressed) {
      this.startSpecialAttack(f, input);
      syncPrev();
      return;
    }

    // Horizontal movement
    const moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    if (moveDir !== 0) {
      const prevFacing = f.facing;
      f.facing = moveDir > 0 ? 1 : -1;
      const accel = f.grounded ? stats.accel : stats.airAccel;
      const maxSpd = f.grounded ? stats.runSpeed : stats.airMaxSpeed;
      f.vx += moveDir * accel * dt;
      if (Math.abs(f.vx) > maxSpd) {
        f.vx += (moveDir * maxSpd - f.vx) * Math.min(1, dt * 12);
      }
      if (f.grounded && prevFacing !== f.facing && Math.abs(f.vx) > 120) {
        this.spawnDust(f.x, f.y, 4, -f.facing);
      }
    } else {
      const friction = f.grounded ? 2900 : 620;
      if (Math.abs(f.vx) <= friction * dt) f.vx = 0;
      else f.vx -= Math.sign(f.vx) * friction * dt;
    }

    // Drop through pass-through platform (including Hanami temporary root bridges/branches!)
    if (f.grounded && input.down && f.dropThroughTimer <= 0) {
      const allPlats = [...stage.platforms, ...this.state.tempPlatforms];
      for (const p of allPlats) {
        if (p.passthrough && Math.abs(f.y - p.y) < 6 && f.x >= p.x - 10 && f.x <= p.x + p.w + 10) {
          f.dropThroughTimer = 0.25;
          f.grounded = false;
          f.y += 8;
          f.vy = 160;
          break;
        }
      }
    }

    // Jump / Double jump with coyote time
    if (jumpPressed) {
      if (f.grounded || f.coyoteTimer > 0) {
        f.vy = stats.jumpVel;
        f.grounded = false;
        f.coyoteTimer = 0;
        f.jumpsLeft = f.maxJumps - 1;
        f.fastFalling = false;
        f.squashX = 0.78;
        f.squashY = 1.24;
        this.spawnDust(f.x, f.y, 5, 0);
        this.emitSound('jump', 1);
      } else if (f.jumpsLeft > 0) {
        f.vy = stats.doubleJumpVel;
        f.jumpsLeft--;
        f.fastFalling = false;
        f.squashX = 0.8;
        f.squashY = 1.2;
        this.addParticle({
          x: f.x,
          y: f.y - 6,
          vx: 0,
          vy: 0,
          size: 10,
          color: f.character === 'gojo' ? '#7dd3fc' : '#f8fafc',
          alpha: 0.8,
          life: 0.22,
          maxLife: 0.22,
          gravity: 0,
          kind: 'ring',
          stretch: 48,
        });
        this.emitSound('jump', 1.25);
      }
    }

    // Fast fall at apex
    if (!f.grounded && input.down && f.vy > -60) {
      f.fastFalling = true;
    }

    this.integratePhysics(f, stage, stats, dt, input.down, false);

    // Pose
    if (f.grounded) {
      f.pose = Math.abs(f.vx) > 35 ? 'run' : 'idle';
    } else {
      f.pose = f.vy < 0 ? 'jump' : 'fall';
    }

    syncPrev();
  }

  private integratePhysics(
    f: FighterState,
    stage: StageDef,
    stats: CharStats,
    dt: number,
    holdingDown: boolean,
    skipGravity: boolean
  ): void {
    const prevY = f.y;

    if (!skipGravity) {
      const grav = GRAVITY * stats.fallSpeed * (f.fastFalling || holdingDown ? FAST_FALL_MULT : 1);
      f.vy += grav * dt;
      const cap = f.fastFalling ? MAX_FAST_FALL_SPEED : MAX_FALL_SPEED;
      if (f.vy > cap) f.vy = cap;
    }

    f.x += f.vx * dt;
    f.y += f.vy * dt;

    // Platform collision (one-way landing on top + solid wall nudging for side lips)
    const wasGrounded = f.grounded;
    f.grounded = false;

    const allPlats = [...stage.platforms, ...this.state.tempPlatforms];
    for (const p of allPlats) {
      if (p.passthrough && f.dropThroughTimer > 0) continue;

      const withinX = f.x + 15 >= p.x && f.x - 15 <= p.x + p.w;
      if (withinX && f.vy >= 0 && prevY <= p.y + 14 && f.y >= p.y) {
        f.y = p.y;
        if (!wasGrounded && f.vy > 360) {
          f.squashX = 1.24;
          f.squashY = 0.78;
          this.spawnDust(f.x, p.y, 4, 0);
          this.emitSound('land', Math.min(1.2, f.vy / 720));
        }
        // Bounce slightly if spiked into solid ground with massive downward hitstun!
        if (!p.passthrough && f.hitstunTimer > 0 && f.vy > 680) {
          f.vy = -f.vy * 0.56;
          f.grounded = false;
          f.squashX = 1.38;
          f.squashY = 0.65;
          this.state.screenShake = Math.max(this.state.screenShake, 12);
          this.spawnHitBurst(f.x, p.y, '#e2e8f0', 12, true);
          this.emitSound('hit_heavy', 1.15);
        } else {
          f.vy = 0;
          f.grounded = true;
          f.groundY = p.y;
          f.jumpsLeft = f.maxJumps;
          f.upSpecialAvailable = true;
          f.fastFalling = false;
          f.coyoteTimer = 0.1;
          f.recovering = false;
        }
        break;
      }

      // Gentle side collision on thick solid platforms so fighters don't phase into walls below the surface
      if (!p.passthrough && f.y > p.y + 18 && f.y - f.h < p.y + p.h) {
        if (f.x + 18 > p.x && f.x < p.x + 18 && f.vx > 0) {
          f.x = p.x - 18;
          f.vx = 0;
        } else if (f.x - 18 < p.x + p.w && f.x > p.x + p.w - 18 && f.vx < 0) {
          f.x = p.x + p.w + 18;
          f.vx = 0;
        }
      }
    }

    if (wasGrounded && !f.grounded) {
      f.coyoteTimer = 0.1;
    } else if (!f.grounded) {
      f.coyoteTimer = Math.max(0, f.coyoteTimer - dt);
    }
  }

  private startLightAttack(f: FighterState, input: InputState): void {
    const dirX = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    if (dirX !== 0) f.facing = dirX > 0 ? 1 : -1;

    let move: MoveId = 'nlight';
    if (input.up) move = 'ulight';
    else if (input.down) move = 'dlight';
    else if (dirX !== 0) move = 'slight';

    f.activeMove = move;
    f.moveTimer = 0;
    f.moveHitTargets = [];
    f.pose = 'attack';
    f.animTime = 0;

    if (move === 'nlight') {
      f.moveDuration = 0.24;
      f.jabComboStep = (f.jabComboStep % 3) + 1;
      f.jabResetTimer = 0.55;
      f.vx = f.facing * (f.grounded ? 140 : f.vx * 0.6);
      this.emitSound('slash', 0.85);
    } else if (move === 'slight') {
      f.moveDuration = 0.34;
      f.vx = f.facing * 260;
      this.emitSound('slash', 1.1);
    } else if (move === 'ulight') {
      f.moveDuration = 0.3;
      this.emitSound('slash', 1.0);
    } else {
      f.moveDuration = 0.29;
      f.vx = f.facing * 120;
      this.emitSound('slash', 0.95);
    }
  }

  private isTooCloseToVoid(f: FighterState, stage: StageDef): boolean {
    const { minX, maxX } = getStageOuterBounds(stage);
    const b = stage.blastBounds;
    // Block when close to the horizontal or bottom void blast zones
    if (f.y > b.bottom - 340) return true;
    if (f.x < b.left + 260 || f.x > b.right - 260) return true;
    const under = isOverWalkableGround(f.x, f.y, stage, this.state.tempPlatforms, -10);
    if (!f.grounded && !under) {
      // Outside the outer ledges or falling/low over an open void gap
      if (f.x < minX - 18 || f.x > maxX + 18) return true;
      if (f.vy > 80 || f.y > 70) return true;
    }
    return false;
  }

  private startSpecialAttack(f: FighterState, input: InputState): void {
    const dirX = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    if (dirX !== 0) f.facing = dirX > 0 ? 1 : -1;

    let move: MoveId = 'nspecial';
    if (input.up) move = 'uspecial';
    else if (input.down) move = 'dspecial';
    else if (dirX !== 0) move = 'sspecial';

    // STRICT RULE: Up Special can only be used ONCE until landing on the ground again!
    if (move === 'uspecial' && !f.upSpecialAvailable) {
      this.emitSound('upspecial_spent', 0.9);
      return;
    }

    // Cooldown checks
    if (f.character === 'gojo') {
      if (move === 'nspecial' && f.blueCooldown > 0) return;
      if (move === 'dspecial' && f.purpleCooldown > 0) return;
    } else if (f.character === 'sukuna') {
      if (move === 'sspecial' && f.rushCooldown > 0) return;
    } else if (f.character === 'megumi') {
      if (move === 'sspecial' && f.specialCooldown > 0) return;
      if (move === 'dspecial' && f.rabbitCooldown > 0) return;
    } else if (f.character === 'nobara') {
      if (move === 'nspecial' && f.specialCooldown > 0) return;
      if (move === 'sspecial' && f.specialCooldown > 0) return;
      if (move === 'dspecial' && f.rushCooldown > 0) return;
    } else if (
      f.character === 'mahito' ||
      f.character === 'jogo' ||
      f.character === 'hanami' ||
      f.character === 'dagon' ||
      f.character === 'todo' ||
      f.character === 'nanami' ||
      f.character === 'maki' ||
      f.character === 'yuta'
    ) {
      if (move === 'nspecial' && f.specialCooldown > 0) return;
      if (move === 'sspecial' && f.specialCooldown > 0) return;
      if (move === 'dspecial' && f.rushCooldown > 0) return;
    } else {
      if (move === 'sspecial' && f.specialCooldown > 0) return;
      if (move === 'dspecial' && f.rushCooldown > 0) return;
    }

    // Todo Boogie Woogie void safety: cannot activate when about to fall in / close to the void
    if (f.character === 'todo' && move === 'nspecial' && this.isTooCloseToVoid(f, STAGES[this.state.stageId])) {
      this.emitSound('upspecial_spent', 0.9);
      this.addFloatingText(f.x, f.y - 96, 'TOO CLOSE TO VOID!', '#94a3b8', 0.95);
      return;
    }

    // Mark Up Special spent immediately upon use
    if (move === 'uspecial') {
      f.upSpecialAvailable = false;
    }

    // Sukuna Forward Special: RUSH!
    if (f.character === 'sukuna' && move === 'sspecial') {
      f.activeMove = 'sspecial';
      f.moveTimer = 0;
      f.moveDuration = 2.0;
      f.moveHitTargets = [];
      f.rushCooldown = 0.65;
      f.rush = {
        phase: 'dash',
        timer: 0,
        targetId: null,
        targetPeakY: 0,
      };
      f.pose = 'rush_dash';
      f.vx = f.facing * 940;
      f.vy = 0;
      this.emitSound('dash', 1.3);
      this.spawnDust(f.x, f.y, 7, -f.facing);
      return;
    }

    f.activeMove = move;
    f.moveTimer = 0;
    f.moveHitTargets = [];
    f.pose = 'attack';
    f.animTime = 0;

    if (f.character === 'gojo') {
      if (move === 'nspecial') {
        f.moveDuration = 0.34;
        f.blueCooldown = 1.45;
        this.emitSound('blue_cast', 1.1);
      } else if (move === 'sspecial') {
        f.moveDuration = 0.42;
        f.vx = -f.facing * 90;
        this.emitSound('red_blast', 0.9);
      } else if (move === 'uspecial') {
        f.moveDuration = 0.34;
        f.vy = -880;
        f.vx = f.facing * 260;
        f.grounded = false;
        f.jumpsLeft = Math.max(0, f.jumpsLeft - 1);
        this.emitSound('dash', 1.3);
        this.spawnHitBurst(f.x, f.y - 30, '#38bdf8', 10, false);
      } else if (move === 'dspecial') {
        f.moveDuration = 0.62;
        f.purpleCooldown = 2.2;
        f.vx = 0;
        this.emitSound('blue_cast', 1.4);
      }
    } else if (f.character === 'sukuna') {
      // Sukuna specials
      if (move === 'nspecial') {
        f.moveDuration = 0.32;
        this.emitSound('slash', 1.35);
      } else if (move === 'uspecial') {
        f.moveDuration = 0.56;
        f.dragHitTimers = {};
        f.vy = -880;
        f.vx = f.facing * 260;
        f.grounded = false;
        f.jumpsLeft = Math.max(0, f.jumpsLeft - 1);
        this.emitSound('slash', 1.3);
      } else if (move === 'dspecial') {
        f.moveDuration = 0.46;
        f.vx = 0;
        this.emitSound('slash', 1.4);
      }
    } else if (f.character === 'yuji') {
      if (move === 'nspecial') {
        // Divergent Fist
        f.moveDuration = 0.36;
        f.vx = f.facing * 320;
        this.emitSound('dash', 1.0);
      } else if (move === 'sspecial') {
        // DIVERGENT FIST (Forward Special) — random chance to evolve into BLACK FLASH! Chance grows as you land Black Flashes!
        f.moveDuration = 0.48;
        f.specialCooldown = 0.72;
        f.vx = f.facing * 260;
        this.emitSound('dash', 1.15);
      } else if (move === 'uspecial') {
        // Spring Leap
        f.moveDuration = 0.38;
        f.vy = -900;
        f.vx = f.facing * 270;
        f.grounded = false;
        f.jumpsLeft = Math.max(0, f.jumpsLeft - 1);
        this.emitSound('dash', 1.3);
        this.spawnHitBurst(f.x, f.y - 24, '#f87171', 10, false);
      } else if (move === 'dspecial') {
        // Cursed Rock Throw — grab a CE-infused boulder and hurl it forward!
        f.moveDuration = 0.44;
        f.rushCooldown = 0.7;
        f.vx = 0;
        this.emitSound('rock_throw', 1.1);
      }
    } else if (f.character === 'megumi') {
      // Megumi Fushiguro specials
      if (move === 'nspecial') {
        // Divine Dog: Totality
        f.moveDuration = 0.34;
        this.emitSound('wolf_snap', 1.1);
      } else if (move === 'sspecial') {
        // Toad (Gama): shoots out a long elastic tongue that pulls opponents straight in!
        f.moveDuration = 0.44;
        f.specialCooldown = 0.95;
        f.vx = 0;
        this.emitSound('toad_tongue', 1.25);
      } else if (move === 'uspecial') {
        // Nue Ascent — Nue grabs Megumi and carries him skyward, shocking enemies!
        f.moveDuration = 0.58;
        f.nueRideActive = true;
        f.pose = 'nue_ride';
        f.vy = -800;
        f.vx = f.facing * 240;
        f.grounded = false;
        f.jumpsLeft = Math.max(0, f.jumpsLeft - 1);
        this.emitSound('nue_zap', 1.35);
        this.spawnHitBurst(f.x, f.y - 68, '#facc15', 14, false);
      } else if (move === 'dspecial') {
        // Rabbit Escape — auto-targeting swarm of 7 shikigami bunnies!
        f.moveDuration = 0.42;
        f.rabbitCooldown = 2.8;
        f.vx = 0;
        this.emitSound('rabbit_spawn', 1.2);
      }
    } else if (f.character === 'nobara') {
      // Nobara Kugisaki specials
      if (move === 'nspecial') {
        // Nail Toss — rapid 3-nail fan
        f.moveDuration = 0.38;
        f.specialCooldown = 0.45;
        this.emitSound('nail_shot', 1.1);
      } else if (move === 'sspecial') {
        // Hairpin — heavy explosive cursed nail
        f.moveDuration = 0.4;
        f.specialCooldown = 0.85;
        f.vx = -f.facing * 60;
        this.emitSound('nail_shot', 1.3);
      } else if (move === 'uspecial') {
        // Hammer Vault — rising hammer swing recovery
        f.moveDuration = 0.36;
        f.vy = -890;
        f.vx = f.facing * 240;
        f.grounded = false;
        f.jumpsLeft = Math.max(0, f.jumpsLeft - 1);
        this.emitSound('dash', 1.25);
        this.spawnHitBurst(f.x, f.y - 26, '#f472b6', 10, false);
      } else if (move === 'dspecial') {
        // Resonance — strike straw doll for rose-pink spike detonation!
        f.moveDuration = 0.46;
        f.rushCooldown = 1.25;
        f.vx = 0;
        this.emitSound('resonance', 1.1);
      }
    } else if (f.character === 'mahito') {
      if (move === 'nspecial') {
        f.moveDuration = 0.34;
        f.specialCooldown = 0.45;
        f.vx = f.facing * 260;
        this.emitSound('soul_touch', 1.05);
      } else if (move === 'sspecial') {
        // 3-bullet burst fired forward from his hands
        f.moveDuration = 0.44;
        f.specialCooldown = 0.72;
        f.vx = f.facing * -85;
        this.emitSound('gunshot', 0.95);
      } else if (move === 'uspecial') {
        // Spikey Balloon — inflates into a spiky ball and launches upward dragging foes (0.2s ticks)!
        f.moveDuration = 0.56;
        f.dragHitTimers = {};
        f.vy = -960;
        f.vx = f.facing * 240;
        f.grounded = false;
        f.jumpsLeft = Math.max(0, f.jumpsLeft - 1);
        this.emitSound('dash', 1.35);
        this.spawnHitBurst(f.x, f.y - 34, this.getSkinAttackColor(f, '#67e8f9'), 14, true);
        this.addFloatingText(f.x, f.y - 98, 'SPIKE BALLOON!', this.getSkinAttackColor(f, '#67e8f9'), 0.95);
      } else if (move === 'dspecial') {
        // Twin Green & Purple Mallet Slam — slight pop up then heavy downward crash!
        f.moveDuration = 0.56;
        f.rushCooldown = 1.0;
        f.vy = f.grounded ? -440 : Math.min(f.vy, 140);
        f.vx = f.facing * 120;
        this.emitSound('soul_touch', 1.25);
      }
    } else if (f.character === 'jogo') {
      if (move === 'nspecial') {
        // 1-second continuous flame burst in front of Jogo (ticks every 0.1s)
        f.moveDuration = 0.42;
        f.specialCooldown = 1.15;
        f.vx = f.facing * -40;
        this.emitSound('fire_blast', 1.2);
      } else if (move === 'sspecial') {
        // Homing Ember Insects that target opponent and explode on impact!
        f.moveDuration = 0.42;
        f.specialCooldown = 0.9;
        f.vx = 0;
        this.emitSound('fire_blast', 1.3);
      } else if (move === 'uspecial') {
        f.moveDuration = 0.38;
        f.vy = -910;
        f.vx = f.facing * 230;
        f.grounded = false;
        f.jumpsLeft = Math.max(0, f.jumpsLeft - 1);
        this.emitSound('fire_blast', 1.25);
        this.spawnHitBurst(f.x, f.y - 16, '#f97316', 14, false);
      } else if (move === 'dspecial') {
        // 2-second Lava Geyser erupting in front of Jogo, knocking foes upward!
        f.moveDuration = 0.42;
        f.rushCooldown = 2.0;
        f.vx = 0;
        this.emitSound('fire_blast', 1.4);
      }
    } else if (f.character === 'hanami') {
      if (move === 'nspecial') {
        // Fires 2 wooden ball projectiles forward
        f.moveDuration = 0.36;
        f.specialCooldown = 0.58;
        this.emitSound('root_erupt', 1.05);
      } else if (move === 'sspecial') {
        // Spawns walkable root bridge forward lasting 5 seconds
        f.moveDuration = 0.42;
        f.specialCooldown = 0.95;
        this.emitSound('root_erupt', 1.25);
      } else if (move === 'uspecial') {
        // Spawns a big walkable upward branch of roots lasting 1 second
        f.moveDuration = 0.42;
        f.vy = -860;
        f.vx = f.facing * 190;
        f.grounded = false;
        f.jumpsLeft = Math.max(0, f.jumpsLeft - 1);
        this.emitSound('root_erupt', 1.2);
        this.spawnHitBurst(f.x, f.y - 20, '#4ade80', 12, false);
      } else if (move === 'dspecial') {
        // Spawns an ambush root spike directly underneath the nearest opponent
        f.moveDuration = 0.46;
        f.rushCooldown = 1.15;
        f.vx = 0;
        this.emitSound('root_erupt', 1.35);
      }
    } else if (f.character === 'dagon') {
      // Dagon (Reworked: NSpecial kept as Tidal Wave)
      if (move === 'nspecial') {
        f.moveDuration = 0.36;
        f.specialCooldown = 0.65;
        this.emitSound('water_surge', 1.15);
      } else if (move === 'sspecial') {
        // Water Suction Vortex from forward!
        f.moveDuration = 0.95;
        f.specialCooldown = 1.15;
        f.vx = 0;
        this.emitSound('water_surge', 1.28);
      } else if (move === 'uspecial') {
        // Launches Dagon up + spawns a Water Bubble that traps enemies for 1s then pops!
        f.moveDuration = 0.42;
        f.vy = -885;
        f.vx = f.facing * 220;
        f.grounded = false;
        f.jumpsLeft = Math.max(0, f.jumpsLeft - 1);
        this.emitSound('water_surge', 1.3);
        this.spawnHitBurst(f.x, f.y - 18, '#38bdf8', 14, false);
      } else if (move === 'dspecial') {
        // Overhead crashing water slam!
        f.moveDuration = 0.5;
        f.rushCooldown = 1.1;
        f.vx = 0;
        this.emitSound('wave_crash', 1.4);
      }
    } else if (f.character === 'todo') {
      // Aoi Todo — BOOGIE WOOGIE!
      if (move === 'nspecial') {
        f.moveDuration = 0.28;
        f.specialCooldown = 0.72;
        this.emitSound('clap', 1.45);
      } else if (move === 'sspecial') {
        f.moveDuration = 0.42;
        f.specialCooldown = 0.78;
        f.vx = f.facing * 320;
        this.emitSound('dash', 1.25);
      } else if (move === 'uspecial') {
        f.moveDuration = 0.38;
        f.vy = -900;
        f.vx = f.facing * 255;
        f.grounded = false;
        f.jumpsLeft = Math.max(0, f.jumpsLeft - 1);
        this.emitSound('dash', 1.25);
        this.spawnHitBurst(f.x, f.y - 22, '#22d3ee', 12, false);
      } else if (move === 'dspecial') {
        f.moveDuration = 0.34;
        f.rushCooldown = 0.72;
        f.vx = f.facing * -60;
        this.emitSound('rock_throw', 1.35);
      }
    } else if (f.character === 'nanami') {
      // Kento Nanami — 7:3 Ratio Technique
      if (move === 'nspecial') {
        f.moveDuration = 0.36;
        f.specialCooldown = 0.62;
        this.emitSound('ratio_crit', 1.15);
      } else if (move === 'sspecial') {
        f.moveDuration = 0.4;
        f.specialCooldown = 0.75;
        f.vx = f.facing * 430;
        this.emitSound('slash', 1.2);
      } else if (move === 'uspecial') {
        f.moveDuration = 0.38;
        f.vy = -880;
        f.vx = f.facing * 230;
        f.grounded = false;
        f.jumpsLeft = Math.max(0, f.jumpsLeft - 1);
        this.emitSound('dash', 1.2);
        this.spawnHitBurst(f.x, f.y - 20, '#facc15', 12, false);
      } else if (move === 'dspecial') {
        f.moveDuration = 0.46;
        f.rushCooldown = 1.1;
        f.vx = 0;
        this.emitSound('rock_break', 1.25);
      }
    } else if (f.character === 'maki') {
      // Maki Zenin — Heavenly Restriction & Cursed Tools
      if (move === 'nspecial') {
        f.moveDuration = 0.32;
        f.specialCooldown = 0.48;
        this.emitSound('blade_clang', 1.2);
      } else if (move === 'sspecial') {
        f.moveDuration = 0.36;
        f.specialCooldown = 0.65;
        f.vx = f.facing * 680;
        this.emitSound('dash', 1.4);
      } else if (move === 'uspecial') {
        f.moveDuration = 0.36;
        f.vy = -940;
        f.vx = f.facing * 270;
        f.grounded = false;
        f.jumpsLeft = Math.max(0, f.jumpsLeft - 1);
        this.emitSound('blade_clang', 1.25);
        this.spawnHitBurst(f.x, f.y - 22, '#34d399', 12, false);
      } else if (move === 'dspecial') {
        f.moveDuration = 0.42;
        f.rushCooldown = 0.85;
        f.vx = 0;
        this.emitSound('blade_clang', 1.35);
      }
    } else if (f.character === 'yuta') {
      // Yuta Okkotsu (with Rika!)
      if (move === 'nspecial') {
        f.moveDuration = 0.38;
        f.specialCooldown = 0.62;
        this.emitSound('rika_roar', 1.15);
      } else if (move === 'sspecial') {
        f.moveDuration = 0.38;
        f.specialCooldown = 0.72;
        f.vx = f.facing * 520;
        this.emitSound('blade_clang', 1.25);
      } else if (move === 'uspecial') {
        f.moveDuration = 0.38;
        f.vy = -925;
        f.vx = f.facing * 265;
        f.grounded = false;
        f.jumpsLeft = Math.max(0, f.jumpsLeft - 1);
        this.emitSound('rika_roar', 1.1);
        this.spawnHitBurst(f.x, f.y - 26, '#e879f9', 14, false);
      } else if (move === 'dspecial') {
        f.moveDuration = 0.46;
        f.rushCooldown = 1.25;
        f.vx = 0;
        this.emitSound('cursed_speech', 1.35);
      }
    } else {
      const spec = getNewFighterSpec(f.character);
      if (move === 'nspecial') {
        f.moveDuration = 0.36;
        f.specialCooldown = 0.56;
        if (spec) this.emitSound(spec.projSound, 1.15);
      } else if (move === 'sspecial') {
        f.moveDuration = 0.38;
        f.specialCooldown = 0.74;
        f.vx = f.facing * (spec?.rushSpeed ?? 540);
        this.emitSound(spec?.projSound ?? 'dash', 1.2);
      } else if (move === 'uspecial') {
        f.moveDuration = 0.38;
        f.vy = -920;
        f.vx = f.facing * 265;
        f.grounded = false;
        f.jumpsLeft = Math.max(0, f.jumpsLeft - 1);
        this.emitSound('dash', 1.15);
        this.spawnHitBurst(f.x, f.y - 26, spec?.accent ?? '#38bdf8', 12, false);
      } else if (move === 'dspecial') {
        f.moveDuration = 0.46;
        f.rushCooldown = 1.15;
        f.vx = 0;
        this.emitSound(spec?.dspecStun ? 'cursed_speech' : (spec?.projSound ?? 'hit_heavy'), 1.3);
      }
    }
  }

  private updateRush(f: FighterState, opp: FighterState, stage: StageDef, dt: number): void {
    const r = f.rush!;
    r.timer += dt;

    if (r.phase === 'dash') {
      f.pose = 'rush_dash';
      f.vx = f.facing * 920;
      f.vy = Math.min(f.vy, 0);
      f.x += f.vx * dt;

      if (this.state.tick % 2 === 0) {
        this.spawnAfterimage(f, '#18181b');
        this.addSlash({
          x: f.x - f.facing * 18,
          y: f.y - 38 + (Math.random() - 0.5) * 20,
          angle: f.facing > 0 ? 0 : Math.PI,
          radius: 44,
          arc: 0.9,
          width: 10,
          life: 0.12,
          maxLife: 0.12,
          style: 'sukuna',
        });
      }

      // Keep grounded while on solid ground during dash
      const solid = isOverSolidGround(f.x, stage, 0);
      if (solid && Math.abs(f.y - solid.y) < 16) {
        f.y = solid.y;
        f.grounded = true;
      } else {
        f.grounded = false;
      }

      // Hit check against opponent!
      const hitDistX = Math.abs(opp.x - (f.x + f.facing * 22));
      const hitDistY = Math.abs(opp.y - 38 - (f.y - 38));
      if (opp.invulnTimer <= 0 && opp.respawnTimer <= 0 && hitDistX < 62 && hitDistY < 64) {
        // CONNECT! Trigger Phase 2: Uppercut Launch!
        r.phase = 'launch';
        r.timer = 0;
        r.targetId = opp.id;
        r.targetPeakY = opp.y - 310;
        f.vx = f.facing * 120;
        f.vy = 0;
        opp.activeMove = null;
        opp.rush = null;
        opp.percent += 7;
        f.damageDealt += 7;
        opp.vx = f.facing * 110;
        opp.vy = -1040;
        opp.grounded = false;
        opp.hitstunTimer = 0.72;
        opp.hitFlashTimer = 0.16;
        opp.hudShakeTimer = 0.22;
        opp.lastKnockbackBy = f.id;

        this.state.hitstopTimer = 0.1;
        this.state.screenShake = 11;
        this.state.zoomTarget = { x: opp.x, y: opp.y - 60, strength: 0.9 };
        this.emitSound('rush_hit', 1.3);
        this.addFloatingText(opp.x, opp.y - 90, 'RUSH! +7%', '#ffffff', 1.2);
        this.spawnHitBurst(opp.x, opp.y - 40, '#ffffff', 14, true);
        this.addSlash({
          x: opp.x,
          y: opp.y - 40,
          angle: -Math.PI / 2,
          radius: 95,
          arc: 2.2,
          width: 24,
          life: 0.22,
          maxLife: 0.22,
          style: 'sukuna',
        });
        return;
      }

      // Whiff end
      if (r.timer >= 0.34) {
        r.phase = 'recover';
        r.timer = 0;
        f.vx *= 0.35;
      }
      return;
    }

    if (r.phase === 'launch') {
      f.pose = 'rush_launch';
      f.vx *= Math.pow(0.08, dt);
      if (r.timer >= 0.12) {
        // Phase 3: Spring high upward to pursue the launched opponent!
        r.phase = 'chase';
        r.timer = 0;
        f.grounded = false;
        f.squashX = 0.72;
        f.squashY = 1.32;
        this.emitSound('dash', 1.35);
        this.spawnDust(f.x, f.y, 6, 0);
      }
      return;
    }

    if (r.phase === 'chase') {
      f.pose = 'rush_chase';
      // Smoothly home directly beside/slightly above the launched opponent
      const aimX = opp.x - f.facing * 26;
      const aimY = opp.y - 34;
      f.x += (aimX - f.x) * Math.min(1, dt * 19);
      f.y += (aimY - f.y) * Math.min(1, dt * 19);
      f.vx = 0;
      f.vy = 0;

      if (this.state.tick % 2 === 0) {
        this.spawnAfterimage(f, '#ef4444');
      }

      const d = Math.hypot(aimX - f.x, aimY - f.y);
      if (r.timer >= 0.22 || (r.timer > 0.12 && d < 32)) {
        // Phase 4: Meteor Spike Slam straight DOWNWARD!
        r.phase = 'slam';
        r.timer = 0;
        f.pose = 'rush_slam';
        opp.percent += 12;
        f.damageDealt += 12;
        const knockMult = 1 + opp.percent * 0.008;
        opp.vx = f.facing * 180;
        opp.vy = 1040 * Math.min(1.45, knockMult);
        opp.hitstunTimer = 0.58 + Math.min(0.45, opp.percent * 0.004);
        opp.hitFlashTimer = 0.18;
        opp.hudShakeTimer = 0.26;
        opp.lastKnockbackBy = f.id;
        f.vy = -210; // Small satisfying bounce back up so Sukuna stays safe over holes!
        f.jumpsLeft = Math.max(1, f.jumpsLeft);

        this.state.hitstopTimer = 0.13;
        this.state.screenShake = 18;
        this.state.zoomTarget = { x: opp.x, y: opp.y - 40, strength: 1.2 };
        this.emitSound('rush_slam', 1.45);
        this.addFloatingText(opp.x, opp.y - 98, 'SLAM! +12%', '#ef4444', 1.35);
        this.spawnHitBurst(opp.x, opp.y - 36, '#ef4444', 22, true);
        this.addSlash({
          x: opp.x,
          y: opp.y - 36,
          angle: Math.PI / 2,
          radius: 125,
          arc: 2.5,
          width: 30,
          life: 0.26,
          maxLife: 0.26,
          style: 'sukuna',
          cross: true,
        });
      }
      return;
    }

    if (r.phase === 'slam') {
      f.pose = 'rush_slam';
      f.vy += GRAVITY * 0.55 * dt;
      f.y += f.vy * dt;
      if (r.timer >= 0.24) {
        f.rush = null;
        f.activeMove = null;
      }
      return;
    }

    if (r.phase === 'recover') {
      f.pose = 'idle';
      f.vx *= Math.pow(0.15, dt);
      if (r.timer >= 0.24) {
        f.rush = null;
        f.activeMove = null;
      }
    }
  }

  private updateActiveMove(f: FighterState, opp: FighterState, _stage: StageDef, dt: number): void {
    const prevT = f.moveTimer;
    f.moveTimer += dt;
    const t = f.moveTimer;
    const isGojo = f.character === 'gojo';
    const isSukuna = f.character === 'sukuna';
    const isYuji = f.character === 'yuji';
    const isMegumi = f.character === 'megumi';
    const slashStyle = isGojo
      ? 'gojo_blue'
      : isSukuna
      ? 'sukuna'
      : isYuji
      ? 'yuji_divergent'
      : isMegumi
      ? 'megumi_shadow'
      : f.character === 'nobara'
      ? 'nobara_rose'
      : f.character === 'mahito'
      ? 'mahito_soul'
      : f.character === 'jogo'
      ? 'jogo_fire'
      : f.character === 'hanami'
      ? 'hanami_root'
      : f.character === 'dagon'
      ? 'dagon_water'
      : f.character === 'todo'
      ? 'todo_clap'
      : f.character === 'nanami'
      ? 'nanami_ratio'
      : f.character === 'maki'
      ? 'maki_steel'
      : f.character === 'yuta'
      ? 'yuta_love'
      : getNewFighterSpec(f.character)?.slashStyle ?? 'neutral';
    const move = f.activeMove!;
    const crossed = (mark: number) => prevT < mark && t >= mark;

    // Ultimate Final Smash handler
    if (move === 'final') {
      this.updateFinalSmash(f, opp, prevT, t, dt, crossed);
      return;
    }

    // Decay ground slide
    if (f.grounded && move !== 'slight' && move !== 'nlight' && !(isYuji && move === 'sspecial')) {
      f.vx *= Math.pow(0.05, dt);
    }

    // LIGHT ATTACKS
    if (move === 'nlight') {
      if (t >= 0.05 && t <= 0.14 && !f.moveHitTargets.includes(opp.id)) {
        const isFinisher = f.jabComboStep === 3;
        const hit = this.checkMeleeHit(
          f,
          opp,
          f.facing * 56,
          -40,
          60,
          50,
          isFinisher ? (isSukuna || isYuji ? 7 : 6) : isSukuna ? 5 : 4,
          isFinisher ? f.facing * 480 : f.facing * 150,
          isFinisher ? -320 : -110,
          isFinisher ? 0.34 : 0.18,
          isFinisher
        );
        if (hit) {
          this.addSlash({
            x: f.x + f.facing * 54,
            y: f.y - 40,
            angle: f.facing > 0 ? (f.jabComboStep === 2 ? -0.4 : 0.3) : Math.PI + (f.jabComboStep === 2 ? 0.4 : -0.3),
            radius: 56,
            arc: 1.8,
            width: isGojo ? 14 : isSukuna ? 18 : 15,
            life: 0.15,
            maxLife: 0.15,
            style: slashStyle,
          });
        }
      }
      if (crossed(0.03)) {
        this.addSlash({
          x: f.x + f.facing * 50,
          y: f.y - 40,
          angle: f.facing > 0 ? 0.25 : Math.PI - 0.25,
          radius: 58,
          arc: 1.75,
          width: isGojo ? 12 : 16,
          life: 0.14,
          maxLife: 0.14,
          style: slashStyle,
        });
      }
    } else if (move === 'slight') {
      if (crossed(0.05)) {
        this.addSlash({
          x: f.x + f.facing * 64,
          y: f.y - 42,
          angle: f.facing > 0 ? 0 : Math.PI,
          radius: 82,
          arc: 2.0,
          width: isGojo ? 16 : 22,
          life: 0.18,
          maxLife: 0.18,
          style: isGojo ? 'gojo_blue' : 'sukuna',
        });
      }
      if (t >= 0.08 && t <= 0.22 && !f.moveHitTargets.includes(opp.id)) {
        this.checkMeleeHit(
          f,
          opp,
          f.facing * 70,
          -42,
          82,
          56,
          isGojo ? 11 : 12,
          f.facing * 660,
          -340,
          0.38,
          true
        );
      }
    } else if (move === 'ulight') {
      if (crossed(0.05)) {
        this.addSlash({
          x: f.x + f.facing * 14,
          y: f.y - 76,
          angle: -Math.PI / 2,
          radius: 76,
          arc: 2.2,
          width: isGojo ? 15 : 22,
          life: 0.18,
          maxLife: 0.18,
          style: isGojo ? 'gojo_blue' : 'sukuna',
        });
      }
      if (t >= 0.07 && t <= 0.2 && !f.moveHitTargets.includes(opp.id)) {
        this.checkMeleeHit(
          f,
          opp,
          f.facing * 18,
          -80,
          68,
          68,
          isGojo ? 9 : 10,
          f.facing * 140,
          -780,
          0.42,
          true
        );
      }
    } else if (move === 'dlight') {
      if (crossed(0.04)) {
        this.addSlash({
          x: f.x + f.facing * 48,
          y: f.y - 18,
          angle: f.facing > 0 ? 0.35 : Math.PI - 0.35,
          radius: 72,
          arc: 1.9,
          width: isGojo ? 14 : 20,
          life: 0.16,
          maxLife: 0.16,
          style: isGojo ? 'gojo_blue' : 'sukuna',
        });
      }
      if (t >= 0.06 && t <= 0.19 && !f.moveHitTargets.includes(opp.id)) {
        this.checkMeleeHit(
          f,
          opp,
          f.facing * 52,
          -20,
          72,
          44,
          isGojo ? 8 : 9,
          f.facing * 160,
          -660,
          0.4,
          false
        );
      }
    }
    // SPECIAL ATTACKS
    else if (isGojo) {
      if (move === 'nspecial') {
        // Spawn balanced, escapable Lapse: Blue orb
        if (crossed(0.12)) {
          this.projectilesPush({
            id: this.nextId++,
            ownerId: f.id,
            character: 'gojo',
            kind: 'blue',
            x: f.x + f.facing * 86,
            y: f.y - 44,
            vx: f.facing * 260,
            vy: 0,
            radius: 30,
            pullRadius: 210,
            life: 1.7,
            maxLife: 1.7,
            angle: 0,
            hitCounts: {},
            hitCooldowns: {},
          });
        }
      } else if (move === 'sspecial') {
        // Reversal: Red burst
        if (crossed(0.15)) {
          this.emitSound('red_blast', 1.3);
          this.state.screenShake = Math.max(this.state.screenShake, 9);
          this.projectilesPush({
            id: this.nextId++,
            ownerId: f.id,
            character: 'gojo',
            kind: 'red',
            x: f.x + f.facing * 64,
            y: f.y - 42,
            vx: f.facing * 720,
            vy: 0,
            radius: 26,
            life: 0.52,
            maxLife: 0.52,
            angle: f.facing > 0 ? 0 : Math.PI,
            hitCounts: {},
            hitCooldowns: {},
          });
          this.spawnHitBurst(f.x + f.facing * 52, f.y - 42, '#ef4444', 12, true);
        }
      } else if (move === 'uspecial') {
        if (this.state.tick % 2 === 0) {
          this.spawnAfterimage(f, '#38bdf8');
        }
        if (t <= 0.22 && !f.moveHitTargets.includes(opp.id)) {
          this.checkMeleeHit(f, opp, 0, -48, 56, 64, 8, f.facing * 180, -640, 0.32, false);
        }
      } else if (move === 'dspecial') {
        // Hollow Pulse (Purple) windup particles
        if (t < 0.32) {
          if (this.state.tick % 2 === 0) {
            this.addParticle({
              x: f.x + f.facing * 54 + (Math.random() - 0.5) * 60,
              y: f.y - 46 + (Math.random() - 0.5) * 60,
              vx: -f.facing * 20,
              vy: 0,
              size: 6,
              color: Math.random() > 0.5 ? '#38bdf8' : '#ef4444',
              alpha: 0.9,
              life: 0.16,
              maxLife: 0.16,
              gravity: 0,
              kind: 'spark',
            });
          }
        } else if (crossed(0.34)) {
          this.emitSound('purple_boom', 1.45);
          this.state.screenShake = Math.max(this.state.screenShake, 16);
          this.projectilesPush({
            id: this.nextId++,
            ownerId: f.id,
            character: 'gojo',
            kind: 'purple',
            x: f.x + f.facing * 72,
            y: f.y - 46,
            vx: f.facing * 640,
            vy: 0,
            radius: 44,
            life: 1.05,
            maxLife: 1.05,
            angle: 0,
            hitCounts: {},
            hitCooldowns: {},
          });
          this.spawnHitBurst(f.x + f.facing * 72, f.y - 46, '#c084fc', 18, true);
        }
      }
    } else if (isSukuna) {
      // SUKUNA SPECIALS
      if (move === 'nspecial') {
        if (crossed(0.1)) {
          this.projectilesPush({
            id: this.nextId++,
            ownerId: f.id,
            character: 'sukuna',
            kind: 'dismantle',
            x: f.x + f.facing * 56,
            y: f.y - 42,
            vx: f.facing * 920,
            vy: 0,
            radius: 36,
            life: 0.95,
            maxLife: 0.95,
            angle: f.facing > 0 ? 0 : Math.PI,
            hitCounts: {},
            hitCooldowns: {},
          });
        }
      } else if (move === 'uspecial') {
        // Dragging multi-hit spinning slash hitbox — ticks every 0.2s for the full duration!
        if (this.state.tick % 2 === 0) {
          this.addSlash({
            x: f.x,
            y: f.y - 42,
            angle: f.moveTimer * 18,
            radius: 66,
            arc: 2.35,
            width: 17,
            life: 0.16,
            maxLife: 0.16,
            style: 'sukuna',
          });
        }
        const timers = (f.dragHitTimers ??= {});
        for (const key of Object.keys(timers)) {
          const k = Number(key);
          timers[k] = Math.max(0, timers[k] - dt);
        }
        const isLast = t >= f.moveDuration - 0.08;
        for (const h of this.getHostiles(f)) {
          if (h.respawnTimer > 0 || h.invulnTimer > 0) continue;
          if (Math.hypot(h.x - f.x, h.y - 38 - (f.y - 42)) < 78) {
            if ((timers[h.id] ?? 0) <= 0) {
              timers[h.id] = 0.2;
              this.applyHit(
                f,
                h,
                isLast ? 7 : 3.2,
                isLast ? f.facing * 260 : (f.x + f.facing * 22 - h.x) * 4,
                isLast ? -720 : Math.min(-240, f.vy * 0.72),
                isLast ? 0.4 : 0.22,
                isLast,
                this.getSkinAttackColor(f, '#ffffff')
              );
              this.emitSound('slash', 1.0);
            } else {
              // Drag smoothly upward alongside Sukuna between 0.2s hits!
              h.x += (f.x + f.facing * 22 - h.x) * Math.min(1, dt * 8);
              h.y += (f.y - 8 - h.y) * Math.min(1, dt * 6);
            }
          }
        }
      } else if (move === 'dspecial') {
        if (crossed(0.14)) {
          this.state.screenShake = Math.max(this.state.screenShake, 12);
          for (let k = 0; k < 4; k++) {
            this.addSlash({
              x: f.x,
              y: f.y - 42,
              angle: (k * Math.PI) / 4 + 0.2,
              radius: 118,
              arc: Math.PI * 1.4,
              width: 22,
              life: 0.24,
              maxLife: 0.24,
              style: 'sukuna',
              cross: k % 2 === 0,
            });
          }
          if (!f.moveHitTargets.includes(opp.id)) {
            const dx = opp.x - f.x;
            const dy = opp.y - 40 - (f.y - 40);
            if (Math.hypot(dx, dy) < 130 && opp.invulnTimer <= 0) {
              const dir = dx >= 0 ? 1 : -1;
              this.applyHit(f, opp, 15, dir * 700, -490, 0.44, true);
              f.moveHitTargets.push(opp.id);
            }
          }
        }
      }
    } else if (isYuji) {
      // YUJI ITADORI SPECIALS
      if (move === 'nspecial') {
        // Divergent Fist: punch + delayed cursed-energy echo pop!
        if (t >= 0.09 && t <= 0.22 && !f.moveHitTargets.includes(opp.id)) {
          const hit = this.checkMeleeHit(f, opp, f.facing * 56, -42, 64, 54, 7, f.facing * 320, -240, 0.26, false);
          if (hit) {
            opp.delayedHitTimer = 0.28;
            opp.delayedHitBy = f.id;
            this.addSlash({
              x: f.x + f.facing * 56,
              y: f.y - 42,
              angle: f.facing > 0 ? 0 : Math.PI,
              radius: 64,
              arc: 1.8,
              width: 18,
              life: 0.18,
              maxLife: 0.18,
              style: 'yuji_divergent',
            });
          }
        }
      } else if (move === 'sspecial') {
        // DIVERGENT FIST (Forward Special) with growing random chance to trigger BLACK FLASH!
        if (crossed(0.11)) {
          f.vx = f.facing * 680;
          this.emitSound('dash', 1.2);
          this.spawnDust(f.x, f.y, 5, -f.facing);
        }
        if (t >= 0.1 && t <= 0.28 && !f.moveHitTargets.includes(opp.id)) {
          const bfChance = f.blackFlashChance ?? 0.22;
          const rolledBlackFlash = Math.random() < bfChance;
          if (rolledBlackFlash) {
            // BLACK FLASH triggered! Increase streak and grow future chance!
            const hit = this.checkMeleeHit(f, opp, f.facing * 60, -42, 74, 62, 19, f.facing * 980, -450, 0.54, true);
            if (hit) {
              const streak = (f.blackFlashStreak ?? 0) + 1;
              f.blackFlashStreak = streak;
              f.blackFlashChance = Math.min(0.85, 0.22 + streak * 0.14);
              f.blackFlashDecayTimer = 5.5;
              const nextPct = Math.round(f.blackFlashChance * 100);
              this.state.hitstopTimer = 0.15;
              this.state.screenShake = 20;
              this.state.zoomTarget = { x: opp.x, y: opp.y - 40, strength: 1.35 };
              this.emitSound('black_flash', 1.5);
              this.addFloatingText(opp.x, opp.y - 108, `BLACK FLASH! (${nextPct}%)`, '#ef4444', 1.4);
              this.addSlash({
                x: opp.x,
                y: opp.y - 42,
                angle: 0.35,
                radius: 132,
                arc: Math.PI * 1.6,
                width: 28,
                life: 0.28,
                maxLife: 0.28,
                style: 'yuji_flash',
                cross: true,
              });
              this.spawnHitBurst(opp.x, opp.y - 42, '#ef4444', 24, true);
            }
          } else {
            const hit = this.checkMeleeHit(f, opp, f.facing * 58, -42, 68, 56, 8, f.facing * 380, -250, 0.28, false);
            if (hit) {
              // Missed Black Flash roll: drop streak & chance toward baseline!
              const nextStreak = Math.max(0, (f.blackFlashStreak ?? 0) - 1);
              f.blackFlashStreak = nextStreak;
              f.blackFlashChance = Math.max(0.22, 0.22 + nextStreak * 0.14);
              f.blackFlashDecayTimer = nextStreak > 0 ? 4.0 : 0;
              opp.delayedHitTimer = 0.26;
              opp.delayedHitBy = f.id;
              this.addSlash({
                x: f.x + f.facing * 58,
                y: f.y - 42,
                angle: f.facing > 0 ? 0 : Math.PI,
                radius: 72,
                arc: 1.9,
                width: 19,
                life: 0.2,
                maxLife: 0.2,
                style: 'yuji_divergent',
              });
              this.spawnHitBurst(opp.x, opp.y - 42, '#22d3ee', 10, false);
            }
          }
        }
      } else if (move === 'uspecial') {
        if (this.state.tick % 2 === 0) {
          this.spawnAfterimage(f, '#f87171');
        }
        if (t <= 0.24 && !f.moveHitTargets.includes(opp.id)) {
          this.checkMeleeHit(f, opp, f.facing * 12, -52, 62, 68, 9, f.facing * 190, -700, 0.34, false);
        }
      } else if (move === 'dspecial') {
        // Grab a cursed-energy-infused rock from the ground and throw it forward!
        if (crossed(0.08)) {
          this.spawnDust(f.x + f.facing * 24, f.y, 7, -f.facing);
          this.spawnHitBurst(f.x + f.facing * 26, f.y - 10, '#22d3ee', 8, false);
        }
        if (crossed(0.18)) {
          this.projectilesPush({
            id: this.nextId++,
            ownerId: f.id,
            character: 'yuji',
            kind: 'ce_rock',
            x: f.x + f.facing * 48,
            y: f.y - 46,
            vx: f.facing * 760,
            vy: -240,
            radius: 24,
            life: 1.5,
            maxLife: 1.5,
            angle: 0,
            hitCounts: {},
            hitCooldowns: {},
          });
          this.emitSound('rock_throw', 1.3);
          this.state.screenShake = Math.max(this.state.screenShake, 5);
        }
      }
    } else if (isMegumi) {
      // MEGUMI FUSHIGURO SPECIALS
      if (move === 'nspecial') {
        // Divine Dog: Totality shadow wolf rush
        if (crossed(0.11)) {
          this.projectilesPush({
            id: this.nextId++,
            ownerId: f.id,
            character: 'megumi',
            kind: 'dog',
            x: f.x + f.facing * 64,
            y: f.y - 30,
            vx: f.facing * 740,
            vy: 0,
            radius: 34,
            life: 0.85,
            maxLife: 0.85,
            angle: f.facing > 0 ? 0 : Math.PI,
            hitCounts: {},
            hitCooldowns: {},
          });
        }
      } else if (move === 'sspecial') {
        // MEGUMI: Toad (Gama) — shoots elastic tongue forward to latch and pull enemies RIGHT IN!
        if (crossed(0.1)) {
          const maxReach = 340;
          const originX = f.x + f.facing * 42;
          const originY = f.y - 34;
          let latchedTarget: FighterState | null = null;
          let bestDist = maxReach;
          for (const h of this.getHostiles(f)) {
            const dx = (h.x - originX) * f.facing;
            const dy = Math.abs(h.y - 38 - originY);
            if (dx > -10 && dx <= maxReach && dy <= 72 && dx < bestDist) {
              bestDist = dx;
              latchedTarget = h;
            }
          }
          const tipX = latchedTarget ? latchedTarget.x : originX + f.facing * maxReach;
          const tipY = latchedTarget ? latchedTarget.y - 38 : originY;
          this.state.toadTongues.push({
            id: this.nextId++,
            ownerId: f.id,
            facing: f.facing,
            originX,
            originY,
            tipX,
            tipY,
            targetId: latchedTarget ? latchedTarget.id : null,
            life: 0.36,
            maxLife: 0.36,
          });
          if (latchedTarget) {
            this.applyHit(f, latchedTarget, 6, -f.facing * 440, -190, 0.42, false, '#4ade80');
            this.addFloatingText(latchedTarget.x, latchedTarget.y - 98, 'TOAD PULL!', '#4ade80', 1.12);
            this.spawnHitBurst(latchedTarget.x, latchedTarget.y - 38, '#f472b6', 12, false);
          }
          this.emitSound('toad_tongue', 1.25);
        }
      } else if (move === 'uspecial') {
        // Nue carries Megumi up and shocks anyone who touches Nue!
        f.nueRideActive = true;
        f.pose = 'nue_ride';
        if (t < 0.42) {
          f.vy = -760 + t * 880;
        }
        if (this.state.tick % 2 === 0) {
          this.addParticle({
            x: f.x + (Math.random() - 0.5) * 90,
            y: f.y - 84 + (Math.random() - 0.5) * 40,
            vx: (Math.random() - 0.5) * 120,
            vy: 60 + Math.random() * 80,
            size: 5 + Math.random() * 4,
            color: Math.random() > 0.3 ? '#facc15' : '#fef08a',
            alpha: 0.95,
            life: 0.16,
            maxLife: 0.16,
            gravity: 0,
            kind: 'spark',
          });
        }
        if (t <= 0.48 && !f.moveHitTargets.includes(opp.id)) {
          const hit = this.checkMeleeHit(f, opp, 0, -68, 78, 82, 10, f.facing * 220, -560, 0.52, true);
          if (hit) {
            opp.shockTimer = 0.95;
            opp.pose = 'shocked';
            this.spawnHitBurst(opp.x, opp.y - 44, '#facc15', 16, true);
            this.addFloatingText(opp.x, opp.y - 104, 'SHOCKED!', '#facc15', 1.15);
            this.emitSound('shock_zap', 1.35);
          }
        }
      } else if (move === 'dspecial') {
        // Rabbit Escape: spawn 7 snow-white shikigami bunnies out of Megumi's shadow!
        if (crossed(0.14)) {
          this.state.screenShake = Math.max(this.state.screenShake, 6);
          const count = 7;
          for (let i = 0; i < count; i++) {
            const spread = (i - (count - 1) / 2) * 26;
            const angle = -Math.PI / 2 + (i - (count - 1) / 2) * 0.24;
            this.projectilesPush({
              id: this.nextId++,
              ownerId: f.id,
              character: 'megumi',
              kind: 'rabbit',
              x: f.x + spread * 0.65,
              y: f.y - 20 - (i % 2) * 14,
              vx: Math.cos(angle) * 280 + f.facing * 90,
              vy: Math.sin(angle) * 210 - 60,
              radius: 18,
              life: 2.15,
              maxLife: 2.15,
              angle: f.facing > 0 ? 0 : Math.PI,
              hopPhase: i * 0.9,
              hitCounts: {},
              hitCooldowns: {},
            });
          }
          // Shadow pool burst at Megumi's feet
          this.addParticle({
            x: f.x,
            y: f.y - 6,
            vx: 0,
            vy: 0,
            size: 20,
            color: '#0f172a',
            alpha: 0.92,
            life: 0.45,
            maxLife: 0.45,
            gravity: 0,
            kind: 'ring',
            stretch: 130,
          });
          this.spawnHitBurst(f.x, f.y - 12, '#f8fafc', 12, false);
          this.addFloatingText(f.x, f.y - 98, 'RABBIT ESCAPE', '#e2e8f0', 0.98);
        }
      }
    } else if (f.character === 'nobara') {
      // NOBARA KUGISAKI SPECIALS
      if (move === 'nspecial') {
        // Nail Toss — rapid 3-nail fan that tags the target with a Nail Mark!
        const marks = [0.08, 0.17, 0.26];
        const offsets = [-0.07, 0.0, 0.07];
        for (let i = 0; i < marks.length; i++) {
          if (crossed(marks[i])) {
            const baseAngle = f.facing > 0 ? 0 : Math.PI;
            const ang = baseAngle + offsets[i];
            this.projectilesPush({
              id: this.nextId++,
              ownerId: f.id,
              character: 'nobara',
              kind: 'nail',
              x: f.x + f.facing * 44,
              y: f.y - 42 + (i - 1) * 5,
              vx: Math.cos(ang) * 820,
              vy: Math.sin(ang) * 820,
              radius: 12,
              life: 1.0,
              maxLife: 1.0,
              angle: ang,
              hitCounts: {},
              hitCooldowns: {},
            });
            this.emitSound('nail_shot', 0.95);
          }
        }
      } else if (move === 'sspecial') {
        // Hairpin — heavy explosive rose-pink cursed nail!
        if (crossed(0.14)) {
          this.projectilesPush({
            id: this.nextId++,
            ownerId: f.id,
            character: 'nobara',
            kind: 'hairpin',
            x: f.x + f.facing * 48,
            y: f.y - 40,
            vx: f.facing * 740,
            vy: 0,
            radius: 20,
            life: 1.1,
            maxLife: 1.1,
            angle: f.facing > 0 ? 0 : Math.PI,
            hitCounts: {},
            hitCooldowns: {},
          });
          this.spawnHitBurst(f.x + f.facing * 42, f.y - 40, '#f472b6', 8, false);
        }
      } else if (move === 'uspecial') {
        // Hammer Vault — rising pink hammer arc recovery
        if (crossed(0.06)) {
          this.addSlash({
            x: f.x + f.facing * 12,
            y: f.y - 54,
            angle: -Math.PI / 2,
            radius: 74,
            arc: 2.3,
            width: 18,
            life: 0.2,
            maxLife: 0.2,
            style: 'nobara_rose',
          });
        }
        if (t >= 0.05 && t <= 0.28 && !f.moveHitTargets.includes(opp.id)) {
          this.checkMeleeHit(f, opp, f.facing * 16, -54, 58, 66, 9, f.facing * 260, -640, 0.36, true);
        }
      } else if (move === 'dspecial') {
        // Resonance — strike straw doll to erupt a rose-pink spike at the opponent!
        if (crossed(0.22)) {
          const rx = opp && opp.respawnTimer <= 0 ? opp.x : f.x + f.facing * 140;
          const ry = opp && opp.respawnTimer <= 0 ? opp.y - 36 : f.y - 36;
          this.addSlash({
            x: rx,
            y: ry,
            angle: -Math.PI / 2,
            radius: 108,
            arc: 2.8,
            width: 24,
            life: 0.26,
            maxLife: 0.26,
            style: 'nobara_rose',
            cross: true,
          });
          this.spawnHitBurst(rx, ry, '#f472b6', 18, true);
          this.state.screenShake = Math.max(this.state.screenShake, 11);
          this.emitSound('resonance', 1.35);

          if (opp && opp.respawnTimer <= 0 && opp.invulnTimer <= 0) {
            const dist = Math.hypot(opp.x - f.x, opp.y - f.y);
            if (opp.nailMarkTimer > 0) {
              // Bonus Resonance detonation across the arena when Nail Mark is active!
              opp.nailMarkTimer = 0;
              this.applyHit(f, opp, 17, (opp.x >= f.x ? 1 : -1) * 760, -520, 0.5, true, '#f472b6');
              this.addFloatingText(opp.x, opp.y - 102, 'RESONANCE!!', '#f472b6', 1.24);
              this.state.zoomTarget = { x: opp.x, y: opp.y - 40, strength: 1.05 };
            } else if (dist < 420) {
              this.applyHit(f, opp, 11, (opp.x >= f.x ? 1 : -1) * 440, -390, 0.34, true, '#f472b6');
            }
          }
        }
      }
    } else if (f.character === 'mahito') {
      // MAHITO: Idle Transfiguration
      if (move === 'nspecial') {
        if (crossed(0.1)) {
          if ((f.transfigureMeter ?? 0) >= 100) {
            // SOUL STOCK FULL -> Summon a FULL-CPU Transfigured Human fighter (persists until knocked out!)
            f.transfigureMeter = 0;
            const spawnX = f.x + f.facing * 58;
            const spawnY = f.y;
            const mutant = this.createFighter(
              this.nextFighterId++,
              'Mutant',
              'mahito',
              true,
              false,
              spawnX,
              spawnY,
              f.facing,
              this.state.mode,
              f.team
            );
            mutant.isTransfiguredHuman = true;
            mutant.summonOwnerId = f.id;
            mutant.stocks = 1;
            mutant.maxStocks = 1;
            mutant.hasDomain = false;
            mutant.domainMeter = 0;
            mutant.finalMeter = 0;
            mutant.invulnTimer = 0.45;
            mutant.vx = f.facing * 220;
            mutant.vy = -210;
            mutant.grounded = false;
            this.state.fighters.push(mutant);
            this.spawnHitBurst(spawnX, spawnY - 38, this.getSkinAttackColor(f, '#67e8f9'), 18, true);
            this.addFloatingText(f.x, f.y - 102, 'TRANSFIGURED HUMAN!', '#67e8f9', 1.15);
            this.emitSound('soul_touch', 1.4);
          } else {
            // Not full yet — quick Soul Lash poke that builds the Soul Stock bar!
            this.addSlash({
              x: f.x + f.facing * 68,
              y: f.y - 42,
              angle: f.facing > 0 ? 0 : Math.PI,
              radius: 92,
              arc: 1.4,
              width: 18,
              life: 0.2,
              maxLife: 0.2,
              style: 'mahito_soul',
            });
          }
        }
        if (t >= 0.09 && t <= 0.24 && (f.transfigureMeter ?? 0) < 100 && !f.moveHitTargets.includes(opp.id)) {
          this.checkMeleeHit(f, opp, f.facing * 68, -42, 82, 50, 10, f.facing * 520, -280, 0.34, true);
        }
      } else if (move === 'sspecial') {
        // Shoot 3 high-speed stitched soul bullets forward from his hands!
        const shots: [number, number, number][] = [
          [0.07, -46, -42],
          [0.17, -40, 0],
          [0.27, -34, 42],
        ];
        for (const [m, yOff, vy] of shots) {
          if (crossed(m)) {
            const muzzleX = f.x + f.facing * 46;
            const muzzleY = f.y + yOff;
            this.projectilesPush({
              id: this.nextId++,
              ownerId: f.id,
              character: 'mahito',
              kind: 'transfigure',
              x: muzzleX,
              y: muzzleY,
              vx: f.facing * 920,
              vy,
              radius: 16,
              life: 0.95,
              maxLife: 0.95,
              angle: Math.atan2(vy, f.facing * 920),
              hitCounts: {},
              hitCooldowns: {},
            });
            this.spawnHitBurst(muzzleX, muzzleY, '#67e8f9', 6, false);
            this.addParticle({
              x: muzzleX,
              y: muzzleY,
              vx: 0,
              vy: 0,
              size: 12,
              color: '#e0f2fe',
              alpha: 0.85,
              life: 0.14,
              maxLife: 0.14,
              gravity: 0,
              kind: 'ring',
              stretch: 42,
            });
            this.emitSound('gunshot', 0.9);
          }
        }
      } else if (move === 'uspecial') {
        // Spikey Balloon upward launch with spiky hitbox & airy rings
        if (this.state.tick % 2 === 0) {
          this.spawnAfterimage(f, '#67e8f9');
          this.addParticle({
            x: f.x + (Math.random() - 0.5) * 32,
            y: f.y - 12,
            vx: (Math.random() - 0.5) * 90,
            vy: 140 + Math.random() * 120,
            size: 6 + Math.random() * 5,
            color: Math.random() > 0.4 ? '#bae6fd' : '#67e8f9',
            alpha: 0.72,
            life: 0.28,
            maxLife: 0.28,
            gravity: -60,
            kind: 'smoke',
          });
        }
        if (crossed(0.14)) {
          this.addParticle({
            x: f.x,
            y: f.y - 38,
            vx: 0,
            vy: 0,
            size: 32,
            color: '#67e8f9',
            alpha: 0.8,
            life: 0.24,
            maxLife: 0.24,
            gravity: 0,
            kind: 'ring',
            stretch: 92,
          });
        }
        // Dragging multi-hit spiky balloon hitbox — ticks every 0.2s for the full duration!
        const timers = (f.dragHitTimers ??= {});
        for (const key of Object.keys(timers)) {
          const k = Number(key);
          timers[k] = Math.max(0, timers[k] - dt);
        }
        const isLast = t >= f.moveDuration - 0.08;
        const mColor = this.getSkinAttackColor(f, '#67e8f9');
        for (const h of this.getHostiles(f)) {
          if (h.respawnTimer > 0 || h.invulnTimer > 0) continue;
          if (Math.hypot(h.x - f.x, h.y - 34 - (f.y - 44)) < 76) {
            if ((timers[h.id] ?? 0) <= 0) {
              timers[h.id] = 0.2;
              const dir = h.x >= f.x ? 1 : -1;
              this.applyHit(
                f,
                h,
                isLast ? 7 : 3.2,
                isLast ? dir * 280 : (f.x - h.x) * 4,
                isLast ? -740 : Math.min(-260, f.vy * 0.72),
                isLast ? 0.4 : 0.22,
                isLast,
                mColor
              );
              this.emitSound('soul_touch', 0.9);
            } else {
              // Drag upward with Mahito's spiky balloon between 0.2s hits!
              h.x += (f.x - h.x) * Math.min(1, dt * 8);
              h.y += (f.y - 10 - h.y) * Math.min(1, dt * 6);
            }
          }
        }
      } else if (move === 'dspecial') {
        // Twin Green & Purple Mallets slamming downward!
        if (t >= 0.14 && t < 0.34) {
          f.vy = Math.max(f.vy, 900);
          if (this.state.tick % 2 === 0) {
            this.spawnAfterimage(f, t % 0.04 < 0.02 ? '#22c55e' : '#a855f7');
          }
        }
        if (crossed(0.32)) {
          this.addSlash({
            x: f.x + f.facing * 26,
            y: f.y - 26,
            angle: f.facing > 0 ? Math.PI * 0.15 : Math.PI * 0.85,
            radius: 132,
            arc: Math.PI * 1.45,
            width: 24,
            life: 0.24,
            maxLife: 0.24,
            style: 'hanami_root',
          });
          this.addSlash({
            x: f.x - f.facing * 26,
            y: f.y - 26,
            angle: f.facing > 0 ? Math.PI * 0.85 : Math.PI * 0.15,
            radius: 132,
            arc: Math.PI * 1.45,
            width: 24,
            life: 0.24,
            maxLife: 0.24,
            style: 'spirit_violet',
          });
          this.spawnHitBurst(f.x - 24, f.y - 12, '#22c55e', 14, true);
          this.spawnHitBurst(f.x + 24, f.y - 12, '#a855f7', 14, true);
          this.state.screenShake = Math.max(this.state.screenShake, 14);
          this.emitSound('hit_heavy', 1.35);
          for (const h of this.getHostiles(f)) {
            if (Math.hypot(h.x - f.x, h.y - f.y) < 150) {
              const dir = h.x >= f.x ? 1 : -1;
              this.applyHit(f, h, 15, dir * 680, -490, 0.54, true, '#a855f7');
              this.addFloatingText(h.x, h.y - 98, 'MALLET SLAM!', '#4ade80', 1.08);
            }
          }
        }
      }
    } else if (f.character === 'jogo') {
      // JOGO: Disaster Flames (Reworked!)
      if (move === 'nspecial') {
        // Normal Special: Continuous 1-second fire burst right in front of Jogo (0.1s attack interval!)
        if (crossed(0.1)) {
          this.projectilesPush({
            id: this.nextId++,
            ownerId: f.id,
            character: 'jogo',
            kind: 'fire_burst',
            x: f.x + f.facing * 98,
            y: f.y - 42,
            vx: f.facing * 1, // stores facing sign
            vy: 0,
            radius: 78,
            life: 1.0,
            maxLife: 1.0,
            angle: f.facing > 0 ? 0 : Math.PI,
            hitCounts: {},
            hitCooldowns: {},
            tickTimer: 0,
          });
          this.emitSound('fire_blast', 1.3);
        }
      } else if (move === 'sspecial') {
        // Forward Special: Homing Ember Insects that target opponent and explode on impact!
        for (const [m, yOff, vy] of [[0.09, -56, -150], [0.22, -32, 120]] as const) {
          if (crossed(m)) {
            this.projectilesPush({
              id: this.nextId++,
              ownerId: f.id,
              character: 'jogo',
              kind: 'ember',
              x: f.x + f.facing * 44,
              y: f.y + yOff,
              vx: f.facing * 440,
              vy,
              radius: 17,
              life: 2.8,
              maxLife: 2.8,
              angle: f.facing > 0 ? 0 : Math.PI,
              hitCounts: {},
              hitCooldowns: {},
              hopPhase: Math.random() * 6,
            });
            this.emitSound('fire_blast', 1.0);
          }
        }
      } else if (move === 'uspecial') {
        if (this.state.tick % 2 === 0) this.spawnHitBurst(f.x, f.y - 6, '#f97316', 3, false);
        if (t <= 0.26 && !f.moveHitTargets.includes(opp.id)) {
          this.checkMeleeHit(f, opp, 0, -48, 66, 70, 10, f.facing * 240, -680, 0.36, true);
        }
      } else if (move === 'dspecial') {
        // Down Special: Spawn a 2-second Lava Geyser in front of Jogo that knocks foes upward!
        if (crossed(0.16)) {
          const px = f.x + f.facing * 125;
          const py = f.y;
          this.projectilesPush({
            id: this.nextId++,
            ownerId: f.id,
            character: 'jogo',
            kind: 'lava_geyser',
            x: px,
            y: py,
            vx: 0,
            vy: 0,
            radius: 56,
            life: 2.0,
            maxLife: 2.0,
            angle: -Math.PI / 2,
            hitCounts: {},
            hitCooldowns: {},
            tickTimer: 0,
          });
          this.spawnHitBurst(px, py - 24, '#f97316', 18, true);
          this.addFloatingText(px, py - 125, 'LAVA GEYSER!', '#fb923c', 1.05);
          this.state.screenShake = Math.max(this.state.screenShake, 10);
          this.emitSound('fire_blast', 1.35);
        }
      }
    } else if (f.character === 'hanami') {
      // HANAMI: Disaster Plants (Reworked)
      if (move === 'nspecial') {
        // Launches 2 tumbling wooden ball projectiles forward!
        for (const [m, vy, spd] of [[0.08, -75, 620], [0.2, 25, 560]] as const) {
          if (crossed(m)) {
            this.projectilesPush({
              id: this.nextId++,
              ownerId: f.id,
              character: 'hanami',
              kind: 'wood_ball',
              x: f.x + f.facing * 48,
              y: f.y - 46,
              vx: f.facing * spd,
              vy,
              radius: 21,
              life: 1.9,
              maxLife: 1.9,
              angle: 0,
              hitCounts: {},
              hitCooldowns: {},
            });
            this.spawnHitBurst(f.x + f.facing * 46, f.y - 46, '#84cc16', 7, false);
          }
        }
      } else if (move === 'sspecial') {
        // Spawns walkable gnarled root bridge platforms extending forward for 5 seconds!
        if (crossed(0.14)) {
          const bridgeW = 240;
          const bx = f.facing > 0 ? f.x + 28 : f.x - 28 - bridgeW;
          const by = f.y - 16;
          this.addTempPlatform({
            id: `root_bridge_${this.nextId++}`,
            x: bx,
            y: by,
            w: bridgeW,
            h: 22,
            passthrough: true,
            style: 'root',
            ownerId: f.id,
            life: 5.0,
            maxLife: 5.0,
          });
          this.spawnHitBurst(bx + bridgeW * 0.5, by, '#4ade80', 16, true);
          this.addFloatingText(bx + bridgeW * 0.5, by - 26, 'ROOT BRIDGE (5s)', '#86efac', 0.9);
          for (const h of this.getHostiles(f)) {
            if (h.x >= bx - 16 && h.x <= bx + bridgeW + 16 && Math.abs(h.y - by) < 62) {
              this.applyHit(f, h, 8, f.facing * 260, -480, 0.28, false, '#4ade80');
            }
          }
        }
      } else if (move === 'uspecial') {
        // Spawns an organic upward root branch reaching ALL THE WAY up to where Hanami is!
        if (crossed(0.05)) {
          const branchW = 156;
          const baseBottom = Math.max(f.y + 180, f.groundY + 120);
          const bx = f.x - branchW * 0.5;
          const by = f.y + 4;
          this.addTempPlatform({
            id: `root_branch_${this.nextId++}`,
            x: bx,
            y: by,
            w: branchW,
            h: Math.max(90, baseBottom - by),
            passthrough: true,
            style: 'root',
            ownerId: f.id,
            life: 1.0,
            maxLife: 1.0,
            isBranch: true,
          });
          this.spawnHitBurst(f.x, f.y - 20, '#4ade80', 14, true);
          this.addFloatingText(f.x, f.y - 120, 'ROOT BRANCH!', '#86efac', 0.9);
        }
        // Stretch the branch top continuously up to Hanami's exact feet while rising!
        for (let i = this.state.tempPlatforms.length - 1; i >= 0; i--) {
          const plat = this.state.tempPlatforms[i];
          if (plat.isBranch && plat.ownerId === f.id) {
            const bottom = plat.y + plat.h;
            const desiredTop = f.y + 4;
            if (desiredTop < plat.y) {
              plat.y = desiredTop;
              plat.h = Math.max(90, bottom - plat.y);
            }
            plat.x += (f.x - plat.w * 0.5 - plat.x) * Math.min(1, dt * 7);
            plat.life = Math.max(plat.life ?? 0, 1.0);
            break;
          }
        }
        if (this.state.tick % 2 === 0) this.spawnHitBurst(f.x, f.y - 10, '#4ade80', 2, false);
        if (t <= 0.26 && !f.moveHitTargets.includes(opp.id)) {
          this.checkMeleeHit(f, opp, 0, -50, 62, 68, 9, f.facing * 180, -680, 0.34, false);
        }
      } else if (move === 'dspecial') {
        // Spawns a piercing root spike directly underneath the nearest opponent!
        if (crossed(0.18)) {
          const targetOpp = opp && opp.respawnTimer <= 0 && opp.id !== f.id ? opp : null;
          const rx = targetOpp ? targetOpp.x : f.x + f.facing * 150;
          const ry = targetOpp ? targetOpp.y - 8 : f.y - 8;
          this.addSlash({
            x: rx,
            y: ry - 48,
            angle: -Math.PI / 2,
            radius: 118,
            arc: 1.9,
            width: 28,
            life: 0.34,
            maxLife: 0.34,
            style: 'hanami_root',
            cross: true,
          });
          // Visual rising root spike column underneath opponent
          this.projectilesPush({
            id: this.nextId++,
            ownerId: f.id,
            character: 'hanami',
            kind: 'root_spike',
            x: rx,
            y: ry - 20,
            vx: 0,
            vy: -520,
            radius: 34,
            life: 0.42,
            maxLife: 0.42,
            angle: -Math.PI / 2,
            hitCounts: {},
            hitCooldowns: {},
          });
          this.spawnHitBurst(rx, ry, '#4ade80', 22, true);
          this.addFloatingText(rx, ry - 118, 'ROOT SPIKE!', '#86efac', 0.95);
          this.state.screenShake = Math.max(this.state.screenShake, 12);
          for (const h of this.getHostiles(f)) {
            if (Math.abs(h.x - rx) < 76 && h.y >= ry - 170 && h.y <= ry + 45) {
              this.applyHit(f, h, 14, (h.x >= f.x ? 1 : -1) * 240, -740, 0.48, true, '#4ade80');
            }
          }
        }
      }
    } else if (f.character === 'dagon') {
      // DAGON: Disaster Tides (Reworked)
      if (move === 'nspecial') {
        // Kept as-is: surging Tidal Wave!
        if (crossed(0.14)) {
          this.projectilesPush({
            id: this.nextId++,
            ownerId: f.id,
            character: 'dagon',
            kind: 'water_wave',
            x: f.x + f.facing * 56,
            y: f.y - 36,
            vx: f.facing * 580,
            vy: 0,
            radius: 40,
            life: 1.15,
            maxLife: 1.15,
            angle: f.facing > 0 ? 0 : Math.PI,
            hitCounts: {},
            hitCooldowns: {},
          });
        }
      } else if (move === 'sspecial') {
        // Sucks water inward from forward, slowly pulling enemies toward Dagon!
        if (crossed(0.08)) {
          this.projectilesPush({
            id: this.nextId++,
            ownerId: f.id,
            character: 'dagon',
            kind: 'water_suction',
            originX: f.x + f.facing * 42,
            originY: f.y - 40,
            x: f.x + f.facing * 265,
            y: f.y - 40,
            vx: f.facing * 1,
            vy: 0,
            radius: 170,
            life: 0.85,
            maxLife: 0.85,
            angle: f.facing > 0 ? 0 : Math.PI,
            hitCounts: {},
            hitCooldowns: {},
            tickTimer: 0,
          });
          this.addFloatingText(f.x, f.y - 102, 'WATER SUCTION!', '#38bdf8', 0.96);
        }
      } else if (move === 'uspecial') {
        // Spawns a glossy Water Bubble that traps enemies inside for 1s, then pops!
        if (crossed(0.08)) {
          this.projectilesPush({
            id: this.nextId++,
            ownerId: f.id,
            character: 'dagon',
            kind: 'water_bubble',
            x: f.x + f.facing * 18,
            y: f.y - 40,
            vx: f.facing * 110,
            vy: -40,
            radius: 56,
            life: 2.6,
            maxLife: 2.6,
            angle: 0,
            hitCounts: {},
            hitCooldowns: {},
            trappedTargetId: null,
          });
          this.addFloatingText(f.x, f.y - 104, 'WATER BUBBLE!', '#7dd3fc', 0.95);
        }
        if (this.state.tick % 2 === 0) this.spawnHitBurst(f.x, f.y - 8, '#38bdf8', 3, false);
      } else if (move === 'dspecial') {
        // Spawns a giant column of water crashing down from straight ABOVE Dagon!
        if (crossed(0.12)) {
          const sx = f.x + f.facing * 24;
          const sy = f.y - 340;
          this.projectilesPush({
            id: this.nextId++,
            ownerId: f.id,
            character: 'dagon',
            kind: 'water_slam',
            originX: sx,
            originY: f.y, // target impact Y
            x: sx,
            y: sy,
            vx: 0,
            vy: 1120,
            radius: 78,
            life: 0.9,
            maxLife: 0.9,
            angle: Math.PI / 2,
            hitCounts: {},
            hitCooldowns: {},
          });
          this.addFloatingText(sx, f.y - 155, 'SKY DELUGE!', '#38bdf8', 1.0);
        }
      }
    } else if (f.character === 'todo') {
      // AOI TODO: Boogie Woogie (with CE Rock Swap & Void Safety), Black Flash Dash, Fast CE Rock Throw
      if (move === 'nspecial') {
        if (crossed(0.1)) {
          if (this.isTooCloseToVoid(f, _stage)) {
            this.addFloatingText(f.x, f.y - 96, 'TOO CLOSE TO VOID!', '#94a3b8', 0.95);
            return;
          }
          this.addSlash({
            x: f.x,
            y: f.y - 38,
            angle: 0,
            radius: 76,
            arc: Math.PI * 1.9,
            width: 14,
            life: 0.22,
            maxLife: 0.22,
            style: 'todo_clap',
          });
          this.spawnHitBurst(f.x, f.y - 38, '#22d3ee', 16, false);

          // Check Todo's active cursed-energy rock first for iconic rock-swap Boogie Woogie!
          const { minX, maxX } = getStageOuterBounds(_stage);
          let swapRock: Projectile | null = null;
          for (let i = this.state.projectiles.length - 1; i >= 0; i--) {
            const p = this.state.projectiles[i];
            if (p.ownerId === f.id && p.kind === 'ce_rock' && p.life > 0.06) {
              const safeX = p.x >= minX - 45 && p.x <= maxX + 45;
              const safeY = p.y <= _stage.blastBounds.bottom - 320 && p.y <= 155;
              if (safeX && safeY) {
                swapRock = p;
                break;
              }
            }
          }

          if (swapRock) {
            const oldFx = f.x;
            const oldFy = f.y;
            const oldFvx = f.vx;
            const oldFvy = f.vy;
            f.x = swapRock.x;
            f.y = swapRock.y + 34;
            swapRock.x = oldFx;
            swapRock.y = oldFy - 38;
            f.vx = swapRock.vx * 0.28;
            f.vy = Math.min(0, swapRock.vy * 0.22);
            swapRock.vx = oldFvx * 0.35;
            swapRock.vy = oldFvy * 0.22 - 120;
            const nearOpp = this.findNearestOpponent(f);
            if (nearOpp) f.facing = nearOpp.x >= f.x ? 1 : -1;
            this.addSlash({
              x: f.x,
              y: f.y - 38,
              angle: 0,
              radius: 82,
              arc: Math.PI * 1.9,
              width: 16,
              life: 0.24,
              maxLife: 0.24,
              style: 'todo_clap',
            });
            this.spawnHitBurst(f.x, f.y - 38, '#22d3ee', 18, true);
            this.spawnHitBurst(swapRock.x, swapRock.y, '#ffffff', 14, false);
            this.addFloatingText(f.x, f.y - 102, 'ROCK SWAP!', '#22d3ee', 1.25);
            this.state.screenShake = Math.max(this.state.screenShake, 8);
            this.state.hitstopTimer = Math.max(this.state.hitstopTimer, 0.05);
          } else {
            const target = this.findNearestOpponent(f);
            if (target && target.respawnTimer <= 0 && target.invulnTimer <= 0) {
              const oldFx = f.x;
              const oldFy = f.y;
              const oldTx = target.x;
              const oldTy = target.y;
              const oldFvx = f.vx;
              const oldFvy = f.vy;
              f.x = oldTx;
              f.y = oldTy;
              target.x = oldFx;
              target.y = oldFy;
              f.vx = target.vx * 0.4;
              f.vy = target.vy * 0.4;
              target.vx = oldFvx * 0.4;
              target.vy = oldFvy * 0.4;
              target.hitstunTimer = Math.max(target.hitstunTimer, 0.34);
              target.hitFlashTimer = 0.14;
              f.facing = target.x >= f.x ? 1 : -1;
              this.addSlash({
                x: f.x,
                y: f.y - 38,
                angle: 0,
                radius: 82,
                arc: Math.PI * 1.9,
                width: 16,
                life: 0.24,
                maxLife: 0.24,
                style: 'todo_clap',
              });
              this.spawnHitBurst(f.x, f.y - 38, '#22d3ee', 18, true);
              this.spawnHitBurst(target.x, target.y - 38, '#ffffff', 14, false);
              this.addFloatingText(f.x, f.y - 102, 'BOOGIE WOOGIE!', '#22d3ee', 1.25);
              this.state.screenShake = Math.max(this.state.screenShake, 9);
              this.state.hitstopTimer = Math.max(this.state.hitstopTimer, 0.06);
            } else {
              this.addFloatingText(f.x, f.y - 96, 'CLAP!', '#22d3ee', 1.0);
            }
          }
        }
      } else if (move === 'sspecial') {
        // Dash attack like Yuji's with random growing Black Flash chance (drops if you don't keep hitting!)
        if (crossed(0.1)) {
          f.vx = f.facing * 720;
          this.emitSound('dash', 1.25);
          this.spawnDust(f.x, f.y, 6, -f.facing);
        }
        if (this.state.tick % 2 === 0) this.spawnAfterimage(f, '#22d3ee');
        if (t >= 0.09 && t <= 0.30) {
          for (const h of this.getHostiles(f)) {
            if (f.moveHitTargets.includes(h.id)) continue;
            const bfChance = f.blackFlashChance ?? 0.22;
            const rolledBlackFlash = Math.random() < bfChance;
            if (rolledBlackFlash) {
              const hit = this.checkMeleeHit(f, h, f.facing * 58, -42, 74, 60, 19, f.facing * 990, -450, 0.54, true);
              if (hit) {
                const streak = (f.blackFlashStreak ?? 0) + 1;
                f.blackFlashStreak = streak;
                f.blackFlashChance = Math.min(0.85, 0.22 + streak * 0.14);
                f.blackFlashDecayTimer = 5.5;
                const nextPct = Math.round(f.blackFlashChance * 100);
                this.state.hitstopTimer = 0.15;
                this.state.screenShake = 20;
                this.state.zoomTarget = { x: h.x, y: h.y - 40, strength: 1.35 };
                this.emitSound('black_flash', 1.5);
                this.addFloatingText(h.x, h.y - 110, `BLACK FLASH! (${nextPct}%)`, '#ef4444', 1.4);
                this.addSlash({
                  x: h.x,
                  y: h.y - 42,
                  angle: 0.35,
                  radius: 132,
                  arc: Math.PI * 1.6,
                  width: 28,
                  life: 0.28,
                  maxLife: 0.28,
                  style: 'yuji_flash',
                  cross: true,
                });
                this.spawnHitBurst(h.x, h.y - 42, '#ef4444', 24, true);
              }
            } else {
              const hit = this.checkMeleeHit(f, h, f.facing * 56, -40, 68, 54, 11, f.facing * 640, -270, 0.36, true);
              if (hit) {
                const nextStreak = Math.max(0, (f.blackFlashStreak ?? 0) - 1);
                f.blackFlashStreak = nextStreak;
                f.blackFlashChance = Math.max(0.22, 0.22 + nextStreak * 0.14);
                f.blackFlashDecayTimer = nextStreak > 0 ? 4.0 : 0;
                this.addSlash({
                  x: f.x + f.facing * 62,
                  y: f.y - 40,
                  angle: f.facing > 0 ? 0 : Math.PI,
                  radius: 82,
                  arc: Math.PI * 1.2,
                  width: 20,
                  life: 0.22,
                  maxLife: 0.22,
                  style: 'todo_clap',
                });
                this.spawnHitBurst(h.x, h.y - 40, '#22d3ee', 12, false);
              }
            }
          }
        }
      } else if (move === 'uspecial') {
        if (t <= 0.28 && !f.moveHitTargets.includes(opp.id)) {
          this.checkMeleeHit(f, opp, f.facing * 24, -52, 60, 68, 10, f.facing * 220, -680, 0.36, false);
        }
      } else if (move === 'dspecial') {
        // Fast cursed-energy-infused rock throw (can be swapped with Boogie Woogie!)
        if (crossed(0.06)) {
          this.spawnDust(f.x + f.facing * 22, f.y, 7, -f.facing);
          this.spawnHitBurst(f.x + f.facing * 26, f.y - 16, '#22d3ee', 10, false);
        }
        if (crossed(0.11)) {
          this.projectilesPush({
            id: this.nextId++,
            ownerId: f.id,
            character: 'todo',
            kind: 'ce_rock',
            x: f.x + f.facing * 50,
            y: f.y - 46,
            vx: f.facing * 940,
            vy: -155,
            radius: 23,
            life: 2.3,
            maxLife: 2.3,
            angle: 0,
            hitCounts: {},
            hitCooldowns: {},
          });
          this.emitSound('rock_throw', 1.4);
          this.state.screenShake = Math.max(this.state.screenShake, 5);
        }
      }
    } else if (f.character === 'nanami') {
      // KENTO NANAMI: 7:3 Ratio Technique & Collapse
      if (move === 'nspecial') {
        if (crossed(0.15)) {
          this.addSlash({
            x: f.x + f.facing * 72,
            y: f.y - 40,
            angle: f.facing > 0 ? 0 : Math.PI,
            radius: 96,
            arc: Math.PI * 1.15,
            width: 22,
            life: 0.22,
            maxLife: 0.22,
            style: 'nanami_ratio',
          });
          this.projectilesPush({
            id: this.nextId++,
            ownerId: f.id,
            character: 'nanami',
            kind: 'ratio_wave',
            x: f.x + f.facing * 56,
            y: f.y - 40,
            vx: f.facing * 790,
            vy: 0,
            radius: 28,
            life: 0.9,
            maxLife: 0.9,
            angle: f.facing > 0 ? 0 : Math.PI,
            hitCounts: {},
            hitCooldowns: {},
          });
        }
      } else if (move === 'sspecial') {
        if (t >= 0.1 && t <= 0.3 && !f.moveHitTargets.includes(opp.id)) {
          if (this.checkMeleeHit(f, opp, f.facing * 68, -40, 74, 48, 13, f.facing * 680, -290, 0.4, true)) {
            this.addFloatingText(opp.x, opp.y - 96, '7 : 3!', '#facc15', 1.2);
            this.emitSound('ratio_crit', 1.2);
            this.addSlash({
              x: f.x + f.facing * 78,
              y: f.y - 40,
              angle: f.facing > 0 ? 0 : Math.PI,
              radius: 92,
              arc: Math.PI * 1.3,
              width: 24,
              life: 0.24,
              maxLife: 0.24,
              style: 'nanami_ratio',
            });
          }
        }
      } else if (move === 'uspecial') {
        if (t <= 0.28 && !f.moveHitTargets.includes(opp.id)) {
          this.checkMeleeHit(f, opp, f.facing * 26, -54, 62, 70, 10, f.facing * 210, -690, 0.36, false);
        }
      } else if (move === 'dspecial') {
        if (crossed(0.2)) {
          this.addSlash({
            x: f.x,
            y: f.y - 18,
            angle: 0,
            radius: 145,
            arc: Math.PI * 1.9,
            width: 24,
            life: 0.26,
            maxLife: 0.26,
            style: 'nanami_ratio',
          });
          this.spawnHitBurst(f.x, f.y - 12, '#facc15', 22, true);
          this.state.screenShake = Math.max(this.state.screenShake, 14);
          for (const h of this.getHostiles(f)) {
            if (Math.hypot(h.x - f.x, h.y - f.y) < 165) {
              const dir = h.x >= f.x ? 1 : -1;
              this.applyHit(f, h, 14, dir * 520, -660, 0.45, true, '#facc15');
            }
          }
        }
      }
    } else if (f.character === 'maki') {
      // MAKI ZENIN: Heavenly Restriction & Cursed Tools
      if (move === 'nspecial') {
        if (crossed(0.11)) {
          this.addSlash({
            x: f.x + f.facing * 64,
            y: f.y - 40,
            angle: f.facing > 0 ? 0 : Math.PI,
            radius: 90,
            arc: Math.PI * 1.25,
            width: 20,
            life: 0.2,
            maxLife: 0.2,
            style: 'maki_steel',
          });
          this.projectilesPush({
            id: this.nextId++,
            ownerId: f.id,
            character: 'maki',
            kind: 'cloud_wave',
            x: f.x + f.facing * 52,
            y: f.y - 40,
            vx: f.facing * 880,
            vy: 0,
            radius: 26,
            life: 0.72,
            maxLife: 0.72,
            angle: f.facing > 0 ? 0 : Math.PI,
            hitCounts: {},
            hitCooldowns: {},
          });
        }
      } else if (move === 'sspecial') {
        if (this.state.tick % 2 === 0) this.spawnAfterimage(f, '#34d399');
        if (t >= 0.05 && t <= 0.28 && !f.moveHitTargets.includes(opp.id)) {
          if (this.checkMeleeHit(f, opp, f.facing * 64, -40, 74, 50, 12, f.facing * 670, -260, 0.36, true)) {
            this.addSlash({
              x: f.x + f.facing * 72,
              y: f.y - 40,
              angle: f.facing > 0 ? -0.25 : Math.PI + 0.25,
              radius: 108,
              arc: Math.PI * 1.4,
              width: 22,
              life: 0.2,
              maxLife: 0.2,
              style: 'maki_steel',
              cross: true,
            });
          }
        }
      } else if (move === 'uspecial') {
        if (t <= 0.28 && !f.moveHitTargets.includes(opp.id)) {
          this.checkMeleeHit(f, opp, f.facing * 24, -56, 62, 74, 9, f.facing * 210, -710, 0.34, false);
        }
      } else if (move === 'dspecial') {
        if (crossed(0.16)) {
          this.addSlash({
            x: f.x,
            y: f.y - 34,
            angle: 0,
            radius: 138,
            arc: Math.PI * 1.9,
            width: 24,
            life: 0.22,
            maxLife: 0.22,
            style: 'maki_steel',
            cross: true,
          });
          this.spawnHitBurst(f.x, f.y - 32, '#34d399', 18, true);
          this.state.screenShake = Math.max(this.state.screenShake, 10);
          for (const h of this.getHostiles(f)) {
            if (Math.hypot(h.x - f.x, h.y - 32 - (f.y - 32)) < 152) {
              const dir = h.x >= f.x ? 1 : -1;
              this.applyHit(f, h, 13, dir * 560, -540, 0.42, true, '#34d399');
            }
          }
        }
      }
    } else if (f.character === 'yuta') {
      // YUTA OKKOTSU (with RIKA!)
      if (move === 'nspecial') {
        if (crossed(0.14)) {
          // Send Rika surging forward!
          this.projectilesPush({
            id: this.nextId++,
            ownerId: f.id,
            character: 'yuta',
            kind: 'rika_strike',
            x: f.x + f.facing * 64,
            y: f.y - 46,
            vx: f.facing * 790,
            vy: 0,
            radius: 36,
            life: 0.88,
            maxLife: 0.88,
            angle: f.facing > 0 ? 0 : Math.PI,
            hitCounts: {},
            hitCooldowns: {},
          });
          this.spawnHitBurst(f.x + f.facing * 50, f.y - 46, '#e879f9', 14, false);
        }
      } else if (move === 'sspecial') {
        if (this.state.tick % 2 === 0) this.spawnAfterimage(f, '#e879f9');
        if (t >= 0.08 && t <= 0.3 && !f.moveHitTargets.includes(opp.id)) {
          if (this.checkMeleeHit(f, opp, f.facing * 68, -40, 74, 52, 12, f.facing * 650, -300, 0.38, true)) {
            this.addSlash({
              x: f.x + f.facing * 74,
              y: f.y - 40,
              angle: f.facing > 0 ? 0 : Math.PI,
              radius: 98,
              arc: Math.PI * 1.35,
              width: 24,
              life: 0.22,
              maxLife: 0.22,
              style: 'yuta_love',
            });
          }
        }
      } else if (move === 'uspecial') {
        if (this.state.tick % 2 === 0) this.spawnHitBurst(f.x, f.y - 28, '#e879f9', 3, false);
        if (t <= 0.28 && !f.moveHitTargets.includes(opp.id)) {
          this.checkMeleeHit(f, opp, f.facing * 20, -54, 68, 74, 10, f.facing * 200, -700, 0.36, false);
        }
      } else if (move === 'dspecial') {
        // Cursed Speech: "DON'T MOVE!" — wide stunning dark-violet sonic ring!
        if (crossed(0.16)) {
          this.addSlash({
            x: f.x,
            y: f.y - 38,
            angle: 0,
            radius: 175,
            arc: Math.PI * 1.95,
            width: 20,
            life: 0.28,
            maxLife: 0.28,
            style: 'yuta_love',
          });
          this.addFloatingText(f.x, f.y - 104, "DON'T MOVE!", '#e879f9', 1.25);
          this.spawnHitBurst(f.x, f.y - 38, '#e879f9', 22, true);
          this.state.screenShake = Math.max(this.state.screenShake, 10);
          for (const h of this.getHostiles(f)) {
            if (Math.hypot(h.x - f.x, h.y - 38 - (f.y - 38)) < 185) {
              this.applyHit(f, h, 9, (h.x >= f.x ? 1 : -1) * 90, -120, 0.92, false, '#e879f9');
              h.shockTimer = Math.max(h.shockTimer, 0.85);
            }
          }
        }
      }
    } else {
      // 12 New Fighters driven cleanly by NEW_FIGHTER_SPECS
      const spec = getNewFighterSpec(f.character);
      if (spec) {
        if (move === 'nspecial') {
          if (crossed(0.14)) {
            this.projectilesPush({
              id: this.nextId++,
              ownerId: f.id,
              character: f.character,
              kind: spec.projKind,
              x: f.x + f.facing * 52,
              y: f.y - 42,
              vx: f.facing * spec.projSpeed,
              vy: 0,
              radius: spec.projRadius,
              life: 0.95,
              maxLife: 0.95,
              angle: f.facing > 0 ? 0 : Math.PI,
              hitCounts: {},
              hitCooldowns: {},
            });
            this.spawnHitBurst(f.x + f.facing * 44, f.y - 42, spec.accent, 10, false);
            if (spec.projText) {
              this.addFloatingText(f.x, f.y - 98, spec.projText, spec.accent, 1.15);
            }
          }
        } else if (move === 'sspecial') {
          if (this.state.tick % 2 === 0) this.spawnAfterimage(f, spec.accent);
          if (t >= 0.06 && t <= 0.3) {
            for (const h of this.getHostiles(f)) {
              if (!f.moveHitTargets.includes(h.id)) {
                if (
                  this.checkMeleeHit(
                    f,
                    h,
                    f.facing * 64,
                    -40,
                    72,
                    50,
                    spec.rushDmg,
                    f.facing * (spec.rushSpeed + 100),
                    -270,
                    0.38,
                    true
                  )
                ) {
                  this.addSlash({
                    x: f.x + f.facing * 70,
                    y: f.y - 40,
                    angle: f.facing > 0 ? 0 : Math.PI,
                    radius: 96,
                    arc: Math.PI * 1.25,
                    width: 22,
                    life: 0.22,
                    maxLife: 0.22,
                    style: spec.slashStyle,
                    cross: f.character === 'miwa' || f.character === 'kashimo',
                  });
                }
              }
            }
          }
        } else if (move === 'uspecial') {
          if (this.state.tick % 2 === 0) this.spawnHitBurst(f.x, f.y - 24, spec.accent, 3, false);
          if (t <= 0.28) {
            for (const h of this.getHostiles(f)) {
              if (!f.moveHitTargets.includes(h.id)) {
                this.checkMeleeHit(f, h, f.facing * 18, -52, 64, 72, 9, f.facing * 200, -690, 0.35, false);
              }
            }
          }
        } else if (move === 'dspecial') {
          if (crossed(0.16)) {
            this.addSlash({
              x: f.x,
              y: f.y - 36,
              angle: 0,
              radius: spec.dspecStun ? 168 : 144,
              arc: Math.PI * 1.95,
              width: 22,
              life: 0.28,
              maxLife: 0.28,
              style: spec.slashStyle,
              cross: f.character === 'miwa' || f.character === 'kurourushi',
            });
            this.addFloatingText(f.x, f.y - 102, spec.dspecCallout, spec.accent, 1.2);
            this.spawnHitBurst(f.x, f.y - 36, spec.accent, 20, true);
            this.state.screenShake = Math.max(this.state.screenShake, 10);
            const radius = spec.dspecStun ? 178 : 156;
            for (const h of this.getHostiles(f)) {
              if (Math.hypot(h.x - f.x, h.y - 36 - (f.y - 36)) < radius) {
                const dir = h.x >= f.x ? 1 : -1;
                if (spec.dspecStun) {
                  this.applyHit(f, h, spec.dspecDmg, dir * 130, -140, 0.85, false, spec.accent);
                  h.shockTimer = Math.max(h.shockTimer, 0.82);
                } else {
                  this.applyHit(f, h, spec.dspecDmg, dir * 560, -520, 0.44, true, spec.accent);
                }
              }
            }
          }
        }
      }
    }

    if (f.moveTimer >= f.moveDuration) {
      f.activeMove = null;
      f.nueRideActive = false;
    }
  }

  private projectilesPush(p: Projectile): void {
    this.state.projectiles.push({
      ...p,
      originX: p.originX ?? p.x,
      originY: p.originY ?? p.y,
    });
  }

  private checkMeleeHit(
    attacker: FighterState,
    target: FighterState,
    ox: number,
    oy: number,
    rx: number,
    ry: number,
    damage: number,
    baseVx: number,
    baseVy: number,
    stun: number,
    heavy: boolean
  ): boolean {
    if (target.invulnTimer > 0 || target.respawnTimer > 0) return false;
    const hx = attacker.x + ox;
    const hy = attacker.y + oy;
    const tx = target.x;
    const ty = target.y - target.h * 0.5;

    const hitX = Math.abs(tx - hx) <= rx + target.w * 0.35;
    const hitY = Math.abs(ty - hy) <= ry + target.h * 0.35;
    if (!hitX || !hitY) return false;

    attacker.moveHitTargets.push(target.id);
    this.applyHit(attacker, target, damage, baseVx, baseVy, stun, heavy);
    return true;
  }

  private applyHit(
    attacker: FighterState,
    target: FighterState,
    damage: number,
    baseVx: number,
    baseVy: number,
    baseStun: number,
    heavy: boolean,
    overrideColor?: string,
    bypassShield = false
  ): void {
    // Safety: teammates on the same positive team never hurt each other (EXCEPT rogue Mahoraga!)
    if (
      attacker.id !== target.id &&
      !attacker.isMahoraga &&
      !target.isMahoraga &&
      attacker.team > 0 &&
      attacker.team === target.team
    ) {
      return;
    }
    // Smash Bros Shield Block! Drains shield HP over time and breaks into dizzy stun at 0.
    if (target.shielding && !bypassShield) {
      const shieldDrain = damage * 2.1;
      target.shieldHp = Math.max(0, target.shieldHp - shieldDrain);
      target.vx += (baseVx === 0 ? attacker.facing : Math.sign(baseVx)) * (heavy ? 240 : 140);
      target.hudShakeTimer = 0.08;
      this.spawnHitBurst(target.x, target.y - 40, '#7dd3fc', heavy ? 10 : 5, false);
      if (target.shieldHp <= 0) {
        this.triggerShieldBreak(target);
      } else {
        this.addFinalMeter(target, 2.2);
        this.emitSound('shield_hit', heavy ? 1.2 : 0.9);
      }
      return;
    }

    // Release any grab link when a fighter takes damage
    this.releaseGrabPair(target);

    const stats = CHAR_STATS[target.character];
    const jackpotMult = (attacker.jackpotTimer ?? 0) > 0 ? 1.25 : 1.0;
    const mahoMult = attacker.isMahoraga ? 1.35 : 1.0;
    const dealtDamage = Math.round(damage * jackpotMult * mahoMult * 10) / 10;
    target.percent = Math.min(999, target.percent + dealtDamage);
    if (target.isCurse && target.hp !== undefined) {
      target.hp = Math.max(0, target.hp - dealtDamage);
    }
    attacker.damageDealt += dealtDamage;

    // Track live Domain Clash damage!
    if (this.state.domainClash) {
      const c = this.state.domainClash;
      if (attacker.id === c.casterAId) c.damageA += dealtDamage;
      else if (attacker.id === c.casterBId) c.damageB += dealtDamage;
    }

    // Build Final Smash meter (G) + Domain meter (T) + Mahito's Soul Stock bar on every hit!
    if (!attacker.isCurse) {
      this.addFinalMeter(attacker, Math.min(20, 4 + dealtDamage * 0.95));
      if (attacker.hasDomain) {
        attacker.domainMeter = Math.min(100, attacker.domainMeter + Math.min(20, 5 + dealtDamage * 1.1));
      }
      if (attacker.character === 'mahito') {
        const prevSoul = attacker.transfigureMeter ?? 0;
        const nextSoul = Math.min(100, prevSoul + (heavy ? 26 : 18));
        attacker.transfigureMeter = nextSoul;
        if (prevSoul < 100 && nextSoul >= 100) {
          this.addFloatingText(attacker.x, attacker.y - 104, 'SOUL READY! (K)', '#67e8f9', 1.08);
          this.spawnHitBurst(attacker.x, attacker.y - 44, '#67e8f9', 10, false);
        }
      }
    }
    if (!target.isCurse) {
      this.addFinalMeter(target, Math.min(9, 1.8 + dealtDamage * 0.35));
      if (target.hasDomain) {
        target.domainMeter = Math.min(100, target.domainMeter + Math.min(11, 2.2 + dealtDamage * 0.45));
      }
    }

    // Smash knockback formula scaling cleanly with % damage (Bosses & Mahoraga have extra knockback resistance!)
    const bossResist = target.isBoss ? 0.55 : target.isMahoraga ? 0.65 : target.curseKind === 'brute' ? 0.72 : 1.0;
    const kbScale = ((1 + target.percent * 0.0112) / stats.weight) * bossResist;
    target.vx = baseVx * (0.68 + kbScale * 0.42);
    target.vy = baseVy * (0.68 + kbScale * 0.42);
    target.grounded = false;
    target.activeMove = null;
    target.nueRideActive = false;
    target.rush = null;
    target.hitstunTimer = Math.max(target.hitstunTimer, baseStun * (0.85 + target.percent * 0.0045));
    target.hitFlashTimer = heavy ? 0.16 : 0.1;
    target.hudShakeTimer = heavy ? 0.24 : 0.14;
    target.lastKnockbackBy = attacker.id;
    target.squashX = 0.72;
    target.squashY = 1.26;

    const baseFxColor =
      overrideColor ??
      (attacker.character === 'gojo'
        ? '#38bdf8'
        : attacker.character === 'yuji'
        ? '#f87171'
        : attacker.character === 'megumi'
        ? '#2dd4bf'
        : attacker.character === 'nobara'
        ? '#f472b6'
        : attacker.character === 'mahito'
        ? '#67e8f9'
        : attacker.character === 'jogo'
        ? '#f97316'
        : attacker.character === 'hanami'
        ? '#4ade80'
        : attacker.character === 'dagon'
        ? '#38bdf8'
        : attacker.character === 'todo'
        ? '#22d3ee'
        : attacker.character === 'nanami'
        ? '#facc15'
        : attacker.character === 'maki'
        ? '#34d399'
        : attacker.character === 'yuta'
        ? '#e879f9'
        : getNewFighterSpec(attacker.character)?.accent ?? '#ffffff');
    const fxColor = this.getSkinAttackColor(attacker, baseFxColor);
    this.spawnHitBurst(target.x, target.y - 38, fxColor, heavy ? 16 : 8, heavy);
    this.addFloatingText(
      target.x + (Math.random() - 0.5) * 18,
      target.y - 84,
      `+${damage}%`,
      heavy ? '#fde047' : '#f8fafc',
      heavy ? 1.18 : 0.92
    );

    if (heavy) {
      this.state.hitstopTimer = Math.max(this.state.hitstopTimer, 0.085);
      this.state.screenShake = Math.max(this.state.screenShake, 12);
      this.emitSound('hit_heavy', 1.25);
    } else {
      this.state.hitstopTimer = Math.max(this.state.hitstopTimer, 0.038);
      this.state.screenShake = Math.max(this.state.screenShake, 4.5);
      this.emitSound('hit_light', 0.95);
    }
  }

  private updateProjectiles(stage: StageDef, dt: number): void {
    const survivors: Projectile[] = [];

    for (const p of this.state.projectiles) {
      p.life -= dt;
      p.angle += dt * (p.kind === 'blue' ? 7 : p.kind === 'purple' ? 11 : 0);

      // Slow down Lapse: Blue so it hovers gently as an escapable hazard
      if (p.kind === 'blue') {
        p.vx *= Math.pow(0.18, dt);
        p.vy *= Math.pow(0.18, dt);
      }

      // Rabbit Escape: auto-target nearest hostile with lively hopping!
      if (p.kind === 'rabbit') {
        p.hopPhase = (p.hopPhase ?? 0) + dt * 13;
        const ownerForRabbit = this.findFighterById(p.ownerId);
        const foe = ownerForRabbit ? this.findNearestOpponent(ownerForRabbit) : undefined;
        if (foe && foe.respawnTimer <= 0 && foe.id !== p.ownerId) {
          const offsetAngle = (p.id % 7) * ((Math.PI * 2) / 7) + p.hopPhase * 0.12;
          const aimX = foe.x + Math.cos(offsetAngle) * 18;
          const aimY = foe.y - 34 + Math.sin(offsetAngle) * 14 - Math.abs(Math.sin(p.hopPhase)) * 10;
          const rdx = aimX - p.x;
          const rdy = aimY - p.y;
          const rlen = Math.hypot(rdx, rdy) || 1;
          const speed = rlen > 90 ? 550 : 390;
          p.vx += ((rdx / rlen) * speed - p.vx) * Math.min(1, dt * 8.5);
          p.vy += ((rdy / rlen) * speed - p.vy) * Math.min(1, dt * 8.5);
          p.angle = p.vx >= 0 ? 0 : Math.PI;
        }
      }

      // Gravity arc & spin for Yuji's/Todo's cursed-energy rock & Hanami's wooden balls
      if (p.kind === 'ce_rock' || p.kind === 'wood_ball') {
        const grav = p.kind === 'wood_ball' ? 680 : p.character === 'todo' ? 540 : 1180;
        p.vy += grav * dt;
        p.angle += dt * (p.kind === 'wood_ball' ? 9 : p.character === 'todo' ? 14 : 11) * Math.sign(p.vx || 1);
        if (p.kind === 'ce_rock' && p.character === 'todo' && this.state.tick % 2 === 0) {
          this.addParticle({
            x: p.x + (Math.random() - 0.5) * 14,
            y: p.y + (Math.random() - 0.5) * 14,
            vx: -p.vx * 0.12,
            vy: (Math.random() - 0.5) * 40,
            size: 5 + Math.random() * 4,
            color: Math.random() > 0.4 ? '#22d3ee' : '#a5f3fc',
            alpha: 0.85,
            life: 0.2,
            maxLife: 0.2,
            gravity: 0,
            kind: 'spark',
          });
        }
      } else if (p.kind === 'flower_beam') {
        // Real continuous THICK yellow-gold laser beam anchored to Hanami's shoulder flower — SUPERCHARGED in Hanami's Domain!
        const ownerBeam = this.findFighterById(p.ownerId);
        if (ownerBeam && ownerBeam.pose !== 'ko') {
          const inOwnDomain = this.state.domains.some(
            (d) =>
              d.ownerId === ownerBeam.id &&
              d.effect === 'blossom_domain' &&
              d.startupTimer <= 0 &&
              Math.hypot(ownerBeam.x - d.x, ownerBeam.y - 38 - d.y) <= d.radius
          );
          p.inDomain = inOwnDomain || Boolean(p.inDomain);
          p.radius = p.inDomain ? 108 : 74;
          const dir = p.vx >= 0 ? 1 : -1;
          const beamLen = p.inDomain ? 1320 : 1200;
          p.originX = ownerBeam.x + dir * 26;
          p.originY = ownerBeam.y - 60;
          p.x = p.originX + dir * beamLen;
          p.y = p.originY;
          p.angle = dir > 0 ? 0 : Math.PI;
          p.tickTimer = (p.tickTimer ?? 0) - dt;
          if (p.tickTimer <= 0) {
            p.tickTimer = p.inDomain ? 0.12 : 0.14;
            const beamCol = this.getSkinAttackColor(ownerBeam, '#facc15');
            this.state.screenShake = Math.max(this.state.screenShake, p.inDomain ? 14 : 9);
            for (const h of this.getHostiles(ownerBeam)) {
              if (h.respawnTimer > 0 || h.invulnTimer > 0) continue;
              const segDist = this.distanceToSegment(h.x, h.y - 38, p.originX, p.originY, p.x, p.y);
              if (segDist <= p.radius + 32) {
                this.applyHit(
                  ownerBeam,
                  h,
                  p.inDomain ? 11.5 : 6.5,
                  dir * (p.inDomain ? 920 : 660),
                  p.inDomain ? -340 : -240,
                  p.inDomain ? 0.34 : 0.24,
                  true,
                  beamCol,
                  true
                );
                this.spawnHitBurst(h.x, h.y - 38, beamCol, p.inDomain ? 18 : 12, true);
              }
            }
          }
        }
      } else if (p.kind === 'ember') {
        // Homing Ember Insects buzz aggressively toward the nearest opponent!
        p.hopPhase = (p.hopPhase ?? 0) + dt * 18;
        const ownerEmber = this.findFighterById(p.ownerId);
        const foe = ownerEmber ? this.findNearestOpponent(ownerEmber) : undefined;
        if (foe && foe.respawnTimer <= 0 && foe.id !== p.ownerId) {
          const edx = foe.x - p.x;
          const edy = foe.y - 40 - p.y;
          const elen = Math.hypot(edx, edy) || 1;
          const speed = 560;
          p.vx += ((edx / elen) * speed - p.vx) * Math.min(1, dt * 6.5);
          p.vy += ((edy / elen) * speed - p.vy) * Math.min(1, dt * 6.5);
          p.angle = Math.atan2(p.vy, p.vx);
        }
      } else if (p.kind === 'transfigured_human') {
        // Homing Transfigured Human mutant minion rushing opponents across the arena!
        p.hopPhase = (p.hopPhase ?? 0) + dt * 14;
        const ownerTh = this.findFighterById(p.ownerId);
        const foe = ownerTh ? this.findNearestOpponent(ownerTh) : undefined;
        if (foe && foe.respawnTimer <= 0 && foe.id !== p.ownerId) {
          const dxT = foe.x - p.x;
          const dyT = foe.y - 34 - p.y;
          const distT = Math.hypot(dxT, dyT) || 1;
          const spd = 430;
          p.vx += ((dxT / distT) * spd - p.vx) * Math.min(1, dt * 6.2);
          p.vy += ((dyT / distT) * spd - p.vy) * Math.min(1, dt * 4.5);
          p.angle = p.vx >= 0 ? 0 : Math.PI;
        }
      } else if (p.kind === 'fire_burst') {
        // Stays anchored directly in front of Jogo for 1 second!
        const ownerFire = this.findFighterById(p.ownerId);
        const fireCol = this.getSkinAttackColor(ownerFire, '#f97316');
        if (ownerFire && ownerFire.pose !== 'ko') {
          p.x = ownerFire.x + ownerFire.facing * 98;
          p.y = ownerFire.y - 42;
          p.angle = ownerFire.facing > 0 ? 0 : Math.PI;
        }
        p.tickTimer = (p.tickTimer ?? 0) - dt;
        if (ownerFire && p.tickTimer <= 0) {
          p.tickTimer = 0.1; // Exact 0.1s attack interval!
          for (const h of this.getHostiles(ownerFire)) {
            if (h.respawnTimer > 0 || h.invulnTimer > 0) continue;
            if (Math.abs(h.x - p.x) < 105 && Math.abs((h.y - 38) - p.y) < 62) {
              this.applyHit(ownerFire, h, 2.2, ownerFire.facing * 120, -90, 0.12, false, fireCol);
            }
          }
          if (this.state.tick % 3 === 0) {
            this.spawnHitBurst(p.x + (Math.random() - 0.5) * 46, p.y + (Math.random() - 0.5) * 28, fireCol, 3, false);
          }
        }
      } else if (p.kind === 'lava_geyser') {
        // Stays erupting for 2 seconds, launching anyone inside straight UP!
        p.tickTimer = (p.tickTimer ?? 0) - dt;
        const ownerLava = this.findFighterById(p.ownerId);
        const lavaCol = this.getSkinAttackColor(ownerLava, '#fb923c');
        if (this.state.tick % 3 === 0) {
          this.addParticle({
            x: p.x + (Math.random() - 0.5) * 62,
            y: p.y - 20,
            vx: (Math.random() - 0.5) * 90,
            vy: -420 - Math.random() * 260,
            size: 6 + Math.random() * 6,
            color: lavaCol,
            alpha: 0.9,
            life: 0.34,
            maxLife: 0.34,
            gravity: 480,
            kind: 'spark',
          });
        }
        if (ownerLava && p.tickTimer <= 0) {
          p.tickTimer = 0.18;
          for (const h of this.getHostiles(ownerLava)) {
            if (h.respawnTimer > 0 || h.invulnTimer > 0) continue;
            if (Math.abs(h.x - p.x) < p.radius + 14 && h.y >= p.y - 230 && h.y <= p.y + 30) {
              const pushDir = h.x >= p.x ? 1 : -1;
              this.applyHit(ownerLava, h, 4.5, pushDir * 150, -760, 0.28, true, lavaCol);
              this.addFloatingText(h.x, h.y - 98, 'ERUPTED!', lavaCol, 0.95);
            }
          }
        }
      } else if (p.kind === 'water_suction') {
        // Sucks water inward from forward, slowly dragging enemies toward Dagon!
        const ownerSuc = this.findFighterById(p.ownerId);
        const sCol = this.getSkinAttackColor(ownerSuc, '#38bdf8');
        if (ownerSuc && ownerSuc.pose !== 'ko') {
          const dir = ownerSuc.facing;
          p.originX = ownerSuc.x + dir * 42;
          p.originY = ownerSuc.y - 40;
          p.x = p.originX + dir * 265;
          p.y = p.originY;
          p.angle = dir > 0 ? 0 : Math.PI;
          p.tickTimer = (p.tickTimer ?? 0) - dt;
          for (const h of this.getHostiles(ownerSuc)) {
            if (h.respawnTimer > 0 || h.invulnTimer > 0) continue;
            const relX = (h.x - p.originX) * dir;
            const relY = Math.abs(h.y - 38 - p.originY);
            if (relX > -12 && relX < 390 && relY < 118) {
              // Gentle steady inward suction pull toward Dagon!
              h.vx += -dir * 420 * dt;
              h.vy += (p.originY - (h.y - 38)) * 1.4 * dt;
              if (p.tickTimer <= 0 && relX < 190) {
                this.applyHit(ownerSuc, h, 1.8, -dir * 120, -60, 0.1, false, sCol);
              }
            }
          }
          if (p.tickTimer <= 0) p.tickTimer = 0.24;
          if (this.state.tick % 2 === 0) {
            const distR = 80 + Math.random() * 240;
            this.addParticle({
              x: p.originX + dir * distR,
              y: p.originY + (Math.random() - 0.5) * 86,
              vx: -dir * (380 + Math.random() * 140),
              vy: (Math.random() - 0.5) * 40,
              size: 4 + Math.random() * 3,
              color: Math.random() > 0.4 ? sCol : '#e0f2fe',
              alpha: 0.85,
              life: 0.26,
              maxLife: 0.26,
              gravity: 0,
              kind: 'line',
              angle: dir > 0 ? Math.PI : 0,
            });
          }
        }
      } else if (p.kind === 'water_bubble') {
        // Floating water bubble that traps enemies for 1 second then pops!
        if (p.trappedTargetId != null) {
          const trapped = this.findFighterById(p.trappedTargetId);
          if (trapped && trapped.pose !== 'ko' && (trapped.bubbleTrappedTimer ?? 0) > 0) {
            p.x = trapped.x;
            p.y = trapped.y - 38;
            p.vx = 0;
            p.vy = 0;
          } else {
            p.life = 0;
          }
        } else {
          p.vy += Math.sin(this.state.tick * 0.2 + p.id) * 60 * dt;
          p.vx *= Math.pow(0.25, dt);
          const ownerBub = this.findFighterById(p.ownerId);
          if (ownerBub) {
            for (const h of this.getHostiles(ownerBub)) {
              if (h.respawnTimer > 0 || h.invulnTimer > 0 || (h.bubbleTrappedTimer ?? 0) > 0) continue;
              if (Math.hypot(h.x - p.x, h.y - 38 - p.y) < p.radius + 26) {
                h.bubbleTrappedTimer = 1.0;
                h.bubbleTrappedBy = ownerBub.id;
                p.trappedTargetId = h.id;
                p.life = 1.02;
                p.maxLife = 1.02;
                this.spawnHitBurst(h.x, h.y - 38, this.getSkinAttackColor(ownerBub, '#7dd3fc'), 12, false);
                this.addFloatingText(h.x, h.y - 102, 'TRAPPED!', '#7dd3fc', 1.05);
                this.emitSound('water_surge', 1.15);
                break;
              }
            }
          }
        }
      } else if (p.kind === 'water_slam') {
        // Crashing water column slamming straight down from above Dagon!
        const ownerSlam = this.findFighterById(p.ownerId);
        const slamCol = this.getSkinAttackColor(ownerSlam, '#38bdf8');
        const impactY = p.originY ?? p.y;
        p.y += p.vy * dt;
        if (this.state.tick % 2 === 0) {
          this.addParticle({
            x: p.x + (Math.random() - 0.5) * p.radius,
            y: p.y - 20,
            vx: (Math.random() - 0.5) * 90,
            vy: -120,
            size: 6,
            color: slamCol,
            alpha: 0.85,
            life: 0.22,
            maxLife: 0.22,
            gravity: 340,
            kind: 'spark',
          });
        }
        if (p.y >= impactY - 12) {
          this.spawnHitBurst(p.x, impactY - 16, slamCol, 28, true);
          this.spawnHitBurst(p.x, impactY - 16, '#e0f2fe', 16, true);
          this.addParticle({
            x: p.x,
            y: impactY - 12,
            vx: 0,
            vy: 0,
            size: 40,
            color: slamCol,
            alpha: 0.92,
            life: 0.3,
            maxLife: 0.3,
            gravity: 0,
            kind: 'ring',
            stretch: 195,
          });
          this.state.screenShake = Math.max(this.state.screenShake, 16);
          this.emitSound('wave_crash', 1.45);
          if (ownerSlam) {
            for (const h of this.getHostiles(ownerSlam)) {
              if (h.respawnTimer > 0 || h.invulnTimer > 0) continue;
              if (Math.abs(h.x - p.x) < 138 && h.y >= impactY - 170 && h.y <= impactY + 45) {
                const dir = h.x >= p.x ? 1 : -1;
                this.applyHit(ownerSlam, h, 15, dir * 520, -560, 0.44, true, slamCol);
                this.addFloatingText(h.x, h.y - 102, 'CRUSHED!', '#7dd3fc', 1.05);
              }
            }
          }
          continue; // Consumed on impact!
        }
      } else if (p.kind === 'magma_meteor') {
        p.angle += dt * 4;
      } else if (p.kind === 'shinigami_fish') {
        const ownerFish = this.findFighterById(p.ownerId);
        const foe = ownerFish ? this.findNearestOpponent(ownerFish) : undefined;
        if (foe && foe.respawnTimer <= 0 && foe.id !== p.ownerId) {
          const dxF = foe.x - p.x;
          const dyF = foe.y - 38 - p.y;
          const lenF = Math.hypot(dxF, dyF) || 1;
          const spd = 560;
          p.vx += ((dxF / lenF) * spd - p.vx) * Math.min(1, dt * 4.5);
          p.vy += ((dyF / lenF) * spd - p.vy) * Math.min(1, dt * 5.0);
          p.angle = Math.atan2(p.vy, p.vx);
        }
      }

      if (
        p.kind !== 'fire_burst' &&
        p.kind !== 'lava_geyser' &&
        p.kind !== 'flower_beam' &&
        p.kind !== 'water_suction' &&
        p.kind !== 'water_slam'
      ) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }

      // Meteor explodes into a massive volcanic blast when slamming into ANY solid ground!
      if (p.kind === 'magma_meteor') {
        const hitFloor = stage.platforms.some(
          (plat) => !plat.passthrough && p.x >= plat.x && p.x <= plat.x + plat.w && p.y + p.radius * 0.65 >= plat.y && p.y - p.radius < plat.y + plat.h
        );
        if (hitFloor) {
          const ownerMet = this.findFighterById(p.ownerId);
          this.spawnHitBurst(p.x, p.y, '#f97316', 44, true);
          this.spawnHitBurst(p.x, p.y, '#fde047', 26, true);
          this.addParticle({
            x: p.x,
            y: p.y,
            vx: 0,
            vy: 0,
            size: 64,
            color: '#f97316',
            alpha: 0.95,
            life: 0.42,
            maxLife: 0.42,
            gravity: 0,
            kind: 'ring',
            stretch: 320,
          });
          this.addParticle({
            x: p.x,
            y: p.y,
            vx: 0,
            vy: 0,
            size: 38,
            color: '#fef08a',
            alpha: 0.95,
            life: 0.34,
            maxLife: 0.34,
            gravity: 0,
            kind: 'ring',
            stretch: 240,
          });
          this.state.screenShake = Math.max(this.state.screenShake, 32);
          this.state.zoomTarget = { x: p.x, y: p.y - 40, strength: 1.5 };
          this.emitSound('fire_blast', 1.6);
          if (ownerMet) {
            for (const h of this.getHostiles(ownerMet)) {
              if (h.respawnTimer > 0 || h.invulnTimer > 0) continue;
              if (Math.hypot(h.x - p.x, h.y - 38 - p.y) < 260) {
                const dir = h.x >= p.x ? 1 : -1;
                this.applyHit(ownerMet, h, 36, dir * 1160, -720, 0.78, true, '#f97316', true);
                this.addFloatingText(h.x, h.y - 110, 'METEOR BLAST!', '#fde047', 1.3);
              }
            }
          }
          continue; // Meteor consumed on huge ground explosion!
        }
      }

      // Rich energy trail sparks for beams, ultimates, bullets, and elemental blasts
      if (this.state.tick % 2 === 0) {
        const ownerPart = this.findFighterById(p.ownerId);
        const baseBeamColor =
          p.kind === 'love_beam'
            ? '#f0abfc'
            : p.kind === 'granite_blast'
            ? '#22d3ee'
            : p.kind === 'mecha_beam'
            ? '#38bdf8'
            : p.kind === 'flower_beam'
            ? '#facc15'
            : p.kind === 'fire_arrow'
            ? '#fb923c'
            : p.kind === 'hollow_200' || p.kind === 'purple'
            ? '#c084fc'
            : p.kind === 'red'
            ? '#f87171'
            : p.kind === 'lightning_bolt'
            ? '#67e8f9'
            : p.kind === 'uzumaki'
            ? '#a855f7'
            : p.kind === 'transfigure'
            ? '#67e8f9'
            : p.kind === 'ember' || p.kind === 'magma_meteor'
            ? '#fb923c'
            : p.kind === 'water_wave'
            ? '#38bdf8'
            : p.kind === 'ratio_wave'
            ? '#facc15'
            : p.kind === 'wood_ball'
            ? '#a3e635'
            : null;
        const beamColor = baseBeamColor ? this.getSkinAttackColor(ownerPart, baseBeamColor) : null;
        if (beamColor) {
          this.addParticle({
            x: p.x + (Math.random() - 0.5) * p.radius * 0.9,
            y: p.y + (Math.random() - 0.5) * p.radius * 0.9,
            vx: -p.vx * 0.08 + (Math.random() - 0.5) * 90,
            vy: -p.vy * 0.08 + (Math.random() - 0.5) * 90,
            size: p.kind === 'love_beam' || p.kind === 'hollow_200' || p.kind === 'fire_arrow' ? 5.5 : 3.5,
            color: Math.random() > 0.72 ? '#ffffff' : beamColor,
            alpha: 0.85,
            life: 0.22,
            maxLife: 0.22,
            gravity: 0,
            kind: 'line',
            angle: Math.atan2(p.vy, p.vx),
          });
        }
      }

      // Update cooldowns
      for (const k of Object.keys(p.hitCooldowns)) {
        const num = Number(k);
        p.hitCooldowns[num] -= dt;
        if (p.hitCooldowns[num] <= 0) delete p.hitCooldowns[num];
      }

      let consumed = false;
      const owner = this.findFighterById(p.ownerId);
      const targets = owner ? this.getHostiles(owner) : [];

      for (const target of targets) {
        if (consumed) break;
        if (target.respawnTimer > 0 || target.invulnTimer > 0) continue;
        const tx = target.x;
        const ty = target.y - target.h * 0.5;
        const dx = p.x - tx;
        const dy = p.y - ty;
        const dist = Math.hypot(dx, dy);

        if (p.kind === 'curse_orb' && owner) {
          if (dist < p.radius + 26) {
            const dir = p.vx >= 0 ? 1 : -1;
            this.applyHit(owner, target, 10, dir * 430, -240, 0.3, false, '#a855f7');
            this.spawnHitBurst(p.x, p.y, '#a855f7', 10, false);
            consumed = true;
          }
          continue;
        }

        if (!owner) continue;

        if (p.kind === 'blue') {
          const pullR = p.pullRadius ?? 210;
          // BALANCED & ESCAPABLE suction:
          // - Only pulls within pullR
          // - Respects blueEscapeImmunity (granted on dodge or after max tug ticks!)
          // - Gentle pull force so holding away / jumping easily escapes!
          if (dist < pullR && target.blueEscapeImmunity <= 0 && dist > 18) {
            const falloff = 1 - dist / pullR;
            const pullStrength = 330 * (0.45 + falloff * 0.65); // Easily beaten by 500px/s run speed or jump!
            target.vx += (dx / dist) * pullStrength * dt * 2.1;
            target.vy += (dy / dist) * pullStrength * dt * 1.15;
          }

          // Light chip ticks — after 2 hits, grant escape burst + immunity so NO infinite trap!
          if (dist < p.radius + 26 && !p.hitCooldowns[target.id] && target.blueEscapeImmunity <= 0) {
            const hits = (p.hitCounts[target.id] ?? 0) + 1;
            p.hitCounts[target.id] = hits;
            p.hitCooldowns[target.id] = 0.42;

            if (hits >= 2) {
              // Final pop pushes the target OUT cleanly and grants immunity!
              const pushDir = target.x >= p.x ? 1 : -1;
              this.applyHit(owner, target, 6, pushDir * 440, -340, 0.24, false);
              target.blueEscapeImmunity = 0.9;
              target.bluePullCount = 0;
              this.addFloatingText(target.x, target.y - 98, 'ESCAPED', '#7dd3fc', 0.95);
              this.emitSound('escape', 1.0);
            } else {
              this.applyHit(owner, target, 4, (dx / Math.max(1, dist)) * 120, -140, 0.14, false);
            }
          }
        } else if (p.kind === 'red') {
          if (dist < p.radius + 32) {
            const dir = p.vx >= 0 ? 1 : -1;
            this.applyHit(owner, target, 15, dir * 820, -390, 0.46, true);
            consumed = true;
          }
        } else if (p.kind === 'purple') {
          if (dist < p.radius + 34 && !p.hitCooldowns[target.id]) {
            const dir = p.vx >= 0 ? 1 : -1;
            this.applyHit(owner, target, 22, dir * 980, -480, 0.56, true);
            p.hitCooldowns[target.id] = 0.6;
            this.state.zoomTarget = { x: target.x, y: target.y - 40, strength: 1.1 };
            consumed = true;
          }
        } else if (p.kind === 'hollow_200') {
          if (dist < p.radius + 36 && !p.hitCooldowns[target.id]) {
            const dir = p.vx >= 0 ? 1 : -1;
            this.applyHit(owner, target, 36, dir * 1240, -560, 0.72, true, '#c084fc', true);
            p.hitCooldowns[target.id] = 0.8;
            this.state.zoomTarget = { x: target.x, y: target.y - 40, strength: 1.4 };
            this.state.screenShake = Math.max(this.state.screenShake, 28);
            this.spawnHitBurst(target.x, target.y - 40, '#c084fc', 28, true);
            this.emitSound('purple_boom', 1.5);
          }
        } else if (p.kind === 'dismantle') {
          if (dist < p.radius + 28) {
            const dir = p.vx >= 0 ? 1 : -1;
            this.applyHit(owner, target, 11, dir * 560, -280, 0.3, true);
            this.addSlash({
              x: target.x,
              y: target.y - 40,
              angle: p.angle,
              radius: 78,
              arc: 1.9,
              width: 22,
              life: 0.2,
              maxLife: 0.2,
              style: 'sukuna',
            });
            consumed = true;
          }
        } else if (p.kind === 'dog') {
          if (dist < p.radius + 28) {
            const dir = p.vx >= 0 ? 1 : -1;
            this.applyHit(owner, target, 10, dir * 520, -340, 0.32, true, '#2dd4bf');
            this.addSlash({
              x: target.x,
              y: target.y - 36,
              angle: p.angle,
              radius: 72,
              arc: 1.8,
              width: 18,
              life: 0.18,
              maxLife: 0.18,
              style: 'megumi_shadow',
            });
            consumed = true;
          }
        } else if (p.kind === 'nue') {
          if (dist < p.radius + 32) {
            const dir = p.vx >= 0 ? 1 : -1;
            this.applyHit(owner, target, 12, dir * 610, -260, 0.36, true, '#facc15');
            this.emitSound('nue_zap', 1.25);
            this.spawnHitBurst(target.x, target.y - 40, '#facc15', 14, true);
            consumed = true;
          }
        } else if (p.kind === 'wave') {
          if (dist < p.radius + 30 && !p.hitCooldowns[target.id]) {
            const dir = p.vx >= 0 ? 1 : -1;
            this.applyHit(owner, target, 13, dir * 580, -560, 0.38, true, '#2dd4bf');
            p.hitCooldowns[target.id] = 0.5;
          }
        } else if (p.kind === 'rabbit') {
          if (dist < p.radius + 26) {
            if (target.shielding) {
              if (!p.hitCooldowns[target.id]) {
                p.hitCooldowns[target.id] = 0.48;
                target.shieldHp = Math.max(0, target.shieldHp - 4);
                this.spawnHitBurst(target.x, target.y - 36, '#7dd3fc', 3, false);
                if (target.shieldHp <= 0) this.triggerShieldBreak(target);
                else this.emitSound('shield_hit', 0.65);
              }
            } else {
              // Pin target still inside the rabbit swarm and rapidly nibble them!
              target.vx *= 0.22;
              target.vy = Math.min(target.vy, 60);
              if (!p.hitCooldowns[target.id]) {
                p.hitCooldowns[target.id] = 0.48;
                target.percent = Math.min(999, target.percent + 2);
                owner.damageDealt += 2;
                this.addFinalMeter(owner, 2.2);
                target.activeMove = null;
                target.hitstunTimer = Math.max(target.hitstunTimer, 0.14);
                target.hitFlashTimer = 0.08;
                target.hudShakeTimer = 0.08;
                this.spawnHitBurst(target.x + (Math.random() - 0.5) * 26, target.y - 34 + (Math.random() - 0.5) * 20, '#f8fafc', 3, false);
                this.emitSound('rabbit_nip', 0.85);
              }
            }
          }
        } else if (p.kind === 'nail') {
          if (dist < p.radius + 26) {
            const dir = p.vx >= 0 ? 1 : -1;
            target.nailMarkTimer = 5.5;
            this.applyHit(owner, target, 5, dir * 240, -140, 0.2, false, '#f472b6');
            this.emitSound('nail_shot', 0.9);
            consumed = true;
          }
        } else if (p.kind === 'hairpin') {
          if (dist < p.radius + 30) {
            const dir = p.vx >= 0 ? 1 : -1;
            target.nailMarkTimer = 5.5;
            this.applyHit(owner, target, 13, dir * 740, -390, 0.44, true, '#f472b6');
            this.addSlash({
              x: p.x,
              y: p.y,
              angle: p.angle,
              radius: 92,
              arc: 3.1,
              width: 24,
              life: 0.24,
              maxLife: 0.24,
              style: 'nobara_rose',
              cross: true,
            });
            this.spawnHitBurst(p.x, p.y, '#f472b6', 18, true);
            this.state.screenShake = Math.max(this.state.screenShake, 10);
            this.emitSound('hairpin_pop', 1.35);
            consumed = true;
          }
        } else if (p.kind === 'ce_rock') {
          if (dist < p.radius + 28) {
            const dir = p.vx >= 0 ? 1 : -1;
            this.applyHit(owner, target, 12, dir * 680, -340, 0.42, true, '#22d3ee');
            this.spawnHitBurst(p.x, p.y, '#94a3b8', 12, true);
            this.spawnHitBurst(p.x, p.y, '#22d3ee', 8, false);
            this.state.screenShake = Math.max(this.state.screenShake, 8);
            this.emitSound('rock_break', 1.35);
            consumed = true;
          }
        } else if (p.kind === 'transfigure') {
          if (dist < p.radius + 26) {
            const dir = p.vx >= 0 ? 1 : -1;
            this.applyHit(owner, target, 7, dir * 420, -200, 0.26, false, '#67e8f9');
            this.spawnHitBurst(p.x, p.y, '#67e8f9', 9, false);
            consumed = true;
          }
        } else if (p.kind === 'transfigured_human') {
          if (dist < p.radius + 32 && !p.hitCooldowns[target.id]) {
            p.hitCooldowns[target.id] = 0.58;
            const dir = target.x >= p.x ? 1 : -1;
            this.applyHit(owner, target, 7, dir * 320, -220, 0.24, false, '#67e8f9');
            this.spawnHitBurst(target.x, target.y - 34, '#67e8f9', 8, false);
            this.emitSound('soul_touch', 0.9);
          }
        } else if (p.kind === 'ember') {
          // Homing Ember Insect explodes in an AoE fireball on impact!
          if (dist < p.radius + 30) {
            this.spawnHitBurst(p.x, p.y, '#f97316', 22, true);
            this.addParticle({
              x: p.x,
              y: p.y,
              vx: 0,
              vy: 0,
              size: 20,
              color: '#fde047',
              alpha: 0.95,
              life: 0.24,
              maxLife: 0.24,
              gravity: 0,
              kind: 'ring',
              stretch: 118,
            });
            this.state.screenShake = Math.max(this.state.screenShake, 12);
            this.emitSound('fire_blast', 1.3);
            for (const h of this.getHostiles(owner)) {
              if (h.respawnTimer > 0 || h.invulnTimer > 0) continue;
              if (Math.hypot(h.x - p.x, h.y - 38 - p.y) < 105) {
                const dir = h.x >= p.x ? 1 : -1;
                this.applyHit(owner, h, 10, dir * 560, -340, 0.34, true, '#f97316');
              }
            }
            consumed = true;
          }
        } else if (p.kind === 'magma_meteor') {
          // Huge volcanic explosion on impact with a fighter!
          if (dist < p.radius + 40) {
            this.spawnHitBurst(p.x, p.y, '#f97316', 44, true);
            this.spawnHitBurst(p.x, p.y, '#fde047', 26, true);
            this.addParticle({
              x: p.x,
              y: p.y,
              vx: 0,
              vy: 0,
              size: 64,
              color: '#f97316',
              alpha: 0.95,
              life: 0.42,
              maxLife: 0.42,
              gravity: 0,
              kind: 'ring',
              stretch: 320,
            });
            this.addParticle({
              x: p.x,
              y: p.y,
              vx: 0,
              vy: 0,
              size: 38,
              color: '#fef08a',
              alpha: 0.95,
              life: 0.34,
              maxLife: 0.34,
              gravity: 0,
              kind: 'ring',
              stretch: 240,
            });
            this.state.screenShake = Math.max(this.state.screenShake, 32);
            this.emitSound('fire_blast', 1.6);
            this.state.zoomTarget = { x: p.x, y: p.y, strength: 1.5 };
            for (const h of this.getHostiles(owner)) {
              if (h.respawnTimer > 0 || h.invulnTimer > 0) continue;
              if (Math.hypot(h.x - p.x, h.y - 38 - p.y) < 260) {
                const dir = h.x >= p.x ? 1 : -1;
                this.applyHit(owner, h, 36, dir * 1160, -720, 0.78, true, '#f97316', true);
                this.addFloatingText(h.x, h.y - 110, 'METEOR BLAST!', '#fde047', 1.3);
              }
            }
            consumed = true;
          }
        } else if (p.kind === 'wood_ball') {
          if (dist < p.radius + 26) {
            const dir = p.vx >= 0 ? 1 : -1;
            this.applyHit(owner, target, 7, dir * 420, -280, 0.28, false, this.getSkinAttackColor(owner, '#84cc16'));
            this.spawnHitBurst(p.x, p.y, this.getSkinAttackColor(owner, '#a3e635'), 10, false);
            this.emitSound('rock_break', 1.0);
            consumed = true;
          }
        } else if (p.kind === 'root_spike') {
          if (dist < p.radius + 28) {
            const dir = p.vx >= 0 ? 1 : -1;
            this.applyHit(owner, target, p.radius > 25 ? 12 : 6, dir * 480, -340, 0.32, p.radius > 25, this.getSkinAttackColor(owner, '#4ade80'));
            this.spawnHitBurst(p.x, p.y, this.getSkinAttackColor(owner, '#4ade80'), 10, false);
            consumed = p.radius <= 25;
          }
        } else if (p.kind === 'flower_beam') {
          // Handled via continuous ray-segment collision above!
        } else if (p.kind === 'water_wave') {
          if (dist < p.radius + 32 && !p.hitCooldowns[target.id]) {
            const dir = p.vx >= 0 ? 1 : -1;
            this.applyHit(owner, target, p.radius > 48 ? 16 : 11, dir * 680, -340, 0.38, true, '#38bdf8', p.radius > 48);
            p.hitCooldowns[target.id] = 0.42;
            this.spawnHitBurst(p.x, p.y, '#38bdf8', 12, false);
          }
        } else if (p.kind === 'water_bubble' || p.kind === 'water_suction' || p.kind === 'water_slam') {
          // Handled above in dedicated update blocks!
        } else if (p.kind === 'shinigami_fish') {
          if (dist < p.radius + 26) {
            const dir = p.vx >= 0 ? 1 : -1;
            const sc = p.fishScale ?? 1;
            const fishDmg = Math.round((4.5 + sc * 2.5) * 10) / 10;
            this.applyHit(
              owner,
              target,
              fishDmg,
              dir * (260 + sc * 120),
              -(170 + sc * 60),
              sc >= 1.8 ? 0.34 : 0.22,
              sc >= 1.8,
              p.fishColor ?? '#38bdf8'
            );
            this.spawnHitBurst(p.x, p.y, p.fishColor ?? '#38bdf8', sc >= 1.8 ? 16 : 8, sc >= 1.8);
            consumed = true;
          }
        } else if (p.kind === 'ratio_wave') {
          if (dist < p.radius + 32 && !p.hitCooldowns[target.id]) {
            const dir = p.vx >= 0 ? 1 : -1;
            const big = p.radius > 38;
            this.applyHit(owner, target, big ? 17 : 12, dir * (big ? 860 : 620), big ? -480 : -300, big ? 0.5 : 0.36, true, '#facc15', big);
            p.hitCooldowns[target.id] = 0.42;
            this.emitSound('ratio_crit', big ? 1.35 : 1.05);
            this.addFloatingText(target.x, target.y - 96, '7 : 3 CRIT!', '#facc15', big ? 1.25 : 1.0);
            this.spawnHitBurst(p.x, p.y, '#facc15', big ? 18 : 10, big);
          }
        } else if (p.kind === 'cloud_wave') {
          if (dist < p.radius + 28 && !p.hitCooldowns[target.id]) {
            const dir = p.vx >= 0 ? 1 : -1;
            this.applyHit(owner, target, 10, dir * 560, -250, 0.32, false, '#34d399');
            p.hitCooldowns[target.id] = 0.35;
            this.emitSound('blade_clang', 1.1);
            this.spawnHitBurst(p.x, p.y, '#34d399', 10, false);
          }
        } else if (p.kind === 'rika_strike') {
          if (dist < p.radius + 32 && !p.hitCooldowns[target.id]) {
            const dir = p.vx >= 0 ? 1 : -1;
            this.applyHit(owner, target, 12, dir * 610, -340, 0.4, true, '#e879f9');
            p.hitCooldowns[target.id] = 0.4;
            this.spawnHitBurst(p.x, p.y, '#e879f9', 14, true);
          }
        } else if (p.kind === 'love_beam') {
          if (dist < p.radius + 46 && !p.hitCooldowns[target.id]) {
            const dir = p.vx >= 0 ? 1 : -1;
            this.applyHit(owner, target, 34, dir * 1240, -520, 0.72, true, '#e879f9', true);
            p.hitCooldowns[target.id] = 0.48;
            this.spawnHitBurst(p.x, p.y, '#f0abfc', 28, true);
            this.state.screenShake = Math.max(this.state.screenShake, 22);
          }
        } else if (p.kind === 'fire_arrow') {
          // Sukuna's Fuga: Fire Arrow — erupts into a colossal flame pillar on hit!
          if (dist < p.radius + 38) {
            consumed = true;
            this.emitSound('purple_boom', 1.5);
            this.state.screenShake = Math.max(this.state.screenShake, 28);
            this.spawnHitBurst(p.x, p.y, '#f97316', 36, true);
            this.spawnHitBurst(p.x, p.y, '#fef08a', 22, true);
            this.addSlash({ x: p.x, y: p.y, angle: 0, radius: 195, arc: Math.PI * 1.98, width: 34, life: 0.36, maxLife: 0.36, style: 'fire_gold' });
            this.addFloatingText(p.x, p.y - 90, 'FUGA!!', '#fb923c', 1.45);
            for (const h of this.getHostiles(owner)) {
              if (Math.hypot(h.x - p.x, h.y - 38 - p.y) < 225) {
                const dir = h.x >= p.x ? 1 : -1;
                this.applyHit(owner, h, 35, dir * 1180, -590, 0.74, true, '#fb923c', true);
              }
            }
            break;
          }
        } else {
          // Generic handler for the 12 new fighters' projectiles & beam Final Smashes
          const spec = getNewFighterSpec(p.character);
          if (spec && dist < p.radius + 30 && !p.hitCooldowns[target.id]) {
            const dir = p.vx >= 0 ? 1 : -1;
            const isBeamFinal = p.radius >= 54;
            this.applyHit(
              owner,
              target,
              isBeamFinal ? spec.finalDmg : spec.projDmg,
              dir * (isBeamFinal ? 1160 : 580),
              isBeamFinal ? -520 : -260,
              isBeamFinal ? 0.68 : 0.36,
              isBeamFinal || p.radius >= 26,
              spec.accent,
              isBeamFinal
            );
            p.hitCooldowns[target.id] = isBeamFinal ? 0.48 : 0.36;
            this.spawnHitBurst(p.x, p.y, spec.accent, isBeamFinal ? 26 : 12, isBeamFinal);
            if (!isBeamFinal && p.kind === 'revolver_shot') consumed = true;
          }
        }
      }

      // Ambient trail particles
      if ((p.kind === 'purple' || p.kind === 'hollow_200') && this.state.tick % 2 === 0) {
        const spread = p.kind === 'hollow_200' ? 120 : 44;
        this.addParticle({
          x: p.x + (Math.random() - 0.5) * spread,
          y: p.y + (Math.random() - 0.5) * spread,
          vx: (Math.random() - 0.5) * 110,
          vy: (Math.random() - 0.5) * 110,
          size: (p.kind === 'hollow_200' ? 9 : 5) + Math.random() * 6,
          color: Math.random() > 0.4 ? '#c084fc' : '#f0abfc',
          alpha: 0.9,
          life: 0.24,
          maxLife: 0.24,
          gravity: 0,
          kind: 'spark',
        });
      }

      const b = stage.blastBounds;
      const outOfBounds = p.x < b.left || p.x > b.right || p.y < b.top || p.y > b.bottom;
      if (!consumed && p.life > 0 && !outOfBounds) {
        survivors.push(p);
      } else if (p.kind === 'blue' && !consumed) {
        this.spawnHitBurst(p.x, p.y, '#38bdf8', 8, false);
      }
    }

    this.state.projectiles = survivors;
  }

  private checkBlastZone(f: FighterState, stage: StageDef): void {
    if (f.respawnTimer > 0) return;
    const b = stage.blastBounds;

    let side: 'left' | 'right' | 'top' | 'bottom' | null = null;
    if (f.x < b.left) side = 'left';
    else if (f.x > b.right) side = 'right';
    else if (f.y < b.top) side = 'top';
    else if (f.y > b.bottom) side = 'bottom';

    if (!side) return;

    if (f.isCurse) {
      this.defeatCurse(f, true);
      return;
    }

    const beamColor =
      f.character === 'gojo'
        ? '#38bdf8'
        : f.character === 'yuji'
        ? '#f87171'
        : f.character === 'megumi'
        ? '#2dd4bf'
        : f.character === 'nobara'
        ? '#f472b6'
        : f.character === 'mahito'
        ? '#67e8f9'
        : f.character === 'jogo'
        ? '#f97316'
        : f.character === 'hanami'
        ? '#4ade80'
        : f.character === 'dagon'
        ? '#38bdf8'
        : f.character === 'todo'
        ? '#22d3ee'
        : f.character === 'nanami'
        ? '#facc15'
        : f.character === 'maki'
        ? '#34d399'
        : f.character === 'yuta'
        ? '#e879f9'
        : getNewFighterSpec(f.character)?.accent ?? '#ef4444';
    this.state.koBeams.push({
      id: this.nextId++,
      x: clamp(f.x, b.left + 30, b.right - 30),
      y: clamp(f.y, b.top + 30, b.bottom - 30),
      side,
      color: beamColor,
      life: 0.75,
      maxLife: 0.75,
    });

    this.state.screenShake = 20;
    this.emitSound('ko', 1.45);

    const killer = this.findFighterById(f.lastKnockbackBy) ?? this.state.fighters.find((o) => o.id !== f.id && o.pose !== 'ko');
    if (killer && !killer.isCurse && !killer.isShadowClone && !killer.isTransfiguredHuman && !killer.isMahoraga) killer.kos++;

    // Summons (Transfigured Human / Mahoraga) simply die when knocked out of the arena — never affect match win/loss!
    if (f.isTransfiguredHuman || f.isMahoraga) {
      f.stocks = 0;
      f.pose = 'ko';
      return;
    }

    if (this.state.mode === 'practice') {
      const spawn = stage.spawns[f.id % stage.spawns.length] ?? { x: 0, y: 130 };
      this.respawnFighterInstant(f, spawn.x, spawn.y - 120, f.id === 0 ? 1 : -1);
      f.grounded = false;
      f.respawnTimer = 0.85;
      f.invulnTimer = 1.0;
      this.emitSound('respawn', 1);
      return;
    }

    f.stocks--;
    if (f.stocks <= 0) {
      f.pose = 'ko';
      const alivePlayers = this.state.fighters.filter(
        (p) => !p.isCurse && !p.isShadowClone && !p.isTransfiguredHuman && !p.isMahoraga && p.stocks > 0 && p.pose !== 'ko'
      );
      if (this.state.mode === 'wave') {
        if (alivePlayers.length === 0) {
          this.state.status = 'finished';
          this.state.winnerId = null;
        }
        return;
      }
      if (alivePlayers.length === 0) {
        this.state.status = 'finished';
        this.state.winnerId = null;
      } else if (alivePlayers.length === 1) {
        this.state.status = 'finished';
        this.state.winnerId = alivePlayers[0].id;
      } else {
        // Team victory check: if everyone still alive shares the same positive team, match ends!
        const firstTeam = alivePlayers[0].team;
        if (firstTeam > 0 && alivePlayers.every((p) => p.team === firstTeam)) {
          this.state.status = 'finished';
          this.state.winnerId = alivePlayers[0].id;
        }
      }
      return;
    }

    // Respawn on hovering platform
    const spawn = stage.spawns[f.id % stage.spawns.length] ?? { x: 0, y: 120 };
    this.respawnFighterInstant(f, spawn.x, spawn.y - 150, spawn.x <= 0 ? 1 : -1);
    f.grounded = false;
    f.respawnTimer = 1.9;
    f.invulnTimer = 2.1;
    this.emitSound('respawn', 1);
  }

  private finishByTimeout(): void {
    const players = this.state.fighters.filter(
      (f) => !f.isCurse && !f.isShadowClone && !f.isTransfiguredHuman && !f.isMahoraga
    );
    this.state.status = 'finished';
    if (players.length === 0) {
      this.state.winnerId = null;
      return;
    }
    players.sort((a, b) => {
      if (b.stocks !== a.stocks) return b.stocks - a.stocks;
      return a.percent - b.percent;
    });
    const first = players[0];
    const second = players[1];
    if (second && first.stocks === second.stocks && first.percent === second.percent) {
      this.state.winnerId = null;
    } else {
      this.state.winnerId = first.id;
    }
  }

  private updateEffects(dt: number): void {
    // Slashes
    for (let i = this.state.slashes.length - 1; i >= 0; i--) {
      this.state.slashes[i].life -= dt;
      if (this.state.slashes[i].life <= 0) this.state.slashes.splice(i, 1);
    }

    // Particles
    for (let i = this.state.particles.length - 1; i >= 0; i--) {
      const p = this.state.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.state.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += p.gravity * dt;
      if (p.kind === 'ring' && p.stretch) {
        p.size += (p.stretch - p.size) * Math.min(1, dt * 14);
      }
    }

    // Floating damage text
    for (let i = this.state.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.state.floatingTexts[i];
      ft.life -= dt;
      ft.y += ft.vy * dt;
      ft.vy *= Math.pow(0.18, dt);
      if (ft.life <= 0) this.state.floatingTexts.splice(i, 1);
    }

    // KO Beams
    for (let i = this.state.koBeams.length - 1; i >= 0; i--) {
      this.state.koBeams[i].life -= dt;
      if (this.state.koBeams[i].life <= 0) this.state.koBeams.splice(i, 1);
    }

    // Final Smash flash & banner decay
    if (this.state.finalFlashTimer > 0) {
      this.state.finalFlashTimer = Math.max(0, this.state.finalFlashTimer - dt);
    }
    if (this.state.finalBanner) {
      this.state.finalBanner.timer -= dt;
      if (this.state.finalBanner.timer <= 0) this.state.finalBanner = null;
    }
    if (this.state.domainBanner) {
      this.state.domainBanner.timer -= dt;
      if (this.state.domainBanner.timer <= 0) this.state.domainBanner = null;
    }
    if (this.state.waveBanner) {
      this.state.waveBanner.timer -= dt;
      if (this.state.waveBanner.timer <= 0) this.state.waveBanner = null;
    }
  }

  private tryCastDomain(f: FighterState): void {
    const def = DOMAIN_DEFS[f.character];
    if (!def || f.domainMeter < 100) return;

    f.domainMeter = 0;
    f.invulnTimer = Math.max(f.invulnTimer, 0.9);
    f.pose = 'final_smash';
    f.vx = 0;
    f.vy = Math.min(f.vy, 0);

    // Check if overlapping an active or starting enemy Domain -> TRIGGER 5-SECOND DOMAIN CLASH!
    if (!this.state.domainClash) {
      const other = this.state.domains.find(
        (d) =>
          d.ownerId !== f.id &&
          Math.hypot(f.x - d.x, f.y - 38 - d.y) < d.radius + def.radius * 0.95
      );
      if (other) {
        const otherFighter = this.findFighterById(other.ownerId);
        const cx = (other.x + f.x) * 0.5;
        const cy = (other.y + (f.y - 38)) * 0.5;
        const clashRadius = 310;
        const trappedIds: number[] = [other.ownerId, f.id];
        for (const fighter of this.state.fighters) {
          if (fighter.pose === 'ko') continue;
          if (!trappedIds.includes(fighter.id) && Math.hypot(fighter.x - cx, fighter.y - 38 - cy) <= clashRadius) {
            trappedIds.push(fighter.id);
          }
        }
        this.state.domains = this.state.domains.filter((d) => d.id !== other.id);
        this.state.domainClash = {
          casterAId: other.ownerId,
          casterBId: f.id,
          nameA: other.name,
          nameB: def.name,
          labelA: other.ownerLabel,
          labelB: f.label,
          charA: other.character,
          charB: f.character,
          colorA: other.primary,
          colorB: def.primary,
          x: cx,
          y: cy,
          radius: clashRadius,
          timer: 5.0,
          maxTimer: 5.0,
          damageA: 0,
          damageB: 0,
          trappedIds,
        };
        if (otherFighter) {
          otherFighter.shockTimer = 0;
          otherFighter.hitstunTimer = 0;
        }
        this.state.domainBanner = {
          text: 'DOMAIN CLASH!',
          subtitle: `${other.name} vs ${def.name} · 5s Damage Duel!`,
          color: '#fde047',
          timer: 2.0,
          maxTimer: 2.0,
        };
        this.state.screenShake = Math.max(this.state.screenShake, 22);
        this.state.finalFlashTimer = 0.65;
        this.emitSound('domain_clash', 1.5);
        this.spawnHitBurst(cx, cy, '#fde047', 30, true);
        return;
      }
    }

    this.spawnDomainSphere(f, def, true);
  }

  private spawnDomainSphere(
    f: FighterState,
    def: (typeof DOMAIN_DEFS)[CharacterId],
    withStartup = false
  ): void {
    if (!def) return;
    // Replace any previous domain by this same owner
    this.state.domains = this.state.domains.filter((d) => d.ownerId !== f.id);
    const dx = f.x;
    const dy = f.y - 38;
    const startup = withStartup ? 1.15 : 0;
    const trappedIds: number[] = [];
    if (!withStartup) {
      trappedIds.push(f.id);
      for (const fighter of this.state.fighters) {
        if (fighter.pose === 'ko') continue;
        if (!trappedIds.includes(fighter.id) && Math.hypot(fighter.x - dx, fighter.y - 38 - dy) <= def.radius) {
          trappedIds.push(fighter.id);
        }
      }
    }
    const domain: ActiveDomain = {
      id: this.nextId++,
      ownerId: f.id,
      ownerLabel: f.label,
      character: f.character,
      name: def.name,
      effect: def.effect,
      x: dx,
      y: dy,
      radius: def.radius,
      life: def.duration,
      maxLife: def.duration,
      startupTimer: startup,
      maxStartup: startup || 1,
      trappedIds,
      tickTimer: 0.15,
      primary: def.primary,
      secondary: def.secondary,
    };
    this.state.domains.push(domain);
    this.state.domainBanner = {
      text: withStartup ? `OPENING: ${def.name.toUpperCase()}` : `DOMAIN: ${def.name.toUpperCase()}`,
      subtitle: withStartup ? `${f.label} · Press T Now to CLASH!` : `${f.label} · Barrier Sealed!`,
      color: def.primary,
      timer: withStartup ? 1.5 : 2.0,
      maxTimer: withStartup ? 1.5 : 2.0,
    };
    this.state.screenShake = Math.max(this.state.screenShake, withStartup ? 12 : 18);
    this.state.finalFlashTimer = withStartup ? 0.3 : 0.45;
    this.emitSound('domain_cast', 1.45);
    this.spawnHitBurst(domain.x, domain.y, def.primary, withStartup ? 18 : 28, true);
  }

  private updateDomains(dt: number): void {
    // Active 5-second Domain Clash duel
    if (this.state.domainClash) {
      const c = this.state.domainClash;
      c.timer -= dt;
      if (this.state.tick % 5 === 0) {
        this.addParticle({
          x: c.x + (Math.random() - 0.5) * c.radius * 0.4,
          y: c.y + (Math.random() - 0.5) * c.radius * 0.8,
          vx: (Math.random() - 0.5) * 180,
          vy: (Math.random() - 0.5) * 180,
          size: 7,
          color: Math.random() > 0.5 ? c.colorA : c.colorB,
          alpha: 0.9,
          life: 0.25,
          maxLife: 0.25,
          gravity: 0,
          kind: 'spark',
        });
      }
      if (c.timer <= 0) {
        this.resolveDomainClash(c);
      }
      return;
    }

    const survivors: ActiveDomain[] = [];
    for (const d of this.state.domains) {
      const owner = this.findFighterById(d.ownerId);
      if (!owner || owner.pose === 'ko') continue;

      // Startup windup phase — barrier hasn't sealed yet, opponents can press T to CLASH!
      if (d.startupTimer > 0) {
        d.startupTimer = Math.max(0, d.startupTimer - dt);
        if (d.startupTimer === 0) {
          // Barrier seals shut! Lock everyone currently inside!
          d.trappedIds = [owner.id];
          for (const fighter of this.state.fighters) {
            if (fighter.pose === 'ko') continue;
            if (!d.trappedIds.includes(fighter.id) && Math.hypot(fighter.x - d.x, fighter.y - 38 - d.y) <= d.radius) {
              d.trappedIds.push(fighter.id);
            }
          }
          this.state.domainBanner = {
            text: `DOMAIN: ${d.name.toUpperCase()}`,
            subtitle: `${d.ownerLabel} · Barrier Sealed!`,
            color: d.primary,
            timer: 1.8,
            maxTimer: 1.8,
          };
          this.state.screenShake = Math.max(this.state.screenShake, 20);
          this.spawnHitBurst(d.x, d.y, d.primary, 28, true);

          // Megumi's Chimera Shadow Garden spawns a Shadow Clone CPU that fights ONLY inside the domain!
          if (d.effect === 'shadow_garden') {
            const cloneId = this.nextFighterId++;
            const clone = this.createFighter(
              cloneId,
              'Shadow',
              owner.character,
              true,
              false,
              clamp(d.x - owner.facing * 52, d.x - d.radius + 50, d.x + d.radius - 50),
              d.y + 20,
              owner.facing,
              this.state.mode,
              owner.team > 0 ? owner.team : 99
            );
            clone.isShadowClone = true;
            clone.shadowOwnerId = owner.id;
            clone.shadowDomainId = d.id;
            clone.domainMeter = 0;
            clone.hasDomain = false;
            clone.stocks = 99;
            clone.maxStocks = 99;
            clone.invulnTimer = 0.4;
            this.state.fighters.push(clone);
            d.trappedIds.push(cloneId);
            this.spawnHitBurst(clone.x, clone.y - 38, '#2dd4bf', 20, true);
            this.addFloatingText(clone.x, clone.y - 102, 'SHADOW CLONE!', '#2dd4bf', 1.1);
          }
        }
        survivors.push(d);
        continue;
      }

      d.life -= dt;
      if (d.life <= 0) continue;

      d.tickTimer -= dt;
      if (d.tickTimer <= 0) {
        const def = DOMAIN_DEFS[d.character];
        d.tickTimer = def?.tickInterval ?? 0.45;

        // Hakari Idle Death Gamble buffs Hakari inside his own dome!
        if (d.effect === 'death_gamble' && Math.hypot(owner.x - d.x, owner.y - 38 - d.y) <= d.radius) {
          owner.percent = Math.max(0, owner.percent - 5);
          owner.jackpotTimer = Math.max(owner.jackpotTimer ?? 0, 6.0);
          this.addFloatingText(owner.x, owner.y - 102, 'JACKPOT +HEAL', '#10b981', 1.05);
          this.emitSound('jackpot', 0.95);
        }

        // Megumi Chimera Shadow Garden: automatically spawns lots of auto-targeting shikigami with zero inputs!
        if (d.effect === 'shadow_garden') {
          const sx = d.x + (Math.random() - 0.5) * d.radius * 1.1;
          const sy = d.y + 42 + (Math.random() - 0.5) * 40;
          const roll = Math.random();
          const kind = roll < 0.42 ? 'rabbit' : roll < 0.72 ? 'dog' : 'nue';
          const foe = this.getHostiles(owner).find((h) => h.respawnTimer <= 0 && h.pose !== 'ko');
          const aimX = foe ? foe.x - sx : owner.facing * 200;
          const aimY = foe ? foe.y - 38 - sy : -60;
          const aimLen = Math.hypot(aimX, aimY) || 1;
          this.projectilesPush({
            id: this.nextId++,
            ownerId: owner.id,
            character: 'megumi',
            kind,
            x: sx,
            y: sy,
            vx: (aimX / aimLen) * (kind === 'nue' ? 620 : 520),
            vy: (aimY / aimLen) * (kind === 'nue' ? 620 : 480),
            radius: kind === 'rabbit' ? 16 : kind === 'nue' ? 28 : 24,
            life: kind === 'rabbit' ? 2.6 : 1.4,
            maxLife: kind === 'rabbit' ? 2.6 : 1.4,
            angle: Math.atan2(aimY, aimX),
            hitCounts: {},
            hitCooldowns: {},
            hopPhase: Math.random() * 6,
          });
          this.spawnHitBurst(sx, sy, '#2dd4bf', 6, false);
        }

        // Dagon Horizon of the Captivating Skandha: spawns randomized-look & randomized-size fish (some HUGE!)
        if (d.effect === 'ocean_domain') {
          const fishPalette = ['#dc2626', '#0ea5e9', '#6366f1', '#14b8a6', '#f59e0b', '#ec4899', '#10b981', '#2563eb'];
          const spawnCount = Math.random() < 0.45 ? 2 : 1;
          for (let fi = 0; fi < spawnCount; fi++) {
            const ang = Math.random() * Math.PI * 2;
            const spawnR = d.radius * (0.42 + Math.random() * 0.42);
            const fx = d.x + Math.cos(ang) * spawnR;
            const fy = d.y + Math.sin(ang) * spawnR * 0.72;
            const foe = this.getHostiles(owner).find((h) => h.respawnTimer <= 0 && h.pose !== 'ko');
            const aimX = foe ? foe.x - fx : d.x - fx;
            const aimY = foe ? foe.y - 38 - fy : d.y - fy;
            const aimLen = Math.hypot(aimX, aimY) || 1;
            const isHuge = Math.random() < 0.24;
            const fishScale = isHuge ? 2.1 + Math.random() * 1.15 : 0.78 + Math.random() * 0.85;
            const fishVariant = isHuge && Math.random() < 0.5 ? 4 : Math.floor(Math.random() * 5);
            const fishColor = fishPalette[Math.floor(Math.random() * fishPalette.length)];
            this.projectilesPush({
              id: this.nextId++,
              ownerId: owner.id,
              character: 'dagon',
              kind: 'shinigami_fish',
              x: fx,
              y: fy,
              vx: (aimX / aimLen) * (isHuge ? 430 : 580),
              vy: (aimY / aimLen) * (isHuge ? 430 : 580),
              radius: Math.round(19 * fishScale),
              life: 2.3,
              maxLife: 2.3,
              angle: Math.atan2(aimY, aimX),
              hitCounts: {},
              hitCooldowns: {},
              fishVariant,
              fishScale,
              fishColor,
            });
          }
          this.emitSound('water_surge', 0.9);
        }

        // Apply sure-hit effect to enemies trapped inside the sealed sphere
        for (const h of this.getHostiles(owner)) {
          if (h.respawnTimer > 0 || h.pose === 'ko') continue;
          const dist = Math.hypot(h.x - d.x, h.y - 38 - d.y);
          if (dist > d.radius) continue;

          if (d.effect === 'void_stun') {
            // Gojo Infinite Void: stuns anyone inside except Gojo!
            h.shockTimer = Math.max(h.shockTimer, 0.55);
            h.hitstunTimer = Math.max(h.hitstunTimer, 0.42);
            h.vx *= 0.25;
            h.vy = Math.min(h.vy, 30) * 0.25;
            if (this.state.tick % 2 === 0) {
              this.spawnHitBurst(h.x, h.y - 42, '#c084fc', 4, false);
            }
          } else if (d.effect === 'shrine_slash') {
            // Sukuna Malevolent Shrine: rapid black/white slashes + random knockback!
            const ang = Math.random() * Math.PI * 2;
            const kb = 360 + Math.random() * 420;
            this.addSlash({
              x: h.x + (Math.random() - 0.5) * 34,
              y: h.y - 38 + (Math.random() - 0.5) * 30,
              angle: Math.random() * Math.PI * 2,
              radius: 76 + Math.random() * 34,
              arc: 2.3,
              width: 18,
              life: 0.2,
              maxLife: 0.2,
              style: 'sukuna',
              ownerId: owner.id,
            });
            this.emitSound('slash', 1.05);
            this.applyHit(
              owner,
              h,
              3.5,
              Math.cos(ang) * kb,
              Math.sin(ang) * kb - 160,
              0.26,
              false,
              this.getSkinAttackColor(owner, '#ffffff'),
              true
            );
          } else if (d.effect === 'shadow_garden') {
            h.vx *= 0.72;
            this.applyHit(owner, h, 2.5, (Math.random() - 0.5) * 140, -140, 0.16, false, '#2dd4bf', true);
          } else if (d.effect === 'soul_domain') {
            h.shockTimer = Math.max(h.shockTimer, 0.35);
            this.applyHit(owner, h, 4.5, (Math.random() - 0.5) * 240, -160, 0.3, false, this.getSkinAttackColor(owner, '#67e8f9'), true);
          } else if (d.effect === 'magma_domain') {
            // Coffin of the Iron Mountain: steadily burns everyone trapped inside!
            const jCol = this.getSkinAttackColor(owner, '#f97316');
            this.applyHit(owner, h, 4.2, (Math.random() - 0.5) * 160, -140, 0.16, false, jCol, true);
            this.spawnHitBurst(h.x, h.y - 38, jCol, 6, false);
            this.addFloatingText(h.x + (Math.random() - 0.5) * 18, h.y - 88, 'BURN', jCol, 0.82);
          } else if (d.effect === 'blossom_domain') {
            // Hanami Domain: opponents CANNOT attack/use moves inside, only move & jump!
            owner.percent = Math.max(0, owner.percent - 2);
            this.spawnHitBurst(h.x, h.y - 42, '#4ade80', 4, false);
            this.addFloatingText(h.x, h.y - 96, 'SILENCED', '#86efac', 0.84);
          } else if (d.effect === 'ocean_domain') {
            // Ambient sea chip inside Dagon's domain alongside the randomized fish swarm
            if (Math.random() < 0.35) {
              this.spawnHitBurst(h.x, h.y - 38, '#38bdf8', 5, false);
            }
          } else if (d.effect === 'mutual_love') {
            this.addSlash({
              x: h.x,
              y: h.y - 40,
              angle: Math.random() * Math.PI * 2,
              radius: 74,
              arc: 2.1,
              width: 16,
              life: 0.2,
              maxLife: 0.2,
              style: 'yuta_love',
            });
            this.applyHit(owner, h, 4.5, (Math.random() - 0.5) * 280, -260, 0.26, false, '#e879f9', true);
          } else if (d.effect === 'granite_domain') {
            this.applyHit(owner, h, 5.5, (h.x >= d.x ? 1 : -1) * 440, -280, 0.3, false, '#22d3ee', true);
            this.spawnHitBurst(h.x, h.y - 38, '#22d3ee', 8, false);
          } else if (d.effect === 'sky_domain') {
            this.applyHit(owner, h, 4.5, (Math.random() - 0.5) * 480, -320, 0.28, false, '#93c5fd', true);
          }
        }
      }
      survivors.push(d);
    }
    this.state.domains = survivors;
  }

  private resolveDomainClash(c: NonNullable<GameSnapshot['domainClash']>): void {
    this.state.domainClash = null;
    const aWon = c.damageA > c.damageB || (c.damageA === c.damageB && Math.random() < 0.5);
    const winnerId = aWon ? c.casterAId : c.casterBId;
    const loserId = aWon ? c.casterBId : c.casterAId;
    const winner = this.findFighterById(winnerId);
    const loser = this.findFighterById(loserId);

    this.emitSound('domain_win', 1.5);
    this.state.screenShake = Math.max(this.state.screenShake, 26);

    if (winner && winner.pose !== 'ko') {
      const def = DOMAIN_DEFS[winner.character];
      if (def) {
        this.spawnDomainSphere(winner, def, false);
        this.state.domainBanner = {
          text: `${winner.label} WON THE CLASH!`,
          subtitle: `${def.name} overwhelms the arena!`,
          color: def.primary,
          timer: 2.3,
          maxTimer: 2.3,
        };
      }
      if (loser && loser.pose !== 'ko') {
        const dir = loser.x >= winner.x ? 1 : -1;
        this.applyHit(winner, loser, 14, dir * 820, -420, 0.65, true, def?.primary ?? '#fde047', true);
      }
    }
  }

  /**
   * Solid real spherical barriers for sealed Domains AND active Domain Clashes:
   * - Insiders (trappedIds) cannot leave the inner dome.
   * - Outsiders cannot pass through and can STAND/WALK/JUMP on top of the dome!
   */
  private enforceDomainBarriers(_stage: StageDef, _dt: number): void {
    const spheres: { x: number; y: number; radius: number; trappedIds: number[] }[] = [];
    for (const d of this.state.domains) {
      if (d.startupTimer <= 0) {
        spheres.push({ x: d.x, y: d.y, radius: d.radius, trappedIds: d.trappedIds });
      }
    }
    if (this.state.domainClash) {
      const c = this.state.domainClash;
      spheres.push({ x: c.x, y: c.y, radius: c.radius, trappedIds: c.trappedIds });
    }
    if (spheres.length === 0) return;

    for (const s of spheres) {
      const innerMax = Math.max(40, s.radius - 26);
      const outerMin = s.radius + 18;
      for (const f of this.state.fighters) {
        if (f.pose === 'ko' || f.respawnTimer > 0) continue;
        const centerOffset = f.h * 0.5;
        const fx = f.x;
        const fy = f.y - centerOffset;
        const dx = fx - s.x;
        const dy = fy - s.y;
        const dist = Math.hypot(dx, dy) || 0.001;
        const nx = dx / dist;
        const ny = dy / dist;

        const isTrapped = s.trappedIds.includes(f.id);
        if (isTrapped) {
          // Trap strictly inside the sealed barrier sphere!
          if (dist > innerMax) {
            f.x = s.x + nx * innerMax;
            f.y = s.y + ny * innerMax + centerOffset;
            const outVel = f.vx * nx + f.vy * ny;
            if (outVel > 0) {
              f.vx -= nx * outVel * 1.15;
              f.vy -= ny * outVel * 1.15;
            }
          }
        } else {
          // Solid outer dome! Outsiders cannot pass through and can walk ON TOP of the dome!
          if (dist < outerMin) {
            // Check feet against upper dome hemisphere so walking on top feels crisp and smooth
            const feetDx = f.x - s.x;
            const feetDy = f.y - s.y;
            const feetDist = Math.hypot(feetDx, feetDy) || 0.001;
            const onTop = feetDy < -s.radius * 0.28 && Math.abs(feetDx) < s.radius * 0.92;
            if (onTop && f.vy >= -40) {
              const surfY = s.y - Math.sqrt(Math.max(0, s.radius * s.radius - feetDx * feetDx));
              if (f.y >= surfY - 6) {
                f.y = surfY;
                f.vy = 0;
                f.grounded = true;
                f.jumpsLeft = f.maxJumps;
                f.upSpecialAvailable = true;
                f.fastFalling = false;
                f.coyoteTimer = 0.1;
                f.recovering = false;
                continue;
              }
            }
            if (feetDist < s.radius + 14) {
              f.x = s.x + nx * outerMin;
              f.y = s.y + ny * outerMin + centerOffset;
              const inVel = f.vx * nx + f.vy * ny;
              if (inVel < 0) {
                f.vx -= nx * inVel;
                f.vy -= ny * inVel;
              }
            }
          }
        }
      }
    }
  }

  private updateToadTongues(dt: number): void {
    for (let i = this.state.toadTongues.length - 1; i >= 0; i--) {
      const tt = this.state.toadTongues[i];
      tt.life -= dt;
      const owner = this.findFighterById(tt.ownerId);
      if (owner) {
        tt.originX = owner.x + tt.facing * 42;
        tt.originY = owner.y - 34;
        if (tt.targetId !== null) {
          const target = this.findFighterById(tt.targetId);
          if (target) {
            // Actively reel target right in front of Megumi!
            target.x += (tt.originX + tt.facing * 48 - target.x) * Math.min(1, dt * 11);
            target.y += (owner.y - target.y) * Math.min(1, dt * 8);
            tt.tipX = target.x;
            tt.tipY = target.y - 38;
          }
        }
      }
      if (tt.life <= 0) {
        this.state.toadTongues.splice(i, 1);
      }
    }
  }
}
