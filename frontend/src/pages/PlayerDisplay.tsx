import { useEffect, useRef, useState } from 'react';
import { Flame, Shield, Skull, Wifi, WifiOff } from 'lucide-react';
import { D20Icon, OrnateDivider } from '../components/DndIcons';
import { getConditionDef } from '../constants/conditions';
import { useCombatSocket } from '../hooks/useCombatSocket';
import type { PublicCombatant, PublicState } from '../types/combat';

type FlashKind = 'hit' | 'heal';

export function PlayerDisplay() {
  const { state, status } = useCombatSocket<PublicState>('player');
  const prevMetricsRef = useRef<Map<string, { hp?: number; dmg?: number }>>(new Map());
  const [flashes, setFlashes] = useState<Record<string, FlashKind>>({});

  useEffect(() => {
    if (!state) return;
    const nextFlashes: Record<string, FlashKind> = {};
    const nextMap = new Map<string, { hp?: number; dmg?: number }>();

    for (const c of state.combatants) {
      const prev = prevMetricsRef.current.get(c.id);
      if (prev) {
        if (c.kind === 'player' && prev.hp !== undefined && c.currentHp !== undefined) {
          if (c.currentHp < prev.hp) nextFlashes[c.id] = 'hit';
          else if (c.currentHp > prev.hp) nextFlashes[c.id] = 'heal';
        } else if (c.kind === 'enemy' && prev.dmg !== undefined && c.damageDealt !== undefined) {
          if (c.damageDealt > prev.dmg) nextFlashes[c.id] = 'hit';
          else if (c.damageDealt < prev.dmg) nextFlashes[c.id] = 'heal';
        }
      }
      nextMap.set(c.id, { hp: c.currentHp, dmg: c.damageDealt });
    }

    prevMetricsRef.current = nextMap;

    if (Object.keys(nextFlashes).length > 0) {
      setFlashes((curr) => ({ ...curr, ...nextFlashes }));
      const timer = window.setTimeout(() => {
        setFlashes((curr) => {
          const copy = { ...curr };
          for (const id of Object.keys(nextFlashes)) {
            delete copy[id];
          }
          return copy;
        });
      }, 800);
      return () => window.clearTimeout(timer);
    }
  }, [state]);

  const activeCombatant = state?.combatants.find(
    (c) => c.id === state.activeCombatantId,
  );
  const nextCombatant = state?.combatants.find(
    (c) => c.id === state.nextCombatantId,
  );

  return (
    <div className="dnd-bg min-h-screen text-stone-100">
      <header className="sticky top-0 z-20 border-b border-amber-500/30 bg-[#140f0c]/95 shadow-lg shadow-black/50 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-amber-400/50 bg-gradient-to-b from-amber-500/20 to-red-950/40 text-amber-300 shadow-inner">
              <D20Icon className="h-6 w-6" />
            </div>
            <div>
              <h1 className="font-dnd text-xl font-bold tracking-wide text-[#f5ebd6] sm:text-2xl">
                {state?.encounterName || 'D&D 5e Tabletop'}
              </h1>
              <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-stone-400">
                {state?.combatActive ? (
                  <>
                    <span className="rounded border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 font-dnd text-[11px] font-bold uppercase tracking-wider text-amber-300">
                      Round {state.round}
                    </span>
                    {activeCombatant && (
                      <span className="text-stone-300">
                        Active:{' '}
                        <strong className="font-dnd text-amber-200">{activeCombatant.name}</strong>
                      </span>
                    )}
                    {nextCombatant && (
                      <span className="text-stone-400">
                        ◆ On Deck:{' '}
                        <span className="text-amber-300/80">{nextCombatant.name}</span>
                      </span>
                    )}
                  </>
                ) : (
                  <span className="italic text-stone-400">
                    Awaiting the Dungeon Master&apos;s call to roll initiative...
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {status === 'connected' ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-950/60 px-3 py-1 text-xs font-semibold text-emerald-300">
                <Wifi className="h-3.5 w-3.5" />
                Live Table
              </span>
            ) : (
              <span className="inline-flex animate-pulse items-center gap-1.5 rounded-full border border-amber-500/40 bg-amber-950/60 px-3 py-1 text-xs font-semibold text-amber-300">
                <WifiOff className="h-3.5 w-3.5" />
                Reconnecting...
              </span>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-5 px-4 py-6 sm:px-6">
        {!state || state.combatants.length === 0 ? (
          <div className="dnd-panel flex flex-col items-center justify-center rounded-2xl px-6 py-20 text-center">
            <D20Icon className="h-14 w-14 text-amber-500/50" />
            <h2 className="font-dnd mt-4 text-2xl font-bold text-[#f5ebd6]">
              The Tavern Table Awaits
            </h2>
            <p className="mt-2 max-w-md text-sm text-stone-400">
              Connected to the Dungeon Master&apos;s chronicle. Heroes and foes will appear here as
              soon as the encounter begins.
            </p>
          </div>
        ) : (
          <>
            <OrnateDivider label="Initiative Order" />
            <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
              {state.combatants.map((c) => (
                <PlayerCombatantCard
                  key={c.id}
                  combatant={c}
                  isActive={state.combatActive && c.id === state.activeCombatantId}
                  isNext={state.combatActive && c.id === state.nextCombatantId}
                  flash={flashes[c.id]}
                />
              ))}
            </div>
          </>
        )}
      </main>
    </div>
  );
}

function PlayerCombatantCard({
  combatant,
  isActive,
  isNext,
  flash,
}: {
  combatant: PublicCombatant;
  isActive: boolean;
  isNext: boolean;
  flash?: FlashKind;
}) {
  const isPlayer = combatant.kind === 'player';
  const curHp = combatant.currentHp ?? 0;
  const maxHp = combatant.maxHp ?? 0;
  const tempHp = combatant.tempHp ?? 0;
  const hpPct = maxHp > 0 ? Math.max(0, Math.min(100, (curHp / maxHp) * 100)) : 0;

  const barColor =
    hpPct > 50
      ? 'bg-gradient-to-r from-emerald-700 to-emerald-500'
      : hpPct > 25
        ? 'bg-gradient-to-r from-amber-700 to-amber-500'
        : 'bg-gradient-to-r from-red-800 to-red-500';

  const flashClass =
    flash === 'hit'
      ? 'animate-hit-flash'
      : flash === 'heal'
        ? 'animate-heal-flash'
        : '';

  const cardSurface = isActive
    ? 'dnd-card-active'
    : combatant.isDefeated
      ? 'dnd-card opacity-50'
      : isPlayer
        ? 'dnd-card'
        : 'dnd-card-enemy';

  return (
    <div
      className={`relative overflow-hidden rounded-2xl p-4 transition-all duration-300 ${cardSurface} ${flashClass} ${
        !isActive && isNext ? 'ring-1 ring-amber-400/45' : ''
      }`}
    >
      {isActive && (
        <div className="pointer-events-none absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-transparent via-amber-400 to-transparent" />
      )}

      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <div
            className={`flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl border font-bold ${
              isActive
                ? 'border-amber-200 bg-gradient-to-b from-amber-400 to-amber-600 text-stone-950 shadow-md shadow-amber-500/30'
                : isPlayer
                  ? 'border-amber-500/35 bg-[#140f0c] text-amber-200'
                  : 'border-red-500/40 bg-[#1a0d0d] text-red-200'
            }`}
          >
            <span className="text-[9px] uppercase tracking-wider opacity-75">Init</span>
            <span className="font-mono text-lg leading-none tabular-nums">
              {combatant.initiative}
            </span>
          </div>

          {combatant.portrait && (
            <img
              src={combatant.portrait}
              alt={combatant.name}
              className={`h-14 w-14 shrink-0 rounded-xl border object-cover object-top shadow-md ${
                isActive
                  ? 'border-amber-300'
                  : isPlayer
                    ? 'border-amber-500/40'
                    : 'border-red-500/45'
              }`}
            />
          )}

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-dnd truncate text-xl font-bold tracking-wide text-[#f7eedb]">
                {combatant.name}
              </h3>
              {isActive && (
                <span className="dnd-btn-gold rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-widest">
                  Active Turn
                </span>
              )}
              {!isActive && isNext && (
                <span className="rounded-full border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-300">
                  On Deck
                </span>
              )}
            </div>
            {combatant.subtitle && (
              <p className="text-xs font-medium text-stone-400">{combatant.subtitle}</p>
            )}
          </div>
        </div>

        {isPlayer ? (
          <div className="flex shrink-0 flex-col items-end gap-1">
            <div className="flex items-baseline gap-1.5">
              <span className="font-mono text-xl font-extrabold tabular-nums text-[#f7eedb] sm:text-2xl">
                {curHp}
                <span className="text-sm font-semibold text-stone-400">/{maxHp}</span>
              </span>
              {tempHp > 0 && (
                <span className="rounded-md border border-cyan-500/45 bg-cyan-950/70 px-1.5 py-0.5 font-mono text-xs font-bold text-cyan-300">
                  +{tempHp}
                </span>
              )}
            </div>
            {combatant.ac !== undefined && (
              <span className="inline-flex items-center gap-1 rounded border border-amber-500/25 bg-black/30 px-2 py-0.5 text-xs font-semibold text-amber-200/90">
                <Shield className="h-3.5 w-3.5 text-amber-400" />
                AC {combatant.ac}
              </span>
            )}
          </div>
        ) : (
          <div className="flex shrink-0 flex-col items-end gap-1">
            {combatant.isDefeated ? (
              <span className="inline-flex items-center gap-1.5 rounded-xl border border-red-500/50 bg-red-950/70 px-3 py-1.5 font-dnd text-sm font-bold uppercase tracking-wider text-red-200">
                <Skull className="h-4 w-4" />
                Slain
              </span>
            ) : (
              <div className="rounded-xl border border-red-500/45 bg-gradient-to-b from-red-950/80 to-black/60 px-3 py-1.5 text-right shadow-inner">
                <div className="font-mono text-xl font-extrabold tabular-nums text-red-200 sm:text-2xl">
                  {combatant.damageDealt ?? 0}{' '}
                  <span className="font-dnd text-xs font-bold uppercase tracking-wider text-red-400">
                    DMG
                  </span>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {isPlayer && (
        <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full border border-amber-500/25 bg-black/60 p-[1px]">
          <div
            className={`h-full rounded-full transition-all duration-500 ${barColor}`}
            style={{ width: `${hpPct}%` }}
          />
        </div>
      )}

      {isPlayer && curHp === 0 && combatant.deathSaves && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-500/40 bg-red-950/40 px-3 py-1.5 text-xs">
          <span className="font-dnd font-bold uppercase tracking-wider text-red-200">
            Death Saves
          </span>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-1">
              <span className="mr-1 text-emerald-300">Save</span>
              {[1, 2, 3].map((n) => (
                <span
                  key={n}
                  className={`h-3.5 w-3.5 rounded-full border ${
                    combatant.deathSaves!.successes >= n
                      ? 'border-emerald-400 bg-emerald-500'
                      : 'border-stone-600 bg-stone-950'
                  }`}
                />
              ))}
            </div>
            <div className="flex items-center gap-1">
              <span className="mr-1 text-red-300">Fail</span>
              {[1, 2, 3].map((n) => (
                <span
                  key={n}
                  className={`h-3.5 w-3.5 rounded-full border ${
                    combatant.deathSaves!.failures >= n
                      ? 'border-red-400 bg-red-500'
                      : 'border-stone-600 bg-stone-950'
                  }`}
                />
              ))}
            </div>
          </div>
        </div>
      )}

      {(combatant.concentration || combatant.conditions.length > 0) && (
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          {combatant.concentration && (
            <span className="inline-flex items-center gap-1 rounded-full border border-purple-400/50 bg-purple-950/60 px-2.5 py-0.5 text-xs font-semibold text-purple-200">
              <Flame className="h-3.5 w-3.5 text-purple-300" />
              Concentrating
              {combatant.concentrationSpell ? `: ${combatant.concentrationSpell}` : ''}
            </span>
          )}
          {combatant.conditions.map((cond) => {
            const def = getConditionDef(cond.name);
            return (
              <span
                key={cond.name}
                title={def?.summary}
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                  def?.color ?? 'border-amber-500/35 bg-stone-900 text-stone-200'
                }`}
              >
                {cond.name}
                {cond.rounds > 0 && <span className="opacity-80">({cond.rounds}r)</span>}
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
}
