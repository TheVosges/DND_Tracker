export interface ConditionDef {
  name: string;
  summary: string;
  color: string;
}

export const DND_CONDITIONS: ConditionDef[] = [
  {
    name: 'Blinded',
    summary: "Can't see; auto-fails sight checks. Attacks against have advantage; own attacks have disadvantage.",
    color: 'bg-slate-700 text-slate-200 border-slate-500',
  },
  {
    name: 'Charmed',
    summary: "Can't attack charmer; charmer has advantage on social ability checks.",
    color: 'bg-pink-950/70 text-pink-200 border-pink-500/60',
  },
  {
    name: 'Deafened',
    summary: "Can't hear and automatically fails any ability check that requires hearing.",
    color: 'bg-slate-700 text-slate-200 border-slate-500',
  },
  {
    name: 'Frightened',
    summary: 'Disadvantage on ability checks and attack rolls while source of fear is in sight; cannot willingly move closer.',
    color: 'bg-purple-950/70 text-purple-200 border-purple-500/60',
  },
  {
    name: 'Grappled',
    summary: 'Speed becomes 0 and cannot benefit from any bonus to speed.',
    color: 'bg-orange-950/70 text-orange-200 border-orange-500/60',
  },
  {
    name: 'Incapacitated',
    summary: "Can't take actions or reactions.",
    color: 'bg-amber-950/70 text-amber-200 border-amber-500/60',
  },
  {
    name: 'Invisible',
    summary: 'Impossible to see without magic/special sense. Attacks have advantage; attacks against have disadvantage.',
    color: 'bg-sky-950/70 text-sky-200 border-sky-500/60',
  },
  {
    name: 'Paralyzed',
    summary: 'Incapacitated, cannot move or speak. Auto-fails STR/DEX saves; hits within 5 ft are critical hits.',
    color: 'bg-yellow-950/70 text-yellow-200 border-yellow-500/60',
  },
  {
    name: 'Petrified',
    summary: 'Turned to stone; incapacitated, resistant to all damage, immune to poison and disease.',
    color: 'bg-stone-800 text-stone-200 border-stone-500',
  },
  {
    name: 'Poisoned',
    summary: 'Disadvantage on attack rolls and ability checks.',
    color: 'bg-emerald-950/70 text-emerald-200 border-emerald-500/60',
  },
  {
    name: 'Prone',
    summary: 'Only movement is crawling; disadvantage on attacks. Melee attacks within 5 ft have advantage; ranged have disadvantage.',
    color: 'bg-amber-950/70 text-amber-200 border-amber-500/60',
  },
  {
    name: 'Restrained',
    summary: 'Speed 0; disadvantage on attacks and DEX saves; attacks against have advantage.',
    color: 'bg-orange-950/70 text-orange-200 border-orange-500/60',
  },
  {
    name: 'Stunned',
    summary: 'Incapacitated, cannot move, can speak only falteringly. Auto-fails STR/DEX saves; attacks against have advantage.',
    color: 'bg-indigo-950/70 text-indigo-200 border-indigo-500/60',
  },
  {
    name: 'Unconscious',
    summary: 'Incapacitated, drops held items, falls prone. Auto-fails STR/DEX saves; melee hits within 5 ft are crits.',
    color: 'bg-rose-950/80 text-rose-200 border-rose-500/60',
  },
  {
    name: 'Exhaustion',
    summary: 'Cumulative penalties: 1 Disadv checks, 2 Half speed, 3 Disadv atk/save, 4 Half max HP, 5 Speed 0, 6 Death.',
    color: 'bg-red-950/70 text-red-200 border-red-500/60',
  },
];

export function getConditionDef(name: string): ConditionDef | undefined {
  const lower = name.toLowerCase();
  return DND_CONDITIONS.find((c) => c.name.toLowerCase() === lower);
}
