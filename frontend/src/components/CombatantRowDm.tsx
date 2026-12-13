import { useState } from 'react';
import {
  Eye,
  EyeOff,
  Flame,
  Pencil,
  Shield,
  Skull,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { getConditionDef } from '../constants/conditions';
import type { Combatant } from '../types/combat';

interface CombatantRowDmProps {
  combatant: Combatant;
  isActive: boolean;
  onDamage: (id: string, amount: number) => Promise<void>;
  onHeal: (id: string, amount: number) => Promise<void>;
  onSetTempHp: (id: string, amount: number) => Promise<void>;
  onPatch: (id: string, patch: Record<string, unknown>) => Promise<void>;
  onOpenConditions: (combatant: Combatant) => void;
  onRemoveCondition: (id: string, name: string) => Promise<void>;
  onOpenEdit: (combatant: Combatant) => void;
  onDelete: (id: string) => Promise<void>;
}

export function CombatantRowDm({
  combatant,
  isActive,
  onDamage,
  onHeal,
  onSetTempHp,
  onPatch,
  onOpenConditions,
  onRemoveCondition,
  onOpenEdit,
  onDelete,
}: CombatantRowDmProps) {
  const [amountStr, setAmountStr] = useState('');
  const [initEdit, setInitEdit] = useState<string | null>(null);
  const [spellInput, setSpellInput] = useState(combatant.concentrationSpell);

  const parsedAmount = Math.max(0, parseInt(amountStr, 10) || 0);

  const applyDmg = async (val: number) => {
    if (val <= 0) return;
    await onDamage(combatant.id, val);
    setAmountStr('');
  };

  const applyHeal = async (val: number) => {
    if (val <= 0) return;
    await onHeal(combatant.id, val);
    setAmountStr('');
  };

  const applyTemp = async (val: number) => {
    if (val <= 0) return;
    await onSetTempHp(combatant.id, val);
    setAmountStr('');
  };

  const handleAmountSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (parsedAmount > 0) {
      void applyDmg(parsedAmount);
    }
  };

  const commitInitiative = () => {
    if (initEdit === null) return;
    const val = parseInt(initEdit, 10);
    setInitEdit(null);
    if (!Number.isNaN(val) && val !== combatant.initiative) {
      void onPatch(combatant.id, { initiative: val });
    }
  };

  const isPlayer = combatant.kind === 'player';
  const hpPercent =
    combatant.maxHp > 0
      ? Math.max(0, Math.min(100, (combatant.currentHp / combatant.maxHp) * 100))
      : 100;

  const surfaceClass = isActive
    ? 'dnd-card-active'
    : combatant.isDefeated
      ? 'dnd-card opacity-55'
      : isPlayer
        ? 'dnd-card'
        : 'dnd-card-enemy';

  return (
    <div className={`rounded-xl p-3.5 transition ${surfaceClass}`}>
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex flex-col items-center">
            {initEdit !== null ? (
              <input
                type="number"
                autoFocus
                value={initEdit}
                onChange={(e) => setInitEdit(e.target.value)}
                onBlur={commitInitiative}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') commitInitiative();
                  if (e.key === 'Escape') setInitEdit(null);
                }}
                className="h-11 w-12 rounded-lg border border-amber-400 bg-[#120d0a] text-center font-mono text-base font-bold text-amber-200 focus:outline-none"
              />
            ) : (
              <button
                type="button"
                onClick={() => setInitEdit(String(combatant.initiative))}
                title="Click to edit initiative"
                className={`flex h-11 w-12 flex-col items-center justify-center rounded-lg border text-sm font-bold transition ${
                  isActive
                    ? 'border-amber-200 bg-gradient-to-b from-amber-400 to-amber-600 text-stone-950'
                    : isPlayer
                      ? 'border-amber-500/35 bg-[#120d0a] text-amber-200 hover:border-amber-400'
                      : 'border-red-500/40 bg-[#180c0c] text-red-200 hover:border-red-400'
                }`}
              >
                <span className="text-[9px] uppercase leading-none opacity-70">Init</span>
                <span className="font-mono text-base leading-tight tabular-nums">
                  {combatant.initiative}
                </span>
              </button>
            )}
          </div>

          {combatant.portrait && (
            <img
              src={combatant.portrait}
              alt={combatant.name}
              className={`h-11 w-11 shrink-0 rounded-lg border object-cover object-top ${
                isActive
                  ? 'border-amber-300'
                  : isPlayer
                    ? 'border-amber-500/35'
                    : 'border-red-500/40'
              }`}
            />
          )}

          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`rounded border px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                  isPlayer
                    ? 'border-emerald-500/40 bg-emerald-950/60 text-emerald-300'
                    : 'border-red-500/45 bg-red-950/70 text-red-300'
                }`}
              >
                {isPlayer ? 'Hero' : 'Foe'}
              </span>
              <h3 className="font-dnd truncate text-lg font-bold text-[#f7eedb]">
                {combatant.name}
              </h3>
              {combatant.subtitle && (
                <span className="text-xs text-stone-400">{combatant.subtitle}</span>
              )}
              {isActive && (
                <span className="dnd-btn-gold rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider">
                  Active Turn
                </span>
              )}
              {combatant.hidden && (
                <span className="rounded-full border border-purple-500/40 bg-purple-950/60 px-2 py-0.5 text-[11px] font-semibold text-purple-200">
                  Hidden
                </span>
              )}
              {combatant.isDefeated && (
                <span className="rounded-full border border-red-500/50 bg-red-950/70 px-2 py-0.5 text-[11px] font-bold uppercase text-red-200">
                  Slain
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs">
              <span className="inline-flex items-center gap-1 rounded border border-amber-500/25 bg-black/35 px-2 py-0.5 font-semibold text-amber-200">
                <Shield className="h-3.5 w-3.5 text-amber-400" />
                AC {combatant.ac}
              </span>

              {isPlayer ? (
                <div className="flex items-center gap-2">
                  <span className="font-mono text-sm font-bold tabular-nums text-[#f7eedb]">
                    {combatant.currentHp} / {combatant.maxHp} HP
                  </span>
                  {combatant.tempHp > 0 && (
                    <span className="rounded border border-cyan-500/40 bg-cyan-950/60 px-1.5 py-0.5 font-semibold text-cyan-300">
                      +{combatant.tempHp} Temp
                    </span>
                  )}
                  <div className="hidden h-2 w-24 overflow-hidden rounded-full border border-amber-500/20 bg-black/60 sm:block">
                    <div
                      className={`h-full transition-all duration-300 ${
                        hpPercent > 50
                          ? 'bg-emerald-500'
                          : hpPercent > 25
                            ? 'bg-amber-500'
                            : 'bg-red-500'
                      }`}
                      style={{ width: `${hpPercent}%` }}
                    />
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <span className="rounded border border-red-500/40 bg-red-950/70 px-2 py-0.5 font-mono text-sm font-bold tabular-nums text-red-200">
                    {combatant.damageDealt} DMG dealt
                  </span>
                  {combatant.maxHp > 0 && (
                    <span className="font-mono text-xs text-stone-400">
                      (Secret HP: {combatant.currentHp}/{combatant.maxHp})
                    </span>
                  )}
                </div>
              )}

              {combatant.passivePerception > 0 && (
                <span className="text-stone-400">PP {combatant.passivePerception}</span>
              )}
              {combatant.speed && (
                <span className="text-stone-500">{combatant.speed}</span>
              )}
            </div>

            {isPlayer && combatant.currentHp === 0 && (
              <div className="flex flex-wrap items-center gap-4 rounded-lg border border-red-500/35 bg-red-950/35 px-2.5 py-1.5 text-xs">
                <span className="font-dnd font-bold text-red-200">Death Saves:</span>
                <div className="flex items-center gap-1.5">
                  <span className="text-emerald-300">Successes</span>
                  {[1, 2, 3].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() =>
                        void onPatch(combatant.id, {
                          deathSaves: {
                            ...combatant.deathSaves,
                            successes:
                              combatant.deathSaves.successes === n ? n - 1 : n,
                          },
                        })
                      }
                      className={`h-4 w-4 rounded-full border transition ${
                        combatant.deathSaves.successes >= n
                          ? 'border-emerald-400 bg-emerald-500'
                          : 'border-stone-600 bg-stone-950'
                      }`}
                    />
                  ))}
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-red-300">Failures</span>
                  {[1, 2, 3].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() =>
                        void onPatch(combatant.id, {
                          deathSaves: {
                            ...combatant.deathSaves,
                            failures:
                              combatant.deathSaves.failures === n ? n - 1 : n,
                          },
                        })
                      }
                      className={`h-4 w-4 rounded-full border transition ${
                        combatant.deathSaves.failures >= n
                          ? 'border-red-400 bg-red-500'
                          : 'border-stone-600 bg-stone-950'
                      }`}
                    />
                  ))}
                </div>
              </div>
            )}

            {(combatant.conditions.length > 0 || combatant.concentration || combatant.notes) && (
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                {combatant.concentration && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-purple-400/50 bg-purple-950/60 px-2 py-0.5 text-[11px] font-semibold text-purple-200">
                    <Flame className="h-3 w-3" />
                    Conc{combatant.concentrationSpell ? `: ${combatant.concentrationSpell}` : ''}
                  </span>
                )}
                {combatant.conditions.map((cond) => {
                  const def = getConditionDef(cond.name);
                  return (
                    <button
                      key={cond.name}
                      type="button"
                      title={`${def?.summary ?? cond.name} (Click to remove)`}
                      onClick={() => void onRemoveCondition(combatant.id, cond.name)}
                      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold transition hover:opacity-80 ${
                        def?.color ?? 'border-amber-500/35 bg-stone-900 text-stone-200'
                      }`}
                    >
                      {cond.name}
                      {cond.rounds > 0 && <span className="opacity-80">({cond.rounds}r)</span>}
                      <span className="ml-0.5 opacity-60">×</span>
                    </button>
                  );
                })}
                {combatant.notes && (
                  <span className="text-[11px] italic text-stone-400">
                    ◆ {combatant.notes}
                  </span>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-col items-stretch gap-2 sm:items-end">
          <form onSubmit={handleAmountSubmit} className="flex flex-wrap items-center gap-1.5">
            <input
              type="number"
              min={0}
              value={amountStr}
              onChange={(e) => setAmountStr(e.target.value)}
              placeholder="Amt"
              className="w-16 rounded-lg border border-amber-500/35 bg-[#120d0a] px-2 py-1.5 text-center font-mono text-sm font-semibold text-[#f7eedb] placeholder-stone-500 focus:border-amber-400 focus:outline-none"
            />
            <button
              type="submit"
              disabled={parsedAmount <= 0}
              className="dnd-btn-crimson rounded-lg px-2.5 py-1.5 text-xs font-bold disabled:opacity-40"
              title="Apply damage (Enter)"
            >
              DMG
            </button>
            <button
              type="button"
              disabled={parsedAmount <= 0}
              onClick={() => void applyDmg(Math.floor(parsedAmount / 2))}
              className="rounded-lg border border-red-500/40 bg-red-950/70 px-2 py-1.5 text-xs font-semibold text-red-200 hover:bg-red-900/70 disabled:opacity-40"
              title="Apply half damage"
            >
              ½
            </button>
            <button
              type="button"
              disabled={parsedAmount <= 0}
              onClick={() => void applyHeal(parsedAmount)}
              className="rounded-lg border border-emerald-500/40 bg-emerald-800 px-2.5 py-1.5 text-xs font-bold text-emerald-50 hover:bg-emerald-700 disabled:opacity-40"
              title={isPlayer ? 'Heal HP' : 'Reduce damage / heal'}
            >
              HEAL
            </button>
            {isPlayer && (
              <button
                type="button"
                disabled={parsedAmount <= 0}
                onClick={() => void applyTemp(parsedAmount)}
                className="rounded-lg border border-cyan-500/40 bg-cyan-900/80 px-2 py-1.5 text-xs font-bold text-cyan-100 hover:bg-cyan-800 disabled:opacity-40"
                title="Grant Temp HP (keeps higher)"
              >
                +Tmp
              </button>
            )}
            <div className="flex items-center gap-1 pl-1">
              <button
                type="button"
                onClick={() => void applyDmg(5)}
                className="rounded border border-stone-700 bg-stone-900 px-1.5 py-1 text-xs font-semibold text-red-300 hover:bg-stone-800"
              >
                -5
              </button>
              <button
                type="button"
                onClick={() => void applyDmg(1)}
                className="rounded border border-stone-700 bg-stone-900 px-1.5 py-1 text-xs font-semibold text-red-300 hover:bg-stone-800"
              >
                -1
              </button>
              <button
                type="button"
                onClick={() => void applyHeal(5)}
                className="rounded border border-stone-700 bg-stone-900 px-1.5 py-1 text-xs font-semibold text-emerald-300 hover:bg-stone-800"
              >
                +5
              </button>
            </div>
          </form>

          <div className="flex flex-wrap items-center gap-1.5">
            {combatant.concentration ? (
              <div className="flex items-center overflow-hidden rounded-lg border border-purple-500/50 bg-purple-950/50">
                <button
                  type="button"
                  onClick={() =>
                    void onPatch(combatant.id, {
                      concentration: false,
                      concentrationSpell: '',
                    })
                  }
                  className="px-2 py-1 text-xs font-semibold text-purple-200 hover:bg-purple-900/60"
                  title="Drop Concentration"
                >
                  <Flame className="inline h-3.5 w-3.5" />
                </button>
                <input
                  type="text"
                  value={spellInput}
                  onChange={(e) => setSpellInput(e.target.value)}
                  onBlur={() => {
                    if (spellInput !== combatant.concentrationSpell) {
                      void onPatch(combatant.id, { concentrationSpell: spellInput });
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      void onPatch(combatant.id, { concentrationSpell: spellInput });
                    }
                  }}
                  placeholder="Spell..."
                  className="w-24 bg-transparent px-1.5 py-1 text-xs text-purple-100 placeholder-purple-300/50 focus:outline-none"
                />
              </div>
            ) : (
              <button
                type="button"
                onClick={() => void onPatch(combatant.id, { concentration: true })}
                className="inline-flex items-center gap-1 rounded-lg border border-stone-700/80 bg-stone-900/90 px-2 py-1 text-xs font-medium text-stone-300 hover:border-purple-500/50 hover:text-purple-200"
                title="Start Concentration"
              >
                <Flame className="h-3.5 w-3.5 text-purple-400" />
                Conc
              </button>
            )}

            <button
              type="button"
              onClick={() => onOpenConditions(combatant)}
              className="inline-flex items-center gap-1 rounded-lg border border-stone-700/80 bg-stone-900/90 px-2 py-1 text-xs font-medium text-stone-300 hover:border-amber-500/50 hover:text-amber-200"
            >
              <Sparkles className="h-3.5 w-3.5 text-amber-400" />
              Cond
            </button>

            {!isPlayer && (
              <>
                <button
                  type="button"
                  onClick={() => void onPatch(combatant.id, { hidden: !combatant.hidden })}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-medium ${
                    combatant.hidden
                      ? 'border-purple-500/50 bg-purple-950/60 text-purple-200'
                      : 'border-stone-700/80 bg-stone-900/90 text-stone-300 hover:bg-stone-800'
                  }`}
                  title="Toggle Hidden from Player Display"
                >
                  {combatant.hidden ? (
                    <EyeOff className="h-3.5 w-3.5" />
                  ) : (
                    <Eye className="h-3.5 w-3.5" />
                  )}
                  {combatant.hidden ? 'Hidden' : 'Visible'}
                </button>

                <button
                  type="button"
                  onClick={() =>
                    void onPatch(combatant.id, { isDefeated: !combatant.isDefeated })
                  }
                  className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-medium ${
                    combatant.isDefeated
                      ? 'border-red-500/50 bg-red-950/70 text-red-200'
                      : 'border-stone-700/80 bg-stone-900/90 text-stone-300 hover:bg-stone-800'
                  }`}
                  title="Toggle Slain / Defeated"
                >
                  <Skull className="h-3.5 w-3.5" />
                  {combatant.isDefeated ? 'Slain' : 'Alive'}
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => onOpenEdit(combatant)}
              className="rounded-lg border border-stone-700/80 bg-stone-900/90 p-1.5 text-stone-300 hover:border-amber-500/50 hover:text-amber-200"
              title="Edit stats"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={() => void onDelete(combatant.id)}
              className="rounded-lg border border-stone-700/80 bg-stone-900/90 p-1.5 text-stone-400 hover:border-red-500/50 hover:bg-red-950/60 hover:text-red-300"
              title="Remove from encounter"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
