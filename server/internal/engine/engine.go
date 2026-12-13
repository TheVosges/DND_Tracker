package engine

import (
	"crypto/rand"
	"encoding/hex"
	"errors"
	"fmt"
	"math/big"
	"sort"
	"strings"
	"sync"
	"time"

	"dnd-tracker/internal/model"
)

const (
	maxUndoStack = 30
	maxLogItems  = 100
)

var (
	ErrNotFound      = errors.New("combatant or preset not found")
	ErrNothingToUndo = errors.New("nothing to undo")
	ErrInvalidAmount = errors.New("amount must be non-negative")
)

type CombatantPatch struct {
	Name               *string           `json:"name"`
	Subtitle           *string           `json:"subtitle"`
	MaxHP              *int              `json:"maxHp"`
	CurrentHP          *int              `json:"currentHp"`
	TempHP             *int              `json:"tempHp"`
	DamageDealt        *int              `json:"damageDealt"`
	AC                 *int              `json:"ac"`
	Initiative         *int              `json:"initiative"`
	InitBonus          *int              `json:"initBonus"`
	PassivePerception  *int                 `json:"passivePerception"`
	Speed              *string              `json:"speed"`
	Portrait           *string              `json:"portrait"`
	AbilityScores      *model.AbilityScores `json:"abilityScores"`
	SavingThrows       *string              `json:"savingThrows"`
	Features           *string              `json:"features"`
	Concentration      *bool                `json:"concentration"`
	ConcentrationSpell *string           `json:"concentrationSpell"`
	DeathSaves         *model.DeathSaves `json:"deathSaves"`
	Hidden             *bool             `json:"hidden"`
	IsDefeated         *bool             `json:"isDefeated"`
	Notes              *string           `json:"notes"`
}

type Engine struct {
	mu        sync.RWMutex
	state     model.CombatState
	undoStack []model.CombatState
	lastAlert *model.ConcentrationAlert
	onSave    func(model.CombatState)
}

func New(initial *model.CombatState, onSave func(model.CombatState)) *Engine {
	var state model.CombatState
	if initial != nil {
		state = cloneState(*initial)
	} else {
		state = defaultState()
	}
	ensureSlices(&state)
	return &Engine{
		state:  state,
		onSave: onSave,
	}
}

func defaultState() model.CombatState {
	return model.CombatState{
		EncounterName:    "New Encounter",
		CombatActive:     false,
		Round:            1,
		Combatants:       []model.Combatant{},
		PartyRoster:      DefaultPartyRoster(),
		EnemyTemplates:   DefaultEnemyTemplates(),
		Scenarios:        DefaultScenarios(),
		Log:              []model.LogEntry{},
		PartyPresets:     []model.PartyPreset{},
		EncounterPresets: []model.EncounterPreset{},
		Settings: model.Settings{
			SkipDefeatedEnemies: true,
			AllowRemoteDM:       false,
		},
		Version: 1,
	}
}

func ensureSlices(s *model.CombatState) {
	if s.Combatants == nil {
		s.Combatants = []model.Combatant{}
	}
	for i := range s.Combatants {
		if s.Combatants[i].Conditions == nil {
			s.Combatants[i].Conditions = []model.ActiveCondition{}
		}
	}
	if s.PartyRoster == nil {
		s.PartyRoster = DefaultPartyRoster()
	}
	for i := range s.PartyRoster {
		if s.PartyRoster[i].Conditions == nil {
			s.PartyRoster[i].Conditions = []model.ActiveCondition{}
		}
		if s.PartyRoster[i].Portrait == "" {
			if p, ok := defaultPortraitByHeroID[s.PartyRoster[i].ID]; ok {
				s.PartyRoster[i].Portrait = p
			}
		}
	}
	if s.EnemyTemplates == nil {
		s.EnemyTemplates = DefaultEnemyTemplates()
	}
	if s.Scenarios == nil {
		s.Scenarios = DefaultScenarios()
	}
	for i := range s.Scenarios {
		if s.Scenarios[i].Enemies == nil {
			s.Scenarios[i].Enemies = []model.ScenarioEnemy{}
		}
	}
	if s.Log == nil {
		s.Log = []model.LogEntry{}
	}
	if s.PartyPresets == nil {
		s.PartyPresets = []model.PartyPreset{}
	}
	for i := range s.PartyPresets {
		if s.PartyPresets[i].Members == nil {
			s.PartyPresets[i].Members = []model.Combatant{}
		}
	}
	if s.EncounterPresets == nil {
		s.EncounterPresets = []model.EncounterPreset{}
	}
	for i := range s.EncounterPresets {
		if s.EncounterPresets[i].Enemies == nil {
			s.EncounterPresets[i].Enemies = []model.Combatant{}
		}
	}
	if s.Round < 1 {
		s.Round = 1
	}
	if s.EncounterName == "" {
		s.EncounterName = "New Encounter"
	}
}

func newID() string {
	b := make([]byte, 8)
	if _, err := rand.Read(b); err != nil {
		return fmt.Sprintf("%d", time.Now().UnixNano())
	}
	return hex.EncodeToString(b)
}

func rollD20() int {
	n, err := rand.Int(rand.Reader, big.NewInt(20))
	if err != nil {
		return int(time.Now().UnixNano()%20) + 1
	}
	return int(n.Int64()) + 1
}

func cloneState(s model.CombatState) model.CombatState {
	c := s
	if s.Combatants != nil {
		c.Combatants = make([]model.Combatant, len(s.Combatants))
		for i, cb := range s.Combatants {
			c.Combatants[i] = cloneCombatant(cb)
		}
	}
	if s.PartyRoster != nil {
		c.PartyRoster = make([]model.Combatant, len(s.PartyRoster))
		for i, cb := range s.PartyRoster {
			c.PartyRoster[i] = cloneCombatant(cb)
		}
	}
	if s.EnemyTemplates != nil {
		c.EnemyTemplates = make([]model.EnemyTemplate, len(s.EnemyTemplates))
		copy(c.EnemyTemplates, s.EnemyTemplates)
	}
	if s.Scenarios != nil {
		c.Scenarios = make([]model.Scenario, len(s.Scenarios))
		for i, sc := range s.Scenarios {
			csc := sc
			if sc.Enemies != nil {
				csc.Enemies = make([]model.ScenarioEnemy, len(sc.Enemies))
				copy(csc.Enemies, sc.Enemies)
			} else {
				csc.Enemies = []model.ScenarioEnemy{}
			}
			c.Scenarios[i] = csc
		}
	}
	if s.Log != nil {
		c.Log = make([]model.LogEntry, len(s.Log))
		copy(c.Log, s.Log)
	}
	if s.PartyPresets != nil {
		c.PartyPresets = make([]model.PartyPreset, len(s.PartyPresets))
		for i, p := range s.PartyPresets {
			cp := p
			cp.Members = make([]model.Combatant, len(p.Members))
			for j, m := range p.Members {
				cp.Members[j] = cloneCombatant(m)
			}
			c.PartyPresets[i] = cp
		}
	}
	if s.EncounterPresets != nil {
		c.EncounterPresets = make([]model.EncounterPreset, len(s.EncounterPresets))
		for i, ep := range s.EncounterPresets {
			cep := ep
			cep.Enemies = make([]model.Combatant, len(ep.Enemies))
			for j, en := range ep.Enemies {
				cep.Enemies[j] = cloneCombatant(en)
			}
			c.EncounterPresets[i] = cep
		}
	}
	return c
}

