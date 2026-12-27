export type CharacterId =
  | 'gojo'
  | 'sukuna'
  | 'yuji'
  | 'megumi'
  | 'nobara'
  | 'mahito'
  | 'jogo'
  | 'hanami'
  | 'dagon'
  | 'todo'
  | 'nanami'
  | 'maki'
  | 'yuta'
  | 'ryu'
  | 'uro'
  | 'kurourushi'
  | 'dhruv'
  | 'geto'
  | 'reggie'
  | 'mai'
  | 'inumaki'
  | 'kashimo'
  | 'hakari'
  | 'mechamaru'
  | 'miwa';
export type StageId =
  | 'shibuya'
  | 'shrine'
  | 'subway'
  | 'beach'
  | 'void'
  | 'shinjuku'
  | 'kyoto'
  | 'school'
  | 'practice'
  | 'testing';
export type GameMode = 'vs_ai' | 'practice' | 'multiplayer' | 'wave';
export type CurseKind = 'flyhead' | 'crawler' | 'spitter' | 'brute' | 'boss';

export type MoveId =
  | 'nlight'
  | 'slight'
  | 'ulight'
  | 'dlight'
  | 'nspecial'
  | 'sspecial'
  | 'uspecial'
  | 'dspecial'
  | 'final';

export type FighterPose =
  | 'idle'
  | 'run'
  | 'jump'
  | 'fall'
  | 'dodge'
  | 'block'
  | 'shield_break'
  | 'grab'
  | 'grabbed'
  | 'hitstun'
  | 'tumble'
  | 'attack'
  | 'rush_dash'
  | 'rush_launch'
  | 'rush_chase'
  | 'rush_slam'
  | 'final_smash'
  | 'nue_ride'
  | 'shocked'
  | 'respawn'
  | 'ko';

export interface InputState {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  jump: boolean;
  light: boolean;
  special: boolean;
  dodge: boolean;
  block: boolean;
  grabLeft: boolean;
  grabRight: boolean;
  finalSmash: boolean;
  domain: boolean;
}

export interface Platform {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  passthrough: boolean;
  style?: 'stone' | 'wood' | 'steel' | 'shrine' | 'subway' | 'sand' | 'void' | 'template' | 'root';
  ownerId?: number;
  life?: number;
  maxLife?: number;
  isBranch?: boolean;
}

export interface StageDef {
  id: StageId;
  name: string;
  subtitle: string;
  platforms: Platform[];
  blastBounds: {
    left: number;
    right: number;
    top: number;
    bottom: number;
  };
  spawns: { x: number; y: number }[];
  accentColor: string;
  isPractice?: boolean;
}

export interface RushState {
  phase: 'dash' | 'launch' | 'chase' | 'slam' | 'recover';
  timer: number;
  targetId: number | null;
  targetPeakY: number;
}

export interface FighterState {
  id: number;
  label: string;
  character: CharacterId;
  team: number; // 0 = Solo/FFA, 1 = Blue Team, 2 = Red Team, 3 = Green Team, 4 = Amber Team
  isBot: boolean;
  isDummy: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  facing: 1 | -1;
  grounded: boolean;
  groundY: number;
  jumpsLeft: number;
  maxJumps: number;
  upSpecialAvailable: boolean;
  fastFalling: boolean;
  dropThroughTimer: number;
  coyoteTimer: number;

  // Smash combat state
  percent: number;
  stocks: number;
  maxStocks: number;
  invulnTimer: number;
  respawnTimer: number;
  hitstunTimer: number;
  hitFlashTimer: number;
  blueEscapeImmunity: number;
  bluePullCount: number;
  blueCooldown: number;
  purpleCooldown: number;
  rushCooldown: number;
  specialCooldown: number;
  dodgeTimer: number;
  dodgeCooldown: number;
  hudShakeTimer: number;
  delayedHitTimer: number;
  delayedHitBy: number | null;

