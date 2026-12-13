export function D20Icon({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <polygon points="12 2 21 7 21 17 12 22 3 17 3 7 12 2" />
      <polyline points="12 2 12 9 21 7" />
      <polyline points="12 9 3 7" />
      <polygon points="12 9 18 15.5 6 15.5 12 9" />
      <line x1="6" y1="15.5" x2="3" y2="17" />
      <line x1="18" y1="15.5" x2="21" y2="17" />
      <line x1="12" y1="22" x2="12" y2="15.5" />
    </svg>
  );
}

export function OrnateDivider({ label }: { label?: string }) {
  return (
    <div className="flex items-center gap-3 text-amber-500/45">
      <div className="h-px flex-1 bg-gradient-to-r from-transparent via-amber-500/40 to-amber-500/60" />
      <span className="font-dnd flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.2em] text-amber-400/85">
        <span className="text-[9px]">◆</span>
        {label ? <span>{label}</span> : null}
        {label ? <span className="text-[9px]">◆</span> : null}
      </span>
      <div className="h-px flex-1 bg-gradient-to-l from-transparent via-amber-500/40 to-amber-500/60" />
    </div>
  );
}
