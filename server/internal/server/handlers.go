package server

import (
	"crypto/subtle"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"io/fs"
	"net"
	"net/http"
	"net/url"
	"strings"

	"dnd-tracker/internal/engine"
	"dnd-tracker/internal/model"
	"dnd-tracker/internal/netutil"
)

type Server struct {
	engine   *engine.Engine
	hub      *Hub
	port     int
	staticFS fs.FS
	mux      *http.ServeMux
}

func New(eng *engine.Engine, hub *Hub, port int, staticFS fs.FS) *Server {
	s := &Server{
		engine:   eng,
		hub:      hub,
		port:     port,
		staticFS: staticFS,
		mux:      http.NewServeMux(),
	}
	s.registerRoutes()
	return s
}

func (s *Server) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	s.mux.ServeHTTP(w, r)
}

func (s *Server) registerRoutes() {
	// Public / Shared endpoints
	s.mux.HandleFunc("GET /api/info", s.handleInfo)
	s.mux.HandleFunc("GET /api/state", s.handlePublicState)
	s.mux.HandleFunc("GET /ws", s.handleWS)

	// DM-protected endpoints
	s.mux.Handle("GET /api/dm/state", s.requireDM(http.HandlerFunc(s.handleDMState)))
	s.mux.Handle("POST /api/dm/combatants", s.requireDM(http.HandlerFunc(s.handleAddCombatant)))
	s.mux.Handle("POST /api/dm/enemies/batch", s.requireDM(http.HandlerFunc(s.handleAddEnemyBatch)))
	s.mux.Handle("PATCH /api/dm/combatants/{id}", s.requireDM(http.HandlerFunc(s.handleUpdateCombatant)))
	s.mux.Handle("DELETE /api/dm/combatants/{id}", s.requireDM(http.HandlerFunc(s.handleDeleteCombatant)))

	s.mux.Handle("POST /api/dm/combatants/{id}/damage", s.requireDM(http.HandlerFunc(s.handleDamage)))
	s.mux.Handle("POST /api/dm/combatants/{id}/heal", s.requireDM(http.HandlerFunc(s.handleHeal)))
	s.mux.Handle("POST /api/dm/combatants/{id}/temphp", s.requireDM(http.HandlerFunc(s.handleTempHP)))
	s.mux.Handle("POST /api/dm/combatants/{id}/conditions", s.requireDM(http.HandlerFunc(s.handleToggleCondition)))
	s.mux.Handle("DELETE /api/dm/combatants/{id}/conditions/{name}", s.requireDM(http.HandlerFunc(s.handleRemoveCondition)))

	s.mux.Handle("POST /api/dm/combat/start", s.requireDM(http.HandlerFunc(s.handleStartCombat)))
	s.mux.Handle("POST /api/dm/combat/end", s.requireDM(http.HandlerFunc(s.handleEndCombat)))
	s.mux.Handle("POST /api/dm/combat/next", s.requireDM(http.HandlerFunc(s.handleNextTurn)))
	s.mux.Handle("POST /api/dm/combat/prev", s.requireDM(http.HandlerFunc(s.handlePrevTurn)))
	s.mux.Handle("POST /api/dm/combat/sort", s.requireDM(http.HandlerFunc(s.handleSort)))
	s.mux.Handle("POST /api/dm/combat/undo", s.requireDM(http.HandlerFunc(s.handleUndo)))
	s.mux.Handle("POST /api/dm/party/long-rest", s.requireDM(http.HandlerFunc(s.handleLongRest)))

	s.mux.Handle("POST /api/dm/presets/party", s.requireDM(http.HandlerFunc(s.handleSavePartyPreset)))
	s.mux.Handle("POST /api/dm/presets/party/{id}/load", s.requireDM(http.HandlerFunc(s.handleLoadPartyPreset)))
	s.mux.Handle("DELETE /api/dm/presets/party/{id}", s.requireDM(http.HandlerFunc(s.handleDeletePartyPreset)))

	s.mux.Handle("POST /api/dm/presets/encounter", s.requireDM(http.HandlerFunc(s.handleSaveEncounterPreset)))
	s.mux.Handle("POST /api/dm/presets/encounter/{id}/load", s.requireDM(http.HandlerFunc(s.handleLoadEncounterPreset)))
	s.mux.Handle("DELETE /api/dm/presets/encounter/{id}", s.requireDM(http.HandlerFunc(s.handleDeleteEncounterPreset)))

	s.mux.Handle("PATCH /api/dm/settings", s.requireDM(http.HandlerFunc(s.handleUpdateSettings)))
	s.mux.Handle("GET /api/dm/export", s.requireDM(http.HandlerFunc(s.handleExport)))
	s.mux.Handle("POST /api/dm/import", s.requireDM(http.HandlerFunc(s.handleImport)))

	// Party Roster endpoints
	s.mux.Handle("POST /api/dm/roster", s.requireDM(http.HandlerFunc(s.handleAddRosterHero)))
	s.mux.Handle("PATCH /api/dm/roster/{id}", s.requireDM(http.HandlerFunc(s.handleUpdateRosterHero)))
	s.mux.Handle("DELETE /api/dm/roster/{id}", s.requireDM(http.HandlerFunc(s.handleDeleteRosterHero)))
	s.mux.Handle("POST /api/dm/roster/load-to-combat", s.requireDM(http.HandlerFunc(s.handleLoadRosterToCombat)))
	s.mux.Handle("POST /api/dm/roster/{id}/add-to-combat", s.requireDM(http.HandlerFunc(s.handleAddSingleHeroToCombat)))
	s.mux.Handle("POST /api/dm/roster/sync-from-combat", s.requireDM(http.HandlerFunc(s.handleSyncRosterFromCombat)))

	// Bestiary (Enemy Templates) endpoints
	s.mux.Handle("POST /api/dm/bestiary", s.requireDM(http.HandlerFunc(s.handleAddEnemyTemplate)))
	s.mux.Handle("PATCH /api/dm/bestiary/{id}", s.requireDM(http.HandlerFunc(s.handleUpdateEnemyTemplate)))
	s.mux.Handle("DELETE /api/dm/bestiary/{id}", s.requireDM(http.HandlerFunc(s.handleDeleteEnemyTemplate)))
	s.mux.Handle("POST /api/dm/bestiary/{id}/spawn", s.requireDM(http.HandlerFunc(s.handleSpawnEnemyTemplate)))

	// Predefined Scenarios endpoints
	s.mux.Handle("POST /api/dm/scenarios", s.requireDM(http.HandlerFunc(s.handleAddScenario)))
	s.mux.Handle("PATCH /api/dm/scenarios/{id}", s.requireDM(http.HandlerFunc(s.handleUpdateScenario)))
	s.mux.Handle("DELETE /api/dm/scenarios/{id}", s.requireDM(http.HandlerFunc(s.handleDeleteScenario)))
	s.mux.Handle("POST /api/dm/scenarios/{id}/launch", s.requireDM(http.HandlerFunc(s.handleLaunchScenario)))

	// Static SPA handler
	s.mux.HandleFunc("/", s.handleSPA)
}

