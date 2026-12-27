import { useState } from 'react';
import { Check, Coins, ShoppingBag, X } from 'lucide-react';
import { CHARACTER_PORTRAITS } from '../game/assets';
import type { PlayerProfile } from '../game/profile';
import { SHOP_SKINS, type CharacterSkinDef } from '../game/skins';
import type { CharacterId } from '../game/types';

interface ShopModalProps {
  profile: PlayerProfile;
  onBuySkin: (skin: CharacterSkinDef) => void;
  onEquipSkin: (character: CharacterId, skinId: string | null) => void;
  onClose: () => void;
}

const CHAR_FILTER_LIST: { id: 'all' | CharacterId; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'gojo', label: 'Gojo' },
  { id: 'sukuna', label: 'Sukuna' },
  { id: 'yuji', label: 'Yuji' },
  { id: 'megumi', label: 'Megumi' },
  { id: 'nobara', label: 'Nobara' },
  { id: 'mahito', label: 'Mahito' },
  { id: 'jogo', label: 'Jogo' },
  { id: 'yuta', label: 'Yuta' },
  { id: 'maki', label: 'Maki' },
  { id: 'kashimo', label: 'Kashimo' },
  { id: 'hakari', label: 'Hakari' },
];

const RARITY_STYLE: Record<CharacterSkinDef['rarity'], string> = {
  Rare: 'bg-sky-500/20 text-sky-300 border-sky-400/40',
  Epic: 'bg-purple-500/20 text-purple-300 border-purple-400/40',
  Legendary: 'bg-amber-500/20 text-amber-300 border-amber-400/50',
};

export function ShopModal({ profile, onBuySkin, onEquipSkin, onClose }: ShopModalProps) {
  const [filter, setFilter] = useState<'all' | CharacterId>('all');
  const owned = new Set(profile.ownedSkins ?? []);
  const equipped = profile.equippedSkins ?? {};

  const visibleSkins =
    filter === 'all' ? SHOP_SKINS : SHOP_SKINS.filter((s) => s.character === filter);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-700 bg-[#0d111b] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-amber-400/40 bg-amber-500/15">
              <ShoppingBag className="h-5 w-5 text-amber-300" />
            </div>
            <div>
              <h2 className="font-display text-2xl font-extrabold tracking-wide text-white leading-none">
                Cursed Shop
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Win matches to earn Cash and unlock fighter skins.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5 rounded-lg border border-amber-400/40 bg-amber-500/15 px-3 py-1.5">
              <Coins className="h-4 w-4 text-amber-300" />
              <span className="font-mono-num text-sm font-black text-amber-200">
                ${profile.cash ?? 0}
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Shop"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-700 text-slate-300 transition-colors hover:bg-slate-800 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Character Filter Row */}
        <div className="flex flex-wrap gap-1.5 border-b border-slate-800/80 px-6 py-3">
          {CHAR_FILTER_LIST.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setFilter(item.id)}
              className={`rounded-lg px-2.5 py-1 text-xs font-bold transition-colors ${
                filter === item.id
                  ? 'bg-amber-400 text-slate-950'
                  : 'border border-slate-700 bg-slate-900/70 text-slate-300 hover:border-slate-500 hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Skins Grid */}
        <div className="grid grid-cols-1 gap-3 overflow-y-auto p-6 sm:grid-cols-2 lg:grid-cols-3">
          {visibleSkins.map((skin) => {
            const isOwned = owned.has(skin.id);
            const isEquipped = equipped[skin.character] === skin.id;
            const canAfford = (profile.cash ?? 0) >= skin.price;

            return (
              <div
                key={skin.id}
                className={`flex flex-col rounded-xl border p-3.5 transition-colors ${
                  isEquipped
                    ? 'border-amber-400 bg-amber-500/10'
                    : 'border-slate-800 bg-slate-900/70 hover:border-slate-600'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div
                    className="relative h-16 w-16 shrink-0 overflow-hidden rounded-lg border-2"
                    style={{
                      borderColor: skin.auraColor,
                      boxShadow: `0 0 16px ${skin.auraColor}55`,
                    }}
                  >
                    <img
                      src={skin.previewImage ?? CHARACTER_PORTRAITS[skin.character]}
                      alt={skin.name}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover object-top"
                      style={skin.canvasFilter ? { filter: skin.canvasFilter } : undefined}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span
                        className={`rounded border px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider ${RARITY_STYLE[skin.rarity]}`}
                      >
                        {skin.rarity}
                      </span>
                      <div className="flex items-center gap-1">
                        <span
                          className="h-2.5 w-2.5 rounded-full border border-white/40"
                          style={{ backgroundColor: skin.swatch[0] }}
                        />
                        <span
                          className="h-2.5 w-2.5 rounded-full border border-white/40"
                          style={{ backgroundColor: skin.swatch[1] }}
                        />
                      </div>
                    </div>
                    <div className="mt-1 font-display text-lg font-extrabold leading-tight text-white truncate">
                      {skin.name}
                    </div>
                    <div className="text-[11px] uppercase tracking-wider text-slate-400">
                      {skin.character}
                    </div>
                  </div>
                </div>

                <p className="mt-2.5 flex-1 text-xs text-slate-300 leading-snug">
                  {skin.description}
                </p>

                <div className="mt-3">
                  {isEquipped ? (
                    <button
                      type="button"
                      onClick={() => onEquipSkin(skin.character, null)}
                      className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-amber-400/70 bg-amber-500/20 py-2 text-xs font-extrabold uppercase tracking-wider text-amber-200 hover:bg-amber-500/30"
                    >
                      <Check className="h-3.5 w-3.5" />
                      Equipped (Unequip)
                    </button>
                  ) : isOwned ? (
                    <button
                      type="button"
                      onClick={() => onEquipSkin(skin.character, skin.id)}
                      className="w-full rounded-lg border border-emerald-400/60 bg-emerald-500/20 py-2 text-xs font-extrabold uppercase tracking-wider text-emerald-200 hover:bg-emerald-500/30"
                    >
                      Equip Skin
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={!canAfford}
                      onClick={() => onBuySkin(skin)}
                      className={`flex w-full items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-extrabold uppercase tracking-wider transition-colors ${
                        canAfford
                          ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                          : 'cursor-not-allowed border border-slate-700 bg-slate-800 text-slate-500'
                      }`}
                    >
                      <Coins className="h-3.5 w-3.5" />
                      Buy · ${skin.price}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
