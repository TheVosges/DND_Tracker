package engine

import (
	"encoding/json"
	"strings"
	"testing"

	"dnd-tracker/internal/model"
)

func TestPlayerTempHPAndDamage(t *testing.T) {
	eng := New(nil, nil)
	p, err := eng.AddCombatant(model.Combatant{
		Name:  "Aria",
		Kind:  model.KindPlayer,
		MaxHP: 30,
		AC:    16,
	})
	if err != nil {
		t.Fatalf("AddCombatant failed: %v", err)
	}

	// Non-stacking Temp HP: 5, then 3 (stays 5), then 8 (becomes 8)
	if err := eng.SetTempHP(p.ID, 5, false); err != nil {
		t.Fatal(err)
	}
	if err := eng.SetTempHP(p.ID, 3, false); err != nil {
		t.Fatal(err)
	}
	if got := eng.GetDMState(0).Combatants[0].TempHP; got != 5 {
		t.Fatalf("expected TempHP 5, got %d", got)
	}
	if err := eng.SetTempHP(p.ID, 8, false); err != nil {
		t.Fatal(err)
	}
	if got := eng.GetDMState(0).Combatants[0].TempHP; got != 8 {
		t.Fatalf("expected TempHP 8, got %d", got)
	}

	// Damage 12: 8 absorbed by TempHP, 4 from CurrentHP -> 26/30 HP, 0 TempHP
	if _, err := eng.ApplyDamage(p.ID, 12); err != nil {
		t.Fatal(err)
	}
	c := eng.GetDMState(0).Combatants[0]
	if c.TempHP != 0 || c.CurrentHP != 26 {
		t.Fatalf("expected TempHP=0 CurrentHP=26, got TempHP=%d CurrentHP=%d", c.TempHP, c.CurrentHP)
	}
}

func TestPlayerDeathSavesAndHealingFromZero(t *testing.T) {
	eng := New(nil, nil)
	p, err := eng.AddCombatant(model.Combatant{
		Name:  "Bram",
		Kind:  model.KindPlayer,
		MaxHP: 20,
	})
	if err != nil {
		t.Fatal(err)
	}

	// Drop to 0 HP
	if _, err := eng.ApplyDamage(p.ID, 25); err != nil {
		t.Fatal(err)
	}
	if err := eng.ToggleCondition(p.ID, "Unconscious", 0); err != nil {
		t.Fatal(err)
	}
	if got := eng.GetDMState(0).Combatants[0].CurrentHP; got != 0 {
		t.Fatalf("expected CurrentHP 0, got %d", got)
	}

	// Damage at 0 HP increments death save failures
	if _, err := eng.ApplyDamage(p.ID, 5); err != nil {
		t.Fatal(err)
	}
	if got := eng.GetDMState(0).Combatants[0].DeathSaves.Failures; got != 1 {
		t.Fatalf("expected 1 death save failure, got %d", got)
	}

	// Heal from 0 HP resets death saves and removes Unconscious
	if err := eng.ApplyHeal(p.ID, 6); err != nil {
		t.Fatal(err)
	}
	c := eng.GetDMState(0).Combatants[0]
	if c.CurrentHP != 6 {
		t.Fatalf("expected CurrentHP 6, got %d", c.CurrentHP)
	}
	if c.DeathSaves.Failures != 0 || c.DeathSaves.Successes != 0 {
		t.Fatalf("expected death saves reset, got %+v", c.DeathSaves)
	}
	if len(c.Conditions) != 0 {
		t.Fatalf("expected Unconscious removed, got %+v", c.Conditions)
	}
}