func isLoopbackRequest(r *http.Request) bool {
	host, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil {
		host = r.RemoteAddr
	}
	ip := net.ParseIP(host)
	return ip != nil && ip.IsLoopback()
}

func (s *Server) isDMAuthorized(r *http.Request) bool {
	if isLoopbackRequest(r) {
		return true
	}
	settings := s.engine.GetSettings()
	if !settings.AllowRemoteDM {
		return false
	}
	if settings.RemotePin == "" {
		return false
	}
	pin := r.Header.Get("X-DM-Pin")
	if pin == "" {
		pin = r.URL.Query().Get("pin")
	}
	return subtle.ConstantTimeCompare([]byte(pin), []byte(settings.RemotePin)) == 1
}

func (s *Server) requireDM(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if !s.isDMAuthorized(r) {
			settings := s.engine.GetSettings()
			writeJSON(w, http.StatusForbidden, map[string]any{
				"error":         "dm_restricted",
				"remoteEnabled": settings.AllowRemoteDM && settings.RemotePin != "",
			})
			return
		}
		next.ServeHTTP(w, r)
	})
}

func (s *Server) handleInfo(w http.ResponseWriter, r *http.Request) {
	lan := netutil.DetectLANIPs()
	allURLs := make([]string, 0, len(lan.AllIPs))
	for _, ip := range lan.AllIPs {
		allURLs = append(allURLs, fmt.Sprintf("http://%s:%d", ip, s.port))
	}
	primaryURL := fmt.Sprintf("http://127.0.0.1:%d", s.port)
	if lan.PrimaryIP != "" {
		primaryURL = fmt.Sprintf("http://%s:%d", lan.PrimaryIP, s.port)
	}
	settings := s.engine.GetSettings()

	writeJSON(w, http.StatusOK, map[string]any{
		"port":             s.port,
		"primaryLanUrl":    primaryURL,
		"localhostDmUrl":   fmt.Sprintf("http://localhost:%d/dm", s.port),
		"allLanUrls":       allURLs,
		"connectedPlayers": s.hub.ConnectedPlayers(),
		"isLocalClient":    isLoopbackRequest(r),
		"remoteDmEnabled":  settings.AllowRemoteDM && settings.RemotePin != "",
	})
}

