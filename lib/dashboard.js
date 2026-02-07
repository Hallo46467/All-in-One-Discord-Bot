const express = require('express');
const path = require('path');

function startDashboard({ port, defaultPrefix, storage }) {
  const app = express();

  app.use(express.json());
  app.use(express.static(path.join(__dirname, '..', 'public')));

  app.get('/api/guild/:guildId', (req, res) => {
    const guildId = req.params.guildId;
    const settings = storage.getGuildSettings(guildId, defaultPrefix);
    return res.json({ guildId, settings });
  });

  app.patch('/api/guild/:guildId', (req, res) => {
    const guildId = req.params.guildId;
    const { prefix, alwaysOn } = req.body;
    const patch = {};

    if (typeof prefix === 'string' && prefix.length > 0 && prefix.length <= 3) {
      patch.prefix = prefix;
    }

    if (typeof alwaysOn === 'boolean') {
      patch.alwaysOn = alwaysOn;
    }

    const settings = storage.updateGuildSettings(guildId, patch, defaultPrefix);
    return res.json({ guildId, settings });
  });

  app.post('/api/guild/:guildId/playlists', (req, res) => {
    const guildId = req.params.guildId;
    const { name } = req.body;

    if (!name || typeof name !== 'string') {
      return res.status(400).json({ error: 'Playlist-Name fehlt.' });
    }

    const db = storage.readDb();
    const guild = storage.ensureGuild(db, guildId, defaultPrefix);

    if (!guild.playlists[name]) {
      guild.playlists[name] = [];
      storage.writeDb(db);
    }

    return res.status(201).json({ playlists: guild.playlists });
  });

  app.post('/api/guild/:guildId/playlists/:name/tracks', (req, res) => {
    const guildId = req.params.guildId;
    const name = req.params.name;
    const { query } = req.body;

    if (!query || typeof query !== 'string') {
      return res.status(400).json({ error: 'Song/URL fehlt.' });
    }

    const db = storage.readDb();
    const guild = storage.ensureGuild(db, guildId, defaultPrefix);
    if (!guild.playlists[name]) guild.playlists[name] = [];

    guild.playlists[name].push(query);
    storage.writeDb(db);
    return res.json({ playlists: guild.playlists });
  });

  app.delete('/api/guild/:guildId/playlists/:name', (req, res) => {
    const guildId = req.params.guildId;
    const name = req.params.name;
    const db = storage.readDb();
    const guild = storage.ensureGuild(db, guildId, defaultPrefix);

    delete guild.playlists[name];
    storage.writeDb(db);

    return res.json({ playlists: guild.playlists });
  });

  app.listen(port, () => {
    console.log(`[Dashboard] läuft auf http://localhost:${port}`);
  });
}

module.exports = { startDashboard };