func TestEnemyDamageDealtWithAndWithoutMaxHP(t *testing.T) {
	eng := New(nil, nil)
	// Enemy with MaxHP 50
	e1, err := eng.AddCombatant(model.Combatant{
		Name:  "Orc",
		Kind:  model.KindEnemy,
		MaxHP: 50,
		AC:    13,
	})
	if err != nil {
		t.Fatal(err)
	}
	// Enemy with MaxHP 0 (pure count-up)
	e2, err := eng.AddCombatant(model.Combatant{
		Name:  "Mystery Boss",
		Kind:  model.KindEnemy,
		MaxHP: 0,
	})
	if err != nil {
		t.Fatal(err)
	}

	// Damage Orc by 20, then heal 5 -> DamageDealt = 15, CurrentHP = 35
	if _, err := eng.ApplyDamage(e1.ID, 20); err != nil {
		t.Fatal(err)
	}
	if err := eng.ApplyHeal(e1.ID, 5); err != nil {
		t.Fatal(err)
	}
	orc := eng.GetDMState(0).Combatants[0]
	if orc.DamageDealt != 15 || orc.CurrentHP != 35 || orc.IsDefeated {
		t.Fatalf("unexpected Orc state: %+v", orc)
	}

	// Finish Orc -> IsDefeated true
	if _, err := eng.ApplyDamage(e1.ID, 40); err != nil {
		t.Fatal(err)
	}
	orc = eng.GetDMState(0).Combatants[0]
	if orc.CurrentHP != 0 || !orc.IsDefeated {
		t.Fatalf("expected Orc defeated at 0 HP, got %+v", orc)
	}

	// Pure count-up enemy: damage 18, heal 25 -> DamageDealt clamps to 0
	if _, err := eng.ApplyDamage(e2.ID, 18); err != nil {
		t.Fatal(err)
	}
	if got := eng.GetDMState(0).Combatants[1].DamageDealt; got != 18 {
		t.Fatalf("expected DamageDealt 18, got %d", got)
	}
	if err := eng.ApplyHeal(e2.ID, 25); err != nil {
		t.Fatal(err)
	}
	if got := eng.GetDMState(0).Combatants[1].DamageDealt; got != 0 {
		t.Fatalf("expected DamageDealt clamped to 0, got %d", got)
	}
}

func TestConcentrationAlertDC(t *testing.T) {
	eng := New(nil, nil)
	p, _ := eng.AddCombatant(model.Combatant{
		Name:               "Lyra",
		Kind:               model.KindPlayer,
		MaxHP:              40,
		Concentration:      true,
		ConcentrationSpell: "Bless",
	})

	alert1, err := eng.ApplyDamage(p.ID, 8)
	if err != nil {
		t.Fatal(err)
	}
	if alert1 == nil || alert1.DC != 10 {
		t.Fatalf("expected DC 10 for 8 dmg, got %+v", alert1)
	}

	alert2, err := eng.ApplyDamage(p.ID, 25)
	if err != nil {
		t.Fatal(err)
	}
	if alert2 == nil || alert2.DC != 12 {
		t.Fatalf("expected DC 12 for 25 dmg, got %+v", alert2)
	}
}

func TestConditionTimerAndTurnCycling(t *testing.T) {
	eng := New(nil, nil)
	p1, _ := eng.AddCombatant(model.Combatant{Name: "P1", Kind: model.KindPlayer, MaxHP: 20, Initiative: 18})
	_, _ = eng.AddCombatant(model.Combatant{Name: "P2", Kind: model.KindPlayer, MaxHP: 20, Initiative: 12})

	_ = eng.SortInitiative()
	_ = eng.ToggleCondition(p1.ID, "Stunned", 2)
	_ = eng.StartCombat() // Round 1, P1 active

	// Advance to P2
	if err := eng.NextTurn(); err != nil {
		t.Fatal(err)
	}
	// Advance back to P1 -> Round 2, Stunned decrements from 2 to 1
	if err := eng.NextTurn(); err != nil {
		t.Fatal(err)
	}
	st := eng.GetDMState(0)
	if st.Round != 2 || st.ActiveCombatantID != p1.ID {
		t.Fatalf("expected Round 2 P1 active, got Round=%d Active=%s", st.Round, st.ActiveCombatantID)
	}
	if len(st.Combatants[0].Conditions) != 1 || st.Combatants[0].Conditions[0].Rounds != 1 {
		t.Fatalf("expected Stunned with 1 round remaining, got %+v", st.Combatants[0].Conditions)
	}

	// Cycle again to P2 then P1 -> Round 3, Stunned expires
	_ = eng.NextTurn()
	_ = eng.NextTurn()
	st = eng.GetDMState(0)
	if st.Round != 3 || len(st.Combatants[0].Conditions) != 0 {
		t.Fatalf("expected Stunned expired in Round 3, got %+v", st.Combatants[0].Conditions)
	}
}