func (s *Server) handlePublicState(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusOK, s.engine.GetPublicState())
}

func (s *Server) handleWS(w http.ResponseWriter, r *http.Request) {
	role := r.URL.Query().Get("role")
	if role == "dm" {
		if !s.isDMAuthorized(r) {
			http.Error(w, "forbidden", http.StatusForbidden)
			return
		}
		s.hub.ServeWS(w, r, "dm")
		return
	}
	s.hub.ServeWS(w, r, "player")
}

func (s *Server) handleDMState(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusOK, s.engine.GetDMState(s.hub.ConnectedPlayers()))
}

func (s *Server) respondDMState(w http.ResponseWriter, status int, extra map[string]any) {
	s.hub.BroadcastState()
	dmState := s.engine.GetDMState(s.hub.ConnectedPlayers())
	if extra == nil {
		writeJSON(w, status, dmState)
		return
	}
	resp := map[string]any{
		"state": dmState,
	}
	for k, v := range extra {
		resp[k] = v
	}
	writeJSON(w, status, resp)
}

func (s *Server) handleAddCombatant(w http.ResponseWriter, r *http.Request) {
	var body model.Combatant
	if err := decodeJSON(r, &body); err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	created, err := s.engine.AddCombatant(body)
	if err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	s.respondDMState(w, http.StatusCreated, map[string]any{"combatant": created})
}

func (s *Server) handleAddEnemyBatch(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Template       model.Combatant `json:"template"`
		Count          int             `json:"count"`
		RollInitiative bool            `json:"rollInitiative"`
	}
	if err := decodeJSON(r, &body); err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	added, err := s.engine.AddEnemyBatch(body.Template, body.Count, body.RollInitiative)
	if err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	s.respondDMState(w, http.StatusCreated, map[string]any{"combatants": added})
}

func (s *Server) handleUpdateCombatant(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	var patch engine.CombatantPatch
	if err := decodeJSON(r, &patch); err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	updated, err := s.engine.UpdateCombatant(id, patch)
	if err != nil {
		writeEngineErr(w, err)
		return
	}
	s.respondDMState(w, http.StatusOK, map[string]any{"combatant": updated})
}

func (s *Server) handleDeleteCombatant(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	if err := s.engine.RemoveCombatant(id); err != nil {
		writeEngineErr(w, err)
		return
	}
	s.respondDMState(w, http.StatusOK, nil)
}

func (s *Server) handleDamage(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	var body struct {
		Amount int `json:"amount"`
	}
	if err := decodeJSON(r, &body); err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	alert, err := s.engine.ApplyDamage(id, body.Amount)
	if err != nil {
		writeEngineErr(w, err)
		return
	}
	extra := map[string]any{}
	if alert != nil {
		extra["concentrationAlert"] = alert
	}
	s.respondDMState(w, http.StatusOK, extra)
}

func (s *Server) handleHeal(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	var body struct {
		Amount int `json:"amount"`
	}
	if err := decodeJSON(r, &body); err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	if err := s.engine.ApplyHeal(id, body.Amount); err != nil {
		writeEngineErr(w, err)
		return
	}
	s.respondDMState(w, http.StatusOK, nil)
}

func (s *Server) handleTempHP(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	var body struct {
		Amount int  `json:"amount"`
		Force  bool `json:"force"`
	}
	if err := decodeJSON(r, &body); err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	if err := s.engine.SetTempHP(id, body.Amount, body.Force); err != nil {
		writeEngineErr(w, err)
		return
	}
	s.respondDMState(w, http.StatusOK, nil)
}

func (s *Server) handleToggleCondition(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	var body struct {
		Name   string `json:"name"`
		Rounds int    `json:"rounds"`
	}
	if err := decodeJSON(r, &body); err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	if err := s.engine.ToggleCondition(id, body.Name, body.Rounds); err != nil {
		writeEngineErr(w, err)
		return
	}
	s.respondDMState(w, http.StatusOK, nil)
}

