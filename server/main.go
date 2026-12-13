package main

import (
	"context"
	"flag"
	"fmt"
	"log"
	"net"
	"net/http"
	"os"
	"os/exec"
	"os/signal"
	"path/filepath"
	"runtime"
	"strings"
	"syscall"
	"time"

	"dnd-tracker/internal/engine"
	"dnd-tracker/internal/model"
	"dnd-tracker/internal/netutil"
	"dnd-tracker/internal/server"
	"dnd-tracker/internal/store"
)

func main() {
	portFlag := flag.Int("port", 8080, "Port to listen on (auto-scans 8080-8099 if default port is busy)")
	noBrowser := flag.Bool("no-browser", false, "Do not automatically open the DM dashboard in the browser")
	dataDirFlag := flag.String("data-dir", "", "Directory where data.json is stored (defaults to executable directory)")
	flag.Parse()

	portExplicit := false
	flag.Visit(func(f *flag.Flag) {
		if f.Name == "port" {
			portExplicit = true
		}
	})

	dataDir := strings.TrimSpace(*dataDirFlag)
	if dataDir == "" {
		exePath, err := os.Executable()
		if err == nil {
			dataDir = filepath.Dir(exePath)
		} else {
			dataDir = "."
		}
	}
	dataPath := filepath.Join(dataDir, "data.json")
	st := store.New(dataPath)

	initialState, err := st.Load()
	if err != nil {
		log.Printf("Warning: could not load %s (%v); starting fresh state.", dataPath, err)
	}

	eng := engine.New(initialState, func(snapshot model.CombatState) {
		if err := st.Save(snapshot); err != nil {
			log.Printf("Error saving %s: %v", dataPath, err)
		}
	})

	// Ensure data.json exists on first launch or refresh format cleanly
	if initialState == nil {
		if err := st.Save(eng.ExportState()); err != nil {
			log.Printf("Warning: could not initialize %s: %v", dataPath, err)
		}
	}

	listener, actualPort, err := listenWithFallback(*portFlag, portExplicit)
	if err != nil {
		log.Fatalf("Failed to bind server port: %v", err)
	}

	hub := server.NewHub(eng)
	srv := server.New(eng, hub, actualPort, staticSubFS())

	httpServer := &http.Server{
		Handler:           srv,
		ReadHeaderTimeout: 10 * time.Second,
	}

	lan := netutil.DetectLANIPs()
	dmURL := fmt.Sprintf("http://localhost:%d/dm", actualPort)
	playerURL := fmt.Sprintf("http://127.0.0.1:%d", actualPort)
	if lan.PrimaryIP != "" {
		playerURL = fmt.Sprintf("http://%s:%d", lan.PrimaryIP, actualPort)
	}

	printBanner(dmURL, playerURL, lan.AllIPs, actualPort, dataPath)

	errCh := make(chan error, 1)
	go func() {
		if err := httpServer.Serve(listener); err != nil && err != http.ErrServerClosed {
			errCh <- err
		}
	}()

	if !*noBrowser {
		go func() {
			time.Sleep(350 * time.Millisecond)
			openBrowser(dmURL)
		}()
	}

	sigCh := make(chan os.Signal, 1)
	signal.Notify(sigCh, os.Interrupt, syscall.SIGTERM)

	select {
	case err := <-errCh:
		log.Fatalf("Server error: %v", err)
	case <-sigCh:
		fmt.Println("\nShutting down D&D 5e Combat Tracker...")
	}

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	_ = httpServer.Shutdown(ctx)
	if err := st.Save(eng.ExportState()); err != nil {
		log.Printf("Error flushing %s on exit: %v", dataPath, err)
	}
	fmt.Println("Saved state. Goodbye!")
}

func listenWithFallback(requestedPort int, explicit bool) (net.Listener, int, error) {
	if explicit {
		ln, err := net.Listen("tcp", fmt.Sprintf("0.0.0.0:%d", requestedPort))
		return ln, requestedPort, err
	}
	for p := requestedPort; p <= requestedPort+19; p++ {
		ln, err := net.Listen("tcp", fmt.Sprintf("0.0.0.0:%d", p))
		if err == nil {
			return ln, p, nil
		}
	}
	ln, err := net.Listen("tcp", fmt.Sprintf("0.0.0.0:%d", requestedPort))
	return ln, requestedPort, err
}

func openBrowser(url string) {
	var cmd *exec.Cmd
	switch runtime.GOOS {
	case "windows":
		cmd = exec.Command("rundll32", "url.dll,FileProtocolHandler", url)
	case "darwin":
		cmd = exec.Command("open", url)
	default:
		cmd = exec.Command("xdg-open", url)
	}
	if err := cmd.Start(); err != nil {
		log.Printf("Could not auto-open browser: %v", err)
	}
}

func printBanner(dmURL, playerURL string, allIPs []string, port int, dataPath string) {
	fmt.Println("============================================================")
	fmt.Println("  D&D 5e Local Combat & Party Tracker")
	fmt.Println("============================================================")
	fmt.Printf("  DM Dashboard (This Laptop):  %s\n", dmURL)
	fmt.Printf("  Player Display (Wi-Fi):      %s\n", playerURL)
	if len(allIPs) > 1 {
		fmt.Println("  Other detected LAN URLs:")
		for _, ip := range allIPs[1:] {
			fmt.Printf("    - http://%s:%d\n", ip, port)
		}
	}
	fmt.Printf("  Campaign Save File:          %s\n", dataPath)
	fmt.Println("------------------------------------------------------------")
	fmt.Println("  Wi-Fi Tip: If Windows Firewall prompts, allow access on")
	fmt.Println("  'Private networks' so players can connect over Wi-Fi.")
	fmt.Println("  Keep this window open while playing. Press Ctrl+C to quit.")
	fmt.Println("============================================================")
}
