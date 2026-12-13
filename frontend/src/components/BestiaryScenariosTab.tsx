import { useState } from 'react';
import {
  BookOpen,
  EyeOff,
  ImagePlus,
  Pencil,
  Play,
  Plus,
  Search,
  Shield,
  Skull,
  Swords,
  Trash2,
  X,
} from 'lucide-react';
import { ImageCropModal } from './ImageCropModal';
import type { EnemyTemplate, Scenario, ScenarioEnemy } from '../types/combat';

interface BestiaryScenariosTabProps {
  scenarios: Scenario[];
  templates: EnemyTemplate[];
  onLaunchScenario: (id: string) => Promise<void>;
  onAddScenario: (sc: Omit<Scenario, 'id'>) => Promise<void>;
  onUpdateScenario: (id: string, sc: Omit<Scenario, 'id'>) => Promise<void>;
  onDeleteScenario: (id: string) => Promise<void>;
  onSpawnTemplate: (id: string, count: number) => Promise<void>;
  onAddTemplate: (tpl: Omit<EnemyTemplate, 'id'>) => Promise<void>;
  onUpdateTemplate: (id: string, tpl: Omit<EnemyTemplate, 'id'>) => Promise<void>;
  onDeleteTemplate: (id: string) => Promise<void>;
}