func (s *Server) handleRemoveCondition(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	name, err := url.PathUnescape(r.PathValue("name"))
	if err != nil {
		name = r.PathValue("name")
	}
	if err := s.engine.RemoveCondition(id, name); err != nil {
		writeEngineErr(w, err)
		return
	}
	s.respondDMState(w, http.StatusOK, nil)
}

func (s *Server) handleStartCombat(w http.ResponseWriter, r *http.Request) {
	if err := s.engine.StartCombat(); err != nil {
		writeEngineErr(w, err)
		return
	}
	s.respondDMState(w, http.StatusOK, nil)
}

func (s *Server) handleEndCombat(w http.ResponseWriter, r *http.Request) {
	var body struct {
		ClearEnemies bool `json:"clearEnemies"`
	}
	_ = decodeOptionalJSON(r, &body)
	if err := s.engine.EndCombat(body.ClearEnemies); err != nil {
		writeEngineErr(w, err)
		return
	}
	s.respondDMState(w, http.StatusOK, nil)
}

func (s *Server) handleNextTurn(w http.ResponseWriter, r *http.Request) {
	if err := s.engine.NextTurn(); err != nil {
		writeEngineErr(w, err)
		return
	}
	s.respondDMState(w, http.StatusOK, nil)
}

func (s *Server) handlePrevTurn(w http.ResponseWriter, r *http.Request) {
	if err := s.engine.PrevTurn(); err != nil {
		writeEngineErr(w, err)
		return
	}
	s.respondDMState(w, http.StatusOK, nil)
}

func (s *Server) handleSort(w http.ResponseWriter, r *http.Request) {
	if err := s.engine.SortInitiative(); err != nil {
		writeEngineErr(w, err)
		return
	}
	s.respondDMState(w, http.StatusOK, nil)
}

func (s *Server) handleUndo(w http.ResponseWriter, r *http.Request) {
	if err := s.engine.Undo(); err != nil {
		writeEngineErr(w, err)
		return
	}
	s.respondDMState(w, http.StatusOK, nil)
}

func (s *Server) handleLongRest(w http.ResponseWriter, r *http.Request) {
	if err := s.engine.LongRestParty(); err != nil {
		writeEngineErr(w, err)
		return
	}
	s.respondDMState(w, http.StatusOK, nil)
}

func (s *Server) handleSavePartyPreset(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Name string `json:"name"`
	}
	if err := decodeJSON(r, &body); err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	preset, err := s.engine.SavePartyPreset(body.Name)
	if err != nil {
		writeEngineErr(w, err)
		return
	}
	s.respondDMState(w, http.StatusCreated, map[string]any{"preset": preset})
}

func (s *Server) handleLoadPartyPreset(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	if err := s.engine.LoadPartyPreset(id); err != nil {
		writeEngineErr(w, err)
		return
	}
	s.respondDMState(w, http.StatusOK, nil)
}

func (s *Server) handleDeletePartyPreset(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	if err := s.engine.DeletePartyPreset(id); err != nil {
		writeEngineErr(w, err)
		return
	}
	s.respondDMState(w, http.StatusOK, nil)
}

func (s *Server) handleSaveEncounterPreset(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Name string `json:"name"`
	}
	if err := decodeJSON(r, &body); err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	preset, err := s.engine.SaveEncounterPreset(body.Name)
	if err != nil {
		writeEngineErr(w, err)
		return
	}
	s.respondDMState(w, http.StatusCreated, map[string]any{"preset": preset})
}

func (s *Server) handleLoadEncounterPreset(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	var body struct {
		Append bool `json:"append"`
	}
	_ = decodeOptionalJSON(r, &body)
	if err := s.engine.LoadEncounterPreset(id, body.Append); err != nil {
		writeEngineErr(w, err)
		return
	}
	s.respondDMState(w, http.StatusOK, nil)
}

func (s *Server) handleDeleteEncounterPreset(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	if err := s.engine.DeleteEncounterPreset(id); err != nil {
		writeEngineErr(w, err)
		return
	}
	s.respondDMState(w, http.StatusOK, nil)
}

func (s *Server) handleUpdateSettings(w http.ResponseWriter, r *http.Request) {
	var body struct {
		EncounterName       *string `json:"encounterName"`
		SkipDefeatedEnemies *bool   `json:"skipDefeatedEnemies"`
		AllowRemoteDM       *bool   `json:"allowRemoteDm"`
		RemotePin           *string `json:"remotePin"`
	}
	if err := decodeJSON(r, &body); err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	if err := s.engine.UpdateSettings(body.EncounterName, body.SkipDefeatedEnemies, body.AllowRemoteDM, body.RemotePin); err != nil {
		writeEngineErr(w, err)
		return
	}
	s.respondDMState(w, http.StatusOK, nil)
}

