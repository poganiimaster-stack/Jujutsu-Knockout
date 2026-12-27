import { useCallback, useEffect, useRef, useState } from 'react';
import { Award, BookOpen, Coins, ShoppingBag, Skull, Swords, Target, Users, Volume2, VolumeX, ArrowLeft } from 'lucide-react';
import { CharacterGuideModal } from './components/CharacterGuideModal';
import { CharacterIcon } from './components/CharacterIcon';
import { FighterHUD } from './components/FighterHUD';
import { MultiplayerLobby } from './components/MultiplayerLobby';
import { ProfileModal } from './components/ProfileModal';
import { ShopModal } from './components/ShopModal';
import { CHARACTER_PORTRAITS, STAGE_BACKGROUNDS } from './game/assets';
import { soundEngine } from './game/audio';
import { EMPTY_INPUT, FIXED_DT, GameSimulation, type FighterSetup } from './game/engine';
import {
  awardMatchExp,
  equipSkin,
  expRequiredForLevel,
  loadProfile,
  purchaseSkin,
  sanitizeProfileName,
  saveProfile,
  type MatchExpResult,
  type PlayerProfile,
} from './game/profile';
import { GameRenderer } from './game/renderer';
import type { CharacterSkinDef } from './game/skins';
import { STAGE_LIST } from './game/stages';
import type {
  CharacterId,
  ClientMessage,
  GameMode,
  GameSnapshot,
  InputState,
  RoomStatePayload,
  ServerMessage,
  StageId,
} from './game/types';

type Screen = 'title' | 'select' | 'multiplayer_lobby' | 'playing';

const ROSTER: { id: CharacterId; name: string; title: string; accent: string; glow: string }[] = [
  { id: 'gojo', name: 'Gojo', title: 'Limitless', accent: '#38bdf8', glow: 'shadow-[0_0_24px_rgba(56,189,248,0.45)]' },
  { id: 'sukuna', name: 'Sukuna', title: 'King of Curses', accent: '#ef4444', glow: 'shadow-[0_0_24px_rgba(239,68,68,0.45)]' },
  { id: 'yuji', name: 'Yuji', title: 'Black Flash', accent: '#fb7185', glow: 'shadow-[0_0_24px_rgba(251,113,133,0.45)]' },
  { id: 'megumi', name: 'Megumi', title: 'Ten Shadows', accent: '#2dd4bf', glow: 'shadow-[0_0_24px_rgba(45,212,191,0.45)]' },
  { id: 'nobara', name: 'Nobara', title: 'Straw Doll', accent: '#f472b6', glow: 'shadow-[0_0_24px_rgba(244,114,182,0.45)]' },
  { id: 'mahito', name: 'Mahito', title: 'Soul Curse', accent: '#67e8f9', glow: 'shadow-[0_0_24px_rgba(103,232,249,0.45)]' },
  { id: 'jogo', name: 'Jogo', title: 'Disaster Flame', accent: '#f97316', glow: 'shadow-[0_0_24px_rgba(249,115,22,0.45)]' },
  { id: 'hanami', name: 'Hanami', title: 'Disaster Flora', accent: '#4ade80', glow: 'shadow-[0_0_24px_rgba(74,222,128,0.45)]' },
  { id: 'dagon', name: 'Dagon', title: 'Disaster Tide', accent: '#38bdf8', glow: 'shadow-[0_0_24px_rgba(56,189,248,0.45)]' },
  { id: 'todo', name: 'Todo', title: 'Boogie Woogie', accent: '#22d3ee', glow: 'shadow-[0_0_24px_rgba(34,211,238,0.45)]' },
  { id: 'nanami', name: 'Nanami', title: '7:3 Ratio', accent: '#facc15', glow: 'shadow-[0_0_24px_rgba(250,204,21,0.45)]' },
  { id: 'maki', name: 'Maki', title: 'Split Soul', accent: '#34d399', glow: 'shadow-[0_0_24px_rgba(52,211,153,0.45)]' },
  { id: 'yuta', name: 'Yuta', title: 'Rika & Cursed', accent: '#e879f9', glow: 'shadow-[0_0_24px_rgba(232,121,249,0.45)]' },
  { id: 'ryu', name: 'Ryu', title: 'Granite Blast', accent: '#22d3ee', glow: 'shadow-[0_0_24px_rgba(34,211,238,0.45)]' },
  { id: 'uro', name: 'Uro', title: 'Sky Manip.', accent: '#93c5fd', glow: 'shadow-[0_0_24px_rgba(147,197,253,0.45)]' },
  { id: 'kurourushi', name: 'Kuro', title: 'Swarm Curse', accent: '#f59e0b', glow: 'shadow-[0_0_24px_rgba(245,158,11,0.45)]' },
  { id: 'dhruv', name: 'Dhruv', title: 'Orbit Track', accent: '#fde68a', glow: 'shadow-[0_0_24px_rgba(253,230,138,0.45)]' },
  { id: 'geto', name: 'Geto', title: 'Uzumaki', accent: '#a855f7', glow: 'shadow-[0_0_24px_rgba(168,85,247,0.45)]' },
  { id: 'reggie', name: 'Reggie', title: 'Contracts', accent: '#60a5fa', glow: 'shadow-[0_0_24px_rgba(96,165,250,0.45)]' },
  { id: 'mai', name: 'Mai', title: 'Construction', accent: '#c084fc', glow: 'shadow-[0_0_24px_rgba(192,132,252,0.45)]' },
  { id: 'inumaki', name: 'Inumaki', title: 'Cursed Speech', accent: '#818cf8', glow: 'shadow-[0_0_24px_rgba(129,140,248,0.45)]' },
  { id: 'kashimo', name: 'Kashimo', title: 'Lightning God', accent: '#38bdf8', glow: 'shadow-[0_0_24px_rgba(56,189,248,0.45)]' },
  { id: 'hakari', name: 'Hakari', title: 'Jackpot 777', accent: '#10b981', glow: 'shadow-[0_0_24px_rgba(16,185,129,0.45)]' },
  { id: 'mechamaru', name: 'Mecha', title: 'Ultra Cannon', accent: '#38bdf8', glow: 'shadow-[0_0_24px_rgba(56,189,248,0.45)]' },
  { id: 'miwa', name: 'Miwa', title: 'Quick Draw', accent: '#7dd3fc', glow: 'shadow-[0_0_24px_rgba(125,211,252,0.45)]' },
];

const TEAM_BADGE: Record<number, { label: string; short: string; cls: string }> = {
  0: { label: 'Solo (FFA)', short: 'FFA', cls: 'border-slate-500 bg-slate-800 text-slate-200' },
  1: { label: 'Team 1', short: 'T1', cls: 'border-sky-400 bg-sky-500/25 text-sky-200' },
  2: { label: 'Team 2', short: 'T2', cls: 'border-red-400 bg-red-500/25 text-red-200' },
  3: { label: 'Team 3', short: 'T3', cls: 'border-emerald-400 bg-emerald-500/25 text-emerald-200' },
  4: { label: 'Team 4', short: 'T4', cls: 'border-amber-400 bg-amber-500/25 text-amber-200' },
};