func cloneCombatant(cb model.Combatant) model.Combatant {
	out := cb
	if cb.Conditions != nil {
		out.Conditions = make([]model.ActiveCondition, len(cb.Conditions))
		copy(out.Conditions, cb.Conditions)
	} else {
		out.Conditions = []model.ActiveCondition{}
	}
	if cb.AbilityScores != nil {
		as := *cb.AbilityScores
		out.AbilityScores = &as
	}
	return out
}

func (e *Engine) pushUndoLocked() {
	snap := cloneState(e.state)
	e.undoStack = append(e.undoStack, snap)
	if len(e.undoStack) > maxUndoStack {
		e.undoStack = e.undoStack[len(e.undoStack)-maxUndoStack:]
	}
}

func (e *Engine) addLogLocked(category, text string) {
	entry := model.LogEntry{
		ID:        newID(),
		Timestamp: time.Now().Format("15:04:05"),
		Text:      text,
		Category:  category,
	}
	e.state.Log = append([]model.LogEntry{entry}, e.state.Log...)
	if len(e.state.Log) > maxLogItems {
		e.state.Log = e.state.Log[:maxLogItems]
	}
}

func (e *Engine) commitLocked() {
	e.state.Version++
	if e.onSave != nil {
		snap := cloneState(e.state)
		e.onSave(snap)
	}
}

func (e *Engine) findIndexLocked(id string) int {
	for i, c := range e.state.Combatants {
		if c.ID == id {
			return i
		}
	}
	return -1
}

func (e *Engine) GetDMState(connectedPlayers int) model.DMState {
	e.mu.RLock()
	defer e.mu.RUnlock()

	var alertCopy *model.ConcentrationAlert
	if e.lastAlert != nil {
		a := *e.lastAlert
		alertCopy = &a
	}
	return model.DMState{
		CombatState:      cloneState(e.state),
		UndoCount:        len(e.undoStack),
		ConnectedPlayers: connectedPlayers,
		LastAlert:        alertCopy,
	}
}

func (e *Engine) GetPublicState() model.PublicState {
	e.mu.RLock()
	defer e.mu.RUnlock()

	pub := model.PublicState{
		EncounterName:     e.state.EncounterName,
		CombatActive:      e.state.CombatActive,
		Round:             e.state.Round,
		ActiveCombatantID: e.state.ActiveCombatantID,
		Combatants:        make([]model.PublicCombatant, 0, len(e.state.Combatants)),
		Version:           e.state.Version,
	}

	for _, c := range e.state.Combatants {
		if c.Hidden {
			continue
		}
		conds := make([]model.ActiveCondition, len(c.Conditions))
		copy(conds, c.Conditions)

		pc := model.PublicCombatant{
			ID:                 c.ID,
			Name:               c.Name,
			Kind:               c.Kind,
			Subtitle:           c.Subtitle,
			Portrait:           c.Portrait,
			Initiative:         c.Initiative,
			Concentration:      c.Concentration,
			ConcentrationSpell: c.ConcentrationSpell,
			Conditions:         conds,
			IsDefeated:         c.IsDefeated,
		}

		if c.Kind == model.KindPlayer {
			maxHP := c.MaxHP
			curHP := c.CurrentHP
			tmpHP := c.TempHP
			ac := c.AC
			ds := c.DeathSaves
			pc.MaxHP = &maxHP
			pc.CurrentHP = &curHP
			pc.TempHP = &tmpHP
			pc.AC = &ac
			pc.DeathSaves = &ds
		} else {
			dmg := c.DamageDealt
			pc.DamageDealt = &dmg
		}
		pub.Combatants = append(pub.Combatants, pc)
	}

	if e.state.CombatActive && e.state.ActiveCombatantID != "" {
		pub.NextCombatantID = e.computeNextPublicIDLocked()
	}

	return pub
}

func (e *Engine) computeNextPublicIDLocked() string {
	n := len(e.state.Combatants)
	if n == 0 {
		return ""
	}
	activeIdx := e.findIndexLocked(e.state.ActiveCombatantID)
	if activeIdx == -1 {
		for _, c := range e.state.Combatants {
			if !c.Hidden && !(e.state.Settings.SkipDefeatedEnemies && c.Kind == model.KindEnemy && c.IsDefeated) {
				return c.ID
			}
		}
		return ""
	}
	for offset := 1; offset <= n; offset++ {
		idx := (activeIdx + offset) % n
		c := e.state.Combatants[idx]
		if c.Hidden {
			continue
		}
		if e.state.Settings.SkipDefeatedEnemies && c.Kind == model.KindEnemy && c.IsDefeated {
			continue
		}
		if c.ID == e.state.ActiveCombatantID {
			continue
		}
		return c.ID
	}
	return ""
}

func (e *Engine) GetSettings() model.Settings {
	e.mu.RLock()
	defer e.mu.RUnlock()
	return e.state.Settings
}

func (e *Engine) ClearAlert() {
	e.mu.Lock()
	defer e.mu.Unlock()
	e.lastAlert = nil
}

func (e *Engine) AddCombatant(c model.Combatant) (model.Combatant, error) {
	e.mu.Lock()
	defer e.mu.Unlock()

	if strings.TrimSpace(c.Name) == "" {
		return model.Combatant{}, errors.New("name is required")
	}
	e.pushUndoLocked()
	e.lastAlert = nil

	c.ID = newID()
	if c.Kind != model.KindPlayer && c.Kind != model.KindEnemy {
		c.Kind = model.KindPlayer
	}
	if c.Conditions == nil {
		c.Conditions = []model.ActiveCondition{}
	}
	if c.MaxHP < 0 {
		c.MaxHP = 0
	}
	if c.CurrentHP < 0 {
		c.CurrentHP = 0
	}
	if c.Kind == model.KindPlayer {
		if c.CurrentHP == 0 && c.MaxHP > 0 {
			c.CurrentHP = c.MaxHP
		}
		if c.MaxHP > 0 && c.CurrentHP > c.MaxHP {
			c.CurrentHP = c.MaxHP
		}
		c.Hidden = false
	} else {
		if c.MaxHP > 0 && c.CurrentHP == 0 && !c.IsDefeated {
			c.CurrentHP = c.MaxHP
		}
	}

	e.state.Combatants = append(e.state.Combatants, c)
	e.addLogLocked("combat", fmt.Sprintf("Added %s (%s)", c.Name, c.Kind))
	e.commitLocked()
	return cloneCombatant(c), nil
}

func (e *Engine) AddEnemyBatch(template model.Combatant, count int, rollInitiative bool) ([]model.Combatant, error) {
	e.mu.Lock()
	defer e.mu.Unlock()

	baseName := strings.TrimSpace(template.Name)
	if baseName == "" {
		return nil, errors.New("enemy name is required")
	}
	if count < 1 {
		count = 1
	}
	if count > 20 {
		count = 20
	}

	e.pushUndoLocked()
	e.lastAlert = nil

	added := make([]model.Combatant, 0, count)
	for i := 0; i < count; i++ {
		c := cloneCombatant(template)
		c.ID = newID()
		c.Kind = model.KindEnemy
		if count > 1 {
			c.Name = fmt.Sprintf("%s %d", baseName, i+1)
		} else {
			c.Name = baseName
		}
		if c.MaxHP < 0 {
			c.MaxHP = 0
		}
		if c.MaxHP > 0 {
			c.CurrentHP = c.MaxHP
		} else {
			c.CurrentHP = 0
		}
		c.DamageDealt = 0
		c.IsDefeated = false
		if rollInitiative {
			c.Initiative = rollD20() + c.InitBonus
		}
		e.state.Combatants = append(e.state.Combatants, c)
		added = append(added, cloneCombatant(c))
	}

	if count == 1 {
		e.addLogLocked("combat", fmt.Sprintf("Added enemy %s", added[0].Name))
	} else {
		e.addLogLocked("combat", fmt.Sprintf("Added %d× %s", count, baseName))
	}
	e.commitLocked()
	return added, nil
}

