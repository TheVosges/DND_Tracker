package model

type CombatantKind string

const (
	KindPlayer CombatantKind = "player"
	KindEnemy  CombatantKind = "enemy"
)

type DeathSaves struct {
	Successes int `json:"successes"`
	Failures  int `json:"failures"`
}

type ActiveCondition struct {
	Name         string `json:"name"`
	Rounds       int    `json:"rounds"` // 0 = indefinite, >0 = decrements after each round
	TickOnTurnID string `json:"tickOnTurnId,omitempty"`
}

type AbilityScores struct {
	Str int `json:"str"`
	Dex int `json:"dex"`
	Con int `json:"con"`
	Int int `json:"int"`
	Wis int `json:"wis"`
	Cha int `json:"cha"`
}

type Combatant struct {
	ID                 string            `json:"id"`
	Name               string            `json:"name"`
	Kind               CombatantKind     `json:"kind"`
	Subtitle           string            `json:"subtitle"`
	MaxHP              int               `json:"maxHp"`
	CurrentHP          int               `json:"currentHp"`
	TempHP             int               `json:"tempHp"`
	DamageDealt        int               `json:"damageDealt"`
	AC                 int               `json:"ac"`
	Initiative         int               `json:"initiative"`
	InitBonus          int               `json:"initBonus"`
	PassivePerception  int               `json:"passivePerception"`
	Speed              string            `json:"speed,omitempty"`
	Portrait           string            `json:"portrait,omitempty"`
	AbilityScores      *AbilityScores    `json:"abilityScores,omitempty"`
	SavingThrows       string            `json:"savingThrows,omitempty"`
	Features           string            `json:"features,omitempty"`
	Concentration      bool              `json:"concentration"`
	ConcentrationSpell string            `json:"concentrationSpell"`
	Conditions         []ActiveCondition `json:"conditions"`
	DeathSaves         DeathSaves        `json:"deathSaves"`
	Hidden             bool              `json:"hidden"`
	IsDefeated         bool              `json:"isDefeated"`
	Notes              string            `json:"notes"`
}

type EnemyTemplate struct {
	ID        string `json:"id"`
	Name      string `json:"name"`
	Subtitle  string `json:"subtitle"`
	MaxHP     int    `json:"maxHp"`
	AC        int    `json:"ac"`
	InitBonus int    `json:"initBonus"`
	Portrait  string `json:"portrait,omitempty"`
	Notes     string `json:"notes"`
}

type ScenarioEnemy struct {
	TemplateID string `json:"templateId,omitempty"`
	Name       string `json:"name"`
	Subtitle   string `json:"subtitle"`
	Count      int    `json:"count"`
	MaxHP      int    `json:"maxHp"`
	AC         int    `json:"ac"`
	InitBonus  int    `json:"initBonus"`
	Hidden     bool   `json:"hidden"`
	Portrait   string `json:"portrait,omitempty"`
	Notes      string `json:"notes"`
}

type Scenario struct {
	ID          string          `json:"id"`
	Name        string          `json:"name"`
	Description string          `json:"description"`
	Enemies     []ScenarioEnemy `json:"enemies"`
}

type LogEntry struct {
	ID        string `json:"id"`
	Timestamp string `json:"timestamp"`
	Text      string `json:"text"`
	Category  string `json:"category"`
}

type ConcentrationAlert struct {
	CombatantID   string `json:"combatantId"`
	CombatantName string `json:"combatantName"`
	Spell         string `json:"spell"`
	Damage        int    `json:"damage"`
	DC            int    `json:"dc"`
}

type PartyPreset struct {
	ID      string      `json:"id"`
	Name    string      `json:"name"`
	Members []Combatant `json:"members"`
}

type EncounterPreset struct {
	ID      string      `json:"id"`
	Name    string      `json:"name"`
	Enemies []Combatant `json:"enemies"`
}

type Settings struct {
	SkipDefeatedEnemies bool   `json:"skipDefeatedEnemies"`
	AllowRemoteDM       bool   `json:"allowRemoteDm"`
	RemotePin           string `json:"remotePin"`
}

type CombatState struct {
	EncounterName     string            `json:"encounterName"`
	CombatActive      bool              `json:"combatActive"`
	Round             int               `json:"round"`
	ActiveCombatantID string            `json:"activeCombatantId"`
	Combatants        []Combatant       `json:"combatants"`
	PartyRoster       []Combatant       `json:"partyRoster"`
	EnemyTemplates    []EnemyTemplate   `json:"enemyTemplates"`
	Scenarios         []Scenario        `json:"scenarios"`
	Log               []LogEntry        `json:"log"`
	PartyPresets      []PartyPreset     `json:"partyPresets"`
	EncounterPresets  []EncounterPreset `json:"encounterPresets"`
	Settings          Settings          `json:"settings"`
	Version           int64             `json:"version"`
}

// PublicCombatant is strictly projected for the Player Display.
// Enemy HP, AC, Notes, and DeathSaves are omitted (nil pointers with omitempty).
type PublicCombatant struct {
	ID                 string            `json:"id"`
	Name               string            `json:"name"`
	Kind               CombatantKind     `json:"kind"`
	Subtitle           string            `json:"subtitle"`
	Portrait           string            `json:"portrait,omitempty"`
	Initiative         int               `json:"initiative"`
	Concentration      bool              `json:"concentration"`
	ConcentrationSpell string            `json:"concentrationSpell"`
	Conditions         []ActiveCondition `json:"conditions"`
	IsDefeated         bool              `json:"isDefeated"`

	// Player-only fields
	MaxHP      *int        `json:"maxHp,omitempty"`
	CurrentHP  *int        `json:"currentHp,omitempty"`
	TempHP     *int        `json:"tempHp,omitempty"`
	AC         *int        `json:"ac,omitempty"`
	DeathSaves *DeathSaves `json:"deathSaves,omitempty"`

	// Enemy-only field
	DamageDealt *int `json:"damageDealt,omitempty"`
}

type PublicState struct {
	EncounterName     string            `json:"encounterName"`
	CombatActive      bool              `json:"combatActive"`
	Round             int               `json:"round"`
	ActiveCombatantID string            `json:"activeCombatantId"`
	NextCombatantID   string            `json:"nextCombatantId"`
	Combatants        []PublicCombatant `json:"combatants"`
	Version           int64             `json:"version"`
}

type DMState struct {
	CombatState
	UndoCount        int                 `json:"undoCount"`
	ConnectedPlayers int                 `json:"connectedPlayers"`
	LastAlert        *ConcentrationAlert `json:"lastAlert,omitempty"`
}