const SLOT_COLORS = [
  { bg: 'bg-sky-500', text: 'text-slate-950', border: 'border-sky-400', softBorder: 'border-sky-900/80', ring: 'ring-sky-400/50', accent: 'text-sky-300', grad: 'from-sky-950/90 via-[#0d1322] to-[#090c14]' },
  { bg: 'bg-red-500', text: 'text-white', border: 'border-red-500', softBorder: 'border-red-950/80', ring: 'ring-red-500/50', accent: 'text-red-300', grad: 'from-red-950/90 via-[#160e16] to-[#090c14]' },
  { bg: 'bg-emerald-500', text: 'text-slate-950', border: 'border-emerald-400', softBorder: 'border-emerald-950/80', ring: 'ring-emerald-400/50', accent: 'text-emerald-300', grad: 'from-emerald-950/90 via-[#0d1b18] to-[#090c14]' },
  { bg: 'bg-amber-400', text: 'text-slate-950', border: 'border-amber-400', softBorder: 'border-amber-950/80', ring: 'ring-amber-400/50', accent: 'text-amber-300', grad: 'from-amber-950/90 via-[#1b150d] to-[#090c14]' },
];

const getSlotMeta = (idx: number) => {
  const c = SLOT_COLORS[idx % SLOT_COLORS.length];
  return { tag: idx === 0 ? 'P1' : `C${idx}`, name: idx === 0 ? 'Player 1' : `CPU ${idx}`, ...c };
};

const DEFAULT_SLOT_CHARS: CharacterId[] = [
  'gojo',
  'sukuna',
  'yuji',
  'megumi',
  'nobara',
  'mahito',
  'jogo',
  'hanami',
  'dagon',
  'todo',
  'nanami',
  'maki',
  'yuta',
  'ryu',
  'uro',
  'kurourushi',
  'dhruv',
  'geto',
  'reggie',
  'mai',
  'inumaki',
  'kashimo',
  'hakari',
  'mechamaru',
  'miwa',
];