func (s *Server) handleExport(w http.ResponseWriter, r *http.Request) {
	state := s.engine.ExportState()
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Content-Disposition", `attachment; filename="dnd-tracker-backup.json"`)
	_ = json.NewEncoder(w).Encode(state)
}

func (s *Server) handleImport(w http.ResponseWriter, r *http.Request) {
	var state model.CombatState
	if err := decodeJSON(r, &state); err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	if err := s.engine.ImportState(state); err != nil {
		writeEngineErr(w, err)
		return
	}
	s.respondDMState(w, http.StatusOK, nil)
}

func (s *Server) handleAddRosterHero(w http.ResponseWriter, r *http.Request) {
	var body model.Combatant
	if err := decodeJSON(r, &body); err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	created, err := s.engine.AddRosterHero(body)
	if err != nil {
		writeEngineErr(w, err)
		return
	}
	s.respondDMState(w, http.StatusCreated, map[string]any{"hero": created})
}

func (s *Server) handleUpdateRosterHero(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	var patch engine.CombatantPatch
	if err := decodeJSON(r, &patch); err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	updated, err := s.engine.UpdateRosterHero(id, patch)
	if err != nil {
		writeEngineErr(w, err)
		return
	}
	s.respondDMState(w, http.StatusOK, map[string]any{"hero": updated})
}

func (s *Server) handleDeleteRosterHero(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	if err := s.engine.RemoveRosterHero(id); err != nil {
		writeEngineErr(w, err)
		return
	}
	s.respondDMState(w, http.StatusOK, nil)
}

func (s *Server) handleLoadRosterToCombat(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Initiatives    map[string]int `json:"initiatives"`
		ReplacePlayers bool           `json:"replacePlayers"`
		SortAfter      bool           `json:"sortAfter"`
		StartCombat    bool           `json:"startCombat"`
	}
	_ = decodeOptionalJSON(r, &body)
	if err := s.engine.LoadRosterToCombat(body.Initiatives, body.ReplacePlayers, body.SortAfter, body.StartCombat); err != nil {
		writeEngineErr(w, err)
		return
	}
	s.respondDMState(w, http.StatusOK, nil)
}

func (s *Server) handleAddSingleHeroToCombat(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	var body struct {
		Initiative *int `json:"initiative"`
	}
	_ = decodeOptionalJSON(r, &body)
	added, err := s.engine.LoadSingleHeroToCombat(id, body.Initiative)
	if err != nil {
		writeEngineErr(w, err)
		return
	}
	s.respondDMState(w, http.StatusCreated, map[string]any{"combatant": added})
}

func (s *Server) handleSyncRosterFromCombat(w http.ResponseWriter, r *http.Request) {
	if err := s.engine.SyncRosterFromCombat(); err != nil {
		writeEngineErr(w, err)
		return
	}
	s.respondDMState(w, http.StatusOK, nil)
}

func (s *Server) handleAddEnemyTemplate(w http.ResponseWriter, r *http.Request) {
	var body model.EnemyTemplate
	if err := decodeJSON(r, &body); err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	created, err := s.engine.AddEnemyTemplate(body)
	if err != nil {
		writeEngineErr(w, err)
		return
	}
	s.respondDMState(w, http.StatusCreated, map[string]any{"template": created})
}

func (s *Server) handleUpdateEnemyTemplate(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	var body model.EnemyTemplate
	if err := decodeJSON(r, &body); err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	updated, err := s.engine.UpdateEnemyTemplate(id, body)
	if err != nil {
		writeEngineErr(w, err)
		return
	}
	s.respondDMState(w, http.StatusOK, map[string]any{"template": updated})
}

func (s *Server) handleDeleteEnemyTemplate(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	if err := s.engine.DeleteEnemyTemplate(id); err != nil {
		writeEngineErr(w, err)
		return
	}
	s.respondDMState(w, http.StatusOK, nil)
}