func (e *Engine) UpdateCombatant(id string, patch CombatantPatch) (model.Combatant, error) {
	e.mu.Lock()
	defer e.mu.Unlock()

	idx := e.findIndexLocked(id)
	if idx == -1 {
		return model.Combatant{}, ErrNotFound
	}

	e.pushUndoLocked()
	e.lastAlert = nil
	c := &e.state.Combatants[idx]
	applyPatchToCombatant(c, patch)

	e.commitLocked()
	return cloneCombatant(*c), nil
}

func applyPatchToCombatant(c *model.Combatant, patch CombatantPatch) {
	if patch.Name != nil && strings.TrimSpace(*patch.Name) != "" {
		c.Name = strings.TrimSpace(*patch.Name)
	}
	if patch.Subtitle != nil {
		c.Subtitle = strings.TrimSpace(*patch.Subtitle)
	}
	if patch.MaxHP != nil {
		c.MaxHP = maxInt(0, *patch.MaxHP)
		if c.MaxHP > 0 && c.CurrentHP > c.MaxHP {
			c.CurrentHP = c.MaxHP
		}
	}
	if patch.CurrentHP != nil {
		c.CurrentHP = maxInt(0, *patch.CurrentHP)
		if c.MaxHP > 0 && c.CurrentHP > c.MaxHP {
			c.CurrentHP = c.MaxHP
		}
		if c.Kind == model.KindEnemy && c.MaxHP > 0 {
			c.IsDefeated = c.CurrentHP == 0
			c.DamageDealt = maxInt(0, c.MaxHP-c.CurrentHP)
		}
	}
	if patch.TempHP != nil {
		c.TempHP = maxInt(0, *patch.TempHP)
	}
	if patch.DamageDealt != nil {
		c.DamageDealt = maxInt(0, *patch.DamageDealt)
		if c.Kind == model.KindEnemy && c.MaxHP > 0 {
			c.CurrentHP = maxInt(0, c.MaxHP-c.DamageDealt)
			c.IsDefeated = c.CurrentHP == 0
		}
	}
	if patch.AC != nil {
		c.AC = maxInt(0, *patch.AC)
	}
	if patch.Initiative != nil {
		c.Initiative = *patch.Initiative
	}
	if patch.InitBonus != nil {
		c.InitBonus = *patch.InitBonus
	}
	if patch.PassivePerception != nil {
		c.PassivePerception = *patch.PassivePerception
	}
	if patch.Speed != nil {
		c.Speed = strings.TrimSpace(*patch.Speed)
	}
	if patch.Portrait != nil {
		c.Portrait = strings.TrimSpace(*patch.Portrait)
	}
	if patch.AbilityScores != nil {
		as := *patch.AbilityScores
		c.AbilityScores = &as
	}
	if patch.SavingThrows != nil {
		c.SavingThrows = strings.TrimSpace(*patch.SavingThrows)
	}
	if patch.Features != nil {
		c.Features = strings.TrimSpace(*patch.Features)
	}
	if patch.Concentration != nil {
		c.Concentration = *patch.Concentration
		if !c.Concentration {
			c.ConcentrationSpell = ""
		}
	}
	if patch.ConcentrationSpell != nil {
		c.ConcentrationSpell = strings.TrimSpace(*patch.ConcentrationSpell)
		if c.ConcentrationSpell != "" {
			c.Concentration = true
		}
	}
	if patch.DeathSaves != nil {
		ds := *patch.DeathSaves
		ds.Successes = clampInt(ds.Successes, 0, 3)
		ds.Failures = clampInt(ds.Failures, 0, 3)
		c.DeathSaves = ds
	}
	if patch.Hidden != nil {
		if c.Kind == model.KindEnemy {
			c.Hidden = *patch.Hidden
		}
	}
	if patch.IsDefeated != nil {
		c.IsDefeated = *patch.IsDefeated
	}
	if patch.Notes != nil {
		c.Notes = *patch.Notes
	}
}

func (e *Engine) RemoveCombatant(id string) error {
	e.mu.Lock()
	defer e.mu.Unlock()

	idx := e.findIndexLocked(id)
	if idx == -1 {
		return ErrNotFound
	}
	e.pushUndoLocked()
	e.lastAlert = nil

	removed := e.state.Combatants[idx]
	wasActive := e.state.ActiveCombatantID == id

	e.state.Combatants = append(e.state.Combatants[:idx], e.state.Combatants[idx+1:]...)
	if wasActive {
		if len(e.state.Combatants) == 0 {
			e.state.ActiveCombatantID = ""
			e.state.CombatActive = false
		} else {
			nextIdx := idx
			if nextIdx >= len(e.state.Combatants) {
				nextIdx = 0
			}
			e.state.ActiveCombatantID = e.state.Combatants[nextIdx].ID
		}
	}

	e.addLogLocked("combat", fmt.Sprintf("Removed %s", removed.Name))
	e.commitLocked()
	return nil
}

func (e *Engine) ApplyDamage(id string, amount int) (*model.ConcentrationAlert, error) {
	if amount < 0 {
		return nil, ErrInvalidAmount
	}

	e.mu.Lock()
	defer e.mu.Unlock()

	idx := e.findIndexLocked(id)
	if idx == -1 {
		return nil, ErrNotFound
	}

	e.pushUndoLocked()
	e.lastAlert = nil
	c := &e.state.Combatants[idx]

	absorbed := minInt(c.TempHP, amount)
	c.TempHP -= absorbed
	rem := amount - absorbed

	if c.Kind == model.KindPlayer {
		if c.CurrentHP == 0 && rem > 0 {
			c.DeathSaves.Failures = clampInt(c.DeathSaves.Failures+1, 0, 3)
			e.addLogLocked("damage", fmt.Sprintf("%s took %d dmg at 0 HP! Death Save Failure (%d/3)", c.Name, amount, c.DeathSaves.Failures))
		} else {
			c.CurrentHP = maxInt(0, c.CurrentHP-rem)
			c.DamageDealt += rem
			if absorbed > 0 {
				e.addLogLocked("damage", fmt.Sprintf("%s took %d dmg (%d Temp HP, %d HP) → %d/%d HP", c.Name, amount, absorbed, rem, c.CurrentHP, c.MaxHP))
			} else {
				e.addLogLocked("damage", fmt.Sprintf("%s took %d dmg → %d/%d HP", c.Name, amount, c.CurrentHP, c.MaxHP))
			}
		}
	} else {
		c.DamageDealt += rem
		if c.MaxHP > 0 {
			c.CurrentHP = maxInt(0, c.CurrentHP-rem)
			if c.CurrentHP == 0 {
				c.IsDefeated = true
			}
			e.addLogLocked("damage", fmt.Sprintf("%s took %d dmg (Total: %d dmg, %d/%d HP)", c.Name, amount, c.DamageDealt, c.CurrentHP, c.MaxHP))
		} else {
			e.addLogLocked("damage", fmt.Sprintf("%s took %d dmg (Total: %d dmg)", c.Name, amount, c.DamageDealt))
		}
	}

	var alert *model.ConcentrationAlert
	if c.Concentration && amount > 0 {
		dc := maxInt(10, amount/2)
		alert = &model.ConcentrationAlert{
			CombatantID:   c.ID,
			CombatantName: c.Name,
			Spell:         c.ConcentrationSpell,
			Damage:        amount,
			DC:            dc,
		}
		e.lastAlert = alert
		spellSuffix := ""
		if c.ConcentrationSpell != "" {
			spellSuffix = fmt.Sprintf(" (%s)", c.ConcentrationSpell)
		}
		e.addLogLocked("concentration", fmt.Sprintf("Concentration check for %s%s: DC %d CON save", c.Name, spellSuffix, dc))
	}

	e.commitLocked()
	if alert != nil {
		cp := *alert
		return &cp, nil
	}
	return nil, nil
}