func TestSortPreservesActiveCombatantAndUndo(t *testing.T) {
	eng := New(nil, nil)
	_, _ = eng.AddCombatant(model.Combatant{Name: "Slow", Kind: model.KindPlayer, MaxHP: 20, Initiative: 5})
	fast, _ := eng.AddCombatant(model.Combatant{Name: "Fast", Kind: model.KindPlayer, MaxHP: 20, Initiative: 20})
	_ = eng.StartCombat()

	// Make Fast active, then sort
	// Move turn to Fast first
	_ = eng.NextTurn()
	if eng.GetDMState(0).ActiveCombatantID != fast.ID {
		t.Fatalf("expected Fast active before sort")
	}

	_ = eng.SortInitiative()
	st := eng.GetDMState(0)
	if st.Combatants[0].ID != fast.ID || st.ActiveCombatantID != fast.ID {
		t.Fatalf("expected Fast first and still active after sort")
	}

	// Undo restores previous order
	if err := eng.Undo(); err != nil {
		t.Fatal(err)
	}
	st = eng.GetDMState(0)
	if st.Combatants[0].Name != "Slow" {
		t.Fatalf("expected Slow first after Undo, got %s", st.Combatants[0].Name)
	}
}

func TestPublicStatePrivacy(t *testing.T) {
	eng := New(nil, nil)
	p, _ := eng.AddCombatant(model.Combatant{
		Name:       "Hero",
		Kind:       model.KindPlayer,
		MaxHP:      30,
		AC:         17,
		Initiative: 15,
	})
	visEnemy, _ := eng.AddCombatant(model.Combatant{
		Name:       "Goblin Boss",
		Kind:       model.KindEnemy,
		MaxHP:      50,
		AC:         15,
		Initiative: 12,
		Notes:      "Secret ambush notes",
	})
	_, _ = eng.AddCombatant(model.Combatant{
		Name:       "Hidden Assassin",
		Kind:       model.KindEnemy,
		MaxHP:      60,
		AC:         16,
		Initiative: 18,
		Hidden:     true,
	})

	_, _ = eng.ApplyDamage(p.ID, 7)
	_, _ = eng.ApplyDamage(visEnemy.ID, 12)

	pub := eng.GetPublicState()
	if len(pub.Combatants) != 2 {
		t.Fatalf("expected 2 visible combatants, got %d", len(pub.Combatants))
	}

	raw, err := json.Marshal(pub)
	if err != nil {
		t.Fatal(err)
	}
	jsonStr := string(raw)
	if strings.Contains(jsonStr, "Hidden Assassin") || strings.Contains(jsonStr, "Secret ambush") {
		t.Fatalf("hidden combatant or notes leaked in public state: %s", jsonStr)
	}

	var enemyJSON map[string]any
	for _, c := range pub.Combatants {
		if c.Kind == model.KindEnemy {
			b, _ := json.Marshal(c)
			_ = json.Unmarshal(b, &enemyJSON)
		} else {
			if c.CurrentHP == nil || *c.CurrentHP != 23 || c.MaxHP == nil || *c.MaxHP != 30 {
				t.Fatalf("unexpected player public HP: %+v", c)
			}
		}
	}

	for _, forbidden := range []string{"maxHp", "currentHp", "tempHp", "ac", "notes", "deathSaves"} {
		if _, exists := enemyJSON[forbidden]; exists {
			t.Fatalf("enemy public JSON must not contain %q: %v", forbidden, enemyJSON)
		}
	}
	if dmg, ok := enemyJSON["damageDealt"].(float64); !ok || int(dmg) != 12 {
		t.Fatalf("expected enemy damageDealt=12, got %v", enemyJSON)
	}
}