func (s *Server) handleSpawnEnemyTemplate(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	var body struct {
		Count          int  `json:"count"`
		RollInitiative bool `json:"rollInitiative"`
		Hidden         bool `json:"hidden"`
	}
	body.Count = 1
	body.RollInitiative = true
	_ = decodeOptionalJSON(r, &body)
	added, err := s.engine.SpawnEnemyTemplate(id, body.Count, body.RollInitiative, body.Hidden)
	if err != nil {
		writeEngineErr(w, err)
		return
	}
	s.respondDMState(w, http.StatusCreated, map[string]any{"combatants": added})
}

func (s *Server) handleAddScenario(w http.ResponseWriter, r *http.Request) {
	var body model.Scenario
	if err := decodeJSON(r, &body); err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	created, err := s.engine.AddScenario(body)
	if err != nil {
		writeEngineErr(w, err)
		return
	}
	s.respondDMState(w, http.StatusCreated, map[string]any{"scenario": created})
}

func (s *Server) handleUpdateScenario(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	var body model.Scenario
	if err := decodeJSON(r, &body); err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	updated, err := s.engine.UpdateScenario(id, body)
	if err != nil {
		writeEngineErr(w, err)
		return
	}
	s.respondDMState(w, http.StatusOK, map[string]any{"scenario": updated})
}

func (s *Server) handleDeleteScenario(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	if err := s.engine.DeleteScenario(id); err != nil {
		writeEngineErr(w, err)
		return
	}
	s.respondDMState(w, http.StatusOK, nil)
}

func (s *Server) handleLaunchScenario(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	var body struct {
		IncludeParty         bool           `json:"includeParty"`
		ClearPreviousEnemies bool           `json:"clearPreviousEnemies"`
		RollInitiative       bool           `json:"rollInitiative"`
		SortAfter            bool           `json:"sortAfter"`
		PartyInitiatives     map[string]int `json:"partyInitiatives"`
	}
	body.IncludeParty = true
	body.ClearPreviousEnemies = true
	body.RollInitiative = true
	body.SortAfter = true
	_ = decodeOptionalJSON(r, &body)
	if err := s.engine.LaunchScenario(
		id,
		body.IncludeParty,
		body.ClearPreviousEnemies,
		body.RollInitiative,
		body.SortAfter,
		body.PartyInitiatives,
	); err != nil {
		writeEngineErr(w, err)
		return
	}
	s.respondDMState(w, http.StatusOK, nil)
}

func (s *Server) handleSPA(w http.ResponseWriter, r *http.Request) {
	if s.staticFS == nil {
		http.NotFound(w, r)
		return
	}

	reqPath := strings.TrimPrefix(r.URL.Path, "/")
	if reqPath == "" || reqPath == "dm" || strings.HasPrefix(reqPath, "dm/") {
		s.serveIndexHTML(w, r)
		return
	}

	f, err := s.staticFS.Open(reqPath)
	if err == nil {
		defer f.Close()
		if stat, err := f.Stat(); err == nil && !stat.IsDir() {
			http.FileServer(http.FS(s.staticFS)).ServeHTTP(w, r)
			return
		}
	}

	// Fallback to index.html for any non-API client route
	if !strings.HasPrefix(reqPath, "api/") {
		s.serveIndexHTML(w, r)
		return
	}
	http.NotFound(w, r)
}

func (s *Server) serveIndexHTML(w http.ResponseWriter, r *http.Request) {
	data, err := fs.ReadFile(s.staticFS, "index.html")
	if err != nil {
		http.Error(w, "frontend assets not built", http.StatusNotFound)
		return
	}
	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	w.Header().Set("Cache-Control", "no-store")
	_, _ = w.Write(data)
}

func decodeJSON(r *http.Request, dst any) error {
	defer r.Body.Close()
	dec := json.NewDecoder(io.LimitReader(r.Body, 4*1024*1024))
	return dec.Decode(dst)
}

func decodeOptionalJSON(r *http.Request, dst any) error {
	defer r.Body.Close()
	data, err := io.ReadAll(io.LimitReader(r.Body, 1024*1024))
	if err != nil || len(strings.TrimSpace(string(data))) == 0 {
		return nil
	}
	return json.Unmarshal(data, dst)
}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}

func writeError(w http.ResponseWriter, status int, msg string) {
	writeJSON(w, status, map[string]string{"error": msg})
}

func writeEngineErr(w http.ResponseWriter, err error) {
	switch {
	case errors.Is(err, engine.ErrNotFound):
		writeError(w, http.StatusNotFound, err.Error())
	case errors.Is(err, engine.ErrNothingToUndo):
		writeError(w, http.StatusConflict, err.Error())
	default:
		writeError(w, http.StatusBadRequest, err.Error())
	}
}
