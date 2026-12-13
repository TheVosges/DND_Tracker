package server

import (
	"encoding/json"
	"net/http"
	"sync"
	"time"

	"dnd-tracker/internal/engine"

	"github.com/gorilla/websocket"
)

const (
	writeWait      = 10 * time.Second
	pongWait       = 60 * time.Second
	pingPeriod     = 25 * time.Second
	maxMessageSize = 64 * 1024
)

var upgrader = websocket.Upgrader{
	ReadBufferSize:  1024,
	WriteBufferSize: 4096,
	CheckOrigin: func(r *http.Request) bool {
		return true
	},
}

type wsEnvelope struct {
	Type    string `json:"type"`
	Payload any    `json:"payload"`
}

type wsClient struct {
	hub  *Hub
	conn *websocket.Conn
	role string // "dm" or "player"
	send chan []byte
}

type Hub struct {
	mu      sync.RWMutex
	clients map[*wsClient]bool
	engine  *engine.Engine
}

func NewHub(eng *engine.Engine) *Hub {
	return &Hub{
		clients: make(map[*wsClient]bool),
		engine:  eng,
	}
}

func (h *Hub) ConnectedPlayers() int {
	h.mu.RLock()
	defer h.mu.RUnlock()
	count := 0
	for c := range h.clients {
		if c.role == "player" {
			count++
		}
	}
	return count
}

func (h *Hub) ServeWS(w http.ResponseWriter, r *http.Request, role string) {
	conn, err := upgrader.Upgrade(w, r, nil)
	if err != nil {
		return
	}

	client := &wsClient{
		hub:  h,
		conn: conn,
		role: role,
		send: make(chan []byte, 16),
	}

	h.mu.Lock()
	h.clients[client] = true
	h.mu.Unlock()

	// Send initial state immediately to this client
	if role == "dm" {
		dmPayload, err := json.Marshal(wsEnvelope{
			Type:    "state",
			Payload: h.engine.GetDMState(h.ConnectedPlayers()),
		})
		if err == nil {
			client.send <- dmPayload
		}
	} else {
		pubPayload, err := json.Marshal(wsEnvelope{
			Type:    "state",
			Payload: h.engine.GetPublicState(),
		})
		if err == nil {
			client.send <- pubPayload
		}
		// Notify DM screens of updated connected player count
		h.BroadcastDMOnly()
	}

	go client.writePump()
	go client.readPump()
}

func (h *Hub) removeClient(c *wsClient) {
	h.mu.Lock()
	_, exists := h.clients[c]
	if exists {
		delete(h.clients, c)
		close(c.send)
	}
	h.mu.Unlock()

	if exists && c.role == "player" {
		h.BroadcastDMOnly()
	}
}

func (h *Hub) BroadcastDMOnly() {
	dmPayload, err := json.Marshal(wsEnvelope{
		Type:    "state",
		Payload: h.engine.GetDMState(h.ConnectedPlayers()),
	})
	if err != nil {
		return
	}

	h.mu.RLock()
	var targets []*wsClient
	for c := range h.clients {
		if c.role == "dm" {
			targets = append(targets, c)
		}
	}
	h.mu.RUnlock()

	for _, c := range targets {
		select {
		case c.send <- dmPayload:
		default:
			go h.removeClient(c)
		}
	}
}

func (h *Hub) BroadcastState() {
	playerCount := h.ConnectedPlayers()
	dmPayload, dmErr := json.Marshal(wsEnvelope{
		Type:    "state",
		Payload: h.engine.GetDMState(playerCount),
	})
	pubPayload, pubErr := json.Marshal(wsEnvelope{
		Type:    "state",
		Payload: h.engine.GetPublicState(),
	})

	h.mu.RLock()
	clients := make([]*wsClient, 0, len(h.clients))
	for c := range h.clients {
		clients = append(clients, c)
	}
	h.mu.RUnlock()

	for _, c := range clients {
		var msg []byte
		if c.role == "dm" {
			if dmErr != nil {
				continue
			}
			msg = dmPayload
		} else {
			if pubErr != nil {
				continue
			}
			msg = pubPayload
		}
		select {
		case c.send <- msg:
		default:
			go h.removeClient(c)
		}
	}
}

func (c *wsClient) readPump() {
	defer func() {
		c.hub.removeClient(c)
		_ = c.conn.Close()
	}()

	c.conn.SetReadLimit(maxMessageSize)
	_ = c.conn.SetReadDeadline(time.Now().Add(pongWait))
	c.conn.SetPongHandler(func(string) error {
		return c.conn.SetReadDeadline(time.Now().Add(pongWait))
	})

	for {
		if _, _, err := c.conn.ReadMessage(); err != nil {
			break
		}
	}
}

func (c *wsClient) writePump() {
	ticker := time.NewTicker(pingPeriod)
	defer func() {
		ticker.Stop()
		_ = c.conn.Close()
	}()

	for {
		select {
		case message, ok := <-c.send:
			_ = c.conn.SetWriteDeadline(time.Now().Add(writeWait))
			if !ok {
				_ = c.conn.WriteMessage(websocket.CloseMessage, []byte{})
				return
			}
			if err := c.conn.WriteMessage(websocket.TextMessage, message); err != nil {
				return
			}
		case <-ticker.C:
			_ = c.conn.SetWriteDeadline(time.Now().Add(writeWait))
			if err := c.conn.WriteMessage(websocket.PingMessage, nil); err != nil {
				return
			}
		}
	}
}