  // Smash shield & grab mechanics
  shielding: boolean;
  shieldHp: number;
  shieldMaxHp: number;
  shieldBreakTimer: number;
  grabWhiffTimer: number;
  grabCooldown: number;
  grabbingTargetId: number | null;
  grabbedById: number | null;
  grabHoldTimer: number;
  pummelCooldown: number;
  rabbitCooldown: number;
  finalMeter: number; // 0 to 100
  hasDomain: boolean; // true only for characters with a canonical Domain Expansion
  domainMeter: number; // 0 to 100
  jackpotTimer?: number; // Hakari Idle Death Gamble healing/surge buff
  shockTimer: number; // stunned/electrocuted by Nue or Infinite Void
  nueRideActive: boolean; // carried upward by Nue
  nailMarkTimer: number; // cursed nail stuck in fighter for bonus Resonance pop!
  blackFlashChance?: number; // Yuji & Todo's growing Black Flash trigger probability (0.22 -> 0.85)
  blackFlashStreak?: number; // consecutive landed Black Flashes (decays if missed/idle)
  blackFlashDecayTimer?: number; // time remaining before Black Flash streak/chance drops
  transfigureMeter?: number; // Mahito's Soul Stock bar (0..100) to summon a Transfigured Human
  skinId?: string; // Equipped shop skin ID for visual palette/aura customization
  isShadowClone?: boolean; // Megumi Domain shadow clone (auto-fights inside domain, disappears on end)
  shadowOwnerId?: number;
  shadowDomainId?: number;
  isTransfiguredHuman?: boolean; // Mahito full-CPU Transfigured Human summon (persists until KO'd)
  isMahoraga?: boolean; // Megumi Final Smash rogue Mahoraga (attacks BOTH Megumi & opponents)
  summonOwnerId?: number;
  bubbleTrappedTimer?: number; // Dagon Up Special water bubble trap timer (1s then pops)
  bubbleTrappedBy?: number | null;
  dragHitTimers?: Record<number, number>; // per-target 0.2s tick timer for dragging up-special hitboxes

  // Active move state
  activeMove: MoveId | null;
  moveTimer: number;
  moveDuration: number;
  moveHitTargets: number[];
  jabComboStep: number;
  jabResetTimer: number;
  rush: RushState | null;

  // Visuals
  pose: FighterPose;
  animTime: number;
  trailAlpha: number;
  squashX: number;
  squashY: number;

  // Edge detection for input presses
  prevLeft: boolean;
  prevRight: boolean;
  prevUp: boolean;
  prevDown: boolean;
  prevJump: boolean;
  prevLight: boolean;
  prevSpecial: boolean;
  prevDodge: boolean;
  prevGrabLeft: boolean;
  prevGrabRight: boolean;
  prevFinalSmash: boolean;
  prevDomain: boolean;

  // Track if off-stage for dummy recovery feedback
  recovering: boolean;
  lastKnockbackBy: number | null;
  kos: number;
  damageDealt: number;

  // Wave Mode cursed spirit metadata (undefined/false for standard fighters)
  isCurse?: boolean;
  curseKind?: CurseKind;
  isBoss?: boolean;
  bossTitle?: string;
  hp?: number;
  maxHp?: number;
  curseAiTimer?: number;
  curseActionCooldown?: number;
  curseBodyColor?: string;
  curseRimColor?: string;
  curseEyeColor?: string;
  curseStyle?: number;
  curseScale?: number;
}

export interface Projectile {
  id: number;
  ownerId: number;
  character: CharacterId;
  kind:
    | 'blue'
    | 'red'
    | 'purple'
    | 'hollow_200'
    | 'dismantle'
    | 'dog'
    | 'nue'
    | 'wave'
    | 'rabbit'
    | 'nail'
    | 'hairpin'
    | 'curse_orb'
    | 'ce_rock'
    | 'transfigure'
    | 'ember'
    | 'magma_meteor'
    | 'root_spike'
    | 'flower_beam'
    | 'water_wave'
    | 'shinigami_fish'
    | 'ratio_wave'
    | 'cloud_wave'
    | 'rika_strike'
    | 'love_beam'
    | 'fire_arrow'
    | 'granite_blast'
    | 'sky_ripple'
    | 'roach_swarm'
    | 'orbit_shikigami'
    | 'uzumaki'
    | 'receipt_burst'
    | 'revolver_shot'
    | 'sonic_word'
    | 'lightning_bolt'
    | 'jackpot_door'
    | 'mecha_beam'
    | 'simple_slash'
    | 'transfigured_human'
    | 'fire_burst'
    | 'lava_geyser'
    | 'wood_ball'
    | 'water_bubble'
    | 'water_suction'
    | 'water_slam';
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  pullRadius?: number;
  life: number;
  maxLife: number;
  angle: number;
  hitCounts: Record<number, number>;
  hitCooldowns: Record<number, number>;
  hopPhase?: number;
  originX?: number;
  originY?: number;
  tickTimer?: number;
  trappedTargetId?: number | null;
  fishVariant?: number;
  fishScale?: number;
  fishColor?: string;
  inDomain?: boolean;
}

