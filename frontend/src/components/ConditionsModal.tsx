import { useState } from 'react';
import { Clock, Plus, X } from 'lucide-react';
import { DND_CONDITIONS } from '../constants/conditions';
import type { Combatant } from '../types/combat';

interface ConditionsModalProps {
  combatant: Combatant | null;
  onClose: () => void;
  onToggleCondition: (id: string, name: string, rounds: number) => Promise<void>;
}

export function ConditionsModal({
  combatant,
  onClose,
  onToggleCondition,
}: ConditionsModalProps) {
  const [rounds, setRounds] = useState<number>(1);
  const [customName, setCustomName] = useState('');

  if (!combatant) return null;

  const activeMap = new Map(
    combatant.conditions.map((c) => [c.name.toLowerCase(), c]),
  );

  const handleCustomAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = customName.trim();
    if (!trimmed) return;
    await onToggleCondition(combatant.id, trimmed, rounds);
    setCustomName('');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="dnd-panel w-full max-w-2xl rounded-2xl">
        <div className="flex items-center justify-between border-b border-amber-500/25 px-5 py-4">
          <div>
            <h3 className="font-dnd text-lg font-bold text-[#f7eedb]">
              Conditions — {combatant.name}
            </h3>
            <p className="text-xs text-stone-400">
              Timed effects automatically tick down and disappear after the chosen number of rounds.
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/20 bg-black/40 px-3.5 py-2.5">
            <label className="flex items-center gap-2 text-xs font-medium text-stone-300">
              <Clock className="h-3.5 w-3.5 text-amber-400" />
              Auto-expire after (rounds, 0 = ∞):
              <input
                type="number"
                min={0}
                max={99}
                value={rounds}
                onChange={(e) => setRounds(Math.max(0, Number(e.target.value) || 0))}
                className="w-16 rounded border border-amber-500/35 bg-[#120d0a] px-2 py-1 text-center font-mono text-sm text-white focus:border-amber-400 focus:outline-none"
              />
            </label>
            <div className="flex gap-1.5">
              {[0, 1, 2, 3, 5, 10].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setRounds(preset)}
                  className={`rounded px-2.5 py-1 text-xs font-bold transition ${
                    rounds === preset
                      ? 'dnd-btn-gold'
                      : 'border border-stone-700 bg-stone-900 text-stone-300 hover:bg-stone-800'
                  }`}
                >
                  {preset === 0 ? '∞' : `${preset}r`}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {DND_CONDITIONS.map((cond) => {
              const active = activeMap.get(cond.name.toLowerCase());
              return (
                <button
                  key={cond.name}
                  type="button"
                  title={cond.summary}
                  onClick={() => void onToggleCondition(combatant.id, cond.name, rounds)}
                  className={`flex items-center justify-between rounded-lg border px-3 py-2 text-left text-sm transition ${
                    active
                      ? `${cond.color} ring-2 ring-amber-400/75`
                      : 'border-stone-800 bg-[#150f0c] text-stone-300 hover:border-amber-500/40 hover:bg-stone-900'
                  }`}
                >
                  <span className="font-medium">{cond.name}</span>
                  {active && (
                    <span className="rounded bg-black/50 px-1.5 py-0.5 font-mono text-[11px] font-bold">
                      {active.rounds > 0 ? `${active.rounds}r` : '∞'}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <form onSubmit={handleCustomAdd} className="mt-4 flex gap-2">
            <input
              type="text"
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
              placeholder="Custom effect (e.g., Hex, Bless, Rage, Bane)..."
              className="flex-1 rounded-lg border border-amber-500/30 bg-[#120d0a] px-3 py-2 text-sm text-white placeholder-stone-500 focus:border-amber-400 focus:outline-none"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/15 px-3.5 py-2 text-sm font-semibold text-amber-200 hover:bg-amber-500/25"
            >
              <Plus className="h-4 w-4" />
              Add Custom
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
