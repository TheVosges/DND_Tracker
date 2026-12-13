import { AlertTriangle, X } from 'lucide-react';
import type { ConcentrationAlert } from '../types/combat';

interface ConcentrationToastProps {
  alert: ConcentrationAlert | null;
  onDismiss: () => void;
  onDropConcentration: (combatantId: string) => void;
}

export function ConcentrationToast({
  alert,
  onDismiss,
  onDropConcentration,
}: ConcentrationToastProps) {
  if (!alert) return null;

  return (
    <div className="fixed bottom-4 right-4 z-50 max-w-md rounded-xl border border-amber-500/70 bg-slate-900/95 p-4 shadow-2xl shadow-amber-950/50 backdrop-blur">
      <div className="flex items-start gap-3">
        <div className="rounded-lg bg-amber-500/20 p-2 text-amber-400">
          <AlertTriangle className="h-5 w-5" />
        </div>
        <div className="flex-1">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-sm font-bold uppercase tracking-wide text-amber-300">
              Concentration Check — DC {alert.dc} CON Save
            </h4>
            <button
              onClick={onDismiss}
              className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-200"
              aria-label="Dismiss"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <p className="mt-1 text-sm text-slate-200">
            <span className="font-semibold text-white">{alert.combatantName}</span> took{' '}
            <span className="font-semibold text-rose-400">{alert.damage}</span> damage
            {alert.spell ? (
              <>
                {' '}
                while concentrating on <span className="font-semibold text-sky-300">{alert.spell}</span>
              </>
            ) : (
              ' while concentrating'
            )}
            .
          </p>
          <div className="mt-3 flex items-center gap-2">
            <button
              onClick={onDismiss}
              className="rounded-md bg-emerald-600/20 px-3 py-1 text-xs font-semibold text-emerald-300 ring-1 ring-emerald-500/40 hover:bg-emerald-600/30"
            >
              Succeeded (Keep)
            </button>
            <button
              onClick={() => {
                onDropConcentration(alert.combatantId);
                onDismiss();
              }}
              className="rounded-md bg-rose-600/20 px-3 py-1 text-xs font-semibold text-rose-300 ring-1 ring-rose-500/40 hover:bg-rose-600/30"
            >
              Failed (Drop Concentration)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
