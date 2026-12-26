import { STAGES } from './stages';
import type {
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
      shockTimer: 0,
      nueRideActive: false,
      nailMarkTimer: 0,
      blackFlashChance: 0.22,
      blackFlashStreak: 0,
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
      prevJump: false,
      prevLight: false,
      prevSpecial: false,
      prevDodge: false,
      prevGrabLeft: false,
      prevGrabRight: false,
      prevFinalSmash: false,
      recovering: false,
      lastKnockbackBy: null,
      kos: 0,
      damageDealt: 0,
    };
  }

  resetPractice(): void {
    const stage = STAGES[this.state.stageId];
    const [p1, p2] = this.state.fighters;
    this.respawnFighterInstant(p1, stage.spawns[0].x, stage.spawns[0].y, 1);
    this.respawnFighterInstant(p2, stage.spawns[1].x, stage.spawns[1].y, -1);
    p1.finalMeter = 0;
    p2.finalMeter = 0;
    this.state.projectiles = [];
    this.state.slashes = [];
    this.state.particles = [];
    this.state.floatingTexts = [];
    this.state.koBeams = [];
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
    this.state.slashes.push({ ...slash, id: this.nextId++ });
  }

  private addParticle(p: Omit<Particle, 'id'>): void {
    if (this.state.particles.length > 220) {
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
      this.updateFighter(f, opp, input, stage, dt);
    }

    // Resolve light body separation across all active fighters/curses
    this.resolveFighterSeparation();

    // Update projectiles across all hostiles
    this.updateProjectiles(stage, dt);

    // Check blast zones & curse HP KOs
    for (const f of [...this.state.fighters]) {
      if (f.pose === 'ko') continue;
      if (f.isCurse && (f.hp ?? 1) <= 0) {
        this.defeatCurse(f, false);
        continue;
      }
      this.checkBlastZone(f, stage);
    }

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
    this.state.fighters.push(curse);
    this.spawnHitBurst(x, y - sizeH * 0.5, isBoss ? '#ef4444' : '#a855f7', isBoss ? 22 : 9, isBoss);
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
      // Hovering curses drift smoothly through the air toward/around target
      c.grounded = false;
      const desiredDist = kind === 'spitter' ? 270 : 42;
      const speed = kind === 'flyhead' ? 255 : 195;
      let goalX = target.x;
      let goalY = target.y - 54 + Math.sin(c.animTime * 4 + c.id) * 28;
      if (kind === 'spitter') {
        goalX = target.x + (c.x < target.x ? -desiredDist : desiredDist);
        goalY = target.y - 95 + Math.sin(c.animTime * 3 + c.id) * 32;
      }
      const gx = goalX - c.x;
      const gy = goalY - c.y;
      const gl = Math.hypot(gx, gy) || 1;
      c.vx += ((gx / gl) * speed - c.vx) * Math.min(1, dt * 4.5);
      c.vy += ((gy / gl) * speed - c.vy) * Math.min(1, dt * 4.5);
      c.x += c.vx * dt;
      c.y += c.vy * dt;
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

    // Jump onto platforms or recover over holes
    const overSolid = isOverSolidGround(c.x, stage, 16);
    if ((!overSolid && c.vy > 0 && c.y > 120) || (c.grounded && target.y < c.y - 95 && Math.random() < dt * 1.4)) {
      c.vy = kind === 'boss' ? -840 : -740;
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

    // 2. Recover cleanly if off-stage / over a pit
    const overSolid = isOverSolidGround(bot.x, stage, 18);
    if (!overSolid || bot.y > 145) {
      const target = findNearestSolidPlatformPoint(bot.x, stage);
      out.left = target.x < bot.x - 10;
      out.right = target.x > bot.x + 10;
      if (bot.jumpsLeft > 0 && (bot.vy > 110 || bot.y > target.y - 25)) {
        if (!bot.prevJump) out.jump = true;
      } else if (bot.y > target.y - 20 && !bot.activeMove) {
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

    const dx = opp.x - bot.x;
    const dy = opp.y - bot.y;
    const dist = Math.hypot(dx, dy);

    // Move toward opponent
    if (Math.abs(dx) > 68) {
      out.left = dx < 0;
      out.right = dx > 0;
    }

    // Jump if opponent is above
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
      f.moveDuration = 1.55;
      this.state.finalBanner = {
        text: 'MALEVOLENT SHRINE',
        subtitle: f.label,
        color: '#ef4444',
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
      f.moveDuration = 1.5;
      this.state.finalBanner = {
        text: 'CHIMERA SHADOW GARDEN',
        subtitle: f.label,
        color: '#2dd4bf',
        timer: 1.55,
        maxTimer: 1.55,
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
      f.moveDuration = 1.55;
      this.state.finalBanner = {
        text: 'BOOGIE WOOGIE: BLITZ',
        subtitle: f.label,
        color: '#22d3ee',
        timer: 1.6,
        maxTimer: 1.6,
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
    } else {
      f.moveDuration = 1.65;
      this.emitSound('rika_roar', 1.45);
      this.state.finalBanner = {
        text: 'RIKA: PURE LOVE BEAM',
        subtitle: f.label,
        color: '#e879f9',
        timer: 1.7,
        maxTimer: 1.7,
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
      f.vx *= Math.pow(0.05, dt);
      f.vy = Math.min(f.vy, 0) * Math.pow(0.1, dt);
      // Barrage of 8 giant black-core, white-outlined Cleave slashes!
      const marks = [0.34, 0.46, 0.57, 0.68, 0.79, 0.9, 1.01, 1.12];
      for (let i = 0; i < marks.length; i++) {
        if (crossed(marks[i])) {
          const sx = opp && opp.respawnTimer <= 0 ? opp.x + (Math.random() - 0.5) * 90 : f.x + f.facing * 140;
          const sy = opp && opp.respawnTimer <= 0 ? opp.y - 36 + (Math.random() - 0.5) * 60 : f.y - 40;
          this.addSlash({
            x: sx,
            y: sy,
            angle: (i * 1.15) + Math.random() * 0.6,
            radius: 120 + (i % 2) * 35,
            arc: 2.6,
            width: 28,
            life: 0.24,
            maxLife: 0.24,
            style: 'sukuna',
          });
          this.emitSound('slash', 1.35);
          if (opp && opp.respawnTimer <= 0 && Math.abs(opp.x - f.x) < 420 && Math.abs(opp.y - f.y) < 300) {
            this.applyHit(f, opp, 4, (opp.x >= f.x ? 1 : -1) * 90, -140, 0.32, false, '#ffffff', true);
          }
        }
      }
      // Giant cross-slash finisher
      if (crossed(1.26)) {
        const fx = opp && opp.respawnTimer <= 0 ? opp.x : f.x + f.facing * 150;
        const fy = opp && opp.respawnTimer <= 0 ? opp.y - 40 : f.y - 40;
        this.addSlash({ x: fx, y: fy, angle: -0.65, radius: 175, arc: 2.9, width: 34, life: 0.34, maxLife: 0.34, style: 'sukuna' });
        this.addSlash({ x: fx, y: fy, angle: 0.65, radius: 175, arc: 2.9, width: 34, life: 0.34, maxLife: 0.34, style: 'sukuna' });
        this.state.screenShake = Math.max(this.state.screenShake, 22);
        this.emitSound('rush_slam', 1.45);
        if (opp && opp.respawnTimer <= 0 && Math.abs(opp.x - f.x) < 440 && Math.abs(opp.y - f.y) < 320) {
          this.applyHit(f, opp, 16, (opp.x >= f.x ? 1 : -1) * 1020, -480, 0.58, true, '#ffffff', true);
          this.state.zoomTarget = { x: opp.x, y: opp.y - 40, strength: 1.2 };
        }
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
      // Megumi: Chimera Shadow Garden — erupts Divine Dog, Nue lightning strikes & giant Rabbit Escape!
      f.vx *= Math.pow(0.06, dt);
      if (t > 0.16 && t < 1.35 && this.state.tick % 4 === 0) {
        this.addParticle({
          x: f.x + (Math.random() - 0.5) * 320,
          y: f.y - 4,
          vx: 0,
          vy: -30,
          size: 28,
          color: '#090b10',
          alpha: 0.9,
          life: 0.4,
          maxLife: 0.4,
          gravity: 0,
          kind: 'ring',
          stretch: 160,
        });
      }
      if (crossed(0.32)) {
        // Giant twin Divine Dogs!
        for (const dir of [-1, 1] as const) {
          this.projectilesPush({
            id: this.nextId++,
            ownerId: f.id,
            character: 'megumi',
            kind: 'dog',
            x: f.x + dir * 48,
            y: f.y - 30,
            vx: dir * 820,
            vy: 0,
            radius: 44,
            life: 1.15,
            maxLife: 1.15,
            angle: dir > 0 ? 0 : Math.PI,
            hitCounts: {},
            hitCooldowns: {},
          });
        }
        this.emitSound('wolf_snap', 1.4);
      }
      if (crossed(0.45)) {
        // Giant swarm of 10 homing Rabbit Escape bunnies!
        for (let i = 0; i < 10; i++) {
          const a = -Math.PI * 0.9 + (i / 9) * Math.PI * 0.8;
          this.projectilesPush({
            id: this.nextId++,
            ownerId: f.id,
            character: 'megumi',
            kind: 'rabbit',
            x: f.x + Math.cos(a) * 44,
            y: f.y - 24,
            vx: Math.cos(a) * 340,
            vy: Math.sin(a) * 260,
            radius: 18,
            life: 2.3,
            maxLife: 2.3,
            angle: Math.cos(a) >= 0 ? 0 : Math.PI,
            hopPhase: i * 0.7,
            hitCounts: {},
            hitCooldowns: {},
          });
        }
        this.emitSound('rabbit_spawn', 1.35);
      }
      if (crossed(0.66) || crossed(0.95)) {
        const dir = crossed(0.66) ? f.facing : (-f.facing as 1 | -1);
        const targetX = opp && opp.respawnTimer <= 0 ? opp.x : f.x + dir * 160;
        this.projectilesPush({
          id: this.nextId++,
          ownerId: f.id,
          character: 'megumi',
          kind: 'nue',
          x: targetX - dir * 240,
          y: f.y - 230,
          vx: dir * 680,
          vy: 330,
          radius: 48,
          life: 1.0,
          maxLife: 1.0,
          angle: dir > 0 ? 0.42 : Math.PI - 0.42,
          hitCounts: {},
          hitCooldowns: {},
        });
        this.emitSound('nue_zap', 1.4);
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
      // Hanami: SOLAR CURSED BEAM — giant emerald energy beam across the stage!
      f.vx *= Math.pow(0.05, dt);
      f.vy = Math.min(f.vy, 0) * Math.pow(0.1, dt);
      if (crossed(0.45)) {
        this.projectilesPush({
          id: this.nextId++,
          ownerId: f.id,
          character: 'hanami',
          kind: 'flower_beam',
          x: f.x + f.facing * 80,
          y: f.y - 44,
          vx: f.facing * 980,
          vy: 0,
          radius: 62,
          life: 1.2,
          maxLife: 1.2,
          angle: f.facing > 0 ? 0 : Math.PI,
          hitCounts: {},
          hitCooldowns: {},
        });
        this.emitSound('root_erupt', 1.5);
        this.state.screenShake = Math.max(this.state.screenShake, 20);
        this.spawnHitBurst(f.x + f.facing * 60, f.y - 44, '#4ade80', 26, true);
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
      // Todo: BOOGIE WOOGIE BLITZ — rapid clap swaps + brutal strikes + final smash slam!
      f.vx *= Math.pow(0.08, dt);
      f.vy = Math.min(f.vy, 0) * Math.pow(0.1, dt);
      const swapMarks = [0.22, 0.5, 0.78, 1.08];
      for (let i = 0; i < swapMarks.length; i++) {
        if (crossed(swapMarks[i])) {
          const target = this.findNearestOpponent(f);
          this.emitSound('clap', 1.4);
          if (target) {
            // Clap shockwave ring at old pos
            this.addSlash({
              x: f.x,
              y: f.y - 38,
              angle: 0,
              radius: 78,
              arc: Math.PI * 1.9,
              width: 14,
              life: 0.2,
              maxLife: 0.2,
              style: 'todo_clap',
            });
            const side = i % 2 === 0 ? -1 : 1;
            const prevX = f.x;
            const prevY = f.y;
            if (i === 0) {
              // True Boogie Woogie swap on first clap!
              f.x = target.x;
              f.y = target.y;
              target.x = prevX;
              target.y = prevY;
              this.addFloatingText(f.x, f.y - 102, 'CLAP!', '#22d3ee', 1.35);
            } else {
              f.x = target.x + side * 66;
              f.y = target.y;
              f.facing = side > 0 ? -1 : 1;
            }
            const heavy = i === swapMarks.length - 1;
            this.addSlash({
              x: target.x,
              y: target.y - 38,
              angle: 0,
              radius: heavy ? 130 : 88,
              arc: Math.PI * 1.6,
              width: heavy ? 28 : 16,
              life: 0.22,
              maxLife: 0.22,
              style: 'todo_clap',
              cross: heavy,
            });
            this.applyHit(
              f,
              target,
              heavy ? 18 : 7,
              heavy ? f.facing * 980 : f.facing * 140,
              heavy ? -640 : -220,
              heavy ? 0.65 : 0.3,
              heavy,
              '#22d3ee',
              heavy
            );
            this.spawnHitBurst(target.x, target.y - 38, '#22d3ee', heavy ? 24 : 10, heavy);
          }
        }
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
    } else {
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
    }

    if (prevT < f.moveDuration && t >= f.moveDuration) {
      f.activeMove = null;
      f.pose = 'idle';
    }
  }

  private updateFighter(f: FighterState, opp: FighterState, input: InputState, stage: StageDef, dt: number): void {
    const stats = CHAR_STATS[f.character];
    const syncPrev = (): void => {
      f.prevJump = input.jump;
      f.prevLight = input.light;
      f.prevSpecial = input.special;
      f.prevDodge = input.dodge;
      f.prevGrabLeft = input.grabLeft;
      f.prevGrabRight = input.grabRight;
      f.prevFinalSmash = input.finalSmash;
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

    // Electric crackle sparks while shocked by Nue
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

    const jumpPressed = input.jump && !f.prevJump;
    const lightPressed = input.light && !f.prevLight;
    const specialPressed = input.special && !f.prevSpecial;
    const dodgePressed = input.dodge && !f.prevDodge;
    const grabLeftPressed = input.grabLeft && !f.prevGrabLeft;
    const grabRightPressed = input.grabRight && !f.prevGrabRight;
    const finalSmashPressed = input.finalSmash && !f.prevFinalSmash;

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

        // Directional Throw or automatic throw after 2.0 seconds!
        if (input.up) {
          this.executeThrow(f, held, 'up');
        } else if (input.down) {
          this.executeThrow(f, held, 'down');
        } else if (input.left) {
          this.executeThrow(f, held, 'left');
        } else if (input.right) {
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

    // Trigger Dodge
    if (dodgePressed && f.dodgeCooldown <= 0 && !f.activeMove) {
      f.dodgeTimer = 0.22;
      f.dodgeCooldown = 0.55;
      f.invulnTimer = 0.26;
      // Grant immediate Lapse: Blue escape immunity!
      f.blueEscapeImmunity = 0.95;
      f.bluePullCount = 0;
      const dirX = (input.right ? 1 : 0) - (input.left ? 1 : 0);
      const dirY = (input.down ? 1 : 0) - (input.up ? 1 : 0);
      if (dirX !== 0 || dirY !== 0) {
        const len = Math.hypot(dirX, dirY);
        f.vx = (dirX / len) * 680;
        f.vy = (dirY / len) * (f.grounded ? 0 : 480);
      } else {
        f.vx = f.facing * (f.grounded ? 600 : 0);
        f.vy = f.grounded ? 0 : -120;
      }
      this.emitSound('dodge');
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

    // Trigger Final Smash (G) when meter bar is FULL (100%) — human players only!
    if (!f.isBot && finalSmashPressed && f.finalMeter >= 100 && !f.activeMove) {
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
    if (input.block && f.grounded && f.shieldHp > 0) {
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

    // Drop through pass-through platform
    if (f.grounded && input.down && f.dropThroughTimer <= 0) {
      for (const p of stage.platforms) {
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

    for (const p of stage.platforms) {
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
        f.moveDuration = 0.36;
        f.vy = -860;
        f.vx = f.facing * 250;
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
        // Nue Swoop
        f.moveDuration = 0.4;
        f.specialCooldown = 0.9;
        this.emitSound('nue_zap', 1.1);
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
        f.moveDuration = 0.4;
        f.specialCooldown = 0.72;
        this.emitSound('soul_touch', 1.2);
      } else if (move === 'uspecial') {
        f.moveDuration = 0.36;
        f.vy = -900;
        f.vx = f.facing * 255;
        f.grounded = false;
        f.jumpsLeft = Math.max(0, f.jumpsLeft - 1);
        this.emitSound('dash', 1.3);
        this.spawnHitBurst(f.x, f.y - 26, '#67e8f9', 10, false);
      } else if (move === 'dspecial') {
        f.moveDuration = 0.46;
        f.rushCooldown = 1.0;
        f.vx = 0;
        this.emitSound('soul_touch', 1.3);
      }
    } else if (f.character === 'jogo') {
      if (move === 'nspecial') {
        f.moveDuration = 0.36;
        f.specialCooldown = 0.55;
        this.emitSound('fire_blast', 1.05);
      } else if (move === 'sspecial') {
        f.moveDuration = 0.42;
        f.specialCooldown = 0.78;
        f.vx = f.facing * 420;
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
        f.moveDuration = 0.46;
        f.rushCooldown = 1.1;
        f.vx = 0;
        this.emitSound('fire_blast', 1.35);
      }
    } else if (f.character === 'hanami') {
      if (move === 'nspecial') {
        f.moveDuration = 0.36;
        f.specialCooldown = 0.55;
        this.emitSound('root_erupt', 1.05);
      } else if (move === 'sspecial') {
        f.moveDuration = 0.42;
        f.specialCooldown = 0.85;
        this.emitSound('root_erupt', 1.25);
      } else if (move === 'uspecial') {
        f.moveDuration = 0.38;
        f.vy = -860;
        f.vx = f.facing * 210;
        f.grounded = false;
        f.jumpsLeft = Math.max(0, f.jumpsLeft - 1);
        this.emitSound('root_erupt', 1.2);
        this.spawnHitBurst(f.x, f.y - 20, '#4ade80', 12, false);
      } else if (move === 'dspecial') {
        f.moveDuration = 0.46;
        f.rushCooldown = 1.1;
        f.vx = 0;
        this.emitSound('root_erupt', 1.35);
      }
    } else if (f.character === 'dagon') {
      // Dagon
      if (move === 'nspecial') {
        f.moveDuration = 0.36;
        f.specialCooldown = 0.65;
        this.emitSound('water_surge', 1.15);
      } else if (move === 'sspecial') {
        f.moveDuration = 0.4;
        f.specialCooldown = 0.8;
        this.emitSound('water_surge', 1.2);
      } else if (move === 'uspecial') {
        f.moveDuration = 0.38;
        f.vy = -885;
        f.vx = f.facing * 240;
        f.grounded = false;
        f.jumpsLeft = Math.max(0, f.jumpsLeft - 1);
        this.emitSound('water_surge', 1.3);
        this.spawnHitBurst(f.x, f.y - 18, '#38bdf8', 14, false);
      } else if (move === 'dspecial') {
        f.moveDuration = 0.44;
        f.rushCooldown = 1.05;
        f.vx = 0;
        this.emitSound('wave_crash', 1.35);
      }
    } else if (f.character === 'todo') {
      // Aoi Todo — BOOGIE WOOGIE!
      if (move === 'nspecial') {
        f.moveDuration = 0.28;
        f.specialCooldown = 0.72;
        this.emitSound('clap', 1.45);
      } else if (move === 'sspecial') {
        f.moveDuration = 0.42;
        f.specialCooldown = 0.75;
        f.vx = f.facing * 520;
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
        f.moveDuration = 0.44;
        f.rushCooldown = 0.95;
        f.vx = 0;
        this.emitSound('clap', 1.35);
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
    } else {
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
      : 'yuta_love';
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
        if (this.state.tick % 2 === 0) {
          this.addSlash({
            x: f.x,
            y: f.y - 42,
            angle: f.moveTimer * 18,
            radius: 62,
            arc: 2.3,
            width: 16,
            life: 0.15,
            maxLife: 0.15,
            style: 'sukuna',
          });
        }
        if (t <= 0.24 && !f.moveHitTargets.includes(opp.id)) {
          this.checkMeleeHit(f, opp, 0, -44, 68, 74, 9, f.facing * 200, -680, 0.34, false);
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
        // Nue Swoop electrified shadow owl
        if (crossed(0.13)) {
          this.projectilesPush({
            id: this.nextId++,
            ownerId: f.id,
            character: 'megumi',
            kind: 'nue',
            x: f.x + f.facing * 56,
            y: f.y - 108,
            vx: f.facing * 620,
            vy: 145,
            radius: 38,
            life: 0.78,
            maxLife: 0.78,
            angle: f.facing > 0 ? 0.22 : Math.PI - 0.22,
            hitCounts: {},
            hitCooldowns: {},
          });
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
        if (t >= 0.09 && t <= 0.24 && !f.moveHitTargets.includes(opp.id)) {
          this.checkMeleeHit(f, opp, f.facing * 68, -42, 82, 50, 10, f.facing * 520, -280, 0.34, true);
        }
      } else if (move === 'sspecial') {
        if (crossed(0.14)) {
          this.projectilesPush({
            id: this.nextId++,
            ownerId: f.id,
            character: 'mahito',
            kind: 'transfigure',
            x: f.x + f.facing * 48,
            y: f.y - 40,
            vx: f.facing * 790,
            vy: 0,
            radius: 22,
            life: 1.0,
            maxLife: 1.0,
            angle: f.facing > 0 ? 0 : Math.PI,
            hitCounts: {},
            hitCooldowns: {},
          });
        }
      } else if (move === 'uspecial') {
        if (this.state.tick % 2 === 0) this.spawnAfterimage(f, '#67e8f9');
        if (t <= 0.26 && !f.moveHitTargets.includes(opp.id)) {
          this.checkMeleeHit(f, opp, f.facing * 12, -52, 62, 66, 9, f.facing * 200, -670, 0.34, false);
        }
      } else if (move === 'dspecial') {
        if (crossed(0.18)) {
          this.addSlash({
            x: f.x,
            y: f.y - 40,
            angle: 0,
            radius: 120,
            arc: Math.PI * 1.9,
            width: 22,
            life: 0.24,
            maxLife: 0.24,
            style: 'mahito_soul',
            cross: true,
          });
          this.spawnHitBurst(f.x, f.y - 40, '#67e8f9', 18, true);
          for (const h of this.getHostiles(f)) {
            if (Math.hypot(h.x - f.x, h.y - f.y) < 135) {
              const dir = h.x >= f.x ? 1 : -1;
              this.applyHit(f, h, 14, dir * 640, -420, 0.56, true, '#67e8f9');
              this.addFloatingText(h.x, h.y - 98, 'SOUL TOUCH', '#67e8f9', 1.05);
            }
          }
        }
      }
    } else if (f.character === 'jogo') {
      // JOGO: Disaster Flames
      if (move === 'nspecial') {
        for (const [m, vy] of [[0.09, -45], [0.2, 45]] as const) {
          if (crossed(m)) {
            this.projectilesPush({
              id: this.nextId++,
              ownerId: f.id,
              character: 'jogo',
              kind: 'ember',
              x: f.x + f.facing * 46,
              y: f.y - 44,
              vx: f.facing * 720,
              vy,
              radius: 18,
              life: 1.05,
              maxLife: 1.05,
              angle: f.facing > 0 ? 0 : Math.PI,
              hitCounts: {},
              hitCooldowns: {},
            });
          }
        }
      } else if (move === 'sspecial') {
        if (crossed(0.14)) {
          this.addSlash({
            x: f.x + f.facing * 56,
            y: f.y - 40,
            angle: f.facing > 0 ? 0 : Math.PI,
            radius: 112,
            arc: 2.2,
            width: 26,
            life: 0.24,
            maxLife: 0.24,
            style: 'jogo_fire',
          });
          this.spawnHitBurst(f.x + f.facing * 56, f.y - 40, '#f97316', 18, true);
          this.state.screenShake = Math.max(this.state.screenShake, 8);
        }
        if (t >= 0.12 && t <= 0.28 && !f.moveHitTargets.includes(opp.id)) {
          this.checkMeleeHit(f, opp, f.facing * 64, -40, 88, 60, 14, f.facing * 790, -390, 0.44, true);
        }
      } else if (move === 'uspecial') {
        if (this.state.tick % 2 === 0) this.spawnHitBurst(f.x, f.y - 6, '#f97316', 3, false);
        if (t <= 0.26 && !f.moveHitTargets.includes(opp.id)) {
          this.checkMeleeHit(f, opp, 0, -48, 66, 70, 10, f.facing * 240, -680, 0.36, true);
        }
      } else if (move === 'dspecial') {
        if (crossed(0.19)) {
          const px = f.x + f.facing * 115;
          const py = f.y - 54;
          this.addSlash({
            x: px,
            y: py,
            angle: -Math.PI / 2,
            radius: 120,
            arc: 2.4,
            width: 30,
            life: 0.28,
            maxLife: 0.28,
            style: 'jogo_fire',
            cross: true,
          });
          this.spawnHitBurst(px, py, '#f97316', 24, true);
          this.state.screenShake = Math.max(this.state.screenShake, 12);
          for (const h of this.getHostiles(f)) {
            if (Math.abs(h.x - px) < 95 && Math.abs(h.y - f.y) < 130) {
              this.applyHit(f, h, 15, f.facing * 320, -760, 0.48, true, '#f97316');
            }
          }
        }
      }
    } else if (f.character === 'hanami') {
      // HANAMI: Disaster Plants
      if (move === 'nspecial') {
        for (const [m, vy] of [[0.1, -60], [0.21, 15]] as const) {
          if (crossed(m)) {
            this.projectilesPush({
              id: this.nextId++,
              ownerId: f.id,
              character: 'hanami',
              kind: 'root_spike',
              x: f.x + f.facing * 46,
              y: f.y - 44,
              vx: f.facing * 640,
              vy,
              radius: 17,
              life: 1.25,
              maxLife: 1.25,
              angle: f.facing > 0 ? 0 : Math.PI,
              hitCounts: {},
              hitCooldowns: {},
            });
          }
        }
      } else if (move === 'sspecial') {
        if (crossed(0.14)) {
          this.projectilesPush({
            id: this.nextId++,
            ownerId: f.id,
            character: 'hanami',
            kind: 'root_spike',
            x: f.x + f.facing * 52,
            y: f.y - 26,
            vx: f.facing * 540,
            vy: 0,
            radius: 34,
            life: 1.0,
            maxLife: 1.0,
            angle: f.facing > 0 ? 0 : Math.PI,
            hitCounts: {},
            hitCooldowns: {},
          });
          this.spawnHitBurst(f.x + f.facing * 48, f.y - 20, '#4ade80', 12, false);
        }
      } else if (move === 'uspecial') {
        if (this.state.tick % 2 === 0) this.spawnHitBurst(f.x, f.y - 10, '#4ade80', 2, false);
        if (t <= 0.25 && !f.moveHitTargets.includes(opp.id)) {
          this.checkMeleeHit(f, opp, 0, -50, 62, 68, 9, f.facing * 180, -680, 0.34, false);
        }
      } else if (move === 'dspecial') {
        if (crossed(0.2)) {
          const rx = opp && opp.respawnTimer <= 0 && Math.hypot(opp.x - f.x, opp.y - f.y) < 380 ? opp.x : f.x + f.facing * 120;
          const ry = opp && opp.respawnTimer <= 0 && Math.hypot(opp.x - f.x, opp.y - f.y) < 380 ? opp.y - 36 : f.y - 36;
          this.addSlash({
            x: rx,
            y: ry,
            angle: -Math.PI / 2,
            radius: 112,
            arc: 2.3,
            width: 26,
            life: 0.28,
            maxLife: 0.28,
            style: 'hanami_root',
            cross: true,
          });
          this.spawnHitBurst(rx, ry, '#4ade80', 20, true);
          this.state.screenShake = Math.max(this.state.screenShake, 10);
          for (const h of this.getHostiles(f)) {
            if (Math.hypot(h.x - rx, h.y - 36 - ry) < 110) {
              this.applyHit(f, h, 14, (h.x >= f.x ? 1 : -1) * 320, -680, 0.48, true, '#4ade80');
            }
          }
        }
      }
    } else if (f.character === 'dagon') {
      // DAGON: Disaster Tides
      if (move === 'nspecial') {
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
        const marks = [0.08, 0.16, 0.24];
        const yOff = [-60, -34, -8];
        for (let i = 0; i < marks.length; i++) {
          if (crossed(marks[i])) {
            this.projectilesPush({
              id: this.nextId++,
              ownerId: f.id,
              character: 'dagon',
              kind: 'shinigami_fish',
              x: f.x + f.facing * 46,
              y: f.y + yOff[i],
              vx: f.facing * 720,
              vy: (i - 1) * 40,
              radius: 20,
              life: 1.15,
              maxLife: 1.15,
              angle: f.facing > 0 ? 0 : Math.PI,
              hitCounts: {},
              hitCooldowns: {},
            });
          }
        }
      } else if (move === 'uspecial') {
        if (this.state.tick % 2 === 0) this.spawnHitBurst(f.x, f.y - 8, '#38bdf8', 3, false);
        if (t <= 0.26 && !f.moveHitTargets.includes(opp.id)) {
          this.checkMeleeHit(f, opp, 0, -48, 64, 68, 9, f.facing * 200, -680, 0.34, false);
        }
      } else if (move === 'dspecial') {
        if (crossed(0.18)) {
          this.addSlash({
            x: f.x,
            y: f.y - 24,
            angle: 0,
            radius: 140,
            arc: Math.PI * 1.9,
            width: 24,
            life: 0.26,
            maxLife: 0.26,
            style: 'dagon_water',
          });
          this.spawnHitBurst(f.x, f.y - 18, '#38bdf8', 20, true);
          this.state.screenShake = Math.max(this.state.screenShake, 11);
          for (const h of this.getHostiles(f)) {
            if (Math.hypot(h.x - f.x, h.y - f.y) < 155) {
              const dir = h.x >= f.x ? 1 : -1;
              this.applyHit(f, h, 14, dir * 560, -580, 0.44, true, '#38bdf8');
            }
          }
        }
      }
    } else if (f.character === 'todo') {
      // AOI TODO: Boogie Woogie & Heavy Brawler Strikes
      if (move === 'nspecial') {
        if (crossed(0.1)) {
          // ICONIC BOOGIE WOOGIE: Instant position swap with nearest enemy + stun pop!
          const target = this.findNearestOpponent(f);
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
      } else if (move === 'sspecial') {
        if (this.state.tick % 2 === 0) this.spawnAfterimage(f, '#22d3ee');
        if (t >= 0.08 && t <= 0.32 && !f.moveHitTargets.includes(opp.id)) {
          if (this.checkMeleeHit(f, opp, f.facing * 52, -40, 62, 50, 12, f.facing * 690, -280, 0.38, true)) {
            this.addSlash({
              x: f.x + f.facing * 64,
              y: f.y - 40,
              angle: f.facing > 0 ? 0 : Math.PI,
              radius: 84,
              arc: Math.PI * 1.2,
              width: 22,
              life: 0.22,
              maxLife: 0.22,
              style: 'todo_clap',
            });
          }
        }
      } else if (move === 'uspecial') {
        if (t <= 0.28 && !f.moveHitTargets.includes(opp.id)) {
          this.checkMeleeHit(f, opp, f.facing * 24, -52, 60, 68, 10, f.facing * 220, -680, 0.36, false);
        }
      } else if (move === 'dspecial') {
        if (crossed(0.18)) {
          this.addSlash({
            x: f.x,
            y: f.y - 32,
            angle: 0,
            radius: 138,
            arc: Math.PI * 1.9,
            width: 22,
            life: 0.24,
            maxLife: 0.24,
            style: 'todo_clap',
            cross: true,
          });
          this.spawnHitBurst(f.x, f.y - 32, '#22d3ee', 20, true);
          this.state.screenShake = Math.max(this.state.screenShake, 12);
          for (const h of this.getHostiles(f)) {
            if (Math.hypot(h.x - f.x, h.y - 32 - (f.y - 32)) < 155) {
              const dir = h.x >= f.x ? 1 : -1;
              this.applyHit(f, h, 13, dir * 480, -640, 0.44, true, '#22d3ee');
            }
          }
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
    } else {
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
    }

    if (f.moveTimer >= f.moveDuration) {
      f.activeMove = null;
      f.nueRideActive = false;
    }
  }

  private projectilesPush(p: Projectile): void {
    this.state.projectiles.push(p);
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
    // Safety: teammates on the same positive team never hurt each other
    if (attacker.id !== target.id && attacker.team > 0 && attacker.team === target.team) {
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
    target.percent = Math.min(999, target.percent + damage);
    if (target.isCurse && target.hp !== undefined) {
      target.hp = Math.max(0, target.hp - damage);
    }
    attacker.damageDealt += damage;

    // Build Final Smash meter on every attack hit (+ small comeback charge on defender)
    if (!attacker.isCurse) {
      this.addFinalMeter(attacker, Math.min(20, 4 + damage * 0.95));
    }
    if (!target.isCurse) {
      this.addFinalMeter(target, Math.min(9, 1.8 + damage * 0.35));
    }

    // Smash knockback formula scaling cleanly with % damage (Bosses have extra knockback resistance!)
    const bossResist = target.isBoss ? 0.55 : target.curseKind === 'brute' ? 0.72 : 1.0;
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

    const fxColor =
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
        : '#ffffff');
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

      // Gravity arc & spin for Yuji's cursed-energy rock throw
      if (p.kind === 'ce_rock') {
        p.vy += 1180 * dt;
        p.angle += dt * 11 * Math.sign(p.vx || 1);
      } else if (p.kind === 'magma_meteor') {
        p.angle += dt * 4;
      } else if (p.kind === 'shinigami_fish') {
        const ownerFish = this.findFighterById(p.ownerId);
        const foe = ownerFish ? this.findNearestOpponent(ownerFish) : undefined;
        if (foe && foe.respawnTimer <= 0 && foe.id !== p.ownerId) {
          const dy = foe.y - 38 - p.y;
          p.vy += Math.sign(dy) * Math.min(180, Math.abs(dy) * 2) * dt * 4;
          p.vy = clamp(p.vy, -280, 280);
        }
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;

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
          if (dist < p.radius + 28) {
            const dir = p.vx >= 0 ? 1 : -1;
            this.applyHit(owner, target, 11, dir * 620, -320, 0.38, true, '#67e8f9');
            this.spawnHitBurst(p.x, p.y, '#67e8f9', 12, false);
            consumed = true;
          }
        } else if (p.kind === 'ember') {
          if (dist < p.radius + 26) {
            const dir = p.vx >= 0 ? 1 : -1;
            this.applyHit(owner, target, 7, dir * 420, -260, 0.28, false, '#f97316');
            this.spawnHitBurst(p.x, p.y, '#f97316', 12, true);
            this.emitSound('fire_blast', 1.0);
            consumed = true;
          }
        } else if (p.kind === 'magma_meteor') {
          if (dist < p.radius + 36 && !p.hitCooldowns[target.id]) {
            const dir = target.x >= p.x ? 1 : -1;
            this.applyHit(owner, target, 32, dir * 1080, -640, 0.72, true, '#f97316', true);
            p.hitCooldowns[target.id] = 0.7;
            this.spawnHitBurst(p.x, p.y, '#f97316', 32, true);
            this.state.screenShake = Math.max(this.state.screenShake, 26);
            this.emitSound('fire_blast', 1.5);
            this.state.zoomTarget = { x: p.x, y: p.y, strength: 1.3 };
          }
        } else if (p.kind === 'root_spike') {
          if (dist < p.radius + 28) {
            const dir = p.vx >= 0 ? 1 : -1;
            this.applyHit(owner, target, p.radius > 25 ? 13 : 6, dir * 480, -340, 0.32, p.radius > 25, '#4ade80');
            this.spawnHitBurst(p.x, p.y, '#4ade80', 10, false);
            consumed = p.radius <= 25;
          }
        } else if (p.kind === 'flower_beam') {
          if (dist < p.radius + 36 && !p.hitCooldowns[target.id]) {
            const dir = p.vx >= 0 ? 1 : -1;
            this.applyHit(owner, target, 28, dir * 1120, -480, 0.68, true, '#4ade80', true);
            p.hitCooldowns[target.id] = 0.45;
            this.spawnHitBurst(p.x, p.y, '#4ade80', 22, true);
            this.state.screenShake = Math.max(this.state.screenShake, 18);
          }
        } else if (p.kind === 'water_wave') {
          if (dist < p.radius + 32 && !p.hitCooldowns[target.id]) {
            const dir = p.vx >= 0 ? 1 : -1;
            this.applyHit(owner, target, p.radius > 48 ? 16 : 11, dir * 680, -340, 0.38, true, '#38bdf8', p.radius > 48);
            p.hitCooldowns[target.id] = 0.42;
            this.spawnHitBurst(p.x, p.y, '#38bdf8', 12, false);
          }
        } else if (p.kind === 'shinigami_fish') {
          if (dist < p.radius + 26) {
            const dir = p.vx >= 0 ? 1 : -1;
            this.applyHit(owner, target, 5, dir * 280, -180, 0.22, false, '#38bdf8');
            this.spawnHitBurst(p.x, p.y, '#38bdf8', 8, false);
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
        : '#ef4444';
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
    if (killer && !killer.isCurse) killer.kos++;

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
      const alivePlayers = this.state.fighters.filter((p) => !p.isCurse && p.stocks > 0 && p.pose !== 'ko');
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
    const players = this.state.fighters.filter((f) => !f.isCurse);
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
    if (this.state.waveBanner) {
      this.state.waveBanner.timer -= dt;
      if (this.state.waveBanner.timer <= 0) this.state.waveBanner = null;
    }
  }
}