func (e *Engine) ApplyHeal(id string, amount int) error {
	if amount < 0 {
		return ErrInvalidAmount
	}

	e.mu.Lock()
	defer e.mu.Unlock()

	idx := e.findIndexLocked(id)
	if idx == -1 {
		return ErrNotFound
	}

	e.pushUndoLocked()
	e.lastAlert = nil
	c := &e.state.Combatants[idx]

	if c.Kind == model.KindPlayer {
		wasZero := c.CurrentHP == 0
		if c.MaxHP > 0 {
			c.CurrentHP = minInt(c.MaxHP, c.CurrentHP+amount)
		} else {
			c.CurrentHP += amount
		}
		if wasZero && amount > 0 {
			c.DeathSaves = model.DeathSaves{}
			removeConditionSlice(&c.Conditions, "Unconscious")
		}
		e.addLogLocked("heal", fmt.Sprintf("%s healed %d HP → %d/%d HP", c.Name, amount, c.CurrentHP, c.MaxHP))
	} else {
		c.DamageDealt = maxInt(0, c.DamageDealt-amount)
		if c.MaxHP > 0 {
			c.CurrentHP = minInt(c.MaxHP, c.CurrentHP+amount)
			if c.CurrentHP > 0 {
				c.IsDefeated = false
			}
			e.addLogLocked("heal", fmt.Sprintf("%s healed %d HP (Total dmg: %d, %d/%d HP)", c.Name, amount, c.DamageDealt, c.CurrentHP, c.MaxHP))
		} else {
			e.addLogLocked("heal", fmt.Sprintf("%s reduced damage by %d (Total dmg: %d)", c.Name, amount, c.DamageDealt))
		}
	}

	e.commitLocked()
	return nil
}

func (e *Engine) SetTempHP(id string, amount int, force bool) error {
	if amount < 0 {
		return ErrInvalidAmount
	}

	e.mu.Lock()
	defer e.mu.Unlock()

	idx := e.findIndexLocked(id)
	if idx == -1 {
		return ErrNotFound
	}

	e.pushUndoLocked()
	e.lastAlert = nil
	c := &e.state.Combatants[idx]

	if force {
		c.TempHP = amount
	} else if amount > c.TempHP {
		c.TempHP = amount
	}
	e.addLogLocked("heal", fmt.Sprintf("%s Temp HP set to %d", c.Name, c.TempHP))
	e.commitLocked()
	return nil
}

func (e *Engine) ToggleCondition(id, name string, rounds int) error {
	name = strings.TrimSpace(name)
	if name == "" {
		return errors.New("condition name is required")
	}
	if rounds < 0 {
		rounds = 0
	}

	e.mu.Lock()
	defer e.mu.Unlock()

	idx := e.findIndexLocked(id)
	if idx == -1 {
		return ErrNotFound
	}

	e.pushUndoLocked()
	e.lastAlert = nil
	c := &e.state.Combatants[idx]

	foundIdx := -1
	for i, cond := range c.Conditions {
		if strings.EqualFold(cond.Name, name) {
			foundIdx = i
			break
		}
	}

	tickOwner := ""
	if rounds > 0 && e.state.CombatActive && e.state.ActiveCombatantID != "" {
		tickOwner = e.state.ActiveCombatantID
	}

	if foundIdx >= 0 {
		if rounds > 0 && c.Conditions[foundIdx].Rounds != rounds {
			c.Conditions[foundIdx].Rounds = rounds
			c.Conditions[foundIdx].TickOnTurnID = tickOwner
			e.addLogLocked("condition", fmt.Sprintf("%s: %s (%d rds)", c.Name, c.Conditions[foundIdx].Name, rounds))
		} else {
			removedName := c.Conditions[foundIdx].Name
			c.Conditions = append(c.Conditions[:foundIdx], c.Conditions[foundIdx+1:]...)
			e.addLogLocked("condition", fmt.Sprintf("%s lost %s", c.Name, removedName))
		}
	} else {
		c.Conditions = append(c.Conditions, model.ActiveCondition{
			Name:         name,
			Rounds:       rounds,
			TickOnTurnID: tickOwner,
		})
		if rounds > 0 {
			e.addLogLocked("condition", fmt.Sprintf("%s gained %s (%d rds)", c.Name, name, rounds))
		} else {
			e.addLogLocked("condition", fmt.Sprintf("%s gained %s", c.Name, name))
		}
	}

	e.commitLocked()
	return nil
}

func (e *Engine) RemoveCondition(id, name string) error {
	e.mu.Lock()
	defer e.mu.Unlock()

	idx := e.findIndexLocked(id)
	if idx == -1 {
		return ErrNotFound
	}

	e.pushUndoLocked()
	e.lastAlert = nil
	c := &e.state.Combatants[idx]
	if removeConditionSlice(&c.Conditions, name) {
		e.addLogLocked("condition", fmt.Sprintf("%s lost %s", c.Name, name))
		e.commitLocked()
	}
	return nil
}

func removeConditionSlice(conds *[]model.ActiveCondition, name string) bool {
	for i, cond := range *conds {
		if strings.EqualFold(cond.Name, name) {
			*conds = append((*conds)[:i], (*conds)[i+1:]...)
			return true
		}
	}
	return false
}

func (e *Engine) sortCombatantsLocked() {
	sort.SliceStable(e.state.Combatants, func(i, j int) bool {
		a, b := e.state.Combatants[i], e.state.Combatants[j]
		if a.Initiative != b.Initiative {
			return a.Initiative > b.Initiative
		}
		if a.InitBonus != b.InitBonus {
			return a.InitBonus > b.InitBonus
		}
		if a.Kind != b.Kind {
			return a.Kind == model.KindPlayer
		}
		return a.Name < b.Name
	})
}

func (e *Engine) SortInitiative() error {
	e.mu.Lock()
	defer e.mu.Unlock()

	e.pushUndoLocked()
	e.lastAlert = nil
	e.sortCombatantsLocked()

	e.addLogLocked("combat", "Sorted initiative order")
	e.commitLocked()
	return nil
}

