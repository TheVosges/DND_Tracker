import { useRef, useState } from 'react';
import { Download, HeartPulse, Plus, Trash2, Upload, Users, Swords, X } from 'lucide-react';
import type { EncounterPreset, PartyPreset } from '../types/combat';

interface PartyPresetsModalProps {
  open: boolean;
  onClose: () => void;
  partyPresets: PartyPreset[];
  encounterPresets: EncounterPreset[];
  onLongRest: () => Promise<void>;
  onSaveParty: (name: string) => Promise<void>;
  onLoadParty: (id: string) => Promise<void>;
  onDeleteParty: (id: string) => Promise<void>;
  onSaveEncounter: (name: string) => Promise<void>;
  onLoadEncounter: (id: string, append: boolean) => Promise<void>;
  onDeleteEncounter: (id: string) => Promise<void>;
  onExportBackup: () => Promise<void>;
  onImportBackup: (data: unknown) => Promise<void>;
}

export function PartyPresetsModal({
  open,
  onClose,
  partyPresets,
  encounterPresets,
  onLongRest,
  onSaveParty,
  onLoadParty,
  onDeleteParty,
  onSaveEncounter,
  onLoadEncounter,
  onDeleteEncounter,
  onExportBackup,
  onImportBackup,
}: PartyPresetsModalProps) {
  const [partyName, setPartyName] = useState('');
  const [encounterName, setEncounterName] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!open) return null;

  const handleSaveParty = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!partyName.trim()) return;
    await onSaveParty(partyName.trim());
    setPartyName('');
    setStatusMsg('Party preset saved.');
  };

  const handleSaveEncounter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!encounterName.trim()) return;
    await onSaveEncounter(encounterName.trim());
    setEncounterName('');
    setStatusMsg('Encounter preset saved.');
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      await onImportBackup(parsed);
      setStatusMsg('Campaign backup imported!');
    } catch {
      setStatusMsg('Invalid JSON backup file.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <h3 className="text-lg font-bold text-white">Party, Encounters &amp; Backups</h3>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-6 p-5">
          {statusMsg && (
            <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs font-medium text-amber-200">
              {statusMsg}
            </div>
          )}

          {/* Quick Rest & Backup Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/60 p-3">
            <button
              type="button"
              onClick={async () => {
                await onLongRest();
                setStatusMsg('Party restored via Long Rest!');
              }}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-600/20 px-3.5 py-2 text-sm font-semibold text-emerald-300 ring-1 ring-emerald-500/40 hover:bg-emerald-600/30"
            >
              <HeartPulse className="h-4 w-4" />
              Long Rest Party
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void onExportBackup()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700"
              >
                <Download className="h-4 w-4" />
                Export JSON
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700"
              >
                <Upload className="h-4 w-4" />
                Import JSON
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json"
                className="hidden"
                onChange={handleFileChange}
              />
            </div>
          </div>

          {/* Party Presets */}
          <section className="space-y-3">
            <div className="flex items-center gap-2 text-sm font-bold text-emerald-400">
              <Users className="h-4 w-4" />
              Party Presets
            </div>
            <form onSubmit={handleSaveParty} className="flex gap-2">
              <input
                value={partyName}
                onChange={(e) => setPartyName(e.target.value)}
                placeholder="Save current players as party preset..."
                className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-emerald-500"
              >
                <Plus className="h-4 w-4" />
                Save Party
              </button>
            </form>

            {partyPresets.length === 0 ? (
              <p className="text-xs text-slate-500">No saved party presets yet.</p>
            ) : (
              <div className="space-y-2">
                {partyPresets.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950/50 px-3 py-2"
                  >
                    <div>
                      <div className="text-sm font-semibold text-white">{p.name}</div>
                      <div className="text-xs text-slate-400">
                        {p.members.length} members:{' '}
                        {p.members.map((m) => m.name).join(', ')}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          await onLoadParty(p.id);
                          onClose();
                        }}
                        className="rounded-md bg-emerald-600/20 px-3 py-1 text-xs font-semibold text-emerald-300 hover:bg-emerald-600/30"
                      >
                        Load
                      </button>
                      <button
                        type="button"
                        onClick={() => void onDeleteParty(p.id)}
                        className="rounded-md p-1.5 text-slate-500 hover:bg-rose-950/60 hover:text-rose-400"
                        title="Delete preset"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Encounter Presets */}
          <section className="space-y-3 border-t border-slate-800 pt-4">
            <div className="flex items-center gap-2 text-sm font-bold text-rose-400">
              <Swords className="h-4 w-4" />
              Encounter Presets (Enemies)
            </div>
            <form onSubmit={handleSaveEncounter} className="flex gap-2">
              <input
                value={encounterName}
                onChange={(e) => setEncounterName(e.target.value)}
                placeholder="Save current enemies as encounter (e.g., Goblin Ambush)..."
                className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-rose-500 focus:outline-none"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-rose-500"
              >
                <Plus className="h-4 w-4" />
                Save Encounter
              </button>
            </form>

            {encounterPresets.length === 0 ? (
              <p className="text-xs text-slate-500">No saved encounter presets yet.</p>
            ) : (
              <div className="space-y-2">
                {encounterPresets.map((ep) => (
                  <div
                    key={ep.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950/50 px-3 py-2"
                  >
                    <div>
                      <div className="text-sm font-semibold text-white">{ep.name}</div>
                      <div className="text-xs text-slate-400">
                        {ep.enemies.length} enemies:{' '}
                        {ep.enemies.map((en) => en.name).join(', ')}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={async () => {
                          await onLoadEncounter(ep.id, false);
                          onClose();
                        }}
                        className="rounded-md bg-rose-600/20 px-2.5 py-1 text-xs font-semibold text-rose-300 hover:bg-rose-600/30"
                        title="Replace current enemies"
                      >
                        Load
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await onLoadEncounter(ep.id, true);
                          onClose();
                        }}
                        className="rounded-md bg-slate-800 px-2.5 py-1 text-xs font-semibold text-slate-300 hover:bg-slate-700"
                        title="Add alongside current enemies"
                      >
                        + Append
                      </button>
                      <button
                        type="button"
                        onClick={() => void onDeleteEncounter(ep.id)}
                        className="rounded-md p-1.5 text-slate-500 hover:bg-rose-950/60 hover:text-rose-400"
                        title="Delete encounter"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
