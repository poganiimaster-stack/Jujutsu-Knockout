import express from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { WebSocket, WebSocketServer } from 'ws';
import { createServer as createViteServer } from 'vite';
import { EMPTY_INPUT, FIXED_DT, GameSimulation } from './src/game/engine.ts';
import type {
  CharacterId,
  ClientMessage,
  InputState,
  RoomPlayerInfo,
  RoomStatePayload,
  ServerMessage,
  StageId,
} from './src/game/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

interface ConnectedPlayer {
  ws: WebSocket;
  slot: number;
  name: string;
  level: number;
  character: CharacterId;
  team: number;
  ready: boolean;
  input: InputState;
  fighterId?: number;
}

interface Room {
  code: string;
  mode: 'multiplayer' | 'wave';
  stageId: StageId;
  status: 'lobby' | 'playing' | 'finished';
  hostSlot: number;
  cpuCount: number;
  cpuCharacters: CharacterId[];
  cpuTeams: number[];
  players: (ConnectedPlayer | null)[];
  sim: GameSimulation | null;
  interval: NodeJS.Timeout | null;
  tickCount: number;
}

const MAX_ROOM_SIZE = 10;
const DEFAULT_CPU_CHARS: CharacterId[] = [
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
  'gojo',
];
const DEFAULT_CPU_TEAMS: number[] = Array.from({ length: MAX_ROOM_SIZE }, () => 2);
const rooms = new Map<string, Room>();
const socketToRoom = new WeakMap<WebSocket, { room: Room; slot: number }>();

function generateRoomCode(): string {
  for (let attempt = 0; attempt < 100; attempt++) {
    let code = '';
    for (let i = 0; i < 5; i++) {
      code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
    }
    if (!rooms.has(code)) return code;
  }
  return String(Date.now()).slice(-5);
}

function send(ws: WebSocket, msg: ServerMessage): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(msg));
  }
}

function sanitizeName(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim().slice(0, 16);
  return trimmed.length > 0 ? trimmed : fallback;
}

function sanitizeCharacter(raw: unknown): CharacterId {
  if (
    raw === 'sukuna' ||
    raw === 'yuji' ||
    raw === 'megumi' ||
    raw === 'nobara' ||
    raw === 'mahito' ||
    raw === 'jogo' ||
    raw === 'hanami' ||
    raw === 'dagon' ||
    raw === 'todo' ||
    raw === 'nanami' ||
    raw === 'maki' ||
    raw === 'yuta' ||
    raw === 'ryu' ||
    raw === 'uro' ||
    raw === 'kurourushi' ||
    raw === 'dhruv' ||
    raw === 'geto' ||
    raw === 'reggie' ||
    raw === 'mai' ||
    raw === 'inumaki' ||
    raw === 'kashimo' ||
    raw === 'hakari' ||
    raw === 'mechamaru' ||
    raw === 'miwa'
  ) {
    return raw;
  }
  return 'gojo';
}

function sanitizeStage(raw: unknown): StageId {
  if (
    raw === 'shrine' ||
    raw === 'subway' ||
    raw === 'beach' ||
    raw === 'void' ||
    raw === 'shinjuku' ||
    raw === 'kyoto' ||
    raw === 'school' ||
    raw === 'practice' ||
    raw === 'testing'
  ) {
    return raw;
  }
  return 'shibuya';
}

function sanitizeTeam(raw: unknown): number {
  const n = typeof raw === 'number' && Number.isFinite(raw) ? Math.floor(raw) : 0;
  return Math.max(0, Math.min(4, n));
}

function sanitizeLevel(raw: unknown): number {
  const n = typeof raw === 'number' && Number.isFinite(raw) ? Math.floor(raw) : 1;
  return Math.max(1, Math.min(999, n));
}

