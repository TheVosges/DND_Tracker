export type CombatantKind = 'player' | 'enemy';

export interface DeathSaves {
  successes: number;
  failures: number;
}

export interface ActiveCondition {
  name: string;
  rounds: number; // 0 = indefinite, >0 = rounds left
  tickOnTurnId?: string;
}

export interface AbilityScores {
  str: number;
  dex: number;
  con: number;
  int: number;
  wis: number;
  cha: number;
}

export interface Combatant {
  id: string;
  name: string;
  kind: CombatantKind;
  subtitle: string;
  maxHp: number;
  currentHp: number;
  tempHp: number;
  damageDealt: number;
  ac: number;
  initiative: number;
  initBonus: number;
  passivePerception: number;
  speed?: string;
  portrait?: string;
  abilityScores?: AbilityScores;
  savingThrows?: string;
  features?: string;
  concentration: boolean;
  concentrationSpell: string;
  conditions: ActiveCondition[];
  deathSaves: DeathSaves;
  hidden: boolean;
  isDefeated: boolean;
  notes: string;
}

export interface EnemyTemplate {
  id: string;
  name: string;
  subtitle: string;
  maxHp: number;
  ac: number;
  initBonus: number;
  portrait?: string;
  notes: string;
}

export interface ScenarioEnemy {
  templateId?: string;
  name: string;
  subtitle: string;
  count: number;
  maxHp: number;
  ac: number;
  initBonus: number;
  hidden: boolean;
  portrait?: string;
  notes: string;
}

export interface Scenario {
  id: string;
  name: string;
  description: string;
  enemies: ScenarioEnemy[];
}

export interface PublicCombatant {
  id: string;
  name: string;
  kind: CombatantKind;
  subtitle: string;
  portrait?: string;
  initiative: number;
  concentration: boolean;
  concentrationSpell: string;
  conditions: ActiveCondition[];
  isDefeated: boolean;
  // Player-only
  maxHp?: number;
  currentHp?: number;
  tempHp?: number;
  ac?: number;
  deathSaves?: DeathSaves;
  // Enemy-only
  damageDealt?: number;
}

export interface LogEntry {
  id: string;
  timestamp: string;
  text: string;
  category: string;
}

export interface ConcentrationAlert {
  combatantId: string;
  combatantName: string;
  spell: string;
  damage: number;
  dc: number;
}

export interface PartyPreset {
  id: string;
  name: string;
  members: Combatant[];
}

export interface EncounterPreset {
  id: string;
  name: string;
  enemies: Combatant[];
}

export interface Settings {
  skipDefeatedEnemies: boolean;
  allowRemoteDm: boolean;
  remotePin: string;
}

export interface DMState {
  encounterName: string;
  combatActive: boolean;
  round: number;
  activeCombatantId: string;
  combatants: Combatant[];
  partyRoster: Combatant[];
  enemyTemplates: EnemyTemplate[];
  scenarios: Scenario[];
  log: LogEntry[];
  partyPresets: PartyPreset[];
  encounterPresets: EncounterPreset[];
  settings: Settings;
  version: number;
  undoCount: number;
  connectedPlayers: number;
  lastAlert?: ConcentrationAlert;
}

export interface PublicState {
  encounterName: string;
  combatActive: boolean;
  round: number;
  activeCombatantId: string;
  nextCombatantId: string;
  combatants: PublicCombatant[];
  version: number;
}

export interface ServerInfo {
  port: number;
  primaryLanUrl: string;
  localhostDmUrl: string;
  allLanUrls: string[];
  connectedPlayers: number;
  isLocalClient: boolean;
  remoteDmEnabled: boolean;
}
