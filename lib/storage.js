const fs = require('fs');
const path = require('path');

const DB_PATH = path.join(__dirname, '..', 'data', 'store.json');

function readDb() {
  if (!fs.existsSync(DB_PATH)) {
    fs.writeFileSync(DB_PATH, JSON.stringify({ guilds: {} }, null, 2));
  }

  const raw = fs.readFileSync(DB_PATH, 'utf8');
  return JSON.parse(raw || '{"guilds":{}}');
}

function writeDb(db) {
  fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2));
}

function ensureGuild(db, guildId, defaultPrefix = '!') {
  if (!db.guilds[guildId]) {
    db.guilds[guildId] = {
      prefix: defaultPrefix,
      alwaysOn: false,
      lastVoiceChannelId: null,
      playlists: {}
    };
  }

  if (!db.guilds[guildId].playlists) db.guilds[guildId].playlists = {};
  if (typeof db.guilds[guildId].alwaysOn !== 'boolean') db.guilds[guildId].alwaysOn = false;
  if (!db.guilds[guildId].prefix) db.guilds[guildId].prefix = defaultPrefix;
  if (!Object.prototype.hasOwnProperty.call(db.guilds[guildId], 'lastVoiceChannelId')) db.guilds[guildId].lastVoiceChannelId = null;

  return db.guilds[guildId];
}

function getGuildSettings(guildId, defaultPrefix = '!') {
  const db = readDb();
  const guild = ensureGuild(db, guildId, defaultPrefix);
  writeDb(db);
  return guild;
}

function updateGuildSettings(guildId, patch, defaultPrefix = '!') {
  const db = readDb();
  const guild = ensureGuild(db, guildId, defaultPrefix);
  Object.assign(guild, patch);
  writeDb(db);
  return guild;
}

function getAllGuildSettings(defaultPrefix = '!') {
  const db = readDb();
  for (const guildId of Object.keys(db.guilds)) {
    ensureGuild(db, guildId, defaultPrefix);
  }
  writeDb(db);
  return db.guilds;
}

module.exports = {
  readDb,
  writeDb,
  ensureGuild,
  getGuildSettings,
  updateGuildSettings,
  getAllGuildSettings
};
