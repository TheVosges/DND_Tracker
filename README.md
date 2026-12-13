# D&D 5e Local Combat & Party Tracker

A portable, zero-install **D&D 5e combat tracker** designed for the tabletop. Run a single `.exe` on the DM's laptop — it hosts both the **DM Control Panel** and a real-time **Player Display** over your local Wi-Fi with no internet connection required.

---

## Quick Start (For Friends / DMs)

1. Copy **`dnd-tracker.exe`** into a folder on your laptop (e.g., `C:\Users\YourName\Desktop\DND\`).
2. Double-click **`dnd-tracker.exe`**.
   - Your default browser will open automatically to the **DM Dashboard** (`http://localhost:8080/dm`).
   - Keep the terminal window open while you play (closing it stops the server).
3. Click **Wi-Fi / QR** in the top-right of the DM Dashboard.
4. Players (or a TV/tablet at the table) scan the **QR code** or type the displayed URL (e.g., `http://192.168.1.42:8080`) into any browser on the same Wi-Fi.

All party presets, encounter presets, and active combat state are automatically saved to `data.json` right next to `dnd-tracker.exe`.

---

## Features

- **Real-Time Wi-Fi Sync:** WebSocket updates push HP, damage, initiative, conditions, and turns instantly to every connected screen (auto-reconnects if Wi-Fi blips).
- **Player Privacy Built In:**
  - **Players (PCs)** display exact `Current / Max HP`, `+Temp HP`, health bar, AC, conditions, concentration, and Death Saves.
  - **Enemies** only display **cumulative damage dealt** (`e.g., 24 DMG`) and `Defeated` status on player screens — enemy Max HP, current HP, AC, DM notes, and **Hidden** enemies stay strictly on the DM's laptop.
- **Fast D&D 5e Combat Math:**
  - Temporary HP absorbs damage first and follows 5e non-stacking rules (keeps the higher value).
  - Damage at `0 HP` increments Death Save failures; healing from `0 HP` resets Death Saves and clears `Unconscious`.
  - Taking damage while **Concentrating** automatically alerts the DM with the exact Constitution save DC (`max(10, floor(damage / 2))`).
  - All 15 standard 5e conditions with rules tooltips and optional round-countdown timers that tick down at the start of that creature's turn.
  - **Undo** button (last 30 actions) and collapsible Combat Log.
- **Party & Encounter Presets + JSON Backup:** Save your party once, trigger **Long Rest**, save reusable enemy encounters, or export/import `data.json`.
- **Party Roster Tab:** Preloaded with the 5-hero party (*Vaeron, Yelin, Janusz, Kayn, Aradin*) including AC, HP, speed, ability scores, saving throws, and traits — enter rolled initiatives and click **Send Party to Combat**, or sync HP back after a fight.
- **Bestiary & Scenarios Tab:** Create reusable enemy templates and multi-enemy combat scenarios (including prebuilt *Roadside Ambush* and *Bandit Hideout*) and launch them with the party in one click.

---

## Keyboard Shortcuts (DM Dashboard)

When not typing inside an input field:
- **`→` (Right Arrow):** Next Turn
- **`←` (Left Arrow):** Previous Turn
- **`Ctrl + Z`:** Undo last action
- **`Enter`** (inside a combatant's `Amt` box): Apply Damage immediately

---

## Wi-Fi & Windows Firewall Troubleshooting

- **Windows Defender Firewall Prompt:** The first time you run `dnd-tracker.exe`, Windows may ask whether to allow network access. Check **Private networks** and click **Allow** so other devices on your Wi-Fi can connect.
- **Same Wi-Fi Network:** Make sure your laptop and players' phones/tablets are on the same Wi-Fi (not a Guest network, which often blocks device-to-device connections via AP isolation).
- **Multiple Network Adapters:** If you have VPNs, Docker, or WSL installed and the primary QR URL doesn't work, check the **Other adapters** list inside the **Wi-Fi / QR** modal.
- **Remote DM Access (Optional):** By default, `/dm` only allows `localhost` (`127.0.0.1`) so players cannot peek. You can optionally enable Remote DM Access with a PIN inside the **Wi-Fi / QR** modal.

---

## CLI Flags (Optional)

```text
dnd-tracker.exe [--port 8080] [--no-browser] [--data-dir path\to\folder]
```

- `--port`: Port to listen on (if default `8080` is busy, automatically tries `8080–8099`).
- `--no-browser`: Starts the server without auto-opening a browser tab.
- `--data-dir`: Custom directory for `data.json`.

---

## Building from Source

From the repository root in PowerShell:

```powershell
.\scripts\build.ps1
```

This builds the React + Vite + Tailwind frontend into `server/static/dist`, runs Go unit tests, and outputs the single portable binary at `dist/dnd-tracker.exe`.
