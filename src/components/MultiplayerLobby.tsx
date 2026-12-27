import { useState } from 'react';
import { ArrowLeft, Check, Copy, Users } from 'lucide-react';
import { CHARACTER_PORTRAITS } from '../game/assets';
import { STAGE_LIST } from '../game/stages';
import type { CharacterId, RoomStatePayload, StageId } from '../game/types';
import { CharacterIcon } from './CharacterIcon';

interface MultiplayerLobbyProps {
  connected: boolean;
  room: RoomStatePayload | null;
  mySlot: number | null;
  error: string | null;
  defaultCharacter: CharacterId;
  defaultStage: StageId;
  defaultName: string;
  playerLevel: number;
  onCreateRoom: (name: string, character: CharacterId, stageId: StageId, mode: 'multiplayer' | 'wave') => void;
  onJoinRoom: (code: string, name: string, character: CharacterId) => void;
  onSelectCharacter: (character: CharacterId) => void;
  onSelectStage: (stageId: StageId) => void;
  onSetMode: (mode: 'multiplayer' | 'wave') => void;
  onSetPlayerTeam: (slot: number, team: number) => void;
  onSetCpuTeam: (index: number, team: number) => void;
  onSetCpuCount: (cpuCount: number) => void;
  onSetCpuCharacter: (index: number, character: CharacterId) => void;
  onToggleReady: (ready: boolean) => void;
  onStartMatch: () => void;
  onLeaveRoom: () => void;
  onBack: () => void;
  onNameChange?: (name: string) => void;
}

const CHAR_LIST: { id: CharacterId; label: string; activeCls: string }[] = [
  { id: 'gojo', label: 'Gojo', activeCls: 'border-sky-400 bg-sky-500/20 text-white' },
  { id: 'sukuna', label: 'Sukuna', activeCls: 'border-red-400 bg-red-500/20 text-white' },
  { id: 'yuji', label: 'Yuji', activeCls: 'border-rose-400 bg-rose-500/20 text-white' },
  { id: 'megumi', label: 'Megumi', activeCls: 'border-teal-400 bg-teal-500/20 text-white' },
  { id: 'nobara', label: 'Nobara', activeCls: 'border-pink-400 bg-pink-500/20 text-white' },
  { id: 'mahito', label: 'Mahito', activeCls: 'border-cyan-300 bg-cyan-500/20 text-white' },
  { id: 'jogo', label: 'Jogo', activeCls: 'border-orange-400 bg-orange-500/20 text-white' },
  { id: 'hanami', label: 'Hanami', activeCls: 'border-green-400 bg-green-500/20 text-white' },
  { id: 'dagon', label: 'Dagon', activeCls: 'border-sky-400 bg-sky-500/20 text-white' },
  { id: 'todo', label: 'Todo', activeCls: 'border-cyan-400 bg-cyan-500/20 text-white' },
  { id: 'nanami', label: 'Nanami', activeCls: 'border-amber-400 bg-amber-500/20 text-white' },
  { id: 'maki', label: 'Maki', activeCls: 'border-emerald-400 bg-emerald-500/20 text-white' },
  { id: 'yuta', label: 'Yuta', activeCls: 'border-fuchsia-400 bg-fuchsia-500/20 text-white' },
  { id: 'ryu', label: 'Ryu', activeCls: 'border-cyan-400 bg-cyan-500/20 text-white' },
  { id: 'uro', label: 'Uro', activeCls: 'border-blue-400 bg-blue-500/20 text-white' },
  { id: 'kurourushi', label: 'Kuro', activeCls: 'border-amber-400 bg-amber-500/20 text-white' },
  { id: 'dhruv', label: 'Dhruv', activeCls: 'border-yellow-300 bg-yellow-500/20 text-white' },
  { id: 'geto', label: 'Geto', activeCls: 'border-purple-400 bg-purple-500/20 text-white' },
  { id: 'reggie', label: 'Reggie', activeCls: 'border-sky-400 bg-sky-500/20 text-white' },
  { id: 'mai', label: 'Mai', activeCls: 'border-violet-400 bg-violet-500/20 text-white' },
  { id: 'inumaki', label: 'Inumaki', activeCls: 'border-indigo-400 bg-indigo-500/20 text-white' },
  { id: 'kashimo', label: 'Kashimo', activeCls: 'border-cyan-300 bg-cyan-500/20 text-white' },
  { id: 'hakari', label: 'Hakari', activeCls: 'border-emerald-400 bg-emerald-500/20 text-white' },
  { id: 'mechamaru', label: 'Mecha', activeCls: 'border-sky-300 bg-sky-500/20 text-white' },
  { id: 'miwa', label: 'Miwa', activeCls: 'border-sky-200 bg-sky-400/20 text-white' },
];