func (e *Engine) startCombatLocked() {
	e.state.CombatActive = true
	e.state.Round = 1

	firstID := ""
	for _, c := range e.state.Combatants {
		if e.state.Settings.SkipDefeatedEnemies && c.Kind == model.KindEnemy && c.IsDefeated {
			continue
		}
		firstID = c.ID
		break
	}
	if firstID == "" && len(e.state.Combatants) > 0 {
		firstID = e.state.Combatants[0].ID
	}
	e.state.ActiveCombatantID = firstID
}

func (e *Engine) StartCombat() error {
	e.mu.Lock()
	defer e.mu.Unlock()

	if len(e.state.Combatants) == 0 {
		return errors.New("add at least one combatant to start combat")
	}

	e.pushUndoLocked()
	e.lastAlert = nil
	e.startCombatLocked()

	e.addLogLocked("turn", "Combat started — Round 1")
	e.commitLocked()
	return nil
}

func (e *Engine) EndCombat(clearEnemies bool) error {
	e.mu.Lock()
	defer e.mu.Unlock()

	e.pushUndoLocked()
	e.lastAlert = nil

	e.state.CombatActive = false
	e.state.Round = 1
	e.state.ActiveCombatantID = ""

	if clearEnemies {
		kept := make([]model.Combatant, 0, len(e.state.Combatants))
		for _, c := range e.state.Combatants {
			if c.Kind == model.KindPlayer {
				kept = append(kept, c)
			}
		}
		e.state.Combatants = kept
		e.addLogLocked("turn", "Combat ended (enemies cleared)")
	} else {
		e.addLogLocked("turn", "Combat ended")
	}

	e.commitLocked()
	return nil
}

func (e *Engine) NextTurn() error {
	e.mu.Lock()
	defer e.mu.Unlock()

	n := len(e.state.Combatants)
	if n == 0 {
		return nil
	}

	e.pushUndoLocked()
	e.lastAlert = nil

	if !e.state.CombatActive {
		e.state.CombatActive = true
		if e.state.Round < 1 {
			e.state.Round = 1
		}
	}

	currIdx := e.findIndexLocked(e.state.ActiveCombatantID)
	if currIdx == -1 {
		currIdx = -1
	}

	nextIdx := -1
	wrapped := false
	for step := 1; step <= n; step++ {
		cand := currIdx + step
		if cand >= n {
			cand = cand % n
			if currIdx != -1 {
				wrapped = true
			}
		}
		c := e.state.Combatants[cand]
		if e.state.Settings.SkipDefeatedEnemies && c.Kind == model.KindEnemy && c.IsDefeated {
			continue
		}
		nextIdx = cand
		break
	}

	if nextIdx == -1 {
		// All enemies defeated and no non-defeated combatants; advance by 1 anyway
		nextIdx = (currIdx + 1) % n
		if currIdx+1 >= n && currIdx != -1 {
			wrapped = true
		}
	}

	if wrapped {
		e.state.Round++
	}

	active := &e.state.Combatants[nextIdx]
	e.state.ActiveCombatantID = active.ID
	activeID := active.ID
	activeName := active.Name

	if wrapped {
		e.addLogLocked("turn", fmt.Sprintf("Round %d — %s's turn", e.state.Round, activeName))
	} else {
		e.addLogLocked("turn", fmt.Sprintf("%s's turn", activeName))
	}

	// Decrement timed conditions across all combatants whose round cycle ticked on this turn
	for i := range e.state.Combatants {
		cb := &e.state.Combatants[i]
		expired := e.decrementConditionsForTurnLocked(cb, activeID)
		for _, exp := range expired {
			e.addLogLocked("condition", fmt.Sprintf("%s: %s expired", cb.Name, exp))
		}
	}

	e.commitLocked()
	return nil
}

func (e *Engine) PrevTurn() error {
	e.mu.Lock()
	defer e.mu.Unlock()

	n := len(e.state.Combatants)
	if n == 0 {
		return nil
	}

	e.pushUndoLocked()
	e.lastAlert = nil

	currIdx := e.findIndexLocked(e.state.ActiveCombatantID)
	if currIdx == -1 {
		currIdx = 0
	}

	prevIdx := -1
	wrappedBack := false
	for step := 1; step <= n; step++ {
		cand := currIdx - step
		if cand < 0 {
			cand += n
			wrappedBack = true
		}
		c := e.state.Combatants[cand]
		if e.state.Settings.SkipDefeatedEnemies && c.Kind == model.KindEnemy && c.IsDefeated {
			continue
		}
		prevIdx = cand
		break
	}

	if prevIdx == -1 {
		prevIdx = (currIdx - 1 + n) % n
		if currIdx == 0 {
			wrappedBack = true
		}
	}

	if wrappedBack && e.state.Round > 1 {
		e.state.Round--
	}

	active := &e.state.Combatants[prevIdx]
	e.state.ActiveCombatantID = active.ID
	e.addLogLocked("turn", fmt.Sprintf("Reverted to %s's turn (Round %d)", active.Name, e.state.Round))
	e.commitLocked()
	return nil
}

func (e *Engine) decrementConditionsForTurnLocked(c *model.Combatant, activeTurnID string) []string {
	if len(c.Conditions) == 0 {
		return nil
	}
	kept := make([]model.ActiveCondition, 0, len(c.Conditions))
	var expired []string
	for _, cond := range c.Conditions {
		if cond.Rounds == 0 {
			kept = append(kept, cond)
			continue
		}
		shouldTick := false
		if cond.TickOnTurnID != "" && e.findIndexLocked(cond.TickOnTurnID) != -1 {
			shouldTick = cond.TickOnTurnID == activeTurnID
		} else {
			shouldTick = c.ID == activeTurnID
		}
		if !shouldTick {
			kept = append(kept, cond)
			continue
		}
		cond.Rounds--
		if cond.Rounds <= 0 {
			expired = append(expired, cond.Name)
		} else {
			kept = append(kept, cond)
		}
	}
	c.Conditions = kept
	return expired
}

func (e *Engine) Undo() error {
	e.mu.Lock()
	defer e.mu.Unlock()

	if len(e.undoStack) == 0 {
		return ErrNothingToUndo
	}
	prev := e.undoStack[len(e.undoStack)-1]
	e.undoStack = e.undoStack[:len(e.undoStack)-1]

	version := e.state.Version
	e.state = prev
	e.state.Version = version
	e.lastAlert = nil
	ensureSlices(&e.state)
	e.commitLocked()
	return nil
}

func (e *Engine) LongRestParty() error {
	e.mu.Lock()
	defer e.mu.Unlock()

	e.pushUndoLocked()
	e.lastAlert = nil

	count := 0
	for i := range e.state.Combatants {
		c := &e.state.Combatants[i]
		if c.Kind != model.KindPlayer {
			continue
		}
		count++
		resetPlayerRest(c)
	}
	for i := range e.state.PartyRoster {
		resetPlayerRest(&e.state.PartyRoster[i])
	}

	e.addLogLocked("heal", fmt.Sprintf("Long Rest completed for %d party members", maxInt(count, len(e.state.PartyRoster))))
	e.commitLocked()
	return nil
}

func resetPlayerRest(c *model.Combatant) {
	c.CurrentHP = c.MaxHP
	c.TempHP = 0
	c.DamageDealt = 0
	c.DeathSaves = model.DeathSaves{}
	c.Concentration = false
	c.ConcentrationSpell = ""
	c.Conditions = []model.ActiveCondition{}
	c.IsDefeated = false
}