export interface SlashEffect {
  id: number;
  x: number;
  y: number;
  angle: number;
  radius: number;
  arc: number;
  width: number;
  life: number;
  maxLife: number;
  style:
    | 'sukuna'
    | 'gojo_blue'
    | 'gojo_red'
    | 'gojo_purple'
    | 'yuji_flash'
    | 'yuji_divergent'
    | 'megumi_shadow'
    | 'megumi_nue'
    | 'nobara_rose'
    | 'mahito_soul'
    | 'jogo_fire'
    | 'hanami_root'
    | 'dagon_water'
    | 'todo_clap'
    | 'nanami_ratio'
    | 'maki_steel'
    | 'yuta_love'
    | 'fire_gold'
    | 'cyan_blast'
    | 'sky_teal'
    | 'roach_amber'
    | 'spirit_violet'
    | 'paper_gold'
    | 'volt_cyan'
    | 'jackpot_emerald'
    | 'mecha_blue'
    | 'miwa_ice'
    | 'neutral';
  cross?: boolean;
  flip?: boolean;
  ownerId?: number;
}

export interface Particle {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  gravity: number;
  kind: 'spark' | 'smoke' | 'ring' | 'line' | 'shard' | 'afterimage';
  angle?: number;
  stretch?: number;
  character?: CharacterId;
  facing?: 1 | -1;
}

export interface FloatingText {
  id: number;
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

export interface KoBeam {
  id: number;
  x: number;
  y: number;
  side: 'left' | 'right' | 'top' | 'bottom';
  color: string;
  life: number;
  maxLife: number;
}

export type SoundEventType =
  | 'hit_light'
  | 'hit_heavy'
  | 'slash'
  | 'dash'
  | 'jump'
  | 'land'
  | 'blue_cast'
  | 'red_blast'
  | 'purple_boom'
  | 'rush_hit'
  | 'rush_slam'
  | 'black_flash'
  | 'divergent_pop'
  | 'wolf_snap'
  | 'nue_zap'
  | 'wave_crash'
  | 'rabbit_spawn'
  | 'rabbit_nip'
  | 'shield_hit'
  | 'shield_break'
  | 'grab_catch'
  | 'grab_pummel'
  | 'grab_throw'
  | 'ko'
  | 'escape'
  | 'dodge'
  | 'respawn'
  | 'upspecial_spent'
  | 'final_smash_start'
  | 'shock_zap'
  | 'level_up'
  | 'nail_shot'
  | 'hairpin_pop'
  | 'resonance'
  | 'wave_start'
  | 'curse_ko'
  | 'boss_spawn'
  | 'rock_throw'
  | 'rock_break'
  | 'soul_touch'
  | 'fire_blast'
  | 'root_erupt'
  | 'water_surge'
  | 'clap'
  | 'ratio_crit'
  | 'blade_clang'
  | 'rika_roar'
  | 'love_beam'
  | 'cursed_speech'
  | 'toad_tongue'
  | 'domain_cast'
  | 'domain_clash'
  | 'domain_win'
  | 'fire_arrow'
  | 'gunshot'
  | 'lightning'
  | 'jackpot'
  | 'cannon_beam';

export interface SoundEvent {
  type: SoundEventType;
  intensity?: number;
}

export interface GameSnapshot {
  tick: number;
  mode: GameMode;
  stageId: StageId;
  status: 'playing' | 'paused' | 'finished';
  winnerId: number | null;
  winReason?: string;
  timeRemaining: number;
  hitstopTimer: number;
  screenShake: number;
  zoomTarget: { x: number; y: number; strength: number } | null;
  fighters: FighterState[];
  projectiles: Projectile[];
  slashes: SlashEffect[];
  particles: Particle[];
  floatingTexts: FloatingText[];
  koBeams: KoBeam[];
  soundEvents: SoundEvent[];
  autoResetPracticeDamage: boolean;
  finalFlashTimer: number;
  finalBanner: { text: string; subtitle: string; color: string; timer: number; maxTimer: number } | null;

