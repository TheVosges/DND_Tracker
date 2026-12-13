import { useState } from 'react';
import {
  Dices,
  HeartPulse,
  ImagePlus,
  Pencil,
  Plus,
  RefreshCw,
  Shield,
  Swords,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { ImageCropModal } from './ImageCropModal';
import type { AbilityScores, Combatant } from '../types/combat';

interface PartyRosterTabProps {
  roster: Combatant[];
  onLoadPartyToCombat: (initiatives: Record<string, number>) => Promise<void>;
  onAddHeroToCombat: (rosterId: string, initiative?: number) => Promise<void>;
  onSyncFromCombat: () => Promise<void>;
  onLongRest: () => Promise<void>;
  onAddHero: (hero: Partial<Combatant>) => Promise<void>;
  onUpdateHero: (id: string, patch: Record<string, unknown>) => Promise<void>;
  onDeleteHero: (id: string) => Promise<void>;
}

const DEFAULT_SCORES: AbilityScores = { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 };

function formatMod(score: number): string {
  const mod = Math.floor((score - 10) / 2);
  return mod >= 0 ? `+${mod}` : `${mod}`;
}

export function PartyRosterTab({
  roster,
  onLoadPartyToCombat,
  onAddHeroToCombat,
  onSyncFromCombat,
  onLongRest,
  onAddHero,
  onUpdateHero,
  onDeleteHero,
}: PartyRosterTabProps) {
  const [initiatives, setInitiatives] = useState<Record<string, string>>({});
  const [modalOpen, setModalOpen] = useState(false);
  const [editingHero, setEditingHero] = useState<Combatant | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const flashNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(null), 2500);
  };

  const rollAll = () => {
    const next: Record<string, string> = {};
    for (const h of roster) {
      const roll = Math.floor(Math.random() * 20) + 1 + h.initBonus;
      next[h.id] = String(roll);
    }
    setInitiatives(next);
  };

  const handleSendAll = async () => {
    const parsed: Record<string, number> = {};
    for (const h of roster) {
      const raw = initiatives[h.id];
      if (raw !== undefined && raw.trim() !== '') {
        const val = parseInt(raw, 10);
        if (!Number.isNaN(val)) {
          parsed[h.id] = val;
        }
      }
    }
    await onLoadPartyToCombat(parsed);
  };

  const openCreate = () => {
    setEditingHero(null);
    setModalOpen(true);
  };

  const openEdit = (hero: Combatant) => {
    setEditingHero(hero);
    setModalOpen(true);
  };

  return (
    <div className="space-y-4">
      {/* Party Action Bar */}
      <div className="dnd-panel flex flex-wrap items-center justify-between gap-3 rounded-xl p-3.5">
        <div>
          <h2 className="font-dnd text-lg font-bold text-[#f7eedb]">
            Wychowankowie Vaelthara — Party Roster
          </h2>
          <p className="text-xs text-stone-400">
            Enter rolled initiatives below and send the party straight into Combat.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={rollAll}
            disabled={roster.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/35 bg-stone-900 px-3 py-2 text-xs font-semibold text-amber-200 hover:bg-stone-800 disabled:opacity-40"
          >
            <Dices className="h-3.5 w-3.5 text-amber-400" />
            Roll All Init
          </button>

          <button
            type="button"
            onClick={async () => {
              await onSyncFromCombat();
              flashNotice('Synced HP & stats from active combat.');
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-stone-700 bg-stone-900 px-3 py-2 text-xs font-semibold text-stone-200 hover:bg-stone-800"
            title="Copy current HP from Combat back into this roster"
          >
            <RefreshCw className="h-3.5 w-3.5 text-amber-400" />
            Sync HP
          </button>

          <button
            type="button"
            onClick={async () => {
              await onLongRest();
              flashNotice('Party restored via Long Rest.');
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-950/60 px-3 py-2 text-xs font-semibold text-emerald-200 hover:bg-emerald-900/60"
          >
            <HeartPulse className="h-3.5 w-3.5" />
            Long Rest
          </button>

          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-stone-900 px-3 py-2 text-xs font-semibold text-amber-200 hover:bg-stone-800"
          >
            <UserPlus className="h-3.5 w-3.5" />
            + Add Hero
          </button>

          <button
            type="button"
            onClick={() => void handleSendAll()}
            disabled={roster.length === 0}
            className="dnd-btn-gold inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-extrabold disabled:opacity-40"
          >
            <Swords className="h-4 w-4" />
            Send Party to Combat
          </button>
        </div>
      </div>

      {notice && (
        <div className="rounded-lg border border-amber-500/40 bg-amber-950/40 px-3.5 py-2 text-xs font-semibold text-amber-200">
          {notice}
        </div>
      )}

      {roster.length === 0 ? (
        <div className="dnd-panel rounded-2xl p-12 text-center text-sm text-stone-400">
          No heroes in the party roster yet. Click <strong>+ Add Hero</strong> to add one.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2">
          {roster.map((hero) => {
            const hpPct =
              hero.maxHp > 0
                ? Math.max(0, Math.min(100, (hero.currentHp / hero.maxHp) * 100))
                : 100;
            const scores = hero.abilityScores ?? DEFAULT_SCORES;
            const initVal = initiatives[hero.id] ?? '';

            return (
              <div key={hero.id} className="dnd-card flex flex-col justify-between rounded-2xl p-4">
                <div className="space-y-3">
                  {/* Top Header */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      {hero.portrait ? (
                        <img
                          src={hero.portrait}
                          alt={hero.name}
                          className="h-16 w-16 shrink-0 rounded-xl border border-amber-500/45 object-cover object-top shadow-md"
                        />
                      ) : (
                        <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl border border-amber-500/25 bg-black/40 font-dnd text-xl font-bold text-amber-400/70">
                          {hero.name.slice(0, 1).toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0">
                        <h3 className="font-dnd truncate text-xl font-bold text-[#f7eedb]">
                          {hero.name}
                        </h3>
                        {hero.subtitle && (
                          <p className="text-xs font-medium text-amber-300/80">{hero.subtitle}</p>
                        )}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 rounded-lg border border-amber-500/30 bg-black/40 px-2.5 py-1 text-xs font-bold text-amber-200">
                        <Shield className="h-3.5 w-3.5 text-amber-400" />
                        AC {hero.ac}
                      </span>
                      <span className="rounded-lg border border-emerald-500/35 bg-emerald-950/50 px-2.5 py-1 font-mono text-xs font-bold text-emerald-200">
                        {hero.currentHp}/{hero.maxHp} HP
                      </span>
                    </div>
                  </div>

                  {/* HP Bar + Secondary Stats */}
                  <div className="space-y-1.5">
                    <div className="h-2 w-full overflow-hidden rounded-full border border-amber-500/20 bg-black/60">
                      <div
                        className={`h-full transition-all duration-300 ${
                          hpPct > 50
                            ? 'bg-emerald-500'
                            : hpPct > 25
                              ? 'bg-amber-500'
                              : 'bg-red-500'
                        }`}
                        style={{ width: `${hpPct}%` }}
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-stone-300">
                      <span>
                        Init Bonus:{' '}
                        <strong className="font-mono text-amber-300">
                          {hero.initBonus >= 0 ? `+${hero.initBonus}` : hero.initBonus}
                        </strong>
                      </span>
                      {hero.speed && (
                        <span>
                          Speed: <strong className="text-stone-100">{hero.speed}</strong>
                        </span>
                      )}
                      {hero.passivePerception > 0 && (
                        <span>
                          PP: <strong className="text-stone-100">{hero.passivePerception}</strong>
                        </span>
                      )}
                      {hero.savingThrows && (
                        <span>
                          Saves: <strong className="text-stone-100">{hero.savingThrows}</strong>
                        </span>
                      )}
                    </div>
                  </div>

                  {/* 6 Ability Scores */}
                  <div className="grid grid-cols-6 gap-1.5">
                    {(
                      [
                        ['STR', scores.str],
                        ['DEX', scores.dex],
                        ['CON', scores.con],
                        ['INT', scores.int],
                        ['WIS', scores.wis],
                        ['CHA', scores.cha],
                      ] as const
                    ).map(([label, val]) => (
                      <div
                        key={label}
                        className="rounded-lg border border-amber-500/20 bg-black/35 px-1.5 py-1 text-center"
                      >
                        <div className="text-[9px] font-bold uppercase tracking-wider text-stone-400">
                          {label}
                        </div>
                        <div className="font-mono text-xs font-extrabold text-amber-200">
                          {formatMod(val)}
                        </div>
                        <div className="font-mono text-[10px] text-stone-500">{val}</div>
                      </div>
                    ))}
                  </div>

                  {/* Features & Attack Notes */}
                  {(hero.features || hero.notes) && (
                    <div className="space-y-1 rounded-lg border border-stone-800/80 bg-black/30 px-3 py-2 text-[11px] text-stone-300">
                      {hero.notes && (
                        <div>
                          <span className="font-bold text-amber-300/90">Attacks/Slots: </span>
                          {hero.notes}
                        </div>
                      )}
                      {hero.features && (
                        <div className="text-stone-400">
                          <span className="font-semibold text-stone-300">Traits: </span>
                          {hero.features}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Card Footer: Init Input + Actions */}
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-amber-500/15 pt-3">
                  <div className="flex items-center gap-2">
                    <label className="text-xs font-semibold text-stone-300">Init:</label>
                    <input
                      type="number"
                      value={initVal}
                      onChange={(e) =>
                        setInitiatives((prev) => ({ ...prev, [hero.id]: e.target.value }))
                      }
                      placeholder={
                        hero.initBonus >= 0 ? `+${hero.initBonus}` : String(hero.initBonus)
                      }
                      className="w-16 rounded-lg border border-amber-500/35 bg-[#120d0a] px-2 py-1 text-center font-mono text-sm font-bold text-amber-200 placeholder-stone-600 focus:border-amber-400 focus:outline-none"
                    />
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        const raw = initiatives[hero.id];
                        const parsed =
                          raw !== undefined && raw.trim() !== '' ? parseInt(raw, 10) : undefined;
                        void onAddHeroToCombat(
                          hero.id,
                          parsed !== undefined && !Number.isNaN(parsed) ? parsed : undefined,
                        );
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/15 px-2.5 py-1.5 text-xs font-bold text-amber-200 hover:bg-amber-500/25"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Combat
                    </button>
                    <button
                      type="button"
                      onClick={() => openEdit(hero)}
                      className="rounded-lg border border-stone-700 bg-stone-900 p-1.5 text-stone-300 hover:border-amber-500/50 hover:text-amber-200"
                      title="Edit Hero"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void onDeleteHero(hero.id)}
                      className="rounded-lg border border-stone-700 bg-stone-900 p-1.5 text-stone-400 hover:border-red-500/50 hover:text-red-300"
                      title="Delete Hero"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {modalOpen && (
        <HeroEditorModal
          hero={editingHero}
          onClose={() => setModalOpen(false)}
          onSave={async (payload) => {
            if (editingHero) {
              await onUpdateHero(editingHero.id, payload);
            } else {
              await onAddHero(payload);
            }
            setModalOpen(false);
          }}
        />
      )}
    </div>
  );
}

function HeroEditorModal({
  hero,
  onClose,
  onSave,
}: {
  hero: Combatant | null;
  onClose: () => void;
  onSave: (payload: Record<string, unknown>) => Promise<void>;
}) {
  const [name, setName] = useState(hero?.name ?? '');
  const [subtitle, setSubtitle] = useState(hero?.subtitle ?? '');
  const [maxHp, setMaxHp] = useState(hero?.maxHp ?? 20);
  const [currentHp, setCurrentHp] = useState(hero?.currentHp ?? 20);
  const [ac, setAc] = useState(hero?.ac ?? 14);
  const [initBonus, setInitBonus] = useState(hero?.initBonus ?? 2);
  const [speed, setSpeed] = useState(hero?.speed ?? '30 ft');
  const [pp, setPp] = useState(hero?.passivePerception ?? 12);
  const [savingThrows, setSavingThrows] = useState(hero?.savingThrows ?? '');
  const [scores, setScores] = useState<AbilityScores>(
    hero?.abilityScores ?? { ...DEFAULT_SCORES },
  );
  const [notes, setNotes] = useState(hero?.notes ?? '');
  const [features, setFeatures] = useState(hero?.features ?? '');
  const [portrait, setPortrait] = useState(hero?.portrait ?? '');
  const [cropOpen, setCropOpen] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    await onSave({
      name: name.trim(),
      kind: 'player',
      subtitle: subtitle.trim(),
      maxHp: Math.max(1, maxHp),
      currentHp: Math.max(0, Math.min(maxHp, currentHp)),
      ac: Math.max(0, ac),
      initBonus,
      speed: speed.trim(),
      passivePerception: pp,
      savingThrows: savingThrows.trim(),
      abilityScores: scores,
      portrait,
      notes: notes.trim(),
      features: features.trim(),
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="dnd-panel max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl">
        <div className="flex items-center justify-between border-b border-amber-500/25 px-5 py-4">
          <h3 className="font-dnd text-lg font-bold text-[#f7eedb]">
            {hero ? `Edit Hero — ${hero.name}` : 'Add Hero to Roster'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          {/* Portrait Picker */}
          <div className="flex items-center gap-4 rounded-xl border border-amber-500/20 bg-black/35 p-3">
            {portrait ? (
              <img
                src={portrait}
                alt={name || 'Portrait'}
                className="h-16 w-16 shrink-0 rounded-xl border border-amber-500/45 object-cover object-top"
              />
            ) : (
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl border border-dashed border-amber-500/35 bg-[#120d0a] text-stone-500">
                <ImagePlus className="h-6 w-6" />
              </div>
            )}
            <div className="flex-1">
              <div className="text-xs font-semibold text-stone-200">Character Portrait</div>
              <p className="text-[11px] text-stone-400">
                Upload a custom photo and crop it to fit the hero card.
              </p>
              <button
                type="button"
                onClick={() => setCropOpen(true)}
                className="mt-1.5 inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/15 px-3 py-1 text-xs font-bold text-amber-200 hover:bg-amber-500/25"
              >
                <ImagePlus className="h-3.5 w-3.5" />
                {portrait ? 'Change / Crop Photo' : 'Upload & Crop Photo'}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-stone-400">Name *</label>
              <input
                required
                autoFocus
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-amber-500/30 bg-[#120d0a] px-3 py-2 text-sm text-white focus:border-amber-400 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-stone-400">
                Race / Class / Level
              </label>
              <input
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                placeholder="e.g., Elf Ranger 3"
                className="mt-1 w-full rounded-lg border border-amber-500/30 bg-[#120d0a] px-3 py-2 text-sm text-white focus:border-amber-400 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
            <div>
              <label className="block text-xs font-medium text-stone-400">Max HP</label>
              <input
                type="number"
                min={1}
                value={maxHp}
                onChange={(e) => setMaxHp(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-amber-500/30 bg-[#120d0a] px-2 py-1.5 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-stone-400">Cur HP</label>
              <input
                type="number"
                min={0}
                value={currentHp}
                onChange={(e) => setCurrentHp(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-amber-500/30 bg-[#120d0a] px-2 py-1.5 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-stone-400">AC</label>
              <input
                type="number"
                min={0}
                value={ac}
                onChange={(e) => setAc(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-amber-500/30 bg-[#120d0a] px-2 py-1.5 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-stone-400">Init +</label>
              <input
                type="number"
                value={initBonus}
                onChange={(e) => setInitBonus(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-amber-500/30 bg-[#120d0a] px-2 py-1.5 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-stone-400">PP</label>
              <input
                type="number"
                value={pp}
                onChange={(e) => setPp(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-amber-500/30 bg-[#120d0a] px-2 py-1.5 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-stone-400">Speed</label>
              <input
                value={speed}
                onChange={(e) => setSpeed(e.target.value)}
                className="mt-1 w-full rounded-lg border border-amber-500/30 bg-[#120d0a] px-2 py-1.5 text-sm text-white"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-stone-400">
              Ability Scores
            </label>
            <div className="grid grid-cols-6 gap-2">
              {(['str', 'dex', 'con', 'int', 'wis', 'cha'] as const).map((k) => (
                <div key={k}>
                  <span className="block text-center text-[10px] font-bold uppercase text-stone-400">
                    {k}
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={30}
                    value={scores[k]}
                    onChange={(e) =>
                      setScores((prev) => ({ ...prev, [k]: Number(e.target.value) || 10 }))
                    }
                    className="mt-0.5 w-full rounded border border-amber-500/30 bg-[#120d0a] px-1.5 py-1 text-center text-sm text-white"
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-stone-400">Saving Throws</label>
              <input
                value={savingThrows}
                onChange={(e) => setSavingThrows(e.target.value)}
                placeholder="e.g., DEX, WIS"
                className="mt-1 w-full rounded-lg border border-amber-500/30 bg-[#120d0a] px-3 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-stone-400">
                Attacks &amp; Spell Slots
              </label>
              <input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="mt-1 w-full rounded-lg border border-amber-500/30 bg-[#120d0a] px-3 py-2 text-sm text-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-stone-400">Key Features &amp; Traits</label>
            <textarea
              rows={2}
              value={features}
              onChange={(e) => setFeatures(e.target.value)}
              className="mt-1 w-full rounded-lg border border-amber-500/30 bg-[#120d0a] px-3 py-2 text-sm text-white"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg bg-stone-800 px-4 py-2 text-sm font-medium text-stone-300 hover:bg-stone-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="dnd-btn-gold rounded-lg px-5 py-2 text-sm font-bold"
            >
              Save Hero
            </button>
          </div>
        </form>
      </div>

      <ImageCropModal
        open={cropOpen}
        initialPortrait={portrait}
        title={`Portrait — ${name || 'Hero'}`}
        onClose={() => setCropOpen(false)}
        onSave={(dataUrl) => setPortrait(dataUrl)}
      />
    </div>
  );
}