func (e *Engine) SavePartyPreset(name string) (model.PartyPreset, error) {
	name = strings.TrimSpace(name)
	if name == "" {
		return model.PartyPreset{}, errors.New("preset name is required")
	}

	e.mu.Lock()
	defer e.mu.Unlock()

	members := make([]model.Combatant, 0)
	for _, c := range e.state.Combatants {
		if c.Kind == model.KindPlayer {
			members = append(members, cloneCombatant(c))
		}
	}
	if len(members) == 0 {
		return model.PartyPreset{}, errors.New("no party members to save")
	}

	e.pushUndoLocked()
	preset := model.PartyPreset{
		ID:      newID(),
		Name:    name,
		Members: members,
	}
	e.state.PartyPresets = append(e.state.PartyPresets, preset)
	e.addLogLocked("preset", fmt.Sprintf("Saved party preset %q (%d players)", name, len(members)))
	e.commitLocked()
	return preset, nil
}

func (e *Engine) LoadPartyPreset(id string) error {
	e.mu.Lock()
	defer e.mu.Unlock()

	var found *model.PartyPreset
	for i := range e.state.PartyPresets {
		if e.state.PartyPresets[i].ID == id {
			found = &e.state.PartyPresets[i]
			break
		}
	}
	if found == nil {
		return ErrNotFound
	}

	e.pushUndoLocked()
	e.lastAlert = nil

	// Replace existing players while keeping enemies in combat
	kept := make([]model.Combatant, 0, len(e.state.Combatants))
	for _, c := range e.state.Combatants {
		if c.Kind != model.KindPlayer {
			kept = append(kept, c)
		}
	}
	for _, m := range found.Members {
		nm := cloneCombatant(m)
		nm.ID = newID()
		nm.Kind = model.KindPlayer
		kept = append(kept, nm)
	}
	e.state.Combatants = kept
	e.addLogLocked("preset", fmt.Sprintf("Loaded party preset %q", found.Name))
	e.commitLocked()
	return nil
}

func (e *Engine) DeletePartyPreset(id string) error {
	e.mu.Lock()
	defer e.mu.Unlock()

	for i, p := range e.state.PartyPresets {
		if p.ID == id {
			e.pushUndoLocked()
			e.state.PartyPresets = append(e.state.PartyPresets[:i], e.state.PartyPresets[i+1:]...)
			e.commitLocked()
			return nil
		}
	}
	return ErrNotFound
}

func (e *Engine) SaveEncounterPreset(name string) (model.EncounterPreset, error) {
	name = strings.TrimSpace(name)
	if name == "" {
		return model.EncounterPreset{}, errors.New("preset name is required")
	}

	e.mu.Lock()
	defer e.mu.Unlock()

	enemies := make([]model.Combatant, 0)
	for _, c := range e.state.Combatants {
		if c.Kind == model.KindEnemy {
			en := cloneCombatant(c)
			if en.MaxHP > 0 {
				en.CurrentHP = en.MaxHP
			} else {
				en.CurrentHP = 0
			}
			en.TempHP = 0
			en.DamageDealt = 0
			en.IsDefeated = false
			en.Conditions = []model.ActiveCondition{}
			en.Concentration = false
			en.ConcentrationSpell = ""
			enemies = append(enemies, en)
		}
	}
	if len(enemies) == 0 {
		return model.EncounterPreset{}, errors.New("no enemies to save in encounter preset")
	}

	e.pushUndoLocked()
	preset := model.EncounterPreset{
		ID:      newID(),
		Name:    name,
		Enemies: enemies,
	}
	e.state.EncounterPresets = append(e.state.EncounterPresets, preset)
	e.addLogLocked("preset", fmt.Sprintf("Saved encounter preset %q (%d enemies)", name, len(enemies)))
	e.commitLocked()
	return preset, nil
}

func (e *Engine) LoadEncounterPreset(id string, appendMode bool) error {
	e.mu.Lock()
	defer e.mu.Unlock()

	var found *model.EncounterPreset
	for i := range e.state.EncounterPresets {
		if e.state.EncounterPresets[i].ID == id {
			found = &e.state.EncounterPresets[i]
			break
		}
	}
	if found == nil {
		return ErrNotFound
	}

	e.pushUndoLocked()
	e.lastAlert = nil

	var kept []model.Combatant
	if appendMode {
		kept = append(kept, e.state.Combatants...)
	} else {
		for _, c := range e.state.Combatants {
			if c.Kind == model.KindPlayer {
				kept = append(kept, c)
			}
		}
	}

	for _, en := range found.Enemies {
		ne := cloneCombatant(en)
		ne.ID = newID()
		ne.Kind = model.KindEnemy
		kept = append(kept, ne)
	}
	e.state.Combatants = kept
	e.state.EncounterName = found.Name
	e.addLogLocked("preset", fmt.Sprintf("Loaded encounter preset %q", found.Name))
	e.commitLocked()
	return nil
}

func (e *Engine) DeleteEncounterPreset(id string) error {
	e.mu.Lock()
	defer e.mu.Unlock()

	for i, ep := range e.state.EncounterPresets {
		if ep.ID == id {
			e.pushUndoLocked()
			e.state.EncounterPresets = append(e.state.EncounterPresets[:i], e.state.EncounterPresets[i+1:]...)
			e.commitLocked()
			return nil
		}
	}
	return ErrNotFound
}

func (e *Engine) UpdateSettings(encounterName *string, skipDefeated *bool, allowRemoteDM *bool, pin *string) error {
	e.mu.Lock()
	defer e.mu.Unlock()

	e.pushUndoLocked()
	if encounterName != nil && strings.TrimSpace(*encounterName) != "" {
		e.state.EncounterName = strings.TrimSpace(*encounterName)
	}
	if skipDefeated != nil {
		e.state.Settings.SkipDefeatedEnemies = *skipDefeated
	}
	if allowRemoteDM != nil {
		e.state.Settings.AllowRemoteDM = *allowRemoteDM
	}
	if pin != nil {
		e.state.Settings.RemotePin = strings.TrimSpace(*pin)
	}
	e.commitLocked()
	return nil
}

func (e *Engine) ExportState() model.CombatState {
	e.mu.RLock()
	defer e.mu.RUnlock()
	return cloneState(e.state)
}

func (e *Engine) ImportState(s model.CombatState) error {
	e.mu.Lock()
	defer e.mu.Unlock()

	e.pushUndoLocked()
	e.lastAlert = nil
	next := cloneState(s)
	ensureSlices(&next)
	next.Version = e.state.Version
	e.state = next
	e.addLogLocked("preset", "Imported campaign data")
	e.commitLocked()
	return nil
}

// --- Party Roster Methods ---

func (e *Engine) AddRosterHero(c model.Combatant) (model.Combatant, error) {
	e.mu.Lock()
	defer e.mu.Unlock()

	if strings.TrimSpace(c.Name) == "" {
		return model.Combatant{}, errors.New("hero name is required")
	}
	e.pushUndoLocked()

	hero := cloneCombatant(c)
	hero.ID = newID()
	hero.Name = strings.TrimSpace(hero.Name)
	hero.Kind = model.KindPlayer
	hero.Hidden = false
	if hero.MaxHP < 1 {
		hero.MaxHP = 1
	}
	if hero.CurrentHP <= 0 || hero.CurrentHP > hero.MaxHP {
		hero.CurrentHP = hero.MaxHP
	}

	e.state.PartyRoster = append(e.state.PartyRoster, hero)
	e.addLogLocked("preset", fmt.Sprintf("Added %s to Party Roster", hero.Name))
	e.commitLocked()
	return cloneCombatant(hero), nil
}

