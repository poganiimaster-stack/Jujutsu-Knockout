import { useState } from 'react';
import { Award, X } from 'lucide-react';
import { expRequiredForLevel, sanitizeProfileName, type PlayerProfile } from '../game/profile';

interface ProfileModalProps {
  profile: PlayerProfile;
  onSaveName: (name: string) => void;
  onClose: () => void;
}

export function ProfileModal({ profile, onSaveName, onClose }: ProfileModalProps) {
  const [nameInput, setNameInput] = useState(profile.name);
  const req = expRequiredForLevel(profile.level);
  const pct = Math.max(0, Math.min(100, Math.round((profile.exp / req) * 100)));

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveName(sanitizeProfileName(nameInput));
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Player Profile"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-700/80 bg-[#10141d] p-6 text-slate-100 shadow-2xl space-y-5">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2.5">
            <Award className="h-5 w-5 text-amber-400" />
            <h2 className="font-display text-3xl font-bold tracking-wide text-white">Sorcerer Profile</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close profile"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Level & EXP Progress */}
        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 space-y-2.5">
          <div className="flex items-baseline justify-between">
            <div className="flex items-baseline gap-2">
              <span className="font-display text-4xl font-extrabold text-amber-300 tabular-nums">
                LV. {profile.level}
              </span>
              <span className="text-sm font-medium text-slate-300">{profile.name}</span>
            </div>
            <span className="font-mono-num text-xs text-slate-400">
              {profile.exp} / {req} EXP
            </span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full bg-gradient-to-r from-amber-400 to-yellow-200 transition-all duration-300"
              style={{ width: `${pct}%` }}
            />
          </div>
          <div className="flex items-center justify-between pt-1 text-xs text-slate-400">
            <span>Wins: {profile.wins}</span>
            <span>Matches: {profile.matches}</span>
            <span>Best Wave: {profile.bestWave ?? 0}</span>
          </div>
        </div>

        {/* Name Form */}
        <form onSubmit={handleSave} className="space-y-4">
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-slate-400">Display Name</span>
            <input
              type="text"
              maxLength={16}
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              placeholder="Enter your name"
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-white outline-none focus:border-amber-400"
            />
          </label>
          <p className="text-xs text-slate-400">
            Your name and level are saved automatically in this browser and displayed in online rooms.
          </p>
          <div className="flex justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300 transition-colors hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-white px-5 py-2 text-sm font-bold text-slate-950 transition-colors hover:bg-slate-200"
            >
              Save Profile
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
