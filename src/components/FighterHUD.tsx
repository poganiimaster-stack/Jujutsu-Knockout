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
  ryu: 'Ryu',
  uro: 'Uro',
  kurourushi: 'Kuro',
  dhruv: 'Dhruv',
  geto: 'Geto',
  reggie: 'Reggie',
  mai: 'Mai',
  inumaki: 'Inumaki',
  kashimo: 'Kashimo',
  hakari: 'Hakari',
  mechamaru: 'Mechamaru',
  miwa: 'Miwa',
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
      className={`flex items-center rounded-xl border ${accent} bg-[#0b0f17]/84 ${
        xs ? 'gap-1.5 px-1.5 py-1' : compact ? 'gap-1.5 px-2 py-1' : 'gap-2 px-2.5 py-1.5'
      } backdrop-blur-md shadow-lg ${shaking ? 'animate-hud-shake' : ''}`}
    >
      <div
        className={`${
          xs ? 'h-8 w-8' : compact ? 'h-9 w-9' : 'h-11 w-11'
        } shrink-0 overflow-hidden rounded-lg border border-slate-700 bg-slate-900`}
      >
        <img
          src={CHARACTER_PORTRAITS[fighter.character]}
          alt={fighter.character}
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover"
        />
      </div>

      <div className={xs ? 'min-w-[78px]' : compact ? 'min-w-[98px]' : 'min-w-[118px]'}>
        <div className="flex items-center justify-between gap-1">
          <div className="flex items-center gap-1 min-w-0">
            <CharacterIcon character={fighter.character} size={xs ? 12 : 14} />
            <span className={`font-display font-bold leading-none tracking-wide text-white truncate ${xs ? 'text-xs max-w-[50px]' : 'text-sm'}`}>
              {fighter.isDummy ? 'Dummy' : fighter.label}
            </span>
          </div>
          {teamBadge ? (
            <span className={`rounded px-1 py-0.5 text-[8px] font-black leading-none ${teamBadge.cls}`}>
              {teamBadge.label}
            </span>
          ) : (
            !xs && <span className="text-[10px] text-slate-400">{CHAR_LABEL[fighter.character]}</span>
          )}
        </div>

        <div className="mt-0 flex items-baseline justify-between gap-1 leading-none">
          <div className="flex items-baseline gap-0.5">
            <span
              className="font-display font-extrabold tracking-tight tabular-nums"
              style={{ fontSize: xs ? '1.3rem' : compact ? '1.6rem' : '1.85rem', color }}
            >
              {pct}
            </span>
            <span className={`font-display font-bold ${xs ? 'text-[10px]' : 'text-sm'}`} style={{ color }}>
              %
            </span>
          </div>
          {fighter.shieldBreakTimer > 0 ? (
            <span className={`${xs ? 'text-[8px]' : 'text-[10px]'} font-semibold text-red-400`}>Broken</span>
          ) : (fighter.jackpotTimer ?? 0) > 0 ? (
            <span className={`${xs ? 'text-[8px]' : 'text-[9px]'} font-mono-num font-black text-emerald-300 animate-pulse`}>
              777 {Math.ceil(fighter.jackpotTimer!)}s
            </span>
          ) : bfPct !== null ? (
            <span className={`${xs ? 'text-[8px]' : 'text-[9px]'} font-mono-num font-bold text-rose-400`}>
              BF {bfPct}%
            </span>
          ) : !fighter.upSpecialAvailable && !fighter.grounded && !xs ? (
            <span className="text-[9px] font-medium text-amber-300">Up-Sp Spent</span>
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
        <div className="mt-0.5 space-y-0.5">
          {!xs && (
            <div className="flex items-center justify-between text-[9px] font-semibold leading-none tracking-wide">
              <span className={fighter.finalMeter >= 100 ? 'text-amber-300 animate-pulse' : 'text-slate-400'}>
                {fighter.finalMeter >= 100 ? 'FINAL · G' : 'FINAL'}
              </span>
              <span className="font-mono-num text-slate-400">{Math.floor(fighter.finalMeter)}%</span>
            </div>
          )}
          <div className="h-1 w-full overflow-hidden rounded-full bg-slate-800">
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
                  : fighter.character === 'ryu'
                  ? 'bg-cyan-400'
                  : fighter.character === 'uro'
                  ? 'bg-blue-400'
                  : fighter.character === 'kurourushi'
                  ? 'bg-amber-500'
                  : fighter.character === 'dhruv'
                  ? 'bg-yellow-300'
                  : fighter.character === 'geto'
                  ? 'bg-purple-500'
                  : fighter.character === 'reggie'
                  ? 'bg-sky-400'
                  : fighter.character === 'mai'
                  ? 'bg-violet-400'
                  : fighter.character === 'inumaki'
                  ? 'bg-indigo-400'
                  : fighter.character === 'kashimo'
                  ? 'bg-cyan-300'
                  : fighter.character === 'hakari'
                  ? 'bg-emerald-400'
                  : fighter.character === 'mechamaru'
                  ? 'bg-sky-300'
                  : fighter.character === 'miwa'
                  ? 'bg-sky-200'
                  : 'bg-teal-400'
              }`}
              style={{ width: `${Math.min(100, fighter.finalMeter)}%` }}
            />
          </div>
        </div>

        {/* Conditional Domain Expansion Meter — HIDDEN completely for fighters without a Domain! */}
        {fighter.hasDomain && (
          <div className="mt-0.5 space-y-0.5">
            {!xs && (
              <div className="flex items-center justify-between text-[9px] font-semibold leading-none tracking-wide">
                <span className={fighter.domainMeter >= 100 ? 'text-sky-300 animate-pulse' : 'text-slate-400'}>
                  {fighter.domainMeter >= 100 ? 'DOMAIN · T' : 'DOMAIN'}
                </span>
                <span className="font-mono-num text-slate-400">{Math.floor(fighter.domainMeter)}%</span>
              </div>
            )}
            <div className="h-1 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className={`h-full transition-all duration-100 ${
                  fighter.domainMeter >= 100
                    ? 'bg-gradient-to-r from-sky-400 via-cyan-200 to-purple-400'
                    : 'bg-sky-500/80'
                }`}
                style={{ width: `${Math.min(100, fighter.domainMeter)}%` }}
              />
            </div>
          </div>
        )}

        {/* Conditional Mahito Transfigured Human gauge */}
        {fighter.character === 'mahito' && (
          <div className="mt-0.5 space-y-0.5">
            {!xs && (
              <div className="flex items-center justify-between text-[9px] font-semibold leading-none tracking-wide">
                <span className={(fighter.transfigureMeter ?? 0) >= 100 ? 'text-cyan-300 animate-pulse' : 'text-slate-400'}>
                  {(fighter.transfigureMeter ?? 0) >= 100 ? 'SOUL · K SUMMON' : 'SOUL STOCK'}
                </span>
                <span className="font-mono-num text-slate-400">{Math.floor(fighter.transfigureMeter ?? 0)}%</span>
              </div>
            )}
            <div className="h-1 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className={`h-full transition-all duration-100 ${
                  (fighter.transfigureMeter ?? 0) >= 100
                    ? 'bg-gradient-to-r from-cyan-300 via-white to-sky-400'
                    : 'bg-cyan-400/85'
                }`}
                style={{ width: `${Math.min(100, fighter.transfigureMeter ?? 0)}%` }}
              />
            </div>
          </div>
        )}

        {/* Evade (Shift) + Stock icons on one tight row */}
        <div className="mt-0.5 flex items-center justify-between gap-1.5">
          <div className="flex items-center gap-0.5">
            {fighter.isDummy || fighter.maxStocks > 10 ? (
              <span className="text-[9px] text-amber-300">
                {fighter.recovering ? 'Recovering' : '∞ Stocks'}
              </span>
            ) : xs ? (
              <span className="font-mono-num text-[9px] font-bold text-slate-200">
                {fighter.stocks}/{fighter.maxStocks}
              </span>
            ) : (
              Array.from({ length: fighter.maxStocks }).map((_, idx) => (
                <CharacterIcon
                  key={idx}
                  character={fighter.character}
                  size={14}
                  dimmed={idx >= fighter.stocks}
                />
              ))
            )}
          </div>
          {!fighter.isDummy && (
            <span
              className={`font-mono-num text-[9px] font-bold leading-none ${
                fighter.dodgeCooldown <= 0 ? 'text-emerald-300' : 'text-slate-400'
              }`}
            >
              {fighter.dodgeCooldown <= 0 ? 'EVADE RDY' : `EV ${fighter.dodgeCooldown.toFixed(0)}s`}
            </span>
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
  const players = snapshot.fighters.filter(
    (f) => !f.isCurse && !f.isShadowClone && !f.isTransfiguredHuman && !f.isMahoraga
  );
  const activeBoss = isWave ? snapshot.fighters.find((f) => f.isBoss && f.pose !== 'ko') : undefined;
  const cardSize: 'normal' | 'compact' | 'xs' = players.length >= 5 ? 'xs' : players.length >= 3 ? 'compact' : 'normal';
  const showTeam = !isPractice && !isWave && players.some((f) => f.team > 0);

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between px-3 py-2.5">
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

        {/* Active Domain Expansion Banner */}
        {snapshot.domainBanner && (
          <div
            className="mx-auto rounded-xl border-2 bg-[#070a14]/92 px-6 py-2 text-center backdrop-blur-md shadow-2xl"
            style={{ borderColor: snapshot.domainBanner.color }}
          >
            <div className="text-[10px] font-bold uppercase tracking-[0.22em]" style={{ color: snapshot.domainBanner.color }}>
              {snapshot.domainBanner.subtitle}
            </div>
            <div className="font-display text-2xl font-black uppercase tracking-wide text-white leading-tight">
              {snapshot.domainBanner.text}
            </div>
          </div>
        )}

        {/* Active Domain Clash 5-Second Damage Duel Bar */}
        {snapshot.domainClash && (() => {
          const c = snapshot.domainClash;
          const total = Math.max(1, c.damageA + c.damageB);
          const pctA = c.damageA === 0 && c.damageB === 0 ? 50 : (c.damageA / total) * 100;
          return (
            <div className="mx-auto w-full max-w-xl rounded-xl border-2 border-amber-300/85 bg-[#090c17]/94 px-4 py-2.5 backdrop-blur-md shadow-[0_0_28px_rgba(251,191,36,0.35)]">
              <div className="mb-1 flex items-center justify-between text-xs font-extrabold uppercase tracking-wider">
                <span style={{ color: c.colorA }}>
                  {c.labelA}: {Math.round(c.damageA)}%
                </span>
                <span className="font-mono-num rounded bg-amber-400 px-2 py-0.5 text-[11px] font-black text-slate-950">
                  DOMAIN CLASH · {c.timer.toFixed(1)}s
                </span>
                <span style={{ color: c.colorB }}>
                  {Math.round(c.damageB)}% :{c.labelB}
                </span>
              </div>
              <div className="flex h-3 w-full overflow-hidden rounded-full bg-slate-900">
                <div className="h-full transition-all duration-75" style={{ width: `${pctA}%`, backgroundColor: c.colorA }} />
                <div className="h-full flex-1 transition-all duration-75" style={{ backgroundColor: c.colorB }} />
              </div>
              <div className="mt-1 flex items-center justify-between text-[10px] font-semibold text-slate-300">
                <span>{c.nameA}</span>
                <span>Most damage wins!</span>
                <span>{c.nameB}</span>
              </div>
            </div>
          );
        })()}

        {/* Active Domain Pills */}
        {!snapshot.domainClash && snapshot.domains.length > 0 && (
          <div className="mx-auto flex flex-wrap items-center justify-center gap-2">
            {snapshot.domains.map((d) => (
              <div
                key={d.id}
                className="flex items-center gap-2 rounded-full border bg-[#070a14]/88 px-3 py-1 text-[11px] font-bold backdrop-blur-md shadow-lg"
                style={{ borderColor: d.primary, color: d.primary }}
              >
                <span className="h-2 w-2 rounded-full animate-pulse" style={{ backgroundColor: d.primary }} />
                <span className="text-white">{d.name}</span>
                <span className="font-mono-num text-slate-300">{d.life.toFixed(1)}s</span>
              </div>
            ))}
          </div>
        )}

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
      <div className="flex flex-col items-center gap-1">
        <div
          className={`flex w-full items-end justify-center ${
            players.length >= 5
              ? 'max-w-[98vw] gap-1'
              : players.length >= 4
              ? 'max-w-5xl gap-2'
              : players.length === 3
              ? 'max-w-4xl gap-2.5'
              : 'max-w-xl justify-between gap-3'
          } flex-wrap`}
        >
          {players.map((f) => (
            <FighterCard key={f.id} fighter={f} size={cardSize} showTeam={showTeam} />
          ))}
        </div>
        <div className="text-[10px] text-slate-300/80 drop-shadow">
          WASD Move · Space Jump · J Light · K Special · G Final · T Domain · R Block · Q/E Grab · Shift Evade
        </div>
      </div>
    </div>
  );
}
