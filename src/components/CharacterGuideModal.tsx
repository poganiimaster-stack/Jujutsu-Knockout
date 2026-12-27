import { useState } from 'react';
import { X } from 'lucide-react';
import { CHARACTER_PORTRAITS } from '../game/assets';
import { DOMAIN_DEFS } from '../game/domainData';
import { CHARACTER_GUIDES } from '../game/guide';
import type { CharacterId } from '../game/types';
import { CHARACTER_ICON_NAMES, CharacterIcon } from './CharacterIcon';

interface CharacterGuideModalProps {
  initialCharacter?: CharacterId;
  onClose: () => void;
}

const CHAR_TABS: { id: CharacterId; label: string; activeCls: string }[] = [
  { id: 'gojo', label: 'Gojo', activeCls: 'bg-sky-500 text-slate-950' },
  { id: 'sukuna', label: 'Sukuna', activeCls: 'bg-red-500 text-white' },
  { id: 'yuji', label: 'Yuji', activeCls: 'bg-rose-500 text-white' },
  { id: 'megumi', label: 'Megumi', activeCls: 'bg-teal-400 text-slate-950' },
  { id: 'nobara', label: 'Nobara', activeCls: 'bg-pink-400 text-slate-950' },
  { id: 'mahito', label: 'Mahito', activeCls: 'bg-cyan-300 text-slate-950' },
  { id: 'jogo', label: 'Jogo', activeCls: 'bg-orange-500 text-white' },
  { id: 'hanami', label: 'Hanami', activeCls: 'bg-green-400 text-slate-950' },
  { id: 'dagon', label: 'Dagon', activeCls: 'bg-sky-400 text-slate-950' },
  { id: 'todo', label: 'Todo', activeCls: 'bg-cyan-400 text-slate-950' },
  { id: 'nanami', label: 'Nanami', activeCls: 'bg-amber-400 text-slate-950' },
  { id: 'maki', label: 'Maki', activeCls: 'bg-emerald-400 text-slate-950' },
  { id: 'yuta', label: 'Yuta', activeCls: 'bg-fuchsia-400 text-slate-950' },
  { id: 'ryu', label: 'Ryu', activeCls: 'bg-cyan-400 text-slate-950' },
  { id: 'uro', label: 'Uro', activeCls: 'bg-blue-400 text-slate-950' },
  { id: 'kurourushi', label: 'Kuro', activeCls: 'bg-amber-500 text-slate-950' },
  { id: 'dhruv', label: 'Dhruv', activeCls: 'bg-yellow-300 text-slate-950' },
  { id: 'geto', label: 'Geto', activeCls: 'bg-purple-500 text-white' },
  { id: 'reggie', label: 'Reggie', activeCls: 'bg-sky-400 text-slate-950' },
  { id: 'mai', label: 'Mai', activeCls: 'bg-violet-400 text-slate-950' },
  { id: 'inumaki', label: 'Inumaki', activeCls: 'bg-indigo-400 text-slate-950' },
  { id: 'kashimo', label: 'Kashimo', activeCls: 'bg-cyan-300 text-slate-950' },
  { id: 'hakari', label: 'Hakari', activeCls: 'bg-emerald-400 text-slate-950' },
  { id: 'mechamaru', label: 'Mechamaru', activeCls: 'bg-sky-300 text-slate-950' },
  { id: 'miwa', label: 'Miwa', activeCls: 'bg-sky-200 text-slate-950' },
];

