import { useEffect, useState } from 'react';
import {
  ArrowDownUp,
  BookOpen,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ExternalLink,
  FolderOpen,
  Lock,
  Play,
  Plus,
  ScrollText,
  Square,
  Swords,
  Undo2,
  Users,
  Wifi,
} from 'lucide-react';
import { AddCombatantModal } from '../components/AddCombatantModal';
import { BestiaryScenariosTab } from '../components/BestiaryScenariosTab';
import { CombatantRowDm } from '../components/CombatantRowDm';
import { ConcentrationToast } from '../components/ConcentrationToast';
import { ConditionsModal } from '../components/ConditionsModal';
import { ConnectionModal } from '../components/ConnectionModal';
import { D20Icon } from '../components/DndIcons';
import { EditCombatantModal } from '../components/EditCombatantModal';
import { PartyPresetsModal } from '../components/PartyPresetsModal';
import { PartyRosterTab } from '../components/PartyRosterTab';
import { dmRequest, useCombatSocket } from '../hooks/useCombatSocket';
import type { Combatant, ConcentrationAlert, DMState } from '../types/combat';

const PIN_STORAGE_KEY = 'dnd_tracker_remote_pin';
type DmTab = 'combat' | 'party' | 'bestiary';

export function DmDashboard() {
  const [pin, setPin] = useState<string>(
    () => window.sessionStorage.getItem(PIN_STORAGE_KEY) || '',
  );
  const [pinDraft, setPinDraft] = useState('');
  const { state, status, remoteEnabled, setStateFromResponse, reconnect } =
    useCombatSocket<DMState>('dm', pin);

  const [activeTab, setActiveTab] = useState<DmTab>('combat');
  const [alert, setAlert] = useState<ConcentrationAlert | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [presetsOpen, setPresetsOpen] = useState(false);
  const [connOpen, setConnOpen] = useState(false);
  const [condTargetId, setCondTargetId] = useState<string | null>(null);
  const [editTarget, setEditTarget] = useState<Combatant | null>(null);
  const [logOpen, setLogOpen] = useState(false);
  const [editingTitle, setEditingTitle] = useState<string | null>(null);

  const condTarget = state?.combatants.find((c) => c.id === condTargetId) ?? null;

  const runAction = async (
    path: string,
    method = 'POST',
    body?: unknown,
  ): Promise<void> => {
    try {
      setErrorBanner(null);
      const res = await dmRequest<{
        state?: DMState;
        concentrationAlert?: ConcentrationAlert;
      } & Partial<DMState>>(
        path,
        {
          method,
          body: body !== undefined ? JSON.stringify(body) : undefined,
        },
        pin,
      );
      if (res.state) {
        setStateFromResponse(res.state);
      } else if (res.combatants) {
        setStateFromResponse(res as DMState);
      }
      if (res.concentrationAlert) {
        setAlert(res.concentrationAlert);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Action failed';
      setErrorBanner(msg);
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (addOpen || presetsOpen || connOpen || condTargetId || editTarget) return;
      if (activeTab !== 'combat') return;

      if (e.key === 'ArrowRight') {
        e.preventDefault();
        void runAction('/api/dm/combat/next');
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        void runAction('/api/dm/combat/prev');
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        void runAction('/api/dm/combat/undo');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  if (status === 'forbidden') {
    const submitPin = (e: React.FormEvent) => {
      e.preventDefault();
      const trimmed = pinDraft.trim();
      if (!trimmed) return;
      window.sessionStorage.setItem(PIN_STORAGE_KEY, trimmed);
      setPin(trimmed);
      reconnect();
    };

    return (
      <div className="dnd-bg flex min-h-screen items-center justify-center p-4 text-stone-100">
        <div className="dnd-panel w-full max-w-md rounded-2xl p-6 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-amber-500/40 bg-amber-500/15 text-amber-300">
            <Lock className="h-6 w-6" />
          </div>
          <h1 className="font-dnd mt-4 text-xl font-bold text-[#f7eedb]">DM Controls Restricted</h1>
          <p className="mt-2 text-sm text-stone-400">
            {remoteEnabled
              ? 'Remote DM access requires the DM PIN configured on the host laptop.'
              : 'DM controls are locked to the host laptop (localhost) to prevent spoilers.'}
          </p>

          {remoteEnabled && (
            <form onSubmit={submitPin} className="mt-4 flex gap-2">
              <input
                type="password"
                value={pinDraft}
                onChange={(e) => setPinDraft(e.target.value)}
                placeholder="Enter DM PIN..."
                className="flex-1 rounded-lg border border-amber-500/35 bg-[#120d0a] px-3 py-2 text-sm text-white focus:border-amber-400 focus:outline-none"
              />
              <button type="submit" className="dnd-btn-gold rounded-lg px-4 py-2 text-sm font-bold">
                Unlock
              </button>
            </form>
          )}

          <a
            href="/"
            className="mt-5 inline-flex items-center gap-2 rounded-lg border border-stone-700 bg-stone-900 px-4 py-2 text-sm font-semibold text-stone-200 hover:bg-stone-800"
          >
            Go to Player Display
          </a>
        </div>
      </div>
    );
  }

  const handleExport = async () => {
    const headers: Record<string, string> = {};
    if (pin) headers['X-DM-Pin'] = pin;
    const res = await fetch('/api/dm/export', { headers });
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'dnd-tracker-backup.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="dnd-bg min-h-screen pb-20 text-stone-100">
      {/* Ornate DM Header */}
      <header className="sticky top-0 z-30 border-b border-amber-500/30 bg-[#140f0c]/95 shadow-lg shadow-black/50 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-amber-400/50 bg-gradient-to-b from-amber-500/20 to-red-950/40 text-amber-300">
              <D20Icon className="h-5 w-5" />
            </div>
            <div>
              {editingTitle !== null ? (
                <input
                  autoFocus
                  value={editingTitle}
                  onChange={(e) => setEditingTitle(e.target.value)}
                  onBlur={() => {
                    const next = editingTitle.trim();
                    setEditingTitle(null);
                    if (next && next !== state?.encounterName) {
                      void runAction('/api/dm/settings', 'PATCH', { encounterName: next });
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                    if (e.key === 'Escape') setEditingTitle(null);
                  }}
                  className="rounded border border-amber-400 bg-[#120d0a] px-2 py-0.5 font-dnd text-base font-bold text-[#f7eedb] focus:outline-none"
                />
              ) : (
                <button
                  type="button"
                  onClick={() => setEditingTitle(state?.encounterName || 'New Encounter')}
                  title="Click to rename encounter"
                  className="font-dnd text-left text-base font-bold text-[#f7eedb] hover:text-amber-300 sm:text-lg"
                >
                  {state?.encounterName || 'New Encounter'}
                </button>
              )}
              <div className="flex items-center gap-2 text-xs text-stone-400">
                <span className="font-semibold text-amber-400">
                  {state?.combatActive ? `Round ${state.round}` : 'Prep Mode'}
                </span>
                <span>◆</span>
                <span>{state?.combatants.length ?? 0} in combat</span>
                <span>◆</span>
                <span className="text-amber-200/80">
                  {state?.connectedPlayers ?? 0} player screens
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Combat Flow */}
            <div className="flex items-center gap-1 rounded-xl border border-amber-500/25 bg-[#1b1410] p-1">
              {!state?.combatActive ? (
                <button
                  type="button"
                  onClick={() => void runAction('/api/dm/combat/start')}
                  disabled={!state || state.combatants.length === 0}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-600 disabled:opacity-40"
                >
                  <Play className="h-3.5 w-3.5" />
                  Start Combat
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => void runAction('/api/dm/combat/prev')}
                    className="rounded-lg p-1.5 text-stone-300 hover:bg-stone-800 hover:text-white"
                    title="Previous Turn (←)"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <span className="font-dnd px-2 text-xs font-bold text-amber-300">
                    R{state.round}
                  </span>
                  <button
                    type="button"
                    onClick={() => void runAction('/api/dm/combat/next')}
                    className="dnd-btn-gold inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-extrabold"
                    title="Next Turn (→)"
                  >
                    Next Turn
                    <ChevronRight className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void runAction('/api/dm/combat/end', 'POST', { clearEnemies: false })
                    }
                    className="rounded-lg p-1.5 text-red-400 hover:bg-red-950/60"
                    title="End Combat (keep combatants)"
                  >
                    <Square className="h-3.5 w-3.5" />
                  </button>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => void runAction('/api/dm/combat/sort')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/25 bg-[#1b1410] px-3 py-2 text-xs font-semibold text-stone-200 hover:bg-stone-800"
              title="Sort by Initiative"
            >
              <ArrowDownUp className="h-3.5 w-3.5 text-amber-400" />
              Sort
            </button>

            <button
              type="button"
              onClick={() => void runAction('/api/dm/combat/undo')}
              disabled={!state || state.undoCount === 0}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/25 bg-[#1b1410] px-3 py-2 text-xs font-semibold text-stone-200 hover:bg-stone-800 disabled:opacity-40"
              title="Undo last action (Ctrl+Z)"
            >
              <Undo2 className="h-3.5 w-3.5" />
              Undo
            </button>

            <button
              type="button"
              onClick={() => setAddOpen(true)}
              className="dnd-btn-gold inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-extrabold"
            >
              <Plus className="h-4 w-4" />
              Quick Add
            </button>

            <button
              type="button"
              onClick={() => setPresetsOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/25 bg-[#1b1410] px-3 py-2 text-xs font-semibold text-stone-200 hover:bg-stone-800"
              title="Backup & Rest"
            >
              <FolderOpen className="h-3.5 w-3.5 text-emerald-400" />
              Backups
            </button>

            <button
              type="button"
              onClick={() => setConnOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/15 px-3 py-2 text-xs font-semibold text-amber-200 hover:bg-amber-500/25"
            >
              <Wifi className="h-3.5 w-3.5" />
              Wi-Fi / QR ({state?.connectedPlayers ?? 0})
            </button>

            <a
              href="/"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-lg border border-amber-500/25 bg-[#1b1410] px-2.5 py-2 text-xs font-semibold text-stone-200 hover:bg-stone-800"
              title="Open Player Display in new tab"
            >
              <ExternalLink className="h-3.5 w-3.5 text-amber-400" />
              Player View
            </a>
          </div>
        </div>

        {/* 3-Tab Navigation */}
        <div className="mx-auto flex max-w-7xl gap-2 border-t border-amber-500/15 px-4 py-2">
          <button
            type="button"
            onClick={() => setActiveTab('combat')}
            className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
              activeTab === 'combat'
                ? 'dnd-btn-gold'
                : 'text-stone-300 hover:bg-stone-800/70 hover:text-white'
            }`}
          >
            <Swords className="h-3.5 w-3.5" />
            Combat
            <span className="rounded-full bg-black/25 px-1.5 py-0.5 text-[10px]">
              {state?.combatants.length ?? 0}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('party')}
            className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
              activeTab === 'party'
                ? 'dnd-btn-gold'
                : 'text-stone-300 hover:bg-stone-800/70 hover:text-white'
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            Party
            <span className="rounded-full bg-black/25 px-1.5 py-0.5 text-[10px]">
              {state?.partyRoster.length ?? 0}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('bestiary')}
            className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
              activeTab === 'bestiary'
                ? 'dnd-btn-gold'
                : 'text-stone-300 hover:bg-stone-800/70 hover:text-white'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" />
            Bestiary &amp; Scenarios
            <span className="rounded-full bg-black/25 px-1.5 py-0.5 text-[10px]">
              {state?.scenarios.length ?? 0}
            </span>
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-4 px-4 py-5">
        {errorBanner && (
          <div className="flex items-center justify-between rounded-xl border border-red-500/50 bg-red-950/50 px-4 py-2.5 text-sm text-red-200">
            <span>{errorBanner}</span>
            <button
              type="button"
              onClick={() => setErrorBanner(null)}
              className="text-xs font-bold underline"
            >
              Dismiss
            </button>
          </div>
        )}

        {activeTab === 'combat' && (
          <>
            {!state || state.combatants.length === 0 ? (
              <div className="dnd-panel flex flex-col items-center justify-center rounded-2xl px-6 py-16 text-center">
                <D20Icon className="h-12 w-12 text-amber-500/60" />
                <h2 className="font-dnd mt-4 text-xl font-bold text-[#f7eedb]">
                  No Combatants in Initiative Yet
                </h2>
                <p className="mt-1 max-w-md text-sm text-stone-400">
                  Load your party from the <strong>Party</strong> tab, launch a fight from{' '}
                  <strong>Bestiary &amp; Scenarios</strong>, or use <strong>Quick Add</strong>.
                </p>
                <div className="mt-5 flex flex-wrap justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => setActiveTab('party')}
                    className="dnd-btn-gold inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold"
                  >
                    <Users className="h-4 w-4" />
                    Go to Party Tab
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('bestiary')}
                    className="dnd-btn-crimson inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold"
                  >
                    <BookOpen className="h-4 w-4" />
                    Launch a Scenario
                  </button>
                  <button
                    type="button"
                    onClick={() => setAddOpen(true)}
                    className="inline-flex items-center gap-2 rounded-xl border border-amber-500/35 bg-stone-900 px-4 py-2.5 text-sm font-semibold text-stone-200 hover:bg-stone-800"
                  >
                    <Plus className="h-4 w-4" />
                    Quick Add
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                {state.combatants.map((c) => (
                  <CombatantRowDm
                    key={c.id}
                    combatant={c}
                    isActive={state.combatActive && c.id === state.activeCombatantId}
                    onDamage={(id, amount) =>
                      runAction(`/api/dm/combatants/${id}/damage`, 'POST', { amount })
                    }
                    onHeal={(id, amount) =>
                      runAction(`/api/dm/combatants/${id}/heal`, 'POST', { amount })
                    }
                    onSetTempHp={(id, amount) =>
                      runAction(`/api/dm/combatants/${id}/temphp`, 'POST', { amount })
                    }
                    onPatch={(id, patch) =>
                      runAction(`/api/dm/combatants/${id}`, 'PATCH', patch)
                    }
                    onOpenConditions={(cb) => setCondTargetId(cb.id)}
                    onRemoveCondition={(id, name) =>
                      runAction(
                        `/api/dm/combatants/${id}/conditions/${encodeURIComponent(name)}`,
                        'DELETE',
                      )
                    }
                    onOpenEdit={(cb) => setEditTarget(cb)}
                    onDelete={(id) => runAction(`/api/dm/combatants/${id}`, 'DELETE')}
                  />
                ))}
              </div>
            )}

            {state && state.log.length > 0 && (
              <section className="dnd-panel rounded-xl">
                <button
                  type="button"
                  onClick={() => setLogOpen((o) => !o)}
                  className="flex w-full items-center justify-between px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-stone-400 hover:text-stone-200"
                >
                  <span className="inline-flex items-center gap-2">
                    <ScrollText className="h-4 w-4 text-amber-400" />
                    Combat Chronicle ({state.log.length})
                  </span>
                  {logOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                </button>
                {logOpen && (
                  <div className="max-h-52 space-y-1 overflow-y-auto border-t border-amber-500/15 px-4 py-2.5 text-xs">
                    {state.log.map((entry) => (
                      <div key={entry.id} className="flex gap-2 text-stone-300">
                        <span className="font-mono text-stone-500">{entry.timestamp}</span>
                        <span>{entry.text}</span>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}
          </>
        )}

        {activeTab === 'party' && state && (
          <PartyRosterTab
            roster={state.partyRoster}
            onLoadPartyToCombat={async (initiatives) => {
              await runAction('/api/dm/roster/load-to-combat', 'POST', {
                initiatives,
                replacePlayers: false,
                sortAfter: true,
                startCombat: false,
              });
              setActiveTab('combat');
            }}
            onAddHeroToCombat={async (rosterId, initiative) => {
              await runAction(`/api/dm/roster/${rosterId}/add-to-combat`, 'POST', {
                initiative,
              });
              setActiveTab('combat');
            }}
            onSyncFromCombat={() => runAction('/api/dm/roster/sync-from-combat')}
            onLongRest={() => runAction('/api/dm/party/long-rest')}
            onAddHero={(hero) => runAction('/api/dm/roster', 'POST', hero)}
            onUpdateHero={(id, patch) => runAction(`/api/dm/roster/${id}`, 'PATCH', patch)}
            onDeleteHero={(id) => runAction(`/api/dm/roster/${id}`, 'DELETE')}
          />
        )}

        {activeTab === 'bestiary' && state && (
          <BestiaryScenariosTab
            scenarios={state.scenarios}
            templates={state.enemyTemplates}
            onLaunchScenario={async (id) => {
              await runAction(`/api/dm/scenarios/${id}/launch`, 'POST', {
                includeParty: true,
                clearPreviousEnemies: true,
                rollInitiative: true,
                sortAfter: true,
              });
              setActiveTab('combat');
            }}
            onAddScenario={(sc) => runAction('/api/dm/scenarios', 'POST', sc)}
            onUpdateScenario={(id, sc) => runAction(`/api/dm/scenarios/${id}`, 'PATCH', sc)}
            onDeleteScenario={(id) => runAction(`/api/dm/scenarios/${id}`, 'DELETE')}
            onSpawnTemplate={async (id, count) => {
              await runAction(`/api/dm/bestiary/${id}/spawn`, 'POST', {
                count,
                rollInitiative: true,
                hidden: false,
              });
              setActiveTab('combat');
            }}
            onAddTemplate={(tpl) => runAction('/api/dm/bestiary', 'POST', tpl)}
            onUpdateTemplate={(id, tpl) => runAction(`/api/dm/bestiary/${id}`, 'PATCH', tpl)}
            onDeleteTemplate={(id) => runAction(`/api/dm/bestiary/${id}`, 'DELETE')}
          />
        )}
      </main>

      <AddCombatantModal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        onAddPlayer={(payload) => runAction('/api/dm/combatants', 'POST', payload)}
        onAddEnemies={(payload) => runAction('/api/dm/enemies/batch', 'POST', payload)}
      />

      <EditCombatantModal
        combatant={editTarget}
        onClose={() => setEditTarget(null)}
        onSave={(id, patch) => runAction(`/api/dm/combatants/${id}`, 'PATCH', patch)}
      />

      <ConditionsModal
        combatant={condTarget}
        onClose={() => setCondTargetId(null)}
        onToggleCondition={(id, name, rounds) =>
          runAction(`/api/dm/combatants/${id}/conditions`, 'POST', { name, rounds })
        }
      />

      {state && (
        <PartyPresetsModal
          open={presetsOpen}
          onClose={() => setPresetsOpen(false)}
          partyPresets={state.partyPresets}
          encounterPresets={state.encounterPresets}
          onLongRest={() => runAction('/api/dm/party/long-rest')}
          onSaveParty={(name) => runAction('/api/dm/presets/party', 'POST', { name })}
          onLoadParty={(id) => runAction(`/api/dm/presets/party/${id}/load`)}
          onDeleteParty={(id) => runAction(`/api/dm/presets/party/${id}`, 'DELETE')}
          onSaveEncounter={(name) =>
            runAction('/api/dm/presets/encounter', 'POST', { name })
          }
          onLoadEncounter={(id, append) =>
            runAction(`/api/dm/presets/encounter/${id}/load`, 'POST', { append })
          }
          onDeleteEncounter={(id) =>
            runAction(`/api/dm/presets/encounter/${id}`, 'DELETE')
          }
          onExportBackup={handleExport}
          onImportBackup={(data) => runAction('/api/dm/import', 'POST', data)}
        />
      )}

      {state && (
        <ConnectionModal
          open={connOpen}
          onClose={() => setConnOpen(false)}
          connectedPlayers={state.connectedPlayers}
          settings={state.settings}
          onSaveSettings={(patch) => runAction('/api/dm/settings', 'PATCH', patch)}
        />
      )}

      <ConcentrationToast
        alert={alert}
        onDismiss={() => setAlert(null)}
        onDropConcentration={(id) =>
          void runAction(`/api/dm/combatants/${id}`, 'PATCH', {
            concentration: false,
            concentrationSpell: '',
          })
        }
      />
    </div>
  );
}
