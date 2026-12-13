import { useEffect, useState } from 'react';
import { Check, Copy, Lock, MonitorSmartphone, Wifi, X } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import type { ServerInfo, Settings } from '../types/combat';

interface ConnectionModalProps {
  open: boolean;
  onClose: () => void;
  connectedPlayers: number;
  settings: Settings;
  onSaveSettings: (patch: {
    skipDefeatedEnemies?: boolean;
    allowRemoteDm?: boolean;
    remotePin?: string;
  }) => Promise<void>;
}

export function ConnectionModal({
  open,
  onClose,
  connectedPlayers,
  settings,
  onSaveSettings,
}: ConnectionModalProps) {
  const [info, setInfo] = useState<ServerInfo | null>(null);
  const [copied, setCopied] = useState(false);
  const [skipDefeated, setSkipDefeated] = useState(settings.skipDefeatedEnemies);
  const [allowRemote, setAllowRemote] = useState(settings.allowRemoteDm);
  const [pin, setPin] = useState(settings.remotePin || '');
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setSkipDefeated(settings.skipDefeatedEnemies);
    setAllowRemote(settings.allowRemoteDm);
    setPin(settings.remotePin || '');
  }, [settings]);

  useEffect(() => {
    if (!open) return;
    fetch('/api/info', { cache: 'no-store' })
      .then((r) => r.json())
      .then((data: ServerInfo) => setInfo(data))
      .catch(() => {});
  }, [open]);

  if (!open) return null;

  const primaryUrl = info?.primaryLanUrl ?? window.location.origin;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(primaryUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedPin = pin.trim();
    if (allowRemote && cleanedPin.length < 4) {
      return;
    }
    await onSaveSettings({
      skipDefeatedEnemies: skipDefeated,
      allowRemoteDm: allowRemote,
      remotePin: cleanedPin,
    });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <Wifi className="h-5 w-5 text-sky-400" />
            <h3 className="text-lg font-bold text-white">Wi-Fi Player Display &amp; Settings</h3>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-5 p-5">
          {/* QR + URL */}
          <div className="flex flex-col items-center gap-5 rounded-xl border border-slate-800 bg-slate-950/70 p-4 sm:flex-row">
            <div className="shrink-0 rounded-xl bg-white p-3">
              <QRCodeSVG value={primaryUrl} size={148} level="M" />
            </div>
            <div className="flex-1 space-y-2 text-center sm:text-left">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-sky-500/15 px-2.5 py-0.5 text-xs font-semibold text-sky-300">
                <MonitorSmartphone className="h-3.5 w-3.5" />
                {connectedPlayers} Player {connectedPlayers === 1 ? 'screen' : 'screens'} connected
              </div>
              <p className="text-xs text-slate-400">
                Open this URL on a TV, tablet, or players&apos; phones on the same Wi-Fi:
              </p>
              <div className="flex items-center gap-2">
                <code className="flex-1 truncate rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm font-bold text-amber-300">
                  {primaryUrl}
                </code>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700"
                >
                  {copied ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
              </div>
              {info && info.allLanUrls.length > 1 && (
                <div className="pt-1 text-[11px] text-slate-500">
                  Other adapters:{' '}
                  {info.allLanUrls.slice(1).map((u) => (
                    <span key={u} className="mr-2 font-mono text-slate-400">
                      {u}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Firewall tip */}
          <div className="rounded-lg border border-sky-500/30 bg-sky-950/25 px-3.5 py-2.5 text-xs text-sky-200">
            <strong>Wi-Fi Tip:</strong> If another device cannot connect, make sure you clicked{' '}
            <strong>Allow</strong> on the Windows Defender Firewall prompt (Private networks) and that
            your Wi-Fi is not a Guest network with AP/client isolation enabled.
          </div>

          {/* Settings */}
          <form onSubmit={handleSaveSettings} className="space-y-3 border-t border-slate-800 pt-4">
            <h4 className="flex items-center gap-2 text-sm font-bold text-slate-200">
              <Lock className="h-4 w-4 text-amber-400" />
              Tabletop &amp; Access Settings
            </h4>

            <label className="flex cursor-pointer items-center gap-2.5 text-sm text-slate-300">
              <input
                type="checkbox"
                checked={skipDefeated}
                onChange={(e) => setSkipDefeated(e.target.checked)}
                className="rounded border-slate-600 bg-slate-800 text-amber-500"
              />
              Automatically skip defeated enemies on Next/Prev Turn
            </label>

            <div className="rounded-xl border border-slate-800 bg-slate-950/50 p-3 space-y-2.5">
              <label className="flex cursor-pointer items-center gap-2.5 text-sm text-slate-300">
                <input
                  type="checkbox"
                  checked={allowRemote}
                  onChange={(e) => setAllowRemote(e.target.checked)}
                  className="rounded border-slate-600 bg-slate-800 text-amber-500"
                />
                Allow Remote DM access from another device over Wi-Fi (PIN required)
              </label>

              {allowRemote && (
                <div className="flex items-center gap-3 pl-6">
                  <label className="text-xs text-slate-400">DM PIN (min 4 chars):</label>
                  <input
                    type="text"
                    required
                    minLength={4}
                    value={pin}
                    onChange={(e) => setPin(e.target.value)}
                    placeholder="e.g., 1234"
                    className="w-28 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-sm font-mono text-white focus:border-amber-500 focus:outline-none"
                  />
                </div>
              )}
            </div>

            <div className="flex items-center justify-between pt-1">
              <span className="text-xs text-emerald-400">
                {savedNotice ? 'Settings saved!' : ''}
              </span>
              <button
                type="submit"
                className="rounded-lg bg-amber-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-amber-400"
              >
                Save Settings
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
