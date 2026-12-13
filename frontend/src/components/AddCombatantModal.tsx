import { useState } from 'react';
import { Dices, ImagePlus, Shield, Skull, UserPlus, X } from 'lucide-react';
import { ImageCropModal } from './ImageCropModal';
import type { CombatantKind } from '../types/combat';

interface AddCombatantModalProps {
  open: boolean;
  onClose: () => void;
  onAddPlayer: (payload: {
    name: string;
    kind: CombatantKind;
    subtitle: string;
    maxHp: number;
    currentHp: number;
    ac: number;
    initiative: number;
    initBonus: number;
    passivePerception: number;
    portrait?: string;
  }) => Promise<void>;
  onAddEnemies: (payload: {
    template: {
      name: string;
      kind: CombatantKind;
      subtitle: string;
      maxHp: number;
      ac: number;
      initiative: number;
      initBonus: number;
      hidden: boolean;
      portrait?: string;
      notes: string;
    };
    count: number;
    rollInitiative: boolean;
  }) => Promise<void>;
}

export function AddCombatantModal({
  open,
  onClose,
  onAddPlayer,
  onAddEnemies,
}: AddCombatantModalProps) {
  const [tab, setTab] = useState<'player' | 'enemy'>('player');

  // Player fields
  const [pName, setPName] = useState('');
  const [pSubtitle, setPSubtitle] = useState('');
  const [pMaxHp, setPMaxHp] = useState(30);
  const [pAc, setPAc] = useState(15);
  const [pInit, setPInit] = useState(10);
  const [pInitBonus, setPInitBonus] = useState(2);
  const [pPassive, setPPassive] = useState(12);
  const [pPortrait, setPPortrait] = useState('');

  // Enemy fields
  const [eName, setEName] = useState('');
  const [eSubtitle, setESubtitle] = useState('');
  const [eCount, setECount] = useState(1);
  const [eMaxHp, setEMaxHp] = useState<string>('');
  const [eAc, setEAc] = useState(13);
  const [eInit, setEInit] = useState(12);
  const [eInitBonus, setEInitBonus] = useState(2);
  const [eRollInit, setERollInit] = useState(true);
  const [eHidden, setEHidden] = useState(false);
  const [ePortrait, setEPortrait] = useState('');
  const [eNotes, setENotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [cropTarget, setCropTarget] = useState<'player' | 'enemy' | null>(null);

  if (!open) return null;

  const submitPlayer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pName.trim() || busy) return;
    setBusy(true);
    try {
      await onAddPlayer({
        name: pName.trim(),
        kind: 'player',
        subtitle: pSubtitle.trim(),
        maxHp: Math.max(1, pMaxHp),
        currentHp: Math.max(1, pMaxHp),
        ac: Math.max(0, pAc),
        initiative: pInit,
        initBonus: pInitBonus,
        passivePerception: pPassive,
        portrait: pPortrait,
      });
      setPName('');
      setPSubtitle('');
      setPPortrait('');
      onClose();
    } finally {
      setBusy(false);
    }
  };

  const submitEnemy = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!eName.trim() || busy) return;
    setBusy(true);
    try {
      const parsedMaxHp = eMaxHp.trim() === '' ? 0 : Math.max(0, Number(eMaxHp) || 0);
      await onAddEnemies({
        template: {
          name: eName.trim(),
          kind: 'enemy',
          subtitle: eSubtitle.trim(),
          maxHp: parsedMaxHp,
          ac: Math.max(0, eAc),
          initiative: eInit,
          initBonus: eInitBonus,
          hidden: eHidden,
          portrait: ePortrait,
          notes: eNotes.trim(),
        },
        count: Math.max(1, Math.min(20, eCount)),
        rollInitiative: eRollInit,
      });
      setEName('');
      setESubtitle('');
      setENotes('');
      setEPortrait('');
      setECount(1);
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setTab('player')}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-sm font-semibold transition ${
                tab === 'player'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              <UserPlus className="h-4 w-4" />
              Add Player
            </button>
            <button
              type="button"
              onClick={() => setTab('enemy')}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-sm font-semibold transition ${
                tab === 'enemy'
                  ? 'bg-rose-600 text-white'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              <Skull className="h-4 w-4" />
              Add Enemy / Group
            </button>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {tab === 'player' ? (
          <form onSubmit={submitPlayer} className="space-y-4 p-5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-slate-400">Character Name *</label>
                <input
                  required
                  autoFocus
                  value={pName}
                  onChange={(e) => setPName(e.target.value)}
                  placeholder="e.g., Thorne"
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-400">Class / Level</label>
                <input
                  value={pSubtitle}
                  onChange={(e) => setPSubtitle(e.target.value)}
                  placeholder="e.g., Paladin 5"
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div>
                <label className="block text-xs font-medium text-slate-400">Max HP</label>
                <input
                  type="number"
                  min={1}
                  value={pMaxHp}
                  onChange={(e) => setPMaxHp(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-400">AC</label>
                <input
                  type="number"
                  min={0}
                  value={pAc}
                  onChange={(e) => setPAc(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-400">Initiative</label>
                <input
                  type="number"
                  value={pInit}
                  onChange={(e) => setPInit(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-400">Pass. Perc.</label>
                <input
                  type="number"
                  value={pPassive}
                  onChange={(e) => setPPassive(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <div className="flex items-center gap-3">
                <label className="flex items-center gap-2 text-xs text-slate-400">
                  Init Bonus:
                  <input
                    type="number"
                    value={pInitBonus}
                    onChange={(e) => setPInitBonus(Number(e.target.value))}
                    className="w-16 rounded border border-slate-700 bg-slate-950 px-2 py-1 text-sm text-white"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => setCropTarget('player')}
                  className="inline-flex items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/15 px-2.5 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-500/25"
                >
                  <ImagePlus className="h-3.5 w-3.5" />
                  {pPortrait ? 'Change Photo' : 'Photo'}
                </button>
              </div>
              <button
                type="submit"
                disabled={busy}
                className="rounded-lg bg-emerald-600 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
              >
                Add Player
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={submitEnemy} className="space-y-4 p-5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-400">Enemy Name *</label>
                <input
                  required
                  autoFocus
                  value={eName}
                  onChange={(e) => setEName(e.target.value)}
                  placeholder="e.g., Goblin Archer"
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-rose-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-400">Count (1–20)</label>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={eCount}
                  onChange={(e) => setECount(Math.max(1, Math.min(20, Number(e.target.value) || 1)))}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-rose-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-slate-400">Tag / Type</label>
                <input
                  value={eSubtitle}
                  onChange={(e) => setESubtitle(e.target.value)}
                  placeholder="e.g., Humanoid / Boss"
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-rose-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-400">
                  Max HP <span className="text-slate-500">(blank = count-up DMG only)</span>
                </label>
                <input
                  type="number"
                  min={0}
                  value={eMaxHp}
                  onChange={(e) => setEMaxHp(e.target.value)}
                  placeholder="Optional (DM only)"
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-600 focus:border-rose-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-400">AC (DM only)</label>
                <input
                  type="number"
                  min={0}
                  value={eAc}
                  onChange={(e) => setEAc(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-rose-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-400">Init Bonus</label>
                <input
                  type="number"
                  value={eInitBonus}
                  onChange={(e) => setEInitBonus(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-rose-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-400">Fixed Init</label>
                <input
                  type="number"
                  disabled={eRollInit}
                  value={eInit}
                  onChange={(e) => setEInit(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white disabled:opacity-40 focus:border-rose-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 rounded-lg bg-slate-950/60 px-3 py-2.5 border border-slate-800">
              <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-200">
                <input
                  type="checkbox"
                  checked={eRollInit}
                  onChange={(e) => setERollInit(e.target.checked)}
                  className="rounded border-slate-600 bg-slate-800 text-rose-500"
                />
                <Dices className="h-3.5 w-3.5 text-amber-400" />
                Auto-roll Initiative (1d20 + bonus)
              </label>
              <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-200">
                <input
                  type="checkbox"
                  checked={eHidden}
                  onChange={(e) => setEHidden(e.target.checked)}
                  className="rounded border-slate-600 bg-slate-800 text-rose-500"
                />
                <Shield className="h-3.5 w-3.5 text-sky-400" />
                Start Hidden from Players
              </label>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-400">DM Notes (hidden from players)</label>
              <input
                value={eNotes}
                onChange={(e) => setENotes(e.target.value)}
                placeholder="Weakness, multiattack, loot..."
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-600 focus:border-rose-500 focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-between pt-1">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setCropTarget('enemy')}
                  className="inline-flex items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/15 px-2.5 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-500/25"
                >
                  <ImagePlus className="h-3.5 w-3.5" />
                  {ePortrait ? 'Change Photo' : 'Photo'}
                </button>
                <span className="text-xs text-slate-400">
                  Players see <strong className="text-rose-400">damage dealt</strong> only.
                </span>
              </div>
              <button
                type="submit"
                disabled={busy}
                className="rounded-lg bg-rose-600 px-5 py-2 text-sm font-semibold text-white hover:bg-rose-500 disabled:opacity-50"
              >
                {eCount > 1 ? `Add ${eCount} Enemies` : 'Add Enemy'}
              </button>
            </div>
          </form>
        )}
      </div>

      <ImageCropModal
        open={cropTarget !== null}
        initialPortrait={cropTarget === 'player' ? pPortrait : ePortrait}
        title="Upload & Crop Portrait"
        onClose={() => setCropTarget(null)}
        onSave={(dataUrl) => {
          if (cropTarget === 'player') setPPortrait(dataUrl);
          else if (cropTarget === 'enemy') setEPortrait(dataUrl);
        }}
      />
    </div>
  );
}