func TestDefaultPartyRosterAndSync(t *testing.T) {
	eng := New(nil, nil)
	st := eng.GetDMState(0)
	if len(st.PartyRoster) != 5 {
		t.Fatalf("expected 5 preloaded heroes, got %d", len(st.PartyRoster))
	}

	expected := map[string]struct {
		maxHP int
		ac    int
		init  int
		pp    int
	}{
		"Vaeron": {19, 12, 2, 10},
		"Yelin":  {27, 15, 4, 16},
		"Janusz": {27, 19, 0, 11},
		"Kayn":   {23, 13, 2, 14},
		"Aradin": {18, 16, 3, 15},
	}

	inits := map[string]int{}
	for i, h := range st.PartyRoster {
		want, ok := expected[h.Name]
		if !ok {
			t.Fatalf("unexpected hero %s", h.Name)
		}
		if h.MaxHP != want.maxHP || h.AC != want.ac || h.InitBonus != want.init || h.PassivePerception != want.pp {
			t.Fatalf("hero %s mismatch: got HP=%d AC=%d Init=%d PP=%d, want %+v",
				h.Name, h.MaxHP, h.AC, h.InitBonus, h.PassivePerception, want)
		}
		inits[h.ID] = 20 - i
	}

	if err := eng.LoadRosterToCombat(inits, true, true, true); err != nil {
		t.Fatal(err)
	}
	st = eng.GetDMState(0)
	if len(st.Combatants) != 5 || !st.CombatActive {
		t.Fatalf("expected 5 active combatants, got %d active=%v", len(st.Combatants), st.CombatActive)
	}

	// Damage Janusz by 7, then sync back to PartyRoster
	var januszID string
	for _, c := range st.Combatants {
		if c.Name == "Janusz" {
			januszID = c.ID
			break
		}
	}
	if _, err := eng.ApplyDamage(januszID, 7); err != nil {
		t.Fatal(err)
	}
	if err := eng.SyncRosterFromCombat(); err != nil {
		t.Fatal(err)
	}
	st = eng.GetDMState(0)
	for _, h := range st.PartyRoster {
		if h.Name == "Janusz" && h.CurrentHP != 20 {
			t.Fatalf("expected Janusz synced CurrentHP=20, got %d", h.CurrentHP)
		}
	}

	// Long rest restores both combat and roster
	if err := eng.LongRestParty(); err != nil {
		t.Fatal(err)
	}
	st = eng.GetDMState(0)
	for _, h := range st.PartyRoster {
		if h.Name == "Janusz" && h.CurrentHP != 27 {
			t.Fatalf("expected Janusz rested CurrentHP=27, got %d", h.CurrentHP)
		}
	}
}