function sanitizeInput(raw: unknown): InputState {
  if (!raw || typeof raw !== 'object') return { ...EMPTY_INPUT };
  const r = raw as Record<string, unknown>;
  return {
    left: Boolean(r.left),
    right: Boolean(r.right),
    up: Boolean(r.up),
    down: Boolean(r.down),
    jump: Boolean(r.jump),
    light: Boolean(r.light),
    special: Boolean(r.special),
    dodge: Boolean(r.dodge),
    block: Boolean(r.block),
    grabLeft: Boolean(r.grabLeft),
    grabRight: Boolean(r.grabRight),
    finalSmash: Boolean(r.finalSmash),
    domain: Boolean(r.domain),
  };
}

function toRoomPayload(room: Room): RoomStatePayload {
  const toInfo = (p: ConnectedPlayer | null): RoomPlayerInfo | null =>
    p
      ? {
          slot: p.slot,
          name: p.name,
          level: p.level,
          character: p.character,
          team: p.team,
          ready: p.ready,
          connected: p.ws.readyState === WebSocket.OPEN,
        }
      : null;

  return {
    code: room.code,
    mode: room.mode,
    stageId: room.stageId,
    status: room.status,
    hostSlot: room.hostSlot,
    cpuCount: room.cpuCount,
    cpuCharacters: [...room.cpuCharacters],
    cpuTeams: [...room.cpuTeams],
    players: room.players.map(toInfo),
  };
}

function broadcastRoom(room: Room, msg: ServerMessage): void {
  const serialized = JSON.stringify(msg);
  for (const p of room.players) {
    if (p && p.ws.readyState === WebSocket.OPEN) {
      p.ws.send(serialized);
    }
  }
}

function stopRoomLoop(room: Room): void {
  if (room.interval) {
    clearInterval(room.interval);
    room.interval = null;
  }
}

function startRoomMatch(room: Room): void {
  const connectedPlayers = room.players.filter((p): p is ConnectedPlayer => p !== null);
  const maxCpus = Math.max(0, MAX_ROOM_SIZE - connectedPlayers.length);
  const actualCpuCount = Math.min(room.cpuCount, maxCpus);
  const totalFighters = connectedPlayers.length + actualCpuCount;
  if (room.mode === 'wave' ? totalFighters < 1 : totalFighters < 2) return;

  stopRoomLoop(room);
  room.status = 'playing';
  for (const p of connectedPlayers) {
    p.input = { ...EMPTY_INPUT };
  }

  const isWave = room.mode === 'wave';
  const roster = [
    ...connectedPlayers.map((p) => ({
      label: p.name,
      character: p.character,
      isBot: false,
      team: isWave ? 1 : p.team,
    })),
    ...Array.from({ length: actualCpuCount }).map((_, idx) => ({
      label: isWave ? `Ally ${idx + 1}` : `CPU ${idx + 1}`,
      character: room.cpuCharacters[idx] ?? DEFAULT_CPU_CHARS[idx % DEFAULT_CPU_CHARS.length],
      isBot: true,
      team: isWave ? 1 : (room.cpuTeams[idx] ?? 2),
    })),
  ];

  const sim = new GameSimulation(
    isWave ? 'wave' : 'multiplayer',
    room.stageId,
    roster[0].character,
    roster[1]?.character ?? 'sukuna',
    roster[0].label,
    roster[1]?.label ?? (isWave ? 'Curses' : 'CPU 1'),
    roster
  );
  room.sim = sim;
  room.tickCount = 0;

  // Bind each connected human to their authoritative fighter ID for disconnect handling
  connectedPlayers.forEach((p, idx) => {
    p.fighterId = sim.state.fighters[idx]?.id;
  });

  broadcastRoom(room, {
    type: 'match_started',
    room: toRoomPayload(room),
    snapshot: sim.state,
  });

  // Authoritative 60Hz simulation loop
  room.interval = setInterval(() => {
    if (!room.sim) {
      stopRoomLoop(room);
      return;
    }

    const humanInputs = room.players
      .filter((p): p is ConnectedPlayer => p !== null)
      .map((p) => p.input ?? EMPTY_INPUT);
    room.sim.stepMany(humanInputs);
    room.tickCount++;

    if (room.sim.state.status === 'finished' && room.status !== 'finished') {
      room.status = 'finished';
      broadcastRoom(room, { type: 'state', snapshot: room.sim.state });
      broadcastRoom(room, { type: 'room_update', room: toRoomPayload(room) });
      stopRoomLoop(room);
      return;
    }

    const hasSounds = room.sim.state.soundEvents.length > 0;
    if (hasSounds || room.tickCount % 2 === 0) {
      broadcastRoom(room, { type: 'state', snapshot: room.sim.state });
    }
  }, Math.round(FIXED_DT * 1000));
}

