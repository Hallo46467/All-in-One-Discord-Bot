# All-in-One Discord Musikbot + Dashboard (aktualisiert)

Dieser Bot ist auf moderne Pakete aktualisiert (Discord.js v14, DisTube v5, Express 5) und beinhaltet:
- 🎵 Musikbot (`play`, `skip`, `stop`, `queue`)
- 📚 Playlist-Funktionen (create/add/remove/delete/show/play)
- ♾️ 24/7-Funktion (`247 on|off`) inkl. Rejoin auf den letzten Sprachkanal
- 🔤 Prefix-Änderung pro Server (`prefix <neu>`)
- 🎧 Enter-Funktion / Join-Funktion (`join`)
- 🌐 Dashboard zur Verwaltung von Prefix, 24/7 und Playlists

## Setup

1. Abhängigkeiten installieren:
```bash
npm install
```

2. Konfiguration anlegen (eine der beiden Varianten):

### Variante A: `.env` (empfohlen)
```bash
cp .env.example .env
```

### Variante B: JSON-Datei
```bash
cp config/config.example.json config/config.json
```

3. Werte eintragen:
- `DISCORD_TOKEN` / `token`: Discord Bot Token
- `CLIENT_ID` / `clientId`: Bot Client ID
- `DEFAULT_PREFIX` / `defaultPrefix`: z. B. `!`
- `DASHBOARD_PORT` / `dashboardPort`: z. B. `3000`

4. Starten:
```bash
npm start
```

Dashboard: `http://localhost:3000`

## Wichtige Commands

- `!help`
- `!play <song/url>`
- `!join`
- `!247 on`
- `!prefix ?`
- `!playlist create chill`
- `!playlist add chill https://www.youtube.com/watch?v=...`
- `!playlist play chill`


## Sicherheit
- **Token niemals im Code hardcoden oder committen.** Nutze `.env` (DISCORD_TOKEN).
- Falls ein Token öffentlich geteilt wurde, bitte sofort im Discord Developer Portal **neu generieren**.
