import { BookOpen, LogOut, RotateCcw, ArrowLeftRight, Volume2, VolumeX } from 'lucide-react';
import { CHARACTER_PORTRAITS } from '../game/assets';
import { STAGE_LIST } from '../game/stages';
import type { CharacterId, FighterState, GameSnapshot, StageId } from '../game/types';
import { CharacterIcon } from './CharacterIcon';

interface FighterHUDProps {
  snapshot: GameSnapshot;
  muted: boolean;
  onToggleMute: () => void;
  onOpenGuide: () => void;
  onExit: () => void;
  onPracticeReset?: () => void;
  onPracticeSwap?: () => void;
  onPracticeToggleAutoReset?: () => void;
  onPracticeChangeStage?: (stageId: StageId) => void;
}

const CHAR_LABEL: Record<CharacterId, string> = {
  gojo: 'Gojo',
  sukuna: 'Sukuna',
  yuji: 'Yuji',
  megumi: 'Megumi',
  nobara: 'Nobara',
  mahito: 'Mahito',
  jogo: 'Jogo',
  hanami: 'Hanami',
  dagon: 'Dagon',
  todo: 'Todo',
  nanami: 'Nanami',
  maki: 'Maki',
  yuta: 'Yuta',
};

const TEAM_BORDER: Record<number, string> = {
  1: 'border-sky-400/80',
  2: 'border-red-500/80',
  3: 'border-emerald-400/80',
  4: 'border-amber-400/80',
};

const TEAM_BADGE: Record<number, { label: string; cls: string }> = {
  1: { label: 'T1', cls: 'bg-sky-500 text-slate-950' },
  2: { label: 'T2', cls: 'bg-red-500 text-white' },
  3: { label: 'T3', cls: 'bg-emerald-400 text-slate-950' },
  4: { label: 'T4', cls: 'bg-amber-400 text-slate-950' },
};

function getPercentColor(pct: number): string {
  if (pct >= 140) return '#ef4444';
  if (pct >= 95) return '#f97316';
  if (pct >= 55) return '#fde047';
  return '#f8fafc';
}