const TEAM_STYLE: Record<number, { label: string; cls: string }> = {
  0: { label: 'FFA', cls: 'border-slate-500 bg-slate-800 text-slate-200' },
  1: { label: 'T1', cls: 'border-sky-400 bg-sky-500/25 text-sky-200' },
  2: { label: 'T2', cls: 'border-red-400 bg-red-500/25 text-red-200' },
  3: { label: 'T3', cls: 'border-emerald-400 bg-emerald-500/25 text-emerald-200' },
  4: { label: 'T4', cls: 'border-amber-400 bg-amber-500/25 text-amber-200' },
};

const MAX_ROOM_SIZE = 10;

export function MultiplayerLobby({
  connected,
  room,
  mySlot,
  error,
  defaultCharacter,
  defaultStage,
  defaultName,
  playerLevel,
  onCreateRoom,
  onJoinRoom,
  onSelectCharacter,
  onSelectStage,
  onSetMode,
  onSetPlayerTeam,
  onSetCpuTeam,
  onSetCpuCount,
  onSetCpuCharacter,
  onToggleReady,
  onStartMatch,
  onLeaveRoom,
  onBack,
  onNameChange,
}: MultiplayerLobbyProps) {
  const [name, setName] = useState(defaultName);
  const [joinCode, setJoinCode] = useState('');
  const [character, setCharacter] = useState<CharacterId>(defaultCharacter);
  const [createMode, setCreateMode] = useState<'multiplayer' | 'wave'>('multiplayer');
  const [copied, setCopied] = useState(false);

  const copyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard may be blocked in restricted iframe
    }
  };

  if (room && mySlot !== null) {
    const me = room.players[mySlot];
    const isHost = room.hostSlot === mySlot;
    const isWave = room.mode === 'wave';
    const connectedPlayers = room.players.filter((p) => p !== null);
    const maxCpus = Math.max(0, MAX_ROOM_SIZE - connectedPlayers.length);
    const cpuCount = Math.min(room.cpuCount ?? 0, maxCpus);
    const totalFighters = connectedPlayers.length + cpuCount;
    const canStart = isWave ? totalFighters >= 1 : totalFighters >= 2;
    const playableStages = STAGE_LIST.filter((s) => s.id !== 'practice');

    return (
      <div className="flex h-full w-full items-center justify-center bg-[#090b10] p-4 sm:p-6">
        <div className="max-h-[94vh] w-full max-w-5xl overflow-y-auto rounded-2xl border border-slate-800 bg-[#111621] p-5 shadow-2xl space-y-4">
          {/* Header */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onLeaveRoom}
                className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-800 hover:text-white"
                aria-label="Leave room"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
              <div>
                <h2 className="font-display text-3xl font-bold text-white">
                  {isWave ? 'Wave Co-op Lobby' : 'Room Lobby'}
                </h2>
                <p className="text-xs text-slate-400">
                  {isWave
                    ? 'Team up with up to 10 real players and CPU allies against endless curses.'
                    : 'Up to 10 players or CPU bots with custom teams.'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2">
              <span className="text-xs text-slate-400">Code</span>
              <span className="font-mono text-2xl font-bold tracking-widest text-white">{room.code}</span>
              <button
                type="button"
                onClick={() => copyCode(room.code)}
                className="ml-1 flex h-8 w-8 items-center justify-center rounded-md text-slate-300 transition-colors hover:bg-slate-800 hover:text-white"
                aria-label="Copy room code"
              >
                {copied ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {error && (
            <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-2.5 text-sm text-red-200">
              {error}
            </div>
          )}

          {/* Host Mode & CPU Count Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/60 px-4 py-2.5">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">Mode</span>
              <button
                type="button"
                disabled={!isHost}
                onClick={() => onSetMode('multiplayer')}
                className={`rounded-md border px-3 py-1 text-xs font-bold transition-colors disabled:opacity-50 ${
                  !isWave
                    ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                    : 'border-slate-700 bg-slate-950 text-slate-400 hover:text-white'
                }`}
              >
                VS / Teams
              </button>
              <button
                type="button"
                disabled={!isHost}
                onClick={() => onSetMode('wave')}
                className={`rounded-md border px-3 py-1 text-xs font-bold transition-colors disabled:opacity-50 ${
                  isWave
                    ? 'border-purple-400 bg-purple-500/25 text-purple-200'
                    : 'border-slate-700 bg-slate-950 text-slate-400 hover:text-white'
                }`}
              >
                Wave Co-op
              </button>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                {isWave ? 'CPU Allies' : 'CPU Fighters'} ({totalFighters}/{MAX_ROOM_SIZE})
              </span>
              <button
                type="button"
                disabled={!isHost || cpuCount <= 0}
                onClick={() => onSetCpuCount(Math.max(0, cpuCount - 1))}
                className="flex h-8 w-8 items-center justify-center rounded-md border border-slate-700 bg-slate-950 text-sm font-bold text-white hover:bg-slate-800 disabled:opacity-35"
              >
                -
              </button>
              <span className="w-6 text-center font-mono-num text-sm font-bold text-amber-300">{cpuCount}</span>
              <button
                type="button"
                disabled={!isHost || cpuCount >= maxCpus}
                onClick={() => onSetCpuCount(Math.min(maxCpus, cpuCount + 1))}
                className="flex h-8 w-8 items-center justify-center rounded-md border border-slate-700 bg-slate-950 text-sm font-bold text-white hover:bg-slate-800 disabled:opacity-35"
              >
                +
              </button>
            </div>
          </div>

          {/* 10-Slot Player & CPU Grid */}
          <div className="grid max-h-[270px] grid-cols-1 gap-2.5 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-5">
            {Array.from({ length: MAX_ROOM_SIZE }, (_, slotIdx) => {
              const human = room.players[slotIdx];
              const isYou = slotIdx === mySlot;
              const emptiesBefore = room.players.slice(0, slotIdx).filter((p) => p === null).length;
              const isCpuSlot = !human && emptiesBefore < cpuCount;
              const cpuChar = room.cpuCharacters?.[emptiesBefore] ?? CHAR_LIST[emptiesBefore % CHAR_LIST.length].id;
              const cpuTeam = isWave ? 1 : (room.cpuTeams?.[emptiesBefore] ?? 2);

              if (human) {
                const t = isWave ? 1 : (human.team ?? 0);
                const ts = TEAM_STYLE[t] ?? TEAM_STYLE[0];
                return (
                  <div
                    key={slotIdx}
                    className={`flex flex-col gap-2 rounded-xl border p-2.5 ${
                      isYou ? 'border-sky-400 bg-slate-900/90' : 'border-slate-700 bg-slate-900/70'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <img
                        src={CHARACTER_PORTRAITS[human.character]}
                        alt={human.character}
                        referrerPolicy="no-referrer"
                        className="h-10 w-10 shrink-0 rounded-md border border-slate-700 object-cover"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-display text-base font-bold leading-tight text-white">
                          {human.name} {isYou ? '(You)' : ''}
                        </div>
                        <div className="flex items-center gap-1 text-[10px] text-slate-400 capitalize">
                          <span className="font-mono-num text-amber-300">Lv.{human.level ?? 1}</span>
                          <span>·</span>
                          <span className={human.ready ? 'text-emerald-400 font-semibold' : ''}>
                            {human.ready ? 'Ready' : human.character}
                          </span>
                        </div>
                      </div>
                    </div>
                    {!isWave ? (
                      <button
                        type="button"
                        disabled={!isHost && !isYou}
                        onClick={() => onSetPlayerTeam(slotIdx, (t + 1) % 5)}
                        className={`w-full rounded border py-0.5 text-[10px] font-bold transition-colors disabled:opacity-60 ${ts.cls}`}
                      >
                        Team: {ts.label}
                      </button>
                    ) : (
                      <div className="rounded border border-purple-500/40 bg-purple-500/15 py-0.5 text-center text-[10px] font-bold text-purple-200">
                        Ally Squad
                      </div>
                    )}
                  </div>
                );
              }

              if (isCpuSlot) {
                const ts = TEAM_STYLE[cpuTeam] ?? TEAM_STYLE[0];
                return (
                  <div
                    key={slotIdx}
                    className="flex flex-col gap-2 rounded-xl border border-amber-500/40 bg-slate-900/60 p-2.5"
                  >
                    <div className="flex items-center gap-2">
                      <img
                        src={CHARACTER_PORTRAITS[cpuChar]}
                        alt={cpuChar}
                        referrerPolicy="no-referrer"
                        className="h-10 w-10 shrink-0 rounded-md border border-slate-700 object-cover"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-display text-base font-bold leading-tight text-amber-200">
                            {isWave ? `Ally ${emptiesBefore + 1}` : `CPU ${emptiesBefore + 1}`}
                          </span>
                          {isHost && (
                            <button
                              type="button"
                              onClick={() => {
                                const nextIdx = (CHAR_LIST.findIndex((c) => c.id === cpuChar) + 1) % CHAR_LIST.length;
                                onSetCpuCharacter(emptiesBefore, CHAR_LIST[nextIdx].id);
                              }}
                              className="rounded border border-slate-600 bg-slate-800 px-1.5 py-0.5 text-[9px] font-semibold text-slate-200 hover:bg-slate-700"
                            >
                              Swap
                            </button>
                          )}
                        </div>
                        <div className="flex items-center gap-1 text-[10px] text-slate-400 capitalize">
                          <CharacterIcon character={cpuChar} size={12} />
                          <span>{cpuChar}</span>
                        </div>
                      </div>
                    </div>
                    {!isWave ? (
                      <button
                        type="button"
                        disabled={!isHost}
                        onClick={() => onSetCpuTeam(emptiesBefore, (cpuTeam + 1) % 5)}
                        className={`w-full rounded border py-0.5 text-[10px] font-bold transition-colors disabled:opacity-60 ${ts.cls}`}
                      >
                        Team: {ts.label}
                      </button>
                    ) : (
                      <div className="rounded border border-purple-500/40 bg-purple-500/15 py-0.5 text-center text-[10px] font-bold text-purple-200">
                        CPU Ally
                      </div>
                    )}
                  </div>
                );
              }

              return (
                <div
                  key={slotIdx}
                  className="flex h-[84px] items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-700 bg-slate-900/30 text-xs text-slate-500"
                >
                  <Users className="h-3.5 w-3.5" />
                  <span>Open</span>
                </div>
              );
            })}
          </div>

          {/* Character & Stage Picker */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-400">Your Fighter</div>
              <div className="grid max-h-40 grid-cols-3 gap-1 overflow-y-auto pr-1 sm:grid-cols-5">
                {CHAR_LIST.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => onSelectCharacter(c.id)}
                    className={`flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-xs font-semibold transition-colors ${
                      me?.character === c.id
                        ? c.activeCls
                        : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    <CharacterIcon character={c.id} size={16} />
                    <span>{c.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-400">
                Arena {isHost ? '' : '(Host chooses)'}
              </div>
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                {playableStages.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    disabled={!isHost}
                    onClick={() => onSelectStage(st.id)}
                    className={`rounded-lg border px-2 py-2 text-[11px] font-semibold whitespace-nowrap truncate transition-colors disabled:opacity-60 ${
                      room.stageId === st.id
                        ? 'border-slate-100 bg-slate-800 text-white'
                        : 'border-slate-700 bg-slate-900 text-slate-400 hover:text-white'
                    }`}
                  >
                    {st.name}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-4">
            <button
              type="button"
              onClick={onLeaveRoom}
              className="rounded-lg border border-slate-700 px-4 py-2.5 text-sm font-medium text-slate-300 transition-colors hover:bg-slate-800 hover:text-white"
            >
              Leave Room
            </button>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => onToggleReady(!me?.ready)}
                className={`rounded-lg border px-5 py-2.5 text-sm font-semibold transition-colors ${
                  me?.ready
                    ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                    : 'border-slate-600 bg-slate-800 text-white hover:bg-slate-700'
                }`}
              >
                {me?.ready ? 'Ready' : 'Mark Ready'}
              </button>
              {isHost && (
                <button
                  type="button"
                  disabled={!canStart}
                  onClick={onStartMatch}
                  className="rounded-lg bg-white px-6 py-2.5 text-sm font-bold text-slate-950 transition-colors hover:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  Start Match
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full w-full items-center justify-center bg-[#090b10] p-6">
      <div className="w-full max-w-2xl rounded-2xl border border-slate-800 bg-[#111621] p-6 shadow-2xl space-y-6">
        <div className="flex items-center justify-between border-b border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-800 hover:text-white"
              aria-label="Back to menu"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <div>
              <h2 className="font-display text-3xl font-bold text-white">Online Rooms</h2>
              <p className="text-xs text-slate-400">
                {connected ? 'Connected to match server' : 'Connecting to match server...'}
              </p>
            </div>
          </div>
        </div>

        {error && (
          <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-2.5 text-sm text-red-200">
            {error}
          </div>
        )}

        <div className="space-y-4">
          <label className="block space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-400">Display Name</span>
              <span className="font-mono-num text-xs font-semibold text-amber-300">
                LV. {playerLevel} · 2×+ EXP in Online Rooms
              </span>
            </div>
            <input
              type="text"
              maxLength={16}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                onNameChange?.(e.target.value);
              }}
              placeholder="Enter your name"
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-white outline-none focus:border-sky-400"
            />
          </label>
          <div className="space-y-1.5">
            <span className="text-xs font-semibold text-slate-400">Starter Fighter</span>
            <div className="grid max-h-40 grid-cols-3 gap-1 overflow-y-auto pr-1 sm:grid-cols-5 lg:grid-cols-7">
              {CHAR_LIST.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCharacter(c.id)}
                  className={`flex items-center justify-center gap-1.5 rounded-lg border px-2 py-2 text-xs font-semibold transition-colors ${
                    character === c.id
                      ? c.activeCls
                      : 'border-slate-700 bg-slate-900 text-slate-400 hover:text-white'
                  }`}
                >
                  <CharacterIcon character={c.id} size={16} />
                  <span>{c.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 border-t border-slate-800 pt-5 sm:grid-cols-2">
          <div className="flex flex-col justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/50 p-4">
            <div className="space-y-2">
              <h3 className="font-display text-2xl font-bold text-white">Create a Room</h3>
              <p className="text-xs text-slate-400">Host up to 10 real players and CPU bots in VS/Teams or Wave Co-op.</p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setCreateMode('multiplayer')}
                  className={`flex-1 rounded-md border py-1.5 text-xs font-bold transition-colors ${
                    createMode === 'multiplayer'
                      ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                      : 'border-slate-700 bg-slate-950 text-slate-400 hover:text-white'
                  }`}
                >
                  VS / Teams
                </button>
                <button
                  type="button"
                  onClick={() => setCreateMode('wave')}
                  className={`flex-1 rounded-md border py-1.5 text-xs font-bold transition-colors ${
                    createMode === 'wave'
                      ? 'border-purple-400 bg-purple-500/25 text-purple-200'
                      : 'border-slate-700 bg-slate-950 text-slate-400 hover:text-white'
                  }`}
                >
                  Wave Co-op
                </button>
              </div>
            </div>
            <button
              type="button"
              disabled={!connected}
              onClick={() =>
                onCreateRoom(
                  name || 'Player 1',
                  character,
                  defaultStage === 'practice' ? 'shibuya' : defaultStage,
                  createMode
                )
              }
              className={`w-full rounded-lg px-4 py-2.5 text-sm font-bold transition-colors disabled:opacity-45 ${
                createMode === 'wave'
                  ? 'bg-purple-600 text-white hover:bg-purple-500'
                  : 'bg-white text-slate-950 hover:bg-slate-200'
              }`}
            >
              {createMode === 'wave' ? 'Host Wave Room' : 'Create Room'}
            </button>
          </div>

          <div className="flex flex-col justify-between gap-4 rounded-xl border border-slate-800 bg-slate-900/50 p-4">
            <div className="space-y-2">
              <h3 className="font-display text-2xl font-bold text-white">Join with Code</h3>
              <input
                type="text"
                maxLength={6}
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="e.g. K4M9X"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2 font-mono text-base font-bold tracking-widest text-white uppercase outline-none focus:border-red-400"
              />
            </div>
            <button
              type="button"
              disabled={!connected || joinCode.trim().length < 4}
              onClick={() => onJoinRoom(joinCode.trim().toUpperCase(), name || 'Player 2', character)}
              className="w-full rounded-lg bg-red-500 px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-red-400 disabled:opacity-45"
            >
              Join Room
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