func TestBestiaryAndScenarioLaunchPrivacy(t *testing.T) {
	eng := New(nil, nil)
	st := eng.GetDMState(0)
	if len(st.EnemyTemplates) != 6 || len(st.Scenarios) != 2 {
		t.Fatalf("expected 6 default templates and 2 default scenarios, got %d and %d",
			len(st.EnemyTemplates), len(st.Scenarios))
	}

	tpl, err := eng.AddEnemyTemplate(model.EnemyTemplate{
		Name:      "Shadow Stalker",
		Subtitle:  "CR 3 · Undead",
		MaxHP:     0, // pure count-up
		AC:        14,
		InitBonus: 3,
		Notes:     "Life Drain +5",
	})
	if err != nil {
		t.Fatal(err)
	}

	spawned, err := eng.SpawnEnemyTemplate(tpl.ID, 2, true, false)
	if err != nil || len(spawned) != 2 {
		t.Fatalf("expected 2 spawned enemies, got %d err=%v", len(spawned), err)
	}
	if spawned[0].Name != "Shadow Stalker 1" || spawned[0].MaxHP != 0 {
		t.Fatalf("unexpected spawned enemy: %+v", spawned[0])
	}

	scen, err := eng.AddScenario(model.Scenario{
		Name:        "Crypt Ambush",
		Description: "Undead waiting in the dark.",
		Enemies: []model.ScenarioEnemy{
			{Name: "Skeleton", Subtitle: "CR 1/4", Count: 2, MaxHP: 13, AC: 13, InitBonus: 2, Hidden: false},
			{Name: "Shadow", Subtitle: "CR 1/2", Count: 1, MaxHP: 16, AC: 12, InitBonus: 2, Hidden: true},
		},
	})
	if err != nil {
		t.Fatal(err)
	}

	if err := eng.LaunchScenario(scen.ID, true, true, true, true, nil); err != nil {
		t.Fatal(err)
	}
	st = eng.GetDMState(0)
	if st.EncounterName != "Crypt Ambush" || len(st.Combatants) != 8 {
		t.Fatalf("expected Crypt Ambush with 8 combatants (5 PCs + 3 enemies), got %q len=%d",
			st.EncounterName, len(st.Combatants))
	}

	// Public state must hide Shadow and strip enemy private fields
	pub := eng.GetPublicState()
	if len(pub.Combatants) != 7 {
		t.Fatalf("expected 7 visible combatants (5 PCs + 2 Skeletons), got %d", len(pub.Combatants))
	}
	for _, c := range pub.Combatants {
		if c.Name == "Shadow" {
			t.Fatalf("hidden Shadow leaked to public state")
		}
		if c.Kind == model.KindEnemy && (c.MaxHP != nil || c.CurrentHP != nil || c.AC != nil) {
			t.Fatalf("enemy private fields leaked in public state: %+v", c)
		}
	}
}

func TestConditionExpiresAfterRoundsFromCasterTurn(t *testing.T) {
	eng := New(nil, nil)
	caster, _ := eng.AddCombatant(model.Combatant{Name: "Aradin", Kind: model.KindPlayer, MaxHP: 18, Initiative: 18})
	target, _ := eng.AddCombatant(model.Combatant{Name: "Goblin", Kind: model.KindEnemy, MaxHP: 7, Initiative: 10})
	_ = eng.SortInitiative()
	_ = eng.StartCombat() // Round 1, Aradin active

	// Aradin applies Stunned (1 round) to Goblin during Aradin's turn
	if err := eng.ToggleCondition(target.ID, "Stunned", 1); err != nil {
		t.Fatal(err)
	}

	// Next turn -> Goblin's turn: Goblin MUST still be Stunned!
	if err := eng.NextTurn(); err != nil {
		t.Fatal(err)
	}
	st := eng.GetDMState(0)
	if st.ActiveCombatantID != target.ID {
		t.Fatalf("expected Goblin active, got %s", st.ActiveCombatantID)
	}
	if len(st.Combatants[1].Conditions) != 1 || st.Combatants[1].Conditions[0].Rounds != 1 {
		t.Fatalf("expected Goblin still Stunned (1r) during Goblin's turn, got %+v", st.Combatants[1].Conditions)
	}

	// Next turn -> back to Aradin (Round 2): Stunned ticks 1 -> 0 and disappears!
	if err := eng.NextTurn(); err != nil {
		t.Fatal(err)
	}
	st = eng.GetDMState(0)
	if st.ActiveCombatantID != caster.ID || st.Round != 2 {
		t.Fatalf("expected Round 2 Aradin active, got R%d %s", st.Round, st.ActiveCombatantID)
	}
	if len(st.Combatants[1].Conditions) != 0 {
		t.Fatalf("expected Goblin Stunned expired on Round 2 Aradin's turn, got %+v", st.Combatants[1].Conditions)
	}
}