function formatClock(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem.toString().padStart(2, '0')}`;
}

function FighterCard({
  fighter,
  size = 'normal',
  showTeam = false,
}: {
  fighter: FighterState;
  size?: 'normal' | 'compact' | 'xs';
  showTeam?: boolean;
}) {
  const accent = fighter.isDummy
    ? 'border-amber-400/75'
    : showTeam && fighter.team > 0
    ? TEAM_BORDER[fighter.team] ?? 'border-slate-500/75'
    : fighter.id === 0
    ? 'border-sky-400/75'
    : fighter.id === 1
    ? 'border-red-500/75'
    : fighter.id === 2
    ? 'border-emerald-400/75'
    : 'border-amber-400/75';
  const pct = Math.round(fighter.percent);
  const color = getPercentColor(pct);
  const shaking = fighter.hudShakeTimer > 0;
  const xs = size === 'xs';
  const compact = size === 'compact' || xs;
  const teamBadge = showTeam && !fighter.isDummy && fighter.team > 0 ? TEAM_BADGE[fighter.team] : null;
  const bfPct = fighter.character === 'yuji' ? Math.round((fighter.blackFlashChance ?? 0.22) * 100) : null;

  return (
    <div
      className={`flex items-center rounded-xl border ${accent} bg-[#0b0f17]/88 ${
        xs ? 'gap-1.5 px-2 py-1.5' : compact ? 'gap-2 px-2.5 py-2' : 'gap-2.5 px-3.5 py-2.5'
      } backdrop-blur-md shadow-xl ${shaking ? 'animate-hud-shake' : ''}`}
    >
      <div
        className={`${
          xs ? 'h-9 w-9' : compact ? 'h-11 w-11' : 'h-14 w-14'
        } shrink-0 overflow-hidden rounded-lg border border-slate-700 bg-slate-900`}
      >
        <img
          src={CHARACTER_PORTRAITS[fighter.character]}
          alt={fighter.character}
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover"
        />
      </div>

      <div className={xs ? 'min-w-[82px]' : compact ? 'min-w-[104px]' : 'min-w-[128px]'}>
        <div className="flex items-center justify-between gap-1.5">
          <div className="flex items-center gap-1 min-w-0">
            <CharacterIcon character={fighter.character} size={xs ? 13 : 17} />
            <span className={`font-display font-bold leading-none tracking-wide text-white truncate ${xs ? 'text-sm max-w-[54px]' : 'text-lg'}`}>
              {fighter.isDummy ? 'Dummy' : fighter.label}
            </span>
          </div>
          {teamBadge ? (
            <span className={`rounded px-1 py-0.5 text-[9px] font-black leading-none ${teamBadge.cls}`}>
              {teamBadge.label}
            </span>
          ) : (
            !xs && <span className="text-xs text-slate-400">{CHAR_LABEL[fighter.character]}</span>
          )}
        </div>

        <div className="mt-0.5 flex items-baseline justify-between gap-1.5 leading-none">
          <div className="flex items-baseline gap-0.5">
            <span
              className="font-display font-extrabold tracking-tight tabular-nums"
              style={{ fontSize: xs ? '1.5rem' : '2.35rem', color }}
            >
              {pct}
            </span>
            <span className={`font-display font-bold ${xs ? 'text-xs' : 'text-lg'}`} style={{ color }}>
              %
            </span>
          </div>
          {fighter.shieldBreakTimer > 0 ? (
            <span className={`${xs ? 'text-[9px]' : 'text-[11px]'} font-semibold text-red-400`}>Broken</span>
          ) : bfPct !== null ? (
            <span className={`${xs ? 'text-[9px]' : 'text-[10px]'} font-mono-num font-bold text-rose-400`}>
              BF {bfPct}%
            </span>
          ) : !fighter.upSpecialAvailable && !fighter.grounded && !xs ? (
            <span className="text-[11px] font-medium text-amber-300">Up-Sp Spent</span>
          ) : null}
        </div>

        {(fighter.shieldHp < fighter.shieldMaxHp || fighter.shieldBreakTimer > 0) && (
          <div className="mt-0.5 h-1 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className={`h-full transition-all duration-75 ${
                fighter.shieldBreakTimer > 0 || fighter.shieldHp < 32
                  ? 'bg-red-500'
                  : fighter.id === 0
                  ? 'bg-sky-400'
                  : 'bg-rose-400'
              }`}
              style={{ width: `${Math.max(0, (fighter.shieldHp / fighter.shieldMaxHp) * 100)}%` }}
            />
          </div>
        )}

        {/* Final Smash Meter (press G when full!) */}
        <div className={xs ? 'mt-1 space-y-0.5' : 'mt-1.5 space-y-0.5'}>
          {!xs && (
            <div className="flex items-center justify-between text-[10px] font-semibold tracking-wide">
              <span className={fighter.finalMeter >= 100 ? 'text-amber-300 animate-pulse' : 'text-slate-400'}>
                {fighter.finalMeter >= 100 ? 'FINAL READY · G' : 'FINAL'}
              </span>
              <span className="font-mono-num text-slate-400">{Math.floor(fighter.finalMeter)}%</span>
            </div>
          )}
          <div className={`${xs ? 'h-1' : 'h-1.5'} w-full overflow-hidden rounded-full bg-slate-800`}>
            <div
              className={`h-full transition-all duration-100 ${
                fighter.finalMeter >= 100
                  ? 'bg-gradient-to-r from-amber-400 via-yellow-200 to-amber-400'
                  : fighter.character === 'gojo'
                  ? 'bg-purple-400'
                  : fighter.character === 'sukuna'
                  ? 'bg-red-500'
                  : fighter.character === 'yuji'
                  ? 'bg-rose-400'
                  : fighter.character === 'nobara'
                  ? 'bg-pink-400'
                  : fighter.character === 'mahito'
                  ? 'bg-cyan-300'
                  : fighter.character === 'jogo'
                  ? 'bg-orange-500'
                  : fighter.character === 'hanami'
                  ? 'bg-green-400'
                  : fighter.character === 'dagon'
                  ? 'bg-sky-400'
                  : fighter.character === 'todo'
                  ? 'bg-cyan-400'
                  : fighter.character === 'nanami'
                  ? 'bg-amber-400'
                  : fighter.character === 'maki'
                  ? 'bg-emerald-400'
                  : fighter.character === 'yuta'
                  ? 'bg-fuchsia-400'
                  : 'bg-teal-400'
              }`}
              style={{ width: `${Math.min(100, fighter.finalMeter)}%` }}
            />
          </div>
        </div>

        {/* Iconic Item Stock Icons */}
        <div className="mt-1 flex items-center gap-1">
          {fighter.isDummy || fighter.maxStocks > 10 ? (
            <span className="text-[10px] text-amber-300">
              {fighter.recovering ? 'Recovering' : '∞ Stocks'}
            </span>
          ) : xs ? (
            <span className="font-mono-num text-[10px] font-bold text-slate-200">
              {fighter.stocks}/{fighter.maxStocks} Stocks
            </span>
          ) : (
            Array.from({ length: fighter.maxStocks }).map((_, idx) => (
              <CharacterIcon
                key={idx}
                character={fighter.character}
                size={18}
                dimmed={idx >= fighter.stocks}
              />
            ))
          )}
        </div>
      </div>
    </div>
  );
}

export function FighterHUD({
  snapshot,
  muted,
  onToggleMute,
  onOpenGuide,
  onExit,
  onPracticeReset,
  onPracticeSwap,
  onPracticeToggleAutoReset,
  onPracticeChangeStage,
}: FighterHUDProps) {
  const isPractice = snapshot.mode === 'practice';
  const isWave = snapshot.mode === 'wave';
  const players = snapshot.fighters.filter((f) => !f.isCurse);
  const activeBoss = isWave ? snapshot.fighters.find((f) => f.isBoss && f.pose !== 'ko') : undefined;
  const cardSize: 'normal' | 'compact' | 'xs' = players.length >= 5 ? 'xs' : players.length >= 3 ? 'compact' : 'normal';
  const showTeam = !isPractice && !isWave && players.some((f) => f.team > 0);

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-4">
      {/* Top compact bar */}
      <div className="flex flex-col gap-2.5">
        <div className="flex items-start justify-between gap-4">
          <div className="pointer-events-auto flex items-center gap-2">
            <button
              type="button"
              onClick={onExit}
              className="flex h-10 items-center gap-1.5 rounded-lg border border-slate-700/80 bg-[#0b0f17]/85 px-3 text-sm font-medium text-slate-200 backdrop-blur-md transition-colors hover:bg-slate-800 hover:text-white whitespace-nowrap shrink-0"
            >
              <LogOut className="h-4 w-4" />
              <span>Menu</span>
            </button>
            <button
              type="button"
              onClick={onOpenGuide}
              className="flex h-10 items-center gap-1.5 rounded-lg border border-slate-700/80 bg-[#0b0f17]/85 px-3 text-sm font-medium text-slate-200 backdrop-blur-md transition-colors hover:bg-slate-800 hover:text-white whitespace-nowrap shrink-0"
            >
              <BookOpen className="h-4 w-4" />
              <span>Guide</span>
            </button>
          </div>

          {/* Center match clock / practice / wave counter */}
          <div className="rounded-lg border border-slate-700/80 bg-[#0b0f17]/85 px-5 py-1.5 text-center backdrop-blur-md">
            {isPractice ? (
              <div className="font-display text-xl font-bold tracking-wide text-amber-300">Practice Mode</div>
            ) : isWave ? (
              <div>
                <div className="font-display text-2xl font-black leading-none tracking-wide text-purple-300">
                  WAVE {snapshot.waveNumber}
                </div>
                <div className="mt-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-300">
                  {snapshot.cursesRemaining > 0
                    ? `${snapshot.cursesRemaining} Curses Left · Slain ${snapshot.cursesSlain}`
                    : 'Wave Cleared!'}
                </div>
              </div>
            ) : (
              <div className="font-mono-num text-2xl font-bold text-white">{formatClock(snapshot.timeRemaining)}</div>
            )}
          </div>

        {/* Top right actions */}
        <div className="pointer-events-auto flex items-center gap-2">
          {isPractice && (
            <>
              {onPracticeChangeStage && (
                <select
                  aria-label="Practice Arena"
                  value={snapshot.stageId}
                  onChange={(e) => onPracticeChangeStage(e.target.value as StageId)}
                  className="h-10 rounded-lg border border-slate-700/80 bg-[#0b0f17]/90 px-2.5 text-sm font-medium text-slate-200 outline-none backdrop-blur-md hover:border-slate-500"
                >
                  {STAGE_LIST.map((st) => (
                    <option key={st.id} value={st.id} className="bg-[#0b0f17] text-white">
                      {st.name}
                    </option>
                  ))}
                </select>
              )}
              <button
                type="button"
                onClick={onPracticeReset}
                className="flex h-10 items-center gap-1.5 rounded-lg border border-slate-700/80 bg-[#0b0f17]/85 px-3 text-sm font-medium text-slate-200 backdrop-blur-md transition-colors hover:bg-slate-800 hover:text-white whitespace-nowrap shrink-0"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Reset</span>
              </button>
              <button
                type="button"
                onClick={onPracticeSwap}
                className="flex h-10 items-center gap-1.5 rounded-lg border border-slate-700/80 bg-[#0b0f17]/85 px-3 text-sm font-medium text-slate-200 backdrop-blur-md transition-colors hover:bg-slate-800 hover:text-white whitespace-nowrap shrink-0"
              >
                <ArrowLeftRight className="h-4 w-4" />
                <span>Swap</span>
              </button>
              <button
                type="button"
                onClick={onPracticeToggleAutoReset}
                className={`flex h-10 items-center rounded-lg border px-3 text-sm font-medium backdrop-blur-md transition-colors whitespace-nowrap shrink-0 ${
                  snapshot.autoResetPracticeDamage
                    ? 'border-amber-400/70 bg-amber-500/20 text-amber-200'
                    : 'border-slate-700/80 bg-[#0b0f17]/85 text-slate-300 hover:bg-slate-800'
                }`}
              >
                Auto-Heal {snapshot.autoResetPracticeDamage ? 'On' : 'Off'}
              </button>
            </>
          )}
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-700/80 bg-[#0b0f17]/85 text-slate-200 backdrop-blur-md transition-colors hover:bg-slate-800 hover:text-white"
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
        </div>
        </div>

        {/* Special-Grade Boss HP bar (every 10th Wave!) */}
        {activeBoss && activeBoss.hp !== undefined && activeBoss.maxHp && (
          <div className="mx-auto w-full max-w-xl rounded-xl border border-red-500/70 bg-[#0b0f17]/90 px-4 py-2 backdrop-blur-md shadow-[0_0_24px_rgba(239,68,68,0.3)]">
            <div className="mb-1 flex items-center justify-between text-xs font-bold uppercase tracking-wider">
              <span className="text-red-300">Special-Grade · {activeBoss.bossTitle ?? activeBoss.label}</span>
              <span className="font-mono-num text-white">
                {Math.ceil(activeBoss.hp)} / {activeBoss.maxHp}
              </span>
            </div>
            <div className="h-3 w-full overflow-hidden rounded-full bg-slate-900">
              <div
                className="h-full bg-gradient-to-r from-red-600 via-orange-500 to-amber-300 transition-all duration-100"
                style={{ width: `${Math.max(0, Math.min(100, (activeBoss.hp / activeBoss.maxHp) * 100))}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Bottom Smash damage cards + compact control strip */}
      <div className="flex flex-col items-center gap-2">
        <div
          className={`flex w-full items-end justify-center ${
            players.length >= 5
              ? 'max-w-[98vw] gap-1.5'
              : players.length >= 4
              ? 'max-w-5xl gap-3'
              : players.length === 3
              ? 'max-w-4xl gap-3'
              : 'max-w-2xl justify-between gap-3'
          } flex-wrap`}
        >
          {players.map((f) => (
            <FighterCard key={f.id} fighter={f} size={cardSize} showTeam={showTeam} />
          ))}
        </div>
        <div className="text-xs text-slate-300/85 drop-shadow">
          WASD / Arrows Move · Space Jump · J Light · K Special · G Final Smash · R Block · Q/E Grab · Shift Dodge
        </div>
      </div>
    </div>
  );
}