export function BestiaryScenariosTab({
  scenarios,
  templates,
  onLaunchScenario,
  onAddScenario,
  onUpdateScenario,
  onDeleteScenario,
  onSpawnTemplate,
  onAddTemplate,
  onUpdateTemplate,
  onDeleteTemplate,
}: BestiaryScenariosTabProps) {
  const [search, setSearch] = useState('');
  const [spawnCounts, setSpawnCounts] = useState<Record<string, number>>({});
  const [tplModalOpen, setTplModalOpen] = useState(false);
  const [editingTpl, setEditingTpl] = useState<EnemyTemplate | null>(null);
  const [scenModalOpen, setScenModalOpen] = useState(false);
  const [editingScen, setEditingScen] = useState<Scenario | null>(null);

  const filteredTemplates = templates.filter((t) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      t.name.toLowerCase().includes(q) ||
      t.subtitle.toLowerCase().includes(q) ||
      t.notes.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      {/* Predefined Scenarios Section */}
      <section className="space-y-3">
        <div className="dnd-panel flex flex-wrap items-center justify-between gap-3 rounded-xl p-3.5">
          <div>
            <h2 className="font-dnd flex items-center gap-2 text-lg font-bold text-[#f7eedb]">
              <Swords className="h-5 w-5 text-amber-400" />
              Predefined Combat Scenarios
            </h2>
            <p className="text-xs text-stone-400">
              Prepare encounters ahead of time and launch them with your party in one click.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setEditingScen(null);
              setScenModalOpen(true);
            }}
            className="dnd-btn-gold inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-extrabold"
          >
            <Plus className="h-4 w-4" />
            New Scenario
          </button>
        </div>

        {scenarios.length === 0 ? (
          <div className="dnd-panel rounded-xl p-8 text-center text-sm text-stone-400">
            No predefined scenarios yet. Click <strong>New Scenario</strong> to build one.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
            {scenarios.map((sc) => (
              <div key={sc.id} className="dnd-card-enemy flex flex-col justify-between rounded-2xl p-4">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-dnd text-lg font-bold text-[#f7eedb]">{sc.name}</h3>
                      {sc.description && (
                        <p className="mt-0.5 text-xs text-stone-400">{sc.description}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingScen(sc);
                          setScenModalOpen(true);
                        }}
                        className="rounded-lg border border-stone-700 bg-stone-900 p-1.5 text-stone-300 hover:border-amber-500/50 hover:text-amber-200"
                        title="Edit Scenario"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void onDeleteScenario(sc.id)}
                        className="rounded-lg border border-stone-700 bg-stone-900 p-1.5 text-stone-400 hover:border-red-500/50 hover:text-red-300"
                        title="Delete Scenario"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {sc.enemies.map((en, idx) => (
                      <span
                        key={`${en.name}-${idx}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-red-500/35 bg-black/40 px-2 py-1 text-xs text-red-200"
                      >
                        <strong>{en.count}×</strong> {en.name}
                        {en.hidden && (
                          <span title="Starts hidden" className="ml-0.5 inline-flex">
                            <EyeOff className="h-3 w-3 text-purple-300" />
                          </span>
                        )}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-red-500/20 pt-3">
                  <span className="text-[11px] text-stone-400">
                    Includes Party + Auto-rolls Enemy Init
                  </span>
                  <button
                    type="button"
                    onClick={() => void onLaunchScenario(sc.id)}
                    className="dnd-btn-crimson inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold"
                  >
                    <Play className="h-3.5 w-3.5" />
                    Launch Scenario
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Bestiary Section */}
      <section className="space-y-3">
        <div className="dnd-panel flex flex-wrap items-center justify-between gap-3 rounded-xl p-3.5">
          <div>
            <h2 className="font-dnd flex items-center gap-2 text-lg font-bold text-[#f7eedb]">
              <BookOpen className="h-5 w-5 text-red-400" />
              Bestiary — Enemy Templates
            </h2>
            <p className="text-xs text-stone-400">
              Reusable monster stat blocks you can drop into Combat or use inside Scenarios.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-stone-500" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search monsters..."
                className="w-44 rounded-lg border border-amber-500/30 bg-[#120d0a] py-1.5 pl-8 pr-3 text-xs text-white placeholder-stone-500 focus:border-amber-400 focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={() => {
                setEditingTpl(null);
                setTplModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/45 bg-red-950/60 px-3.5 py-2 text-xs font-bold text-red-100 hover:bg-red-900/60"
            >
              <Plus className="h-4 w-4" />
              New Enemy
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {filteredTemplates.map((tpl) => {
            const count = spawnCounts[tpl.id] ?? 1;
            return (
              <div key={tpl.id} className="dnd-card flex flex-col justify-between rounded-xl p-3.5">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      {tpl.portrait && (
                        <img
                          src={tpl.portrait}
                          alt={tpl.name}
                          className="h-10 w-10 shrink-0 rounded-lg border border-red-500/40 object-cover object-top"
                        />
                      )}
                      <div className="min-w-0">
                        <h3 className="font-dnd truncate text-base font-bold text-[#f7eedb]">
                          {tpl.name}
                        </h3>
                        {tpl.subtitle && (
                          <p className="text-[11px] text-stone-400">{tpl.subtitle}</p>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingTpl(tpl);
                          setTplModalOpen(true);
                        }}
                        className="rounded p-1 text-stone-400 hover:bg-stone-800 hover:text-amber-200"
                        title="Edit template"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void onDeleteTemplate(tpl.id)}
                        className="rounded p-1 text-stone-500 hover:bg-red-950/60 hover:text-red-300"
                        title="Delete template"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                    <span className="inline-flex items-center gap-1 rounded border border-amber-500/25 bg-black/40 px-2 py-0.5 text-amber-200">
                      <Shield className="h-3 w-3 text-amber-400" />
                      AC {tpl.ac}
                    </span>
                    <span className="rounded border border-red-500/30 bg-red-950/40 px-2 py-0.5 font-mono text-red-200">
                      {tpl.maxHp > 0 ? `${tpl.maxHp} HP` : 'Count-up DMG'}
                    </span>
                    <span className="text-stone-400">
                      Init {tpl.initBonus >= 0 ? `+${tpl.initBonus}` : tpl.initBonus}
                    </span>
                  </div>

                  {tpl.notes && (
                    <p className="mt-2 text-[11px] text-stone-400">{tpl.notes}</p>
                  )}
                </div>

                <div className="mt-3 flex items-center justify-between gap-2 border-t border-amber-500/15 pt-2.5">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] text-stone-400">Qty:</span>
                    <input
                      type="number"
                      min={1}
                      max={20}
                      value={count}
                      onChange={(e) =>
                        setSpawnCounts((prev) => ({
                          ...prev,
                          [tpl.id]: Math.max(1, Math.min(20, Number(e.target.value) || 1)),
                        }))
                      }
                      className="w-14 rounded border border-amber-500/30 bg-[#120d0a] px-2 py-1 text-center font-mono text-xs text-white"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => void onSpawnTemplate(tpl.id, count)}
                    className="inline-flex items-center gap-1 rounded-lg border border-red-500/45 bg-red-950/70 px-3 py-1.5 text-xs font-bold text-red-100 hover:bg-red-900/70"
                  >
                    <Skull className="h-3.5 w-3.5" />
                    Drop into Combat
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {tplModalOpen && (
        <TemplateModal
          template={editingTpl}
          onClose={() => setTplModalOpen(false)}
          onSave={async (tpl) => {
            if (editingTpl) {
              await onUpdateTemplate(editingTpl.id, tpl);
            } else {
              await onAddTemplate(tpl);
            }
            setTplModalOpen(false);
          }}
        />
      )}

      {scenModalOpen && (
        <ScenarioModal
          scenario={editingScen}
          templates={templates}
          onClose={() => setScenModalOpen(false)}
          onSave={async (sc) => {
            if (editingScen) {
              await onUpdateScenario(editingScen.id, sc);
            } else {
              await onAddScenario(sc);
            }
            setScenModalOpen(false);
          }}
        />
      )}
    </div>
  );
}

function TemplateModal({
  template,
  onClose,
  onSave,
}: {
  template: EnemyTemplate | null;
  onClose: () => void;
  onSave: (tpl: Omit<EnemyTemplate, 'id'>) => Promise<void>;
}) {
  const [name, setName] = useState(template?.name ?? '');
  const [subtitle, setSubtitle] = useState(template?.subtitle ?? '');
  const [maxHp, setMaxHp] = useState(template?.maxHp ?? 0);
  const [ac, setAc] = useState(template?.ac ?? 13);
  const [initBonus, setInitBonus] = useState(template?.initBonus ?? 2);
  const [portrait, setPortrait] = useState(template?.portrait ?? '');
  const [cropOpen, setCropOpen] = useState(false);
  const [notes, setNotes] = useState(template?.notes ?? '');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    await onSave({
      name: name.trim(),
      subtitle: subtitle.trim(),
      maxHp: Math.max(0, maxHp),
      ac: Math.max(0, ac),
      initBonus,
      portrait,
      notes: notes.trim(),
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="dnd-panel w-full max-w-md rounded-2xl">
        <div className="flex items-center justify-between border-b border-amber-500/25 px-5 py-4">
          <h3 className="font-dnd text-lg font-bold text-[#f7eedb]">
            {template ? `Edit ${template.name}` : 'New Enemy Template'}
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
          <div className="flex items-center gap-3 rounded-xl border border-amber-500/20 bg-black/35 p-2.5">
            {portrait ? (
              <img
                src={portrait}
                alt={name || 'Enemy'}
                className="h-12 w-12 shrink-0 rounded-lg border border-red-500/45 object-cover object-top"
              />
            ) : (
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-dashed border-red-500/35 bg-[#120d0a] text-red-400/60">
                <ImagePlus className="h-5 w-5" />
              </div>
            )}
            <div className="flex-1">
              <div className="text-xs font-semibold text-stone-200">Monster Token / Photo</div>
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
          <div>
            <label className="block text-xs font-medium text-stone-400">Enemy Name *</label>
            <input
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Owlbear"
              className="mt-1 w-full rounded-lg border border-amber-500/30 bg-[#120d0a] px-3 py-2 text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-stone-400">CR / Type</label>
            <input
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              placeholder="e.g., CR 3 · Monstrosity"
              className="mt-1 w-full rounded-lg border border-amber-500/30 bg-[#120d0a] px-3 py-2 text-sm text-white"
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-stone-400">Max HP (0=count-up)</label>
              <input
                type="number"
                min={0}
                value={maxHp}
                onChange={(e) => setMaxHp(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-amber-500/30 bg-[#120d0a] px-2.5 py-1.5 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-stone-400">AC</label>
              <input
                type="number"
                min={0}
                value={ac}
                onChange={(e) => setAc(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-amber-500/30 bg-[#120d0a] px-2.5 py-1.5 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-stone-400">Init Bonus</label>
              <input
                type="number"
                value={initBonus}
                onChange={(e) => setInitBonus(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-amber-500/30 bg-[#120d0a] px-2.5 py-1.5 text-sm text-white"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-stone-400">Attacks &amp; Notes</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Multiattack, resistances, save DCs..."
              className="mt-1 w-full rounded-lg border border-amber-500/30 bg-[#120d0a] px-3 py-2 text-sm text-white"
            />
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg bg-stone-800 px-4 py-2 text-sm text-stone-300 hover:bg-stone-700"
            >
              Cancel
            </button>
            <button type="submit" className="dnd-btn-gold rounded-lg px-5 py-2 text-sm font-bold">
              Save Enemy
            </button>
          </div>
        </form>
      </div>
      <ImageCropModal
        open={cropOpen}
        initialPortrait={portrait}
        title={`Monster Portrait — ${name || 'Enemy'}`}
        onClose={() => setCropOpen(false)}
        onSave={(dataUrl) => setPortrait(dataUrl)}
      />
    </div>
  );
}

function ScenarioModal({
  scenario,
  templates,
  onClose,
  onSave,
}: {
  scenario: Scenario | null;
  templates: EnemyTemplate[];
  onClose: () => void;
  onSave: (sc: Omit<Scenario, 'id'>) => Promise<void>;
}) {
  const [name, setName] = useState(scenario?.name ?? '');
  const [description, setDescription] = useState(scenario?.description ?? '');
  const [enemies, setEnemies] = useState<ScenarioEnemy[]>(
    scenario?.enemies ?? [],
  );
  const [selectedTplId, setSelectedTplId] = useState<string>(templates[0]?.id ?? '');

  const addFromTemplate = () => {
    const tpl = templates.find((t) => t.id === selectedTplId);
    if (!tpl) return;
    setEnemies((prev) => [
      ...prev,
      {
        templateId: tpl.id,
        name: tpl.name,
        subtitle: tpl.subtitle,
        count: 1,
        maxHp: tpl.maxHp,
        ac: tpl.ac,
        initBonus: tpl.initBonus,
        hidden: false,
        portrait: tpl.portrait,
        notes: tpl.notes,
      },
    ]);
  };

  const addCustomRow = () => {
    setEnemies((prev) => [
      ...prev,
      {
        name: 'Custom Foe',
        subtitle: '',
        count: 1,
        maxHp: 0,
        ac: 13,
        initBonus: 1,
        hidden: false,
        notes: '',
      },
    ]);
  };

  const updateRow = (idx: number, patch: Partial<ScenarioEnemy>) => {
    setEnemies((prev) => prev.map((row, i) => (i === idx ? { ...row, ...patch } : row)));
  };

  const removeRow = (idx: number) => {
    setEnemies((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    await onSave({
      name: name.trim(),
      description: description.trim(),
      enemies: enemies.filter((en) => en.name.trim() !== ''),
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="dnd-panel max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl">
        <div className="flex items-center justify-between border-b border-amber-500/25 px-5 py-4">
          <h3 className="font-dnd text-lg font-bold text-[#f7eedb]">
            {scenario ? `Edit Scenario — ${scenario.name}` : 'Create Combat Scenario'}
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
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-stone-400">Scenario Name *</label>
              <input
                required
                autoFocus
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Crypt of Vaelthar"
                className="mt-1 w-full rounded-lg border border-amber-500/30 bg-[#120d0a] px-3 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-stone-400">Short Description</label>
              <input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Ambushed by skeletons & cultists..."
                className="mt-1 w-full rounded-lg border border-amber-500/30 bg-[#120d0a] px-3 py-2 text-sm text-white"
              />
            </div>
          </div>

          <div className="rounded-xl border border-amber-500/20 bg-black/35 p-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-amber-300">
                Scenario Enemies
              </span>
              <div className="flex flex-wrap items-center gap-2">
                {templates.length > 0 && (
                  <>
                    <select
                      value={selectedTplId}
                      onChange={(e) => setSelectedTplId(e.target.value)}
                      className="rounded-lg border border-amber-500/30 bg-[#120d0a] px-2.5 py-1.5 text-xs text-white"
                    >
                      {templates.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name} ({t.maxHp > 0 ? `${t.maxHp} HP` : 'Count-up'}, AC {t.ac})
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={addFromTemplate}
                      className="rounded-lg border border-amber-500/40 bg-amber-500/15 px-2.5 py-1.5 text-xs font-bold text-amber-200 hover:bg-amber-500/25"
                    >
                      + From Bestiary
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={addCustomRow}
                  className="rounded-lg border border-stone-700 bg-stone-900 px-2.5 py-1.5 text-xs font-semibold text-stone-200 hover:bg-stone-800"
                >
                  + Custom Enemy
                </button>
              </div>
            </div>

            {enemies.length === 0 ? (
              <p className="py-3 text-center text-xs text-stone-500">
                Add at least one enemy from the Bestiary or a custom enemy.
              </p>
            ) : (
              <div className="space-y-2">
                {enemies.map((en, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-12 items-center gap-2 rounded-lg border border-stone-800 bg-[#150f0c] p-2"
                  >
                    <input
                      value={en.name}
                      onChange={(e) => updateRow(idx, { name: e.target.value })}
                      placeholder="Name"
                      className="col-span-4 rounded border border-stone-700 bg-black/50 px-2 py-1 text-xs text-white"
                    />
                    <div className="col-span-2 flex items-center gap-1">
                      <span className="text-[10px] text-stone-500">×</span>
                      <input
                        type="number"
                        min={1}
                        max={20}
                        value={en.count}
                        onChange={(e) =>
                          updateRow(idx, { count: Math.max(1, Math.min(20, Number(e.target.value) || 1)) })
                        }
                        className="w-full rounded border border-stone-700 bg-black/50 px-1.5 py-1 text-center text-xs text-white"
                      />
                    </div>
                    <div className="col-span-2 flex items-center gap-1">
                      <span className="text-[10px] text-stone-500">HP</span>
                      <input
                        type="number"
                        min={0}
                        value={en.maxHp}
                        onChange={(e) => updateRow(idx, { maxHp: Math.max(0, Number(e.target.value) || 0) })}
                        className="w-full rounded border border-stone-700 bg-black/50 px-1.5 py-1 text-center text-xs text-white"
                      />
                    </div>
                    <div className="col-span-2 flex items-center gap-1">
                      <span className="text-[10px] text-stone-500">AC</span>
                      <input
                        type="number"
                        min={0}
                        value={en.ac}
                        onChange={(e) => updateRow(idx, { ac: Math.max(0, Number(e.target.value) || 0) })}
                        className="w-full rounded border border-stone-700 bg-black/50 px-1.5 py-1 text-center text-xs text-white"
                      />
                    </div>
                    <div className="col-span-2 flex items-center justify-end gap-1.5">
                      <label className="flex cursor-pointer items-center gap-1 text-[10px] text-purple-300" title="Start Hidden">
                        <input
                          type="checkbox"
                          checked={en.hidden}
                          onChange={(e) => updateRow(idx, { hidden: e.target.checked })}
                          className="rounded border-stone-600 bg-stone-900"
                        />
                        Hid
                      </label>
                      <button
                        type="button"
                        onClick={() => removeRow(idx)}
                        className="rounded p-1 text-stone-500 hover:text-red-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg bg-stone-800 px-4 py-2 text-sm text-stone-300 hover:bg-stone-700"
            >
              Cancel
            </button>
            <button type="submit" className="dnd-btn-gold rounded-lg px-5 py-2 text-sm font-bold">
              Save Scenario
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
