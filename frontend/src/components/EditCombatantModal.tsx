import { useEffect, useState } from 'react';
import { ImagePlus, X } from 'lucide-react';
import { ImageCropModal } from './ImageCropModal';
import type { Combatant } from '../types/combat';

interface EditCombatantModalProps {
  combatant: Combatant | null;
  onClose: () => void;
  onSave: (id: string, patch: Record<string, unknown>) => Promise<void>;
}

export function EditCombatantModal({
  combatant,
  onClose,
  onSave,
}: EditCombatantModalProps) {
  const [name, setName] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [maxHp, setMaxHp] = useState(0);
  const [currentHp, setCurrentHp] = useState(0);
  const [tempHp, setTempHp] = useState(0);
  const [damageDealt, setDamageDealt] = useState(0);
  const [ac, setAc] = useState(10);
  const [initiative, setInitiative] = useState(10);
  const [initBonus, setInitBonus] = useState(0);
  const [passivePerception, setPassivePerception] = useState(10);
  const [portrait, setPortrait] = useState('');
  const [cropOpen, setCropOpen] = useState(false);
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (!combatant) return;
    setName(combatant.name);
    setSubtitle(combatant.subtitle);
    setMaxHp(combatant.maxHp);
    setCurrentHp(combatant.currentHp);
    setTempHp(combatant.tempHp);
    setDamageDealt(combatant.damageDealt);
    setAc(combatant.ac);
    setInitiative(combatant.initiative);
    setInitBonus(combatant.initBonus);
    setPassivePerception(combatant.passivePerception);
    setPortrait(combatant.portrait ?? '');
    setNotes(combatant.notes);
  }, [combatant]);

  if (!combatant) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const patch: Record<string, unknown> = {
      name,
      subtitle,
      maxHp,
      tempHp,
      ac,
      initiative,
      initBonus,
      passivePerception,
      portrait,
      notes,
    };
    if (combatant.kind === 'player' || maxHp > 0) {
      patch.currentHp = currentHp;
    } else {
      patch.damageDealt = damageDealt;
    }
    await onSave(combatant.id, patch);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="dnd-panel w-full max-w-lg rounded-2xl">
        <div className="flex items-center justify-between border-b border-amber-500/25 px-5 py-4">
          <h3 className="font-dnd text-lg font-bold text-[#f7eedb]">Edit {combatant.name}</h3>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          <div className="flex items-center gap-3 rounded-xl border border-amber-500/20 bg-black/35 p-2.5">
            {portrait ? (
              <img
                src={portrait}
                alt={name || 'Portrait'}
                className="h-14 w-14 shrink-0 rounded-xl border border-amber-500/45 object-cover object-top"
              />
            ) : (
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-dashed border-amber-500/35 bg-[#120d0a] text-stone-500">
                <ImagePlus className="h-5 w-5" />
              </div>
            )}
            <div className="flex-1">
              <div className="text-xs font-semibold text-stone-200">Portrait Photo</div>
              <button
                type="button"
                onClick={() => setCropOpen(true)}
                className="mt-1 inline-flex items-center gap-1 rounded border border-amber-500/40 bg-amber-500/15 px-2.5 py-1 text-[11px] font-bold text-amber-200 hover:bg-amber-500/25"
              >
                <ImagePlus className="h-3 w-3" />
                {portrait ? 'Change / Crop Photo' : 'Upload & Crop Photo'}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-400">Name</label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-amber-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-400">Class / Tag</label>
              <input
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-amber-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div>
              <label className="block text-xs font-medium text-slate-400">Max HP</label>
              <input
                type="number"
                min={0}
                value={maxHp}
                onChange={(e) => setMaxHp(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-amber-500 focus:outline-none"
              />
            </div>
            {combatant.kind === 'player' || maxHp > 0 ? (
              <div>
                <label className="block text-xs font-medium text-slate-400">Current HP</label>
                <input
                  type="number"
                  min={0}
                  value={currentHp}
                  onChange={(e) => setCurrentHp(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-amber-500 focus:outline-none"
                />
              </div>
            ) : (
              <div>
                <label className="block text-xs font-medium text-slate-400">Damage Dealt</label>
                <input
                  type="number"
                  min={0}
                  value={damageDealt}
                  onChange={(e) => setDamageDealt(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-amber-500 focus:outline-none"
                />
              </div>
            )}
            <div>
              <label className="block text-xs font-medium text-slate-400">Temp HP</label>
              <input
                type="number"
                min={0}
                value={tempHp}
                onChange={(e) => setTempHp(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-amber-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-400">AC</label>
              <input
                type="number"
                min={0}
                value={ac}
                onChange={(e) => setAc(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-amber-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-400">Initiative</label>
              <input
                type="number"
                value={initiative}
                onChange={(e) => setInitiative(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-amber-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-400">Init Bonus</label>
              <input
                type="number"
                value={initBonus}
                onChange={(e) => setInitBonus(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-amber-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-400">Pass. Perc.</label>
              <input
                type="number"
                value={passivePerception}
                onChange={(e) => setPassivePerception(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-amber-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-400">DM Notes</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-amber-500 focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg bg-slate-800 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="dnd-btn-gold rounded-lg px-5 py-2 text-sm font-bold"
            >
              Save Changes
            </button>
          </div>
        </form>
      </div>
      <ImageCropModal
        open={cropOpen}
        initialPortrait={portrait}
        title={`Portrait — ${name || combatant.name}`}
        onClose={() => setCropOpen(false)}
        onSave={(dataUrl) => setPortrait(dataUrl)}
      />
    </div>
  );
}