function removeFromRoom(ws: WebSocket): void {
  const entry = socketToRoom.get(ws);
  if (!entry) return;
  socketToRoom.delete(ws);

  const { room, slot } = entry;
  const leaver = room.players[slot];
  if (leaver?.ws === ws) {
    room.players[slot] = null;
  }

  const remainingPlayers = room.players.filter((p): p is ConnectedPlayer => p !== null);
  if (remainingPlayers.length === 0) {
    stopRoomLoop(room);
    room.sim = null;
    rooms.delete(room.code);
    return;
  }

  const remaining = remainingPlayers[0];
  room.hostSlot = remaining.slot;
  remaining.ready = false;

  // If someone disconnects mid-match during multiplayer, end the round and award automatic victory!
  if (room.status === 'playing' && room.mode === 'multiplayer' && room.sim && leaver) {
    stopRoomLoop(room);
    const sim = room.sim;
    const leaverFighter =
      leaver.fighterId !== undefined
        ? sim.state.fighters.find((f) => f.id === leaver.fighterId)
        : undefined;
    if (leaverFighter) {
      leaverFighter.stocks = 0;
      leaverFighter.pose = 'ko';
    }

    // Choose the remaining connected player (preferring someone still standing)
    const connectedFighterIds = new Set(
      remainingPlayers.map((p) => p.fighterId).filter((id): id is number => id !== undefined)
    );
    const winnerFighter =
      sim.state.fighters.find((f) => connectedFighterIds.has(f.id) && f.pose !== 'ko') ??
      sim.state.fighters.find((f) => connectedFighterIds.has(f.id)) ??
      sim.state.fighters.find((f) => !f.isCurse && f.pose !== 'ko') ??
      null;

    sim.state.status = 'finished';
    sim.state.winnerId = winnerFighter ? winnerFighter.id : null;
    sim.state.winReason = `${leaver.name} disconnected — automatic victory!`;
    room.status = 'finished';

    broadcastRoom(room, { type: 'state', snapshot: sim.state });
    broadcastRoom(room, { type: 'room_update', room: toRoomPayload(room) });
    return;
  }

  stopRoomLoop(room);
  room.sim = null;
  room.status = 'lobby';
  broadcastRoom(room, { type: 'room_update', room: toRoomPayload(room) });
}

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, activeRooms: rooms.size });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    ws.on('message', (rawData) => {
      let msg: ClientMessage;
      try {
        msg = JSON.parse(String(rawData)) as ClientMessage;
      } catch {
        send(ws, { type: 'error', message: 'Invalid message payload.' });
        return;
      }

      if (!msg || typeof msg.type !== 'string') return;

      switch (msg.type) {
        case 'create_room': {
          removeFromRoom(ws);
          const code = generateRoomCode();
          const mode: 'multiplayer' | 'wave' = msg.mode === 'wave' ? 'wave' : 'multiplayer';
          const player: ConnectedPlayer = {
            ws,
            slot: 0,
            name: sanitizeName(msg.name, 'Player 1'),
            level: sanitizeLevel(msg.level),
            character: sanitizeCharacter(msg.character),
            team: 1,
            ready: false,
            input: { ...EMPTY_INPUT },
          };
          const room: Room = {
            code,
            mode,
            stageId: sanitizeStage(msg.stageId),
            status: 'lobby',
            hostSlot: 0,
            cpuCount: 0,
            cpuCharacters: [...DEFAULT_CPU_CHARS, 'gojo'],
            cpuTeams: [...DEFAULT_CPU_TEAMS],
            players: Array.from({ length: MAX_ROOM_SIZE }, (_, idx) => (idx === 0 ? player : null)),
            sim: null,
            interval: null,
            tickCount: 0,
          };
          rooms.set(code, room);
          socketToRoom.set(ws, { room, slot: 0 });
          send(ws, { type: 'room_joined', slot: 0, room: toRoomPayload(room) });
          break;
        }

        case 'join_room': {
          const code = typeof msg.code === 'string' ? msg.code.trim().toUpperCase() : '';
          const room = rooms.get(code);
          if (!room) {
            send(ws, { type: 'error', message: `Room "${code}" was not found. Check the code and try again.` });
            return;
          }
          const openSlot = room.players.findIndex((p) => p === null);
          if (openSlot === -1) {
            send(ws, { type: 'error', message: `Room "${code}" is already full (${MAX_ROOM_SIZE}/${MAX_ROOM_SIZE}).` });
            return;
          }
          removeFromRoom(ws);
          const player: ConnectedPlayer = {
            ws,
            slot: openSlot,
            name: sanitizeName(msg.name, `Player ${openSlot + 1}`),
            level: sanitizeLevel(msg.level),
            character: sanitizeCharacter(msg.character),
            team: room.mode === 'wave' ? 1 : (openSlot % 2) + 1,
            ready: false,
            input: { ...EMPTY_INPUT },
          };
          room.players[openSlot] = player;
          // Trim CPU count so humans + CPUs never exceed MAX_ROOM_SIZE
          const humanCount = room.players.filter(Boolean).length;
          room.cpuCount = Math.min(room.cpuCount, Math.max(0, MAX_ROOM_SIZE - humanCount));
          socketToRoom.set(ws, { room, slot: openSlot });
          send(ws, { type: 'room_joined', slot: openSlot, room: toRoomPayload(room) });
          broadcastRoom(room, { type: 'room_update', room: toRoomPayload(room) });
          break;
        }

        case 'set_mode': {
          const entry = socketToRoom.get(ws);
          if (!entry) return;
          const room = entry.room;
          if (entry.slot !== room.hostSlot) return;
          room.mode = msg.mode === 'wave' ? 'wave' : 'multiplayer';
          if (room.mode === 'wave') {
            for (const p of room.players) {
              if (p) p.team = 1;
            }
          }
          broadcastRoom(room, { type: 'room_update', room: toRoomPayload(room) });
          break;
        }

        case 'set_player_team': {
          const entry = socketToRoom.get(ws);
          if (!entry) return;
          const room = entry.room;
          if (entry.slot !== room.hostSlot && entry.slot !== msg.slot) return;
          const target = room.players[msg.slot];
          if (!target) return;
          target.team = room.mode === 'wave' ? 1 : sanitizeTeam(msg.team);
          broadcastRoom(room, { type: 'room_update', room: toRoomPayload(room) });
          break;
        }

        case 'set_cpu_team': {
          const entry = socketToRoom.get(ws);
          if (!entry) return;
          const room = entry.room;
          if (entry.slot !== room.hostSlot) return;
          const idx = Math.max(0, Math.min(MAX_ROOM_SIZE - 1, Math.floor(msg.index)));
          room.cpuTeams[idx] = room.mode === 'wave' ? 1 : sanitizeTeam(msg.team);
          broadcastRoom(room, { type: 'room_update', room: toRoomPayload(room) });
          break;
        }

        case 'select_character': {
          const entry = socketToRoom.get(ws);
          if (!entry) return;
          const p = entry.room.players[entry.slot];
          if (!p) return;
          p.character = sanitizeCharacter(msg.character);
          broadcastRoom(entry.room, { type: 'room_update', room: toRoomPayload(entry.room) });
          break;
        }

        case 'select_stage': {
          const entry = socketToRoom.get(ws);
          if (!entry) return;
          if (entry.slot !== entry.room.hostSlot) return;
          entry.room.stageId = sanitizeStage(msg.stageId);
          broadcastRoom(entry.room, { type: 'room_update', room: toRoomPayload(entry.room) });
          break;
        }

        case 'set_cpu_count': {
          const entry = socketToRoom.get(ws);
          if (!entry) return;
          const room = entry.room;
          if (entry.slot !== room.hostSlot) return;
          const humanCount = room.players.filter(Boolean).length;
          const maxCpus = Math.max(0, MAX_ROOM_SIZE - humanCount);
          const requested = typeof msg.cpuCount === 'number' && Number.isFinite(msg.cpuCount) ? Math.floor(msg.cpuCount) : 0;
          room.cpuCount = Math.max(0, Math.min(maxCpus, requested));
          broadcastRoom(room, { type: 'room_update', room: toRoomPayload(room) });
          break;
        }

        case 'set_cpu_character': {
          const entry = socketToRoom.get(ws);
          if (!entry) return;
          const room = entry.room;
          if (entry.slot !== room.hostSlot) return;
          const idx = Math.max(0, Math.min(MAX_ROOM_SIZE - 1, Math.floor(msg.index)));
          room.cpuCharacters[idx] = sanitizeCharacter(msg.character);
          broadcastRoom(room, { type: 'room_update', room: toRoomPayload(room) });
          break;
        }

        case 'toggle_ready': {
          const entry = socketToRoom.get(ws);
          if (!entry) return;
          const p = entry.room.players[entry.slot];
          if (!p) return;
          p.ready = Boolean(msg.ready);
          broadcastRoom(entry.room, { type: 'room_update', room: toRoomPayload(entry.room) });
          break;
        }

        case 'start_match': {
          const entry = socketToRoom.get(ws);
          if (!entry) return;
          const room = entry.room;
          if (entry.slot !== room.hostSlot) return;
          const total = room.players.filter(Boolean).length + room.cpuCount;
          if (room.mode !== 'wave' && total < 2) {
            send(ws, { type: 'error', message: 'Need at least 2 fighters (add a CPU or wait for a friend).' });
            return;
          }
          startRoomMatch(room);
          break;
        }

        case 'rematch': {
          const entry = socketToRoom.get(ws);
          if (!entry) return;
          const room = entry.room;
          const total = room.players.filter(Boolean).length + room.cpuCount;
          if (room.mode !== 'wave' && total < 2) return;
          startRoomMatch(room);
          break;
        }

        case 'leave_room': {
          removeFromRoom(ws);
          break;
        }

        case 'input': {
          const entry = socketToRoom.get(ws);
          if (!entry) return;
          const p = entry.room.players[entry.slot];
          if (!p) return;
          p.input = sanitizeInput(msg.input);
          break;
        }
      }
    });

    ws.on('close', () => {
      removeFromRoom(ws);
    });
  });

  // Periodic keepalive ping
  const pingInterval = setInterval(() => {
    for (const client of wss.clients) {
      if (client.readyState === WebSocket.OPEN) {
        client.ping();
      }
    }
  }, 25000);
  wss.on('close', () => clearInterval(pingInterval));

  const isProd = process.env.NODE_ENV === 'production' || fs.existsSync(path.join(__dirname, 'dist', 'index.html'));
  if (!isProd || process.env.DISABLE_HMR === 'true') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Cursed Clash server listening on http://localhost:${PORT}`);
  });
}

startServer();