export function CharacterGuideModal({ initialCharacter = 'gojo', onClose }: CharacterGuideModalProps) {
  const [selected, setSelected] = useState<CharacterId>(initialCharacter);
  const guide = CHARACTER_GUIDES[selected];
  const domainDef = DOMAIN_DEFS[selected];
  const lightMoves = guide.moves.filter((m) => m.category === 'Light');
  const specialMoves = guide.moves.filter((m) => m.category === 'Special');
  const finalMoves = guide.moves.filter((m) => m.category === 'Final Smash');

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Character Guide"
    >
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-slate-700/80 bg-[#10141d] text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 px-6 py-4">
          <div className="flex flex-wrap items-center gap-4">
            <h2 className="font-display text-3xl font-bold tracking-wide text-white">Character Guide</h2>
            <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-900 p-1 max-w-2xl">
              {CHAR_TABS.map((tab) => {
                const active = selected === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setSelected(tab.id)}
                    className={`flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold whitespace-nowrap transition-colors ${
                      active ? tab.activeCls : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <CharacterIcon character={tab.id} size={13} />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close guide"
            className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="overflow-y-auto px-6 py-5 space-y-6">
          {/* Fighter summary */}
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
            <div className="h-28 w-28 shrink-0 overflow-hidden rounded-lg border border-slate-700 bg-slate-900">
              <img
                src={CHARACTER_PORTRAITS[selected]}
                alt={guide.name}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </div>
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2.5">
                <CharacterIcon character={selected} size={26} />
                <h3 className="font-display text-3xl font-bold text-white">{guide.name}</h3>
                <span className="text-sm text-slate-400">{guide.epithet}</span>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                <span>Icon: {CHARACTER_ICON_NAMES[selected]}</span>
                <span aria-hidden="true">·</span>
                <span>Weight: {guide.weight}</span>
                <span aria-hidden="true">·</span>
                <span>Speed: {guide.speed}</span>
                <span aria-hidden="true">·</span>
                <span>Up Special: 1x per jump</span>
              </div>
              <p className="max-w-2xl text-sm leading-relaxed text-slate-300">{guide.playstyle}</p>
            </div>
          </div>

          {/* Attack tables */}
          <div className="space-y-5">
            <div>
              <h4 className="mb-2.5 font-display text-xl font-bold tracking-wide text-white">
                Light Attacks <span className="ml-2 font-sans text-xs font-normal text-slate-400">J / Z / Left Click</span>
              </h4>
              <div className="divide-y divide-slate-800 border-y border-slate-800">
                {lightMoves.map((m) => (
                  <div key={m.id} className="grid grid-cols-1 gap-1.5 py-3 sm:grid-cols-[150px_165px_115px_1fr] sm:items-center sm:gap-4">
                    <span className="font-mono text-xs font-medium text-slate-300">{m.input}</span>
                    <span className="font-semibold text-white">{m.name}</span>
                    <span className="font-mono-num text-xs text-slate-400">{m.damage}</span>
                    <span className="text-sm text-slate-300">{m.description}</span>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h4 className="mb-2.5 font-display text-xl font-bold tracking-wide text-white">
                Special Techniques <span className="ml-2 font-sans text-xs font-normal text-slate-400">K / X / Right Click</span>
              </h4>
              <div className="divide-y divide-slate-800 border-y border-slate-800">
                {specialMoves.map((m) => (
                  <div
                    key={m.id}
                    className={`grid grid-cols-1 gap-1.5 py-3 sm:grid-cols-[150px_165px_115px_1fr] sm:items-center sm:gap-4 ${
                      m.highlight ? 'bg-slate-800/70 -mx-3 px-3 rounded-lg' : ''
                    }`}
                  >
                    <span className="font-mono text-xs font-medium text-slate-300">{m.input}</span>
                    <div className="flex flex-col">
                      <span className="font-semibold text-white">{m.name}</span>
                      <span className="text-xs text-slate-400">{m.role}</span>
                    </div>
                    <span className="font-mono-num text-xs text-slate-300">{m.damage}</span>
                    <span className="text-sm text-slate-300">{m.description}</span>
                  </div>
                ))}
              </div>
            </div>

            {finalMoves.length > 0 && (
              <div>
                <h4 className="mb-2.5 font-display text-xl font-bold tracking-wide text-amber-300">
                  Final Smash <span className="ml-2 font-sans text-xs font-normal text-slate-400">Press G when meter hits 100%</span>
                </h4>
                <div className="divide-y divide-amber-500/30 border-y border-amber-500/30">
                  {finalMoves.map((m) => (
                    <div
                      key={m.id}
                      className="grid grid-cols-1 gap-1.5 rounded-lg bg-amber-500/10 px-3 py-3 -mx-3 sm:grid-cols-[150px_165px_115px_1fr] sm:items-center sm:gap-4"
                    >
                      <span className="font-mono text-xs font-semibold text-amber-200">{m.input}</span>
                      <div className="flex flex-col">
                        <span className="font-semibold text-white">{m.name}</span>
                        <span className="text-xs text-amber-300/90">{m.role}</span>
                      </div>
                      <span className="font-mono-num text-xs text-amber-200">{m.damage}</span>
                      <span className="text-sm text-slate-200">{m.description}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {domainDef && (
              <div>
                <h4 className="mb-2.5 font-display text-xl font-bold tracking-wide text-sky-300">
                  Domain Expansion <span className="ml-2 font-sans text-xs font-normal text-slate-400">Press T when Domain meter hits 100%</span>
                </h4>
                <div className="grid grid-cols-1 gap-1.5 rounded-lg border border-sky-500/30 bg-sky-500/10 px-3 py-3 sm:grid-cols-[150px_210px_1fr] sm:items-center sm:gap-4">
                  <span className="font-mono text-xs font-semibold text-sky-200">T (Full Domain)</span>
                  <span className="font-semibold text-white">{domainDef.name}</span>
                  <span className="text-sm text-slate-200">
                    Deploys a large spherical domain ({domainDef.duration}s) you can freely enter or exit. Casting near an enemy domain starts a 5-second Domain Clash—whoever deals the most damage wins!
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Strategy & Escape Tips */}
          <div className="grid grid-cols-1 gap-6 border-t border-slate-800 pt-5 md:grid-cols-2">
            <div>
              <h4 className="mb-2 text-sm font-semibold text-white">Playstyle Tips</h4>
              <ul className="space-y-1.5 text-sm leading-relaxed text-slate-300">
                {guide.tips.map((tip) => (
                  <li key={tip} className="flex gap-2">
                    <span className="text-slate-500">-</span>
                    <span>{tip}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h4 className="mb-2 text-sm font-semibold text-white">Escape & Counterplay</h4>
              <ul className="space-y-1.5 text-sm leading-relaxed text-slate-300">
                {guide.escapeNotes.map((note) => (
                  <li key={note} className="flex gap-2">
                    <span className="text-slate-500">-</span>
                    <span>{note}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-slate-800 px-6 py-3 text-xs text-slate-400">
          <span>Move: WASD / Arrows · Space Jump · G Final Smash · T Domain · R Block · Q/E Grab · Shift Evade</span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-950 transition-colors hover:bg-white"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