export default function App() {
  const [screen, setScreen] = useState<Screen>('title');
  const [pendingMode, setPendingMode] = useState<GameMode>('vs_ai');
  const [fighterCount, setFighterCount] = useState<number>(2);
  const [waveAllyCount, setWaveAllyCount] = useState<number>(0);
  const [slotChars, setSlotChars] = useState<CharacterId[]>([...DEFAULT_SLOT_CHARS]);
  const [slotTeams, setSlotTeams] = useState<number[]>([1, 2, 2, 2, 2, 2, 2, 2, 2, 2]);
  const [pickSlot, setPickSlot] = useState<number>(0);
  const [stageId, setStageId] = useState<StageId>('shibuya');
  const [guideOpen, setGuideOpen] = useState(false);
  const [guideChar, setGuideChar] = useState<CharacterId>('gojo');
  const [profile, setProfile] = useState<PlayerProfile>(() => loadProfile());
  const [profileOpen, setProfileOpen] = useState(false);
  const [shopOpen, setShopOpen] = useState(false);
  const [lastExpResult, setLastExpResult] = useState<MatchExpResult | null>(null);
  const [muted, setMuted] = useState(false);

  // Live HUD snapshot updated gently from the canvas loop
  const [hudSnapshot, setHudSnapshot] = useState<GameSnapshot | null>(null);

  // Multiplayer WebSocket state
  const [wsConnected, setWsConnected] = useState(false);
  const [room, setRoom] = useState<RoomStatePayload | null>(null);
  const [mySlot, setMySlot] = useState<number | null>(null);
  const [mpError, setMpError] = useState<string | null>(null);

  const p1Char = slotChars[0];
  const p2Char = slotChars[1];

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<GameRenderer | null>(null);
  const simRef = useRef<GameSimulation | null>(null);
  const netSnapRef = useRef<GameSnapshot | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const activeModeRef = useRef<GameMode>('vs_ai');
  const inputRef = useRef<InputState>({ ...EMPTY_INPUT });
  const prevNetInputRef = useRef<string>('');
  const lastHudTickRef = useRef(0);
  const lastSoundTickRef = useRef(-1);
  const awardedFinishRef = useRef(false);

  // Initialize renderer once
  useEffect(() => {
    rendererRef.current = new GameRenderer();
  }, []);

  const sendWs = useCallback((msg: ClientMessage) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(msg));
    }
  }, []);

  // Connect WebSocket when entering multiplayer lobby (and clean up when leaving)
  useEffect(() => {
    if (screen !== 'multiplayer_lobby' && activeModeRef.current !== 'multiplayer') {
      return;
    }
    if (wsRef.current && wsRef.current.readyState <= WebSocket.OPEN) {
      return;
    }

    let cancelled = false;
    let reconnectTimer: number | null = null;

    const connect = () => {
      if (cancelled) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${protocol}//${window.location.host}/ws`);
      wsRef.current = ws;

      ws.onopen = () => {
        if (cancelled) return;
        setWsConnected(true);
        setMpError(null);
      };

      ws.onmessage = (event) => {
        let msg: ServerMessage;
        try {
          msg = JSON.parse(event.data) as ServerMessage;
        } catch {
          return;
        }

        if (msg.type === 'room_joined') {
          setRoom(msg.room);
          setMySlot(msg.slot);
          setMpError(null);
        } else if (msg.type === 'room_update') {
          setRoom(msg.room);
          if (msg.room.status === 'lobby' && activeModeRef.current === 'multiplayer') {
            netSnapRef.current = null;
          }
        } else if (msg.type === 'match_started') {
          setRoom(msg.room);
          activeModeRef.current = 'multiplayer';
          netSnapRef.current = msg.snapshot;
          lastHudTickRef.current = -1;
          lastSoundTickRef.current = -1;
          prevNetInputRef.current = '';
          awardedFinishRef.current = false;
          setLastExpResult(null);
          rendererRef.current?.resetCamera(msg.snapshot.stageId);
          setHudSnapshot({
            ...msg.snapshot,
            fighters: msg.snapshot.fighters.map((f) => ({ ...f })),
          });
          setScreen('playing');
          soundEngine.unlock();
        } else if (msg.type === 'state') {
          netSnapRef.current = msg.snapshot;
          if (msg.snapshot.tick !== lastSoundTickRef.current && msg.snapshot.soundEvents.length > 0) {
            lastSoundTickRef.current = msg.snapshot.tick;
            soundEngine.playEvents(msg.snapshot.soundEvents);
          }
          // Sync HUD gently — also handle tick reset cleanly when starting a new match!
          if (
            msg.snapshot.status === 'finished' ||
            msg.snapshot.tick < lastHudTickRef.current ||
            msg.snapshot.tick - lastHudTickRef.current >= 2
          ) {
            lastHudTickRef.current = msg.snapshot.tick;
            setHudSnapshot({
              ...msg.snapshot,
              fighters: msg.snapshot.fighters.map((f) => ({ ...f })),
            });
          }
        } else if (msg.type === 'error') {
          setMpError(msg.message);
        }
      };

      ws.onclose = () => {
        if (cancelled) return;
        setWsConnected(false);
        wsRef.current = null;
        if (screen === 'multiplayer_lobby') {
          reconnectTimer = window.setTimeout(connect, 1800);
        }
      };
    };

    connect();

    return () => {
      cancelled = true;
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
    };
  }, [screen]);

  // Keyboard bindings (strictly 2 attack controls: Light = J/Z, Special = K/X)
  useEffect(() => {
    const mapKey = (e: KeyboardEvent, down: boolean) => {
      const code = e.code;
      if (screen !== 'playing') return;

      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
        e.preventDefault();
      }
      if (down) soundEngine.unlock();

      const inp = inputRef.current;
      switch (code) {
        case 'KeyA':
        case 'ArrowLeft':
          inp.left = down;
          break;
        case 'KeyD':
        case 'ArrowRight':
          inp.right = down;
          break;
        case 'KeyW':
        case 'ArrowUp':
          inp.up = down;
          break;
        case 'KeyS':
        case 'ArrowDown':
          inp.down = down;
          break;
        case 'Space':
          inp.jump = down;
          break;
        case 'KeyJ':
        case 'KeyZ':
          inp.light = down;
          break;
        case 'KeyK':
        case 'KeyX':
          inp.special = down;
          break;
        case 'ShiftLeft':
        case 'ShiftRight':
        case 'KeyL':
          inp.dodge = down;
          break;
        case 'KeyR':
          inp.block = down;
          break;
        case 'KeyQ':
          inp.grabLeft = down;
          break;
        case 'KeyE':
          inp.grabRight = down;
          break;
        case 'KeyG':
          inp.finalSmash = down;
          break;
        case 'KeyT':
          inp.domain = down;
          break;
      }
    };

    const onKeyDown = (e: KeyboardEvent) => mapKey(e, true);
    const onKeyUp = (e: KeyboardEvent) => mapKey(e, false);
    const onBlur = () => {
      inputRef.current = { ...EMPTY_INPUT };
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [screen]);

  // Main Canvas render + simulation loop
  useEffect(() => {
    if (screen !== 'playing') return;

    let rafId = 0;
    let lastTime = performance.now();
    let accumulator = 0;

    const resize = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
      canvas.style.width = `${window.innerWidth}px`;
      canvas.style.height = `${window.innerHeight}px`;
      const ctx = canvas.getContext('2d');
      if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const mode = activeModeRef.current;
      let snap: GameSnapshot | null = null;

      if (mode === 'multiplayer') {
        const currentInput = inputRef.current;
        const serialized = JSON.stringify(currentInput);
        if (serialized !== prevNetInputRef.current) {
          prevNetInputRef.current = serialized;
          sendWs({ type: 'input', input: currentInput });
        }
        snap = netSnapRef.current;
      } else {
        const sim = simRef.current;
        if (sim) {
          accumulator += dt;
          while (accumulator >= FIXED_DT) {
            sim.step(inputRef.current, EMPTY_INPUT);
            if (sim.state.soundEvents.length > 0) {
              soundEngine.playEvents(sim.state.soundEvents);
            }
            accumulator -= FIXED_DT;
          }
          snap = sim.state;

          if (snap.status === 'finished' || snap.tick - lastHudTickRef.current >= 2) {
            lastHudTickRef.current = snap.tick;
            setHudSnapshot({ ...snap, fighters: snap.fighters.map((f) => ({ ...f })) });
          }
        }
      }

      const canvas = canvasRef.current;
      const renderer = rendererRef.current;
      if (canvas && renderer && snap) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          renderer.render(ctx, window.innerWidth, window.innerHeight, snap, dt);
        }
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [screen, sendWs]);

  // Award EXP once when any VS CPU, Wave, or Multiplayer match ends
  useEffect(() => {
    if (!hudSnapshot || hudSnapshot.status !== 'finished') return;
    if (hudSnapshot.mode === 'practice') return;
    if (awardedFinishRef.current) return;

    awardedFinishRef.current = true;
    const isWave = hudSnapshot.mode === 'wave';
    const isMp = hudSnapshot.mode === 'multiplayer';
    const playerSlot = isMp && mySlot !== null ? mySlot : 0;
    const me =
      isMp
        ? hudSnapshot.fighters.find((f) => !f.isCurse && !f.isBot && f.label === profile.name) ??
          hudSnapshot.fighters[playerSlot] ??
          hudSnapshot.fighters[0]
        : hudSnapshot.fighters[0];
    const won = !isWave && hudSnapshot.winnerId !== null && me?.id === hudSnapshot.winnerId;

    setProfile((prev) => {
      const result = awardMatchExp(prev, {
        mode: isWave ? 'wave' : isMp ? 'multiplayer' : 'vs_ai',
        won,
        kos: isWave ? hudSnapshot.cursesSlain : (me?.kos ?? 0),
        damageDealt: me?.damageDealt ?? 0,
        waveReached: isWave ? hudSnapshot.waveNumber : 0,
        bossesDefeated: isWave ? hudSnapshot.bossesDefeated : 0,
      });
      setLastExpResult(result);
      if (result.leveledUp) {
        soundEngine.play('level_up', 1.15);
      }
      return result.updatedProfile;
    });
  }, [hudSnapshot, mySlot, profile.name]);

  const handleSaveProfileName = (rawName: string) => {
    const clean = sanitizeProfileName(rawName);
    setProfile((prev) => {
      const next = { ...prev, name: clean };
      saveProfile(next);
      return next;
    });
  };

  const handleBuySkin = (skin: CharacterSkinDef) => {
    soundEngine.unlock();
    soundEngine.playUiClick();
    setProfile((prev) => purchaseSkin(prev, skin.id, skin.character, skin.price));
  };

  const handleEquipSkin = (character: CharacterId, skinId: string | null) => {
    soundEngine.unlock();
    soundEngine.playUiClick();
    setProfile((prev) => equipSkin(prev, character, skinId));
  };

  const startLocalMatch = (mode: GameMode) => {
    soundEngine.unlock();
    soundEngine.playUiClick();
    activeModeRef.current = mode;
    awardedFinishRef.current = false;
    setLastExpResult(null);
    const targetStage: StageId = mode === 'practice' ? stageId : stageId === 'practice' ? 'shibuya' : stageId;

    let sim: GameSimulation;
    if (mode === 'wave') {
      const totalAllies = 1 + waveAllyCount;
      const roster: FighterSetup[] = Array.from({ length: totalAllies }, (_, i) => ({
        label: i === 0 ? profile.name : `Ally ${i}`,
        character: slotChars[i] ?? 'yuji',
        isBot: i > 0,
        team: 1,
      }));
      sim = new GameSimulation('wave', targetStage, p1Char, p2Char, profile.name, 'Curses', roster);
    } else if (mode === 'vs_ai') {
      const roster: FighterSetup[] = Array.from({ length: fighterCount }, (_, i) => ({
        label: i === 0 ? profile.name : `CPU ${i}`,
        character: slotChars[i] ?? 'sukuna',
        isBot: i > 0,
        team: slotTeams[i] ?? 0,
      }));
      sim = new GameSimulation('vs_ai', targetStage, p1Char, p2Char, profile.name, 'CPU 1', roster);
    } else {
      sim = new GameSimulation('practice', targetStage, p1Char, p2Char, profile.name, 'Dummy');
    }

    sim.setFighterSkin(0, profile.equippedSkins?.[p1Char]);
    simRef.current = sim;
    inputRef.current = { ...EMPTY_INPUT };
    lastHudTickRef.current = 0;
    rendererRef.current?.resetCamera(targetStage);
    setHudSnapshot({ ...sim.state, fighters: sim.state.fighters.map((f) => ({ ...f })) });
    soundEngine.playMatchStart();
    setScreen('playing');
  };

  const exitToMenu = () => {
    soundEngine.playUiClick();
    if (activeModeRef.current === 'multiplayer') {
      sendWs({ type: 'leave_room' });
      setRoom(null);
      setMySlot(null);
      netSnapRef.current = null;
    }
    simRef.current = null;
    inputRef.current = { ...EMPTY_INPUT };
    lastHudTickRef.current = -1;
    prevNetInputRef.current = '';
    setHudSnapshot(null);
    activeModeRef.current = 'vs_ai';
    setScreen('title');
  };

  const handleToggleMute = () => {
    const next = !muted;
    soundEngine.muted = next;
    setMuted(next);
  };

  const handleCanvasMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (screen !== 'playing') return;
    soundEngine.unlock();
    if (e.button === 0) inputRef.current.light = true;
    if (e.button === 2) inputRef.current.special = true;
  };

  const handleCanvasMouseUp = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (e.button === 0) inputRef.current.light = false;
    if (e.button === 2) inputRef.current.special = false;
  };

  // --- TITLE SCREEN ---
  if (screen === 'title') {
    return (
      <div className="relative flex h-full w-full flex-col justify-between overflow-hidden bg-[#090b10]">
        {/* Atmospheric stage background */}
        <img
          src={STAGE_BACKGROUNDS.shibuya}
          alt=""
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-cover opacity-55"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#090b10] via-[#090b10]/65 to-[#090b10]/40" />

        {/* Subtle character portraits anchored low on left and right */}
        <img
          src={CHARACTER_PORTRAITS.gojo}
          alt="Satoru Gojo"
          referrerPolicy="no-referrer"
          className="pointer-events-none absolute bottom-0 left-0 hidden h-[68vh] w-auto object-contain opacity-90 drop-shadow-2xl lg:block"
          style={{ maskImage: 'linear-gradient(to right, black 55%, transparent 100%)' }}
        />
        <img
          src={CHARACTER_PORTRAITS.sukuna}
          alt="Ryomen Sukuna"
          referrerPolicy="no-referrer"
          className="pointer-events-none absolute bottom-0 right-0 hidden h-[68vh] w-auto object-contain opacity-90 drop-shadow-2xl lg:block"
          style={{ maskImage: 'linear-gradient(to left, black 55%, transparent 100%)' }}
        />

        {/* Minimal Top Header */}
        <header className="relative z-10 flex items-center justify-between px-8 py-5">
          <div className="flex items-center gap-4">
            <span className="font-display text-2xl font-extrabold tracking-wide text-white whitespace-nowrap">
              Cursed Clash
            </span>
            <button
              type="button"
              onClick={() => {
                soundEngine.playUiClick();
                setProfileOpen(true);
              }}
              className="flex items-center gap-2.5 rounded-lg border border-slate-700/80 bg-[#0b0f17]/80 px-3 py-1.5 text-left transition-colors hover:border-amber-400/75"
            >
              <Award className="h-4 w-4 text-amber-400 shrink-0" />
              <div className="leading-tight">
                <div className="flex items-center gap-1.5 text-xs font-bold text-white">
                  <span>{profile.name}</span>
                  <span className="font-mono-num text-amber-300">LV.{profile.level}</span>
                </div>
                <div className="mt-0.5 h-1 w-20 overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full bg-amber-400"
                    style={{ width: `${Math.min(100, (profile.exp / expRequiredForLevel(profile.level)) * 100)}%` }}
                  />
                </div>
              </div>
            </button>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                soundEngine.playUiClick();
                setShopOpen(true);
              }}
              className="flex h-10 items-center gap-2 rounded-lg border border-amber-400/50 bg-amber-500/15 px-3 text-xs font-extrabold text-amber-200 transition-colors hover:bg-amber-500/25 whitespace-nowrap"
            >
              <ShoppingBag className="h-4 w-4 text-amber-300" />
              <span>Shop</span>
              <span className="flex items-center gap-1 rounded bg-slate-950/60 px-1.5 py-0.5 font-mono-num text-amber-300">
                <Coins className="h-3 w-3" />${profile.cash ?? 0}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.playUiClick();
                setGuideOpen(true);
              }}
              className="text-sm font-medium text-slate-300 transition-colors hover:text-white whitespace-nowrap"
            >
              Character Guide
            </button>
            <button
              type="button"
              onClick={handleToggleMute}
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-700/80 bg-[#0b0f17]/75 text-slate-200 transition-colors hover:bg-slate-800"
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
          </div>
        </header>

        {/* Center Focal Anchor */}
        <main className="relative z-10 mx-auto flex max-w-xl flex-col items-center px-6 text-center">
          <h1
            className="font-display font-extrabold tracking-tight text-white drop-shadow-xl"
            style={{ fontSize: 'clamp(3.75rem, 8vw, 6.25rem)', lineHeight: 0.92, textWrap: 'balance' }}
          >
            Cursed Clash
          </h1>
          <p className="mt-4 max-w-lg text-base text-slate-300">
            25-fighter platform brawler featuring Domain Expansions, 5-second Domain Clashes, Final Smashes, up to 10 fighters, custom teams, and co-op Wave Mode.
          </p>

          <div className="mt-8 grid w-full max-w-md grid-cols-1 gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => {
                soundEngine.playUiClick();
                setPendingMode('vs_ai');
                setPickSlot(0);
                setScreen('select');
              }}
              className="flex h-12 items-center justify-center gap-2 rounded-lg bg-white px-5 text-sm font-bold text-slate-950 transition-colors hover:bg-slate-200 whitespace-nowrap"
            >
              <Swords className="h-4 w-4" />
              <span>Versus AI</span>
            </button>

            <button
              type="button"
              onClick={() => {
                soundEngine.playUiClick();
                setPendingMode('wave');
                setPickSlot(0);
                setScreen('select');
              }}
              className="flex h-12 items-center justify-center gap-2 rounded-lg bg-purple-600 px-5 text-sm font-bold text-white transition-colors hover:bg-purple-500 whitespace-nowrap"
            >
              <Skull className="h-4 w-4" />
              <span>Wave Mode</span>
            </button>

            <button
              type="button"
              onClick={() => {
                soundEngine.playUiClick();
                setMpError(null);
                setScreen('multiplayer_lobby');
              }}
              className="flex h-12 items-center justify-center gap-2 rounded-lg bg-red-500 px-5 text-sm font-bold text-white transition-colors hover:bg-red-400 whitespace-nowrap"
            >
              <Users className="h-4 w-4" />
              <span>Multiplayer Room</span>
            </button>

            <button
              type="button"
              onClick={() => {
                soundEngine.playUiClick();
                setPendingMode('practice');
                setStageId('practice');
                setPickSlot(0);
                setScreen('select');
              }}
              className="flex h-12 items-center justify-center gap-2 rounded-lg border border-slate-600 bg-[#111621]/90 px-5 text-sm font-semibold text-white transition-colors hover:border-amber-400 hover:bg-slate-800 whitespace-nowrap"
            >
              <Target className="h-4 w-4" />
              <span>Practice Mode</span>
            </button>

            <button
              type="button"
              onClick={() => {
                soundEngine.playUiClick();
                setGuideOpen(true);
              }}
              className="flex h-11 items-center justify-center gap-2 rounded-lg border border-slate-600 bg-[#111621]/90 px-5 text-sm font-semibold text-white transition-colors hover:border-sky-400 hover:bg-slate-800 whitespace-nowrap sm:col-span-2"
            >
              <BookOpen className="h-4 w-4" />
              <span>Character Guide</span>
            </button>
          </div>
        </main>

        {/* Quiet bottom controls reference */}
        <footer className="relative z-10 flex items-center justify-center px-6 py-5 text-xs text-slate-400">
          <span>Move: WASD / Arrows · Jump: Space · Light: J · Special: K · Final: G · Domain: T · Block: R · Grab: Q/E · Evade: Shift</span>
        </footer>

        {guideOpen && <CharacterGuideModal initialCharacter={guideChar} onClose={() => setGuideOpen(false)} />}
        {profileOpen && (
          <ProfileModal profile={profile} onSaveName={handleSaveProfileName} onClose={() => setProfileOpen(false)} />
        )}
        {shopOpen && (
          <ShopModal
            profile={profile}
            onBuySkin={handleBuySkin}
            onEquipSkin={handleEquipSkin}
            onClose={() => setShopOpen(false)}
          />
        )}
      </div>
    );
  }

  // --- MULTIPLAYER ROOM LOBBY ---
  if (screen === 'multiplayer_lobby') {
    return (
      <div className="h-full w-full bg-[#090b10]">
        <MultiplayerLobby
          connected={wsConnected}
          room={room}
          mySlot={mySlot}
          error={mpError}
          defaultCharacter={p1Char}
          defaultStage={stageId}
          defaultName={profile.name}
          playerLevel={profile.level}
          onNameChange={handleSaveProfileName}
          onCreateRoom={(name, char, st, mode) => {
            handleSaveProfileName(name);
            sendWs({
              type: 'create_room',
              name: sanitizeProfileName(name),
              level: profile.level,
              character: char,
              stageId: st,
              mode,
            });
          }}
          onJoinRoom={(code, name, char) => {
            handleSaveProfileName(name);
            sendWs({ type: 'join_room', code, name: sanitizeProfileName(name), level: profile.level, character: char });
          }}
          onSelectCharacter={(char) => sendWs({ type: 'select_character', character: char })}
          onSelectStage={(st) => sendWs({ type: 'select_stage', stageId: st })}
          onSetMode={(mode) => sendWs({ type: 'set_mode', mode })}
          onSetPlayerTeam={(slot, team) => sendWs({ type: 'set_player_team', slot, team })}
          onSetCpuTeam={(index, team) => sendWs({ type: 'set_cpu_team', index, team })}
          onSetCpuCount={(cpuCount) => sendWs({ type: 'set_cpu_count', cpuCount })}
          onSetCpuCharacter={(index, character) => sendWs({ type: 'set_cpu_character', index, character })}
          onToggleReady={(ready) => sendWs({ type: 'toggle_ready', ready })}
          onStartMatch={() => sendWs({ type: 'start_match' })}
          onLeaveRoom={() => {
            sendWs({ type: 'leave_room' });
            setRoom(null);
            setMySlot(null);
          }}
          onBack={() => setScreen('title')}
        />
      </div>
    );
  }

  // --- SUPER SMASH BROS-STYLE CHARACTER SELECT BOARD ---
  if (screen === 'select') {
    const isPractice = pendingMode === 'practice';
    const isWave = pendingMode === 'wave';
    const isVsAi = pendingMode === 'vs_ai';
    const activeSlotCount = isWave ? 1 + waveAllyCount : isPractice ? 2 : fighterCount;
    const safePickSlot = Math.min(pickSlot, activeSlotCount - 1);
    const selectableStages = isPractice ? STAGE_LIST : STAGE_LIST.filter((s) => s.id !== 'practice');
    const p1Meta = ROSTER.find((c) => c.id === p1Char) ?? ROSTER[0];
    const p2Meta = ROSTER.find((c) => c.id === p2Char) ?? ROSTER[1];
    const currentStage = selectableStages.find((s) => s.id === stageId) ?? selectableStages[0];

    const handleSelectFighter = (id: CharacterId) => {
      soundEngine.playUiClick();
      setSlotChars((prev) => {
        const next = [...prev];
        next[safePickSlot] = id;
        return next;
      });
    };

    const handleChangeFighterCount = (count: number) => {
      soundEngine.playUiClick();
      const clamped = Math.max(2, Math.min(10, count));
      setFighterCount(clamped);
      if (pickSlot >= clamped) setPickSlot(clamped - 1);
    };

    const handleChangeWaveAllies = (count: number) => {
      soundEngine.playUiClick();
      const clamped = Math.max(0, Math.min(9, count));
      setWaveAllyCount(clamped);
      if (pickSlot >= 1 + clamped) setPickSlot(clamped);
    };

    const cycleSlotTeam = (idx: number) => {
      soundEngine.playUiClick();
      setSlotTeams((prev) => {
        const next = [...prev];
        next[idx] = ((next[idx] ?? 0) + 1) % 5;
        return next;
      });
    };

    const stagePicker = (
      <div className="space-y-2">
        <div className="flex items-center justify-between px-1">
          <span className="text-[11px] font-bold uppercase tracking-widest text-slate-400">Arena</span>
          <span className="truncate text-xs font-semibold text-white">{currentStage.name}</span>
        </div>
        <div className="grid grid-cols-4 gap-1.5">
          {selectableStages.map((st) => {
            const selected = stageId === st.id;
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => {
                  soundEngine.playUiClick();
                  setStageId(st.id);
                }}
                title={st.name}
                className={`relative aspect-[16/10] overflow-hidden rounded-md border-2 transition-all ${
                  selected ? 'border-white scale-[1.04]' : 'border-slate-700/80 opacity-65 hover:opacity-100'
                }`}
              >
                {STAGE_BACKGROUNDS[st.id] ? (
                  <img
                    src={STAGE_BACKGROUNDS[st.id]}
                    alt={st.name}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div
                    className="h-full w-full bg-white"
                    style={{
                      backgroundImage:
                        'linear-gradient(to right, rgba(148,163,184,0.35) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,163,184,0.35) 1px, transparent 1px)',
                      backgroundSize: '10px 10px',
                    }}
                  />
                )}
                <div className="absolute inset-x-0 bottom-0 bg-black/75 px-1 py-0.5 text-[9px] font-bold truncate text-white">
                  {st.name}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );

    return (
      <div className="flex h-full w-full flex-col overflow-y-auto bg-[#07090e] text-white">
        {/* Top bar */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 bg-[#0d111a] px-4 py-2.5 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setScreen('title')}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-700/80 bg-slate-900 text-slate-300 transition-colors hover:border-slate-500 hover:text-white"
              aria-label="Back to menu"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <h2 className="font-display text-2xl font-bold tracking-wider uppercase text-white sm:text-3xl">
              {isWave ? 'Wave Mode Select' : isPractice ? 'Practice Select' : 'Choose Your Fighter'}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Fighter count stepper for VS AI (2-10) */}
            {isVsAi && (
              <div className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-xs font-bold uppercase tracking-wider">
                <span className="text-[10px] text-slate-400 pr-1">Fighters</span>
                <button
                  type="button"
                  disabled={fighterCount <= 2}
                  onClick={() => handleChangeFighterCount(fighterCount - 1)}
                  className="flex h-7 w-7 items-center justify-center rounded bg-slate-800 text-white hover:bg-slate-700 disabled:opacity-35"
                >
                  -
                </button>
                <span className="w-6 text-center font-mono-num text-sm text-amber-300">{fighterCount}</span>
                <button
                  type="button"
                  disabled={fighterCount >= 10}
                  onClick={() => handleChangeFighterCount(fighterCount + 1)}
                  className="flex h-7 w-7 items-center justify-center rounded bg-slate-800 text-white hover:bg-slate-700 disabled:opacity-35"
                >
                  +
                </button>
              </div>
            )}

            {/* Wave Mode CPU Ally stepper (0-9) */}
            {isWave && (
              <div className="flex items-center gap-1.5 rounded-lg border border-purple-500/60 bg-slate-900 px-2 py-1 text-xs font-bold uppercase tracking-wider">
                <span className="text-[10px] text-purple-300 pr-1">CPU Allies</span>
                <button
                  type="button"
                  disabled={waveAllyCount <= 0}
                  onClick={() => handleChangeWaveAllies(waveAllyCount - 1)}
                  className="flex h-7 w-7 items-center justify-center rounded bg-slate-800 text-white hover:bg-slate-700 disabled:opacity-35"
                >
                  -
                </button>
                <span className="w-6 text-center font-mono-num text-sm text-purple-200">{waveAllyCount}</span>
                <button
                  type="button"
                  disabled={waveAllyCount >= 9}
                  onClick={() => handleChangeWaveAllies(waveAllyCount + 1)}
                  className="flex h-7 w-7 items-center justify-center rounded bg-slate-800 text-white hover:bg-slate-700 disabled:opacity-35"
                >
                  +
                </button>
              </div>
            )}

            {/* Slot selector */}
            <div className="flex max-w-md flex-wrap items-center gap-0.5 overflow-hidden rounded-lg border border-slate-700 bg-slate-900 p-0.5 text-[11px] font-bold uppercase tracking-wider">
              {Array.from({ length: activeSlotCount }, (_, idx) => {
                const meta = getSlotMeta(idx);
                const active = safePickSlot === idx;
                const label = idx === 0 ? 'P1' : isPractice ? 'Dummy' : isWave ? `A${idx}` : `C${idx}`;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      soundEngine.playUiClick();
                      setPickSlot(idx);
                    }}
                    className={`rounded-md px-2 py-1 transition-colors ${
                      active ? `${meta.bg} ${meta.text}` : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => {
                setGuideChar(slotChars[safePickSlot] ?? p1Char);
                setGuideOpen(true);
              }}
              className="flex h-9 items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 text-xs font-semibold uppercase tracking-wide text-slate-200 transition-colors hover:border-slate-500 hover:bg-slate-800"
            >
              <BookOpen className="h-4 w-4" />
              <span className="hidden sm:inline">Guide</span>
            </button>
          </div>
        </div>

        {/* Center Main Area */}
        <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-between gap-4 p-4 sm:p-5">
          {/* SMASH BROS FIGHTER GRID BOARD */}
          <div className="rounded-2xl border-2 border-slate-800 bg-[#0d111a]/95 p-3 shadow-2xl">
            <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-6 lg:grid-cols-9">
              {ROSTER.map((c) => {
                const pickedBySlots = Array.from({ length: activeSlotCount }, (_, idx) => idx).filter(
                  (idx) => slotChars[idx] === c.id
                );
                const hasAny = pickedBySlots.length > 0;
                const primarySlot = pickedBySlots[0];
                const borderStyle =
                  pickedBySlots.length > 1
                    ? 'border-amber-300 ring-2 ring-sky-400/60'
                    : primarySlot !== undefined
                    ? `${getSlotMeta(primarySlot).border} ring-2 ${getSlotMeta(primarySlot).ring}`
                    : 'border-slate-700/80 hover:border-white/80';

                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => handleSelectFighter(c.id)}
                    className={`group relative aspect-[4/5] overflow-hidden rounded-lg border-2 bg-slate-950 text-left transition-all duration-150 hover:scale-[1.05] focus:outline-none ${borderStyle} ${
                      hasAny ? c.glow : ''
                    }`}
                  >
                    <img
                      src={CHARACTER_PORTRAITS[c.id]}
                      alt={c.name}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover object-top transition-transform duration-200 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/20 to-transparent" />

                    {/* Active Slot Corner Tags */}
                    <div className="absolute top-1 left-1 flex flex-wrap gap-0.5 max-w-[70%]">
                      {pickedBySlots.map((idx) => {
                        const meta = getSlotMeta(idx);
                        const tag = idx === 0 ? 'P1' : isPractice ? 'DMY' : isWave ? `A${idx}` : meta.tag;
                        return (
                          <span
                            key={idx}
                            className={`rounded px-1 py-0.5 text-[8px] font-black uppercase tracking-wider shadow ${meta.bg} ${meta.text}`}
                          >
                            {tag}
                          </span>
                        );
                      })}
                    </div>

                    {/* Item Emblem Top Right */}
                    <div className="absolute top-1 right-1 flex h-6 w-6 items-center justify-center rounded border border-white/15 bg-black/65 backdrop-blur-sm">
                      <CharacterIcon character={c.id} size={14} />
                    </div>

                    {/* Fighter Name Ribbon */}
                    <div className="absolute inset-x-0 bottom-0 px-1.5 pb-1">
                      <div
                        className="font-display text-base font-black uppercase leading-none tracking-wide text-white drop-shadow truncate"
                        style={{ textShadow: `0 2px 10px ${c.accent}99` }}
                      >
                        {c.name}
                      </div>
                      <div className="mt-0.5 text-[8px] font-semibold uppercase tracking-wider text-slate-300 truncate">
                        {c.title}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* BOTTOM SHOWCASE: Wave (+ Allies) / 3-10P Team Battle / Classic 1v1 VS */}
          {isWave ? (
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-[1fr_300px]">
              {/* Player 1 + CPU Allies Strip */}
              <div className="grid max-h-56 grid-cols-2 gap-2 overflow-y-auto pr-1 sm:grid-cols-3 lg:grid-cols-5">
                {Array.from({ length: 1 + waveAllyCount }, (_, idx) => {
                  const charId = slotChars[idx] ?? 'yuji';
                  const charMeta = ROSTER.find((c) => c.id === charId) ?? ROSTER[0];
                  const active = safePickSlot === idx;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        soundEngine.playUiClick();
                        setPickSlot(idx);
                      }}
                      className={`relative flex h-28 flex-col justify-between overflow-hidden rounded-xl border-2 p-2.5 text-left transition-all ${
                        active ? 'border-sky-400 shadow-[0_0_20px_rgba(56,189,248,0.3)]' : 'border-purple-900/80 opacity-85 hover:opacity-100'
                      }`}
                    >
                      <img
                        src={CHARACTER_PORTRAITS[charId]}
                        alt={charMeta.name}
                        referrerPolicy="no-referrer"
                        className="absolute inset-0 h-full w-full object-cover object-top opacity-70"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/35 to-transparent" />
                      <div className="relative z-10 flex items-center justify-between">
                        <span className={`rounded px-1.5 py-0.5 text-[9px] font-black uppercase ${idx === 0 ? 'bg-sky-500 text-slate-950' : 'bg-purple-500 text-white'}`}>
                          {idx === 0 ? 'P1' : `Ally ${idx}`}
                        </span>
                        <CharacterIcon character={charId} size={16} />
                      </div>
                      <div className="relative z-10 font-display text-xl font-black uppercase leading-none text-white">
                        {charMeta.name}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Arena Picker + Start Waves */}
              <div className="flex flex-col justify-between gap-2.5 rounded-2xl border border-slate-800 bg-[#0d111a] p-3">
                {stagePicker}
                <div className="text-[10px] font-semibold text-purple-300 text-center">
                  {1 + waveAllyCount} Fighter{waveAllyCount > 0 ? 's' : ''} · Best Wave: W{profile.bestWave ?? 0}
                </div>
                <button
                  type="button"
                  onClick={() => startLocalMatch('wave')}
                  className="w-full rounded-xl bg-gradient-to-r from-purple-500 via-fuchsia-500 to-purple-500 py-3 font-display text-3xl font-black uppercase tracking-wider text-white shadow-[0_0_24px_rgba(168,85,247,0.45)] transition-transform hover:scale-[1.02] active:scale-[0.98]"
                >
                  Start Waves!
                </button>
              </div>
            </div>
          ) : isVsAi && fighterCount >= 3 ? (
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-[1fr_300px]">
              {/* Scrollable Strip of 3-10 Fighter Cards with Team Toggles */}
              <div className="grid max-h-56 grid-cols-2 gap-2 overflow-y-auto pr-1 sm:grid-cols-3 lg:grid-cols-5">
                {Array.from({ length: fighterCount }, (_, idx) => {
                  const charId = slotChars[idx] ?? 'sukuna';
                  const charMeta = ROSTER.find((c) => c.id === charId) ?? ROSTER[0];
                  const meta = getSlotMeta(idx);
                  const team = slotTeams[idx] ?? 0;
                  const tb = TEAM_BADGE[team] ?? TEAM_BADGE[0];
                  const active = safePickSlot === idx;
                  return (
                    <div
                      key={idx}
                      onClick={() => {
                        soundEngine.playUiClick();
                        setPickSlot(idx);
                      }}
                      className={`relative flex h-28 cursor-pointer flex-col justify-between overflow-hidden rounded-xl border-2 bg-gradient-to-b ${meta.grad} p-2 text-left transition-all ${
                        active ? meta.border : `${meta.softBorder} opacity-85 hover:opacity-100`
                      }`}
                    >
                      <img
                        src={CHARACTER_PORTRAITS[charId]}
                        alt={charMeta.name}
                        referrerPolicy="no-referrer"
                        className="absolute inset-0 h-full w-full object-cover object-top opacity-65"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/35 to-transparent" />
                      <div className="relative z-10 flex items-center justify-between gap-1">
                        <span className={`rounded px-1.5 py-0.5 text-[9px] font-black uppercase ${meta.bg} ${meta.text}`}>
                          {meta.name}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            cycleSlotTeam(idx);
                          }}
                          className={`rounded border px-1.5 py-0.5 text-[9px] font-black uppercase transition-colors hover:brightness-125 ${tb.cls}`}
                          title="Click to change team"
                        >
                          {tb.short}
                        </button>
                      </div>
                      <div className="relative z-10 flex items-center justify-between">
                        <div className="font-display text-xl font-black uppercase leading-none text-white">
                          {charMeta.name}
                        </div>
                        <CharacterIcon character={charId} size={16} />
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Arena Picker + Fight Button */}
              <div className="flex flex-col justify-between gap-2.5 rounded-2xl border border-slate-800 bg-[#0d111a] p-3">
                {stagePicker}
                <button
                  type="button"
                  onClick={() => startLocalMatch('vs_ai')}
                  className="w-full rounded-xl bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-400 py-3 font-display text-3xl font-black uppercase tracking-wider text-slate-950 shadow-[0_0_24px_rgba(251,191,36,0.4)] transition-transform hover:scale-[1.02] active:scale-[0.98]"
                >
                  Fight!
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-[1fr_290px_1fr]">
              {/* P1 Big Card */}
              <button
                type="button"
                onClick={() => {
                  soundEngine.playUiClick();
                  setPickSlot(0);
                }}
                className={`relative flex h-44 overflow-hidden rounded-2xl border-2 text-left transition-all sm:h-52 ${
                  safePickSlot === 0
                    ? 'border-sky-400 shadow-[0_0_28px_rgba(56,189,248,0.28)]'
                    : 'border-sky-900/80 opacity-90 hover:opacity-100'
                } bg-gradient-to-br from-sky-950/90 via-[#0d1322] to-[#090c14]`}
              >
                <img
                  src={CHARACTER_PORTRAITS[p1Char]}
                  alt={p1Meta.name}
                  referrerPolicy="no-referrer"
                  className="h-full w-[52%] object-cover object-top"
                />
                <div className="pointer-events-none absolute inset-y-0 left-0 w-[56%] bg-gradient-to-r from-transparent via-transparent to-[#0d1322]" />
                <div className="relative z-10 flex flex-1 flex-col justify-between p-4">
                  <div className="flex items-center justify-between">
                    <span className="rounded bg-sky-500 px-2.5 py-0.5 text-xs font-black uppercase tracking-wider text-slate-950">
                      Player 1
                    </span>
                    <CharacterIcon character={p1Char} size={24} />
                  </div>
                  <div>
                    <div className="font-display text-4xl font-black uppercase leading-none text-white sm:text-5xl">
                      {p1Meta.name}
                    </div>
                    <div className="mt-1 text-xs font-bold uppercase tracking-widest text-sky-300">
                      {p1Meta.title}
                    </div>
                  </div>
                </div>
              </button>

              {/* Center Arena Picker + FIGHT Button */}
              <div className="flex flex-col justify-between gap-2.5 rounded-2xl border border-slate-800 bg-[#0d111a] p-3">
                {stagePicker}
                <button
                  type="button"
                  onClick={() => startLocalMatch(pendingMode)}
                  className="w-full rounded-xl bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-400 py-3 font-display text-3xl font-black uppercase tracking-wider text-slate-950 shadow-[0_0_24px_rgba(251,191,36,0.4)] transition-transform hover:scale-[1.02] active:scale-[0.98]"
                >
                  {isPractice ? 'Enter Practice' : 'Fight!'}
                </button>
              </div>

              {/* P2 / CPU / Dummy Big Card */}
              <button
                type="button"
                onClick={() => {
                  soundEngine.playUiClick();
                  setPickSlot(1);
                }}
                className={`relative flex h-44 flex-row-reverse overflow-hidden rounded-2xl border-2 text-right transition-all sm:h-52 ${
                  safePickSlot === 1
                    ? 'border-red-500 shadow-[0_0_28px_rgba(239,68,68,0.28)]'
                    : 'border-red-950/80 opacity-90 hover:opacity-100'
                } bg-gradient-to-bl from-red-950/90 via-[#160e16] to-[#090c14]`}
              >
                <img
                  src={CHARACTER_PORTRAITS[p2Char]}
                  alt={p2Meta.name}
                  referrerPolicy="no-referrer"
                  className="h-full w-[52%] object-cover object-top"
                />
                <div className="pointer-events-none absolute inset-y-0 right-0 w-[56%] bg-gradient-to-l from-transparent via-transparent to-[#160e16]" />
                <div className="relative z-10 flex flex-1 flex-col justify-between p-4">
                  <div className="flex items-center justify-between">
                    <CharacterIcon character={p2Char} size={24} />
                    <span className="rounded bg-red-500 px-2.5 py-0.5 text-xs font-black uppercase tracking-wider text-white">
                      {isPractice ? 'Dummy' : 'CPU 1'}
                    </span>
                  </div>
                  <div>
                    <div className="font-display text-4xl font-black uppercase leading-none text-white sm:text-5xl">
                      {p2Meta.name}
                    </div>
                    <div className="mt-1 text-xs font-bold uppercase tracking-widest text-red-300">
                      {isPractice ? 'Recovery Dummy' : p2Meta.title}
                    </div>
                  </div>
                </div>
              </button>
            </div>
          )}
        </div>

        {guideOpen && <CharacterGuideModal initialCharacter={guideChar} onClose={() => setGuideOpen(false)} />}
      </div>
    );
  }

  // --- ACTIVE MATCH CANVAS ---
  const finished = hudSnapshot?.status === 'finished';
  const isWaveFinished = finished && hudSnapshot.mode === 'wave';
  const winner =
    finished && !isWaveFinished && hudSnapshot.winnerId !== null
      ? hudSnapshot.fighters.find((f) => f.id === hudSnapshot.winnerId) ?? null
      : null;
  const isTeamWin =
    Boolean(winner) &&
    (winner?.team ?? 0) > 0 &&
    (hudSnapshot?.fighters.filter((f) => !f.isCurse && f.team === winner?.team).length ?? 0) > 1;

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#090b10]">
      <canvas
        ref={canvasRef}
        onMouseDown={handleCanvasMouseDown}
        onMouseUp={handleCanvasMouseUp}
        onContextMenu={(e) => e.preventDefault()}
        className="block h-full w-full cursor-crosshair"
      />

      {hudSnapshot && (
        <FighterHUD
          snapshot={hudSnapshot}
          muted={muted}
          onToggleMute={handleToggleMute}
          onOpenGuide={() => {
            setGuideChar(hudSnapshot.fighters[0].character);
            setGuideOpen(true);
          }}
          onExit={exitToMenu}
          onPracticeReset={() => simRef.current?.resetPractice()}
          onPracticeSwap={() => {
            const sim = simRef.current;
            if (!sim) return;
            sim.swapPracticeCharacters();
            const nextChar = sim.state.fighters[0]?.character;
            if (nextChar) sim.setFighterSkin(0, profile.equippedSkins?.[nextChar]);
          }}
          onPracticeToggleAutoReset={() => simRef.current?.toggleAutoResetPracticeDamage()}
          onPracticeChangeStage={(nextStage) => {
            setStageId(nextStage);
            simRef.current?.setStage(nextStage);
            rendererRef.current?.resetCamera(nextStage);
          }}
        />
      )}

      {/* Match Victory / Wave Game Over / Rematch Overlay */}
      {finished && hudSnapshot && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-slate-700 bg-[#10141e] p-7 text-center shadow-2xl space-y-5">
            {isWaveFinished ? (
              <>
                <div className="flex flex-col items-center gap-2">
                  <Skull className="h-10 w-10 text-purple-400" />
                  <h2 className="font-display text-5xl font-extrabold tracking-tight text-white">
                    Wave {hudSnapshot.waveNumber}
                  </h2>
                  <div className="text-xs font-bold uppercase tracking-widest text-purple-300">
                    Run Complete · Best Wave {profile.bestWave ?? hudSnapshot.waveNumber}
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2 rounded-xl border border-slate-800 bg-slate-900/70 p-3 text-center">
                  <div>
                    <div className="font-mono-num text-xl font-bold text-white">{hudSnapshot.cursesSlain}</div>
                    <div className="text-[10px] uppercase tracking-wider text-slate-400">Slain</div>
                  </div>
                  <div>
                    <div className="font-mono-num text-xl font-bold text-purple-300">{hudSnapshot.bossesDefeated}</div>
                    <div className="text-[10px] uppercase tracking-wider text-slate-400">Bosses</div>
                  </div>
                  <div>
                    <div className="font-mono-num text-xl font-bold text-amber-300">
                      {Math.round(hudSnapshot.fighters[0]?.damageDealt ?? 0)}%
                    </div>
                    <div className="text-[10px] uppercase tracking-wider text-slate-400">Damage</div>
                  </div>
                </div>
              </>
            ) : (
              <>
                <h2 className="font-display text-5xl font-extrabold tracking-tight text-white">
                  {isTeamWin ? `Team ${winner!.team} Wins!` : winner ? `${winner.label} Wins` : 'Draw'}
                </h2>
                {hudSnapshot.winReason && (
                  <p className="text-xs font-semibold uppercase tracking-wider text-amber-300">
                    {hudSnapshot.winReason}
                  </p>
                )}
                {winner && (
                  <div className="flex flex-col items-center gap-3">
                    <div className="mx-auto h-28 w-28 overflow-hidden rounded-xl border border-slate-600">
                      <img
                        src={CHARACTER_PORTRAITS[winner.character]}
                        alt={winner.character}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    </div>
                    <CharacterIcon character={winner.character} size={32} />
                  </div>
                )}
                <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-slate-400">
                  {hudSnapshot.fighters
                    .filter((f) => !f.isCurse)
                    .map((f, idx, arr) => (
                      <span key={f.id} className="flex items-center gap-3">
                        <span>
                          {f.label}: {Math.round(f.damageDealt)}%
                        </span>
                        {idx < arr.length - 1 && <span aria-hidden="true">·</span>}
                      </span>
                    ))}
                </div>
              </>
            )}

            {lastExpResult && (
              <div className="rounded-xl border border-amber-500/35 bg-slate-900/80 p-3.5 text-left space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Award className="h-4 w-4 text-amber-400" />
                    <span className="font-display text-xl font-bold text-white">
                      LV. {lastExpResult.newLevel}
                    </span>
                    {lastExpResult.leveledUp && (
                      <span className="rounded bg-amber-400 px-1.5 py-0.5 text-[10px] font-extrabold text-slate-950">
                        LEVEL UP!
                      </span>
                    )}
                  </div>
                  <div className="text-right">
                    <div className="flex items-center justify-end gap-2">
                      <span className="font-mono-num text-sm font-bold text-amber-300">
                        +{lastExpResult.gainedExp} EXP
                      </span>
                      <span className="inline-flex items-center gap-0.5 rounded bg-emerald-500/20 border border-emerald-400/40 px-1.5 py-0.5 font-mono-num text-xs font-bold text-emerald-300">
                        <Coins className="h-3 w-3" />+${lastExpResult.gainedCash}
                      </span>
                    </div>
                    <div className="text-[10px] text-slate-400">
                      {lastExpResult.mode === 'multiplayer'
                        ? 'Multiplayer Bonus'
                        : lastExpResult.mode === 'wave'
                        ? 'Wave Mode'
                        : 'CPU Match'}
                    </div>
                  </div>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-amber-400 to-yellow-200 transition-all duration-500"
                    style={{ width: `${Math.min(100, Math.round((lastExpResult.newExp / lastExpResult.newReq) * 100))}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-400">
                  <span>{profile.name}</span>
                  <span className="font-mono-num">
                    {lastExpResult.newExp} / {lastExpResult.newReq} EXP
                  </span>
                </div>
              </div>
            )}

            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={exitToMenu}
                className="rounded-lg border border-slate-600 px-5 py-2.5 text-sm font-semibold text-slate-200 transition-colors hover:bg-slate-800"
              >
                Main Menu
              </button>
              <button
                type="button"
                onClick={() => {
                  if (activeModeRef.current === 'multiplayer') {
                    sendWs({ type: 'rematch' });
                  } else {
                    startLocalMatch(activeModeRef.current);
                  }
                }}
                className="rounded-lg bg-white px-6 py-2.5 text-sm font-bold text-slate-950 transition-colors hover:bg-slate-200"
              >
                {isWaveFinished ? 'Play Again' : 'Rematch'}
              </button>
            </div>
          </div>
        </div>
      )}

      {guideOpen && <CharacterGuideModal initialCharacter={guideChar} onClose={() => setGuideOpen(false)} />}
    </div>
  );
}