  // Domain Expansion & Clash system
  domains: ActiveDomain[];
  domainClash: DomainClashState | null;
  domainBanner: { text: string; subtitle: string; color: string; timer: number; maxTimer: number } | null;
  toadTongues: ToadTongueEffect[];
  tempPlatforms: Platform[];

  // Wave Mode tracking
  waveNumber: number;
  waveState: 'fighting' | 'intermission';
  waveTimer: number;
  cursesRemaining: number;
  cursesSlain: number;
  bossesDefeated: number;
  waveBanner: { text: string; subtitle: string; color: string; timer: number; maxTimer: number } | null;
}

export interface ActiveDomain {
  id: number;
  ownerId: number;
  ownerLabel: string;
  character: CharacterId;
  name: string;
  effect:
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
  x: number;
  y: number;
  radius: number;
  life: number;
  maxLife: number;
  startupTimer: number; // > 0 means opening/clashable before sealing!
  maxStartup: number;
  trappedIds: number[]; // fighter IDs sealed inside once startup completes
  tickTimer: number;
  primary: string;
  secondary: string;
}

export interface DomainClashState {
  casterAId: number;
  casterBId: number;
  nameA: string;
  nameB: string;
  labelA: string;
  labelB: string;
  charA: CharacterId;
  charB: CharacterId;
  colorA: string;
  colorB: string;
  x: number;
  y: number;
  radius: number;
  timer: number;
  maxTimer: number;
  damageA: number;
  damageB: number;
  trappedIds: number[];
}

export interface ToadTongueEffect {
  id: number;
  ownerId: number;
  facing: 1 | -1;
  originX: number;
  originY: number;
  tipX: number;
  tipY: number;
  targetId: number | null;
  life: number;
  maxLife: number;
}

// WebSocket protocol types (up to 10 total fighters across humans + CPUs, VS/Teams or Wave Co-op!)
export interface RoomPlayerInfo {
  slot: number;
  name: string;
  level: number;
  character: CharacterId;
  team: number;
  ready: boolean;
  connected: boolean;
}

export interface RoomStatePayload {
  code: string;
  mode: 'multiplayer' | 'wave';
  stageId: StageId;
  status: 'lobby' | 'playing' | 'finished';
  hostSlot: number;
  cpuCount: number;
  cpuCharacters: CharacterId[];
  cpuTeams: number[];
  players: (RoomPlayerInfo | null)[];
}

export type ClientMessage =
  | { type: 'create_room'; name: string; level?: number; character: CharacterId; stageId: StageId; mode?: 'multiplayer' | 'wave' }
  | { type: 'join_room'; code: string; name: string; level?: number; character: CharacterId }
  | { type: 'select_character'; character: CharacterId }
  | { type: 'select_stage'; stageId: StageId }
  | { type: 'set_mode'; mode: 'multiplayer' | 'wave' }
  | { type: 'set_player_team'; slot: number; team: number }
  | { type: 'set_cpu_count'; cpuCount: number }
  | { type: 'set_cpu_character'; index: number; character: CharacterId }
  | { type: 'set_cpu_team'; index: number; team: number }
  | { type: 'toggle_ready'; ready: boolean }
  | { type: 'start_match' }
  | { type: 'rematch' }
  | { type: 'leave_room' }
  | { type: 'input'; input: InputState };

export type ServerMessage =
  | { type: 'room_joined'; slot: number; room: RoomStatePayload }
  | { type: 'room_update'; room: RoomStatePayload }
  | { type: 'match_started'; room: RoomStatePayload; snapshot: GameSnapshot }
  | { type: 'state'; snapshot: GameSnapshot }
  | { type: 'error'; message: string };