func (e *Engine) UpdateRosterHero(id string, patch CombatantPatch) (model.Combatant, error) {
	e.mu.Lock()
	defer e.mu.Unlock()

	for i := range e.state.PartyRoster {
		if e.state.PartyRoster[i].ID == id {
			e.pushUndoLocked()
			applyPatchToCombatant(&e.state.PartyRoster[i], patch)
			e.commitLocked()
			return cloneCombatant(e.state.PartyRoster[i]), nil
		}
	}
	return model.Combatant{}, ErrNotFound
}

func (e *Engine) RemoveRosterHero(id string) error {
	e.mu.Lock()
	defer e.mu.Unlock()

	for i, h := range e.state.PartyRoster {
		if h.ID == id {
			e.pushUndoLocked()
			e.state.PartyRoster = append(e.state.PartyRoster[:i], e.state.PartyRoster[i+1:]...)
			e.addLogLocked("preset", fmt.Sprintf("Removed %s from Party Roster", h.Name))
			e.commitLocked()
			return nil
		}
	}
	return ErrNotFound
}

func (e *Engine) LoadRosterToCombat(initiatives map[string]int, replacePlayers bool, sortAfter bool, startCombat bool) error {
	e.mu.Lock()
	defer e.mu.Unlock()

	if len(e.state.PartyRoster) == 0 {
		return errors.New("party roster is empty")
	}

	e.pushUndoLocked()
	e.lastAlert = nil

	if replacePlayers {
		kept := make([]model.Combatant, 0, len(e.state.Combatants))
		for _, c := range e.state.Combatants {
			if c.Kind != model.KindPlayer {
				kept = append(kept, c)
			}
		}
		for _, h := range e.state.PartyRoster {
			nh := cloneCombatant(h)
			nh.ID = newID()
			nh.Kind = model.KindPlayer
			nh.Hidden = false
			if initVal, ok := initiatives[h.ID]; ok {
				nh.Initiative = initVal
			}
			kept = append(kept, nh)
		}
		e.state.Combatants = kept
	} else {
		e.mergeRosterIntoCombatLocked(initiatives)
	}

	if sortAfter {
		e.sortCombatantsLocked()
	}
	if startCombat && len(e.state.Combatants) > 0 {
		e.startCombatLocked()
	}

	e.addLogLocked("combat", fmt.Sprintf("Loaded %d heroes from Party Roster into combat", len(e.state.PartyRoster)))
	e.commitLocked()
	return nil
}

func (e *Engine) mergeRosterIntoCombatLocked(initiatives map[string]int) {
	existingByName := make(map[string]int)
	for i, c := range e.state.Combatants {
		if c.Kind == model.KindPlayer {
			existingByName[strings.ToLower(strings.TrimSpace(c.Name))] = i
		}
	}
	for _, h := range e.state.PartyRoster {
		key := strings.ToLower(strings.TrimSpace(h.Name))
		if idx, exists := existingByName[key]; exists {
			if initVal, ok := initiatives[h.ID]; ok {
				e.state.Combatants[idx].Initiative = initVal
			}
			continue
		}
		nh := cloneCombatant(h)
		nh.ID = newID()
		nh.Kind = model.KindPlayer
		nh.Hidden = false
		if initVal, ok := initiatives[h.ID]; ok {
			nh.Initiative = initVal
		}
		e.state.Combatants = append(e.state.Combatants, nh)
	}
}

func (e *Engine) LoadSingleHeroToCombat(rosterID string, initiative *int) (model.Combatant, error) {
	e.mu.Lock()
	defer e.mu.Unlock()

	for _, h := range e.state.PartyRoster {
		if h.ID == rosterID {
			e.pushUndoLocked()
			e.lastAlert = nil
			nh := cloneCombatant(h)
			nh.ID = newID()
			nh.Kind = model.KindPlayer
			nh.Hidden = false
			if initiative != nil {
				nh.Initiative = *initiative
			}
			e.state.Combatants = append(e.state.Combatants, nh)
			e.addLogLocked("combat", fmt.Sprintf("Added hero %s to combat", nh.Name))
			e.commitLocked()
			return cloneCombatant(nh), nil
		}
	}
	return model.Combatant{}, ErrNotFound
}

func (e *Engine) SyncRosterFromCombat() error {
	e.mu.Lock()
	defer e.mu.Unlock()

	combatPlayers := make(map[string]model.Combatant)
	for _, c := range e.state.Combatants {
		if c.Kind == model.KindPlayer {
			combatPlayers[strings.ToLower(strings.TrimSpace(c.Name))] = c
		}
	}
	if len(combatPlayers) == 0 {
		return errors.New("no players in combat to sync")
	}

	e.pushUndoLocked()
	updatedCount := 0
	for i := range e.state.PartyRoster {
		h := &e.state.PartyRoster[i]
		if cp, ok := combatPlayers[strings.ToLower(strings.TrimSpace(h.Name))]; ok {
			h.CurrentHP = cp.CurrentHP
			h.TempHP = cp.TempHP
			h.MaxHP = cp.MaxHP
			h.AC = cp.AC
			h.InitBonus = cp.InitBonus
			h.PassivePerception = cp.PassivePerception
			h.DeathSaves = cp.DeathSaves
			if cp.Portrait != "" {
				h.Portrait = cp.Portrait
			}
			updatedCount++
		}
	}
	e.addLogLocked("preset", fmt.Sprintf("Synced %d heroes' stats from combat back to Party Roster", updatedCount))
	e.commitLocked()
	return nil
}

// --- Bestiary (Enemy Templates) Methods ---

func (e *Engine) AddEnemyTemplate(t model.EnemyTemplate) (model.EnemyTemplate, error) {
	e.mu.Lock()
	defer e.mu.Unlock()

	t.Name = strings.TrimSpace(t.Name)
	if t.Name == "" {
		return model.EnemyTemplate{}, errors.New("template name is required")
	}
	e.pushUndoLocked()
	t.ID = newID()
	t.Subtitle = strings.TrimSpace(t.Subtitle)
	t.Notes = strings.TrimSpace(t.Notes)
	if t.MaxHP < 0 {
		t.MaxHP = 0
	}
	if t.AC < 0 {
		t.AC = 0
	}
	e.state.EnemyTemplates = append(e.state.EnemyTemplates, t)
	e.addLogLocked("preset", fmt.Sprintf("Added %s to Bestiary", t.Name))
	e.commitLocked()
	return t, nil
}

func (e *Engine) UpdateEnemyTemplate(id string, t model.EnemyTemplate) (model.EnemyTemplate, error) {
	e.mu.Lock()
	defer e.mu.Unlock()

	for i := range e.state.EnemyTemplates {
		if e.state.EnemyTemplates[i].ID == id {
			e.pushUndoLocked()
			if strings.TrimSpace(t.Name) != "" {
				e.state.EnemyTemplates[i].Name = strings.TrimSpace(t.Name)
			}
			e.state.EnemyTemplates[i].Subtitle = strings.TrimSpace(t.Subtitle)
			e.state.EnemyTemplates[i].MaxHP = maxInt(0, t.MaxHP)
			e.state.EnemyTemplates[i].AC = maxInt(0, t.AC)
			e.state.EnemyTemplates[i].InitBonus = t.InitBonus
			e.state.EnemyTemplates[i].Portrait = strings.TrimSpace(t.Portrait)
			e.state.EnemyTemplates[i].Notes = strings.TrimSpace(t.Notes)
			e.commitLocked()
			return e.state.EnemyTemplates[i], nil
		}
	}
	return model.EnemyTemplate{}, ErrNotFound
}

func (e *Engine) DeleteEnemyTemplate(id string) error {
	e.mu.Lock()
	defer e.mu.Unlock()

	for i, t := range e.state.EnemyTemplates {
		if t.ID == id {
			e.pushUndoLocked()
			e.state.EnemyTemplates = append(e.state.EnemyTemplates[:i], e.state.EnemyTemplates[i+1:]...)
			e.commitLocked()
			return nil
		}
	}
	return ErrNotFound
}

func (e *Engine) SpawnEnemyTemplate(id string, count int, rollInitiative bool, hidden bool) ([]model.Combatant, error) {
	e.mu.RLock()
	var found *model.EnemyTemplate
	for i := range e.state.EnemyTemplates {
		if e.state.EnemyTemplates[i].ID == id {
			cp := e.state.EnemyTemplates[i]
			found = &cp
			break
		}
	}
	e.mu.RUnlock()

	if found == nil {
		return nil, ErrNotFound
	}
	return e.AddEnemyBatch(model.Combatant{
		Name:      found.Name,
		Kind:      model.KindEnemy,
		Subtitle:  found.Subtitle,
		MaxHP:     found.MaxHP,
		AC:        found.AC,
		InitBonus: found.InitBonus,
		Portrait:  found.Portrait,
		Hidden:    hidden,
		Notes:     found.Notes,
	}, count, rollInitiative)
}

// --- Predefined Combat Scenarios Methods ---

func (e *Engine) AddScenario(sc model.Scenario) (model.Scenario, error) {
	e.mu.Lock()
	defer e.mu.Unlock()

	sc.Name = strings.TrimSpace(sc.Name)
	if sc.Name == "" {
		return model.Scenario{}, errors.New("scenario name is required")
	}
	e.pushUndoLocked()
	sc.ID = newID()
	sc.Description = strings.TrimSpace(sc.Description)
	sc.Enemies = normalizeScenarioEnemies(sc.Enemies)
	e.state.Scenarios = append(e.state.Scenarios, sc)
	e.addLogLocked("preset", fmt.Sprintf("Created scenario %q", sc.Name))
	e.commitLocked()
	return sc, nil
}

func (e *Engine) UpdateScenario(id string, sc model.Scenario) (model.Scenario, error) {
	e.mu.Lock()
	defer e.mu.Unlock()

	for i := range e.state.Scenarios {
		if e.state.Scenarios[i].ID == id {
			e.pushUndoLocked()
			if strings.TrimSpace(sc.Name) != "" {
				e.state.Scenarios[i].Name = strings.TrimSpace(sc.Name)
			}
			e.state.Scenarios[i].Description = strings.TrimSpace(sc.Description)
			e.state.Scenarios[i].Enemies = normalizeScenarioEnemies(sc.Enemies)
			e.commitLocked()
			return e.state.Scenarios[i], nil
		}
	}
	return model.Scenario{}, ErrNotFound
}

func (e *Engine) DeleteScenario(id string) error {
	e.mu.Lock()
	defer e.mu.Unlock()

	for i, sc := range e.state.Scenarios {
		if sc.ID == id {
			e.pushUndoLocked()
			e.state.Scenarios = append(e.state.Scenarios[:i], e.state.Scenarios[i+1:]...)
			e.commitLocked()
			return nil
		}
	}
	return ErrNotFound
}

func (e *Engine) LaunchScenario(
	id string,
	includeParty bool,
	clearPreviousEnemies bool,
	rollInitiative bool,
	sortAfter bool,
	partyInitiatives map[string]int,
) error {
	e.mu.Lock()
	defer e.mu.Unlock()

	var found *model.Scenario
	for i := range e.state.Scenarios {
		if e.state.Scenarios[i].ID == id {
			cp := e.state.Scenarios[i]
			found = &cp
			break
		}
	}
	if found == nil {
		return ErrNotFound
	}

	e.pushUndoLocked()
	e.lastAlert = nil
	e.state.EncounterName = found.Name
	e.state.CombatActive = false
	e.state.Round = 1
	e.state.ActiveCombatantID = ""

	if clearPreviousEnemies {
		kept := make([]model.Combatant, 0, len(e.state.Combatants))
		for _, c := range e.state.Combatants {
			if c.Kind == model.KindPlayer {
				kept = append(kept, c)
			}
		}
		e.state.Combatants = kept
	}

	if includeParty {
		e.mergeRosterIntoCombatLocked(partyInitiatives)
	}

	spawnedTotal := 0
	for _, se := range found.Enemies {
		count := clampInt(se.Count, 1, 20)
		baseName := strings.TrimSpace(se.Name)
		if baseName == "" {
			continue
		}
		for i := 0; i < count; i++ {
			name := baseName
			if count > 1 {
				name = fmt.Sprintf("%s %d", baseName, i+1)
			}
			maxHP := maxInt(0, se.MaxHP)
			curHP := 0
			if maxHP > 0 {
				curHP = maxHP
			}
			initVal := se.InitBonus
			if rollInitiative {
				initVal = rollD20() + se.InitBonus
			}
			e.state.Combatants = append(e.state.Combatants, model.Combatant{
				ID:         newID(),
				Name:       name,
				Kind:       model.KindEnemy,
				Subtitle:   se.Subtitle,
				MaxHP:      maxHP,
				CurrentHP:  curHP,
				AC:         maxInt(0, se.AC),
				Initiative: initVal,
				InitBonus:  se.InitBonus,
				Portrait:   se.Portrait,
				Hidden:     se.Hidden,
				Notes:      se.Notes,
				Conditions: []model.ActiveCondition{},
			})
			spawnedTotal++
		}
	}

	if sortAfter {
		e.sortCombatantsLocked()
	}

	e.addLogLocked("combat", fmt.Sprintf("Launched scenario %q (%d enemies)", found.Name, spawnedTotal))
	e.commitLocked()
	return nil
}

func normalizeScenarioEnemies(enemies []model.ScenarioEnemy) []model.ScenarioEnemy {
	out := make([]model.ScenarioEnemy, 0, len(enemies))
	for _, se := range enemies {
		se.Name = strings.TrimSpace(se.Name)
		if se.Name == "" {
			continue
		}
		se.Subtitle = strings.TrimSpace(se.Subtitle)
		se.Notes = strings.TrimSpace(se.Notes)
		se.Count = clampInt(se.Count, 1, 20)
		se.MaxHP = maxInt(0, se.MaxHP)
		se.AC = maxInt(0, se.AC)
		out = append(out, se)
	}
	return out
}

func minInt(a, b int) int {
	if a < b {
		return a
	}
	return b
}

func maxInt(a, b int) int {
	if a > b {
		return a
	}
	return b
}

func clampInt(v, lo, hi int) int {
	if v < lo {
		return lo
	}
	if v > hi {
		return hi
	}
	return v
}
