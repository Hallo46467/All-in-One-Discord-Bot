require('dotenv').config();

const fs = require('fs');
const path = require('path');
const { Client, GatewayIntentBits, EmbedBuilder } = require('discord.js');
const { DisTube } = require('distube');
const { YtDlpPlugin } = require('@distube/yt-dlp');
const { startDashboard } = require('./lib/dashboard');
const storage = require('./lib/storage');

const configPath = path.join(__dirname, 'config', 'config.json');
const fileConfig = fs.existsSync(configPath) ? require(configPath) : {};

const config = {
  token: process.env.DISCORD_TOKEN || fileConfig.token,
  clientId: process.env.CLIENT_ID || fileConfig.clientId,
  defaultPrefix: process.env.DEFAULT_PREFIX || fileConfig.defaultPrefix || '!',
  dashboardPort: Number(process.env.DASHBOARD_PORT || fileConfig.dashboardPort || 3000)
};

if (!config.token) {
  console.error('Fehlender Bot-Token. Setze DISCORD_TOKEN oder config/config.json.');
  process.exit(1);
}

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.GuildVoiceStates,
    GatewayIntentBits.MessageContent
  ]
});

const distube = new DisTube(client, {
  leaveOnStop: false,
  leaveOnEmpty: false,
  leaveOnFinish: false,
  plugins: [new YtDlpPlugin()]
});

function getPrefix(guildId) {
  return storage.getGuildSettings(guildId, config.defaultPrefix).prefix;
}

function rememberVoiceChannel(guildId, channelId) {
  storage.updateGuildSettings(guildId, { lastVoiceChannelId: channelId }, config.defaultPrefix);
}

function getHelp(prefix) {
  return [
    `${prefix}play <Song/URL>`,
    `${prefix}skip`,
    `${prefix}stop`,
    `${prefix}queue`,
    `${prefix}join | ${prefix}enter`,
    `${prefix}247 <on|off>`,
    `${prefix}prefix <neu>`,
    `${prefix}playlist create <name>`,
    `${prefix}playlist add <name> <song/url>`,
    `${prefix}playlist show <name>`,
    `${prefix}playlist list`,
    `${prefix}playlist remove <name> <index>`,
    `${prefix}playlist delete <name>`,
    `${prefix}playlist play <name>`
  ].join('\n');
}

function getQueue(message) {
  return distube.getQueue(message) || distube.getQueue(message.guildId);
}

async function tryRejoinGuild(guildId, channelId) {
  const guild = client.guilds.cache.get(guildId);
  const channel = guild?.channels?.cache?.get(channelId);
  if (!channel?.isVoiceBased()) return;

  try {
    await distube.voices.join(channel);
  } catch (err) {
    console.error(`24/7 Rejoin fehlgeschlagen (${guildId}):`, err.message);
  }
}

client.once('ready', async () => {
  console.log(`✅ Eingeloggt als ${client.user.tag}`);

  startDashboard({
    port: config.dashboardPort,
    defaultPrefix: config.defaultPrefix,
    storage
  });

  const allGuilds = storage.getAllGuildSettings(config.defaultPrefix);
  for (const [guildId, settings] of Object.entries(allGuilds)) {
    if (!settings.alwaysOn || !settings.lastVoiceChannelId) continue;
    await tryRejoinGuild(guildId, settings.lastVoiceChannelId);
  }
});

client.on('voiceStateUpdate', async (oldState, newState) => {
  if (oldState.member?.id !== client.user?.id) return;
  const guildId = oldState.guild.id;
  const settings = storage.getGuildSettings(guildId, config.defaultPrefix);
  if (!settings.alwaysOn || !settings.lastVoiceChannelId) return;

  const disconnected = oldState.channelId && !newState.channelId;
  if (disconnected) {
    await tryRejoinGuild(guildId, settings.lastVoiceChannelId);
  }
});

client.on('messageCreate', async (message) => {
  if (!message.guild || message.author.bot) return;

  const prefix = getPrefix(message.guild.id);
  if (!message.content.startsWith(prefix)) return;

  const [command, ...args] = message.content.slice(prefix.length).trim().split(/\s+/);
  const cmd = (command || '').toLowerCase();

  try {
    if (cmd === 'help') return message.reply(`**Verfügbare Commands**\n\n${getHelp(prefix)}`);

    if (cmd === 'join' || cmd === 'enter') {
      const channel = message.member.voice.channel;
      if (!channel) return message.reply('Bitte zuerst einem Voice-Channel beitreten.');
      await distube.voices.join(channel);
      rememberVoiceChannel(message.guild.id, channel.id);
      return message.reply('🎧 Ich bin beigetreten (Enter-Funktion aktiv).');
    }

    if (cmd === '247') {
      const value = (args[0] || '').toLowerCase();
      if (!['on', 'off'].includes(value)) return message.reply(`Nutzung: ${prefix}247 <on|off>`);

      const enabled = value === 'on';
      if (enabled && !message.member.voice.channel) {
        return message.reply('Für 24/7 AN musst du in einem Voice-Channel sein.');
      }

      const patch = { alwaysOn: enabled };
      if (enabled) {
        await distube.voices.join(message.member.voice.channel);
        patch.lastVoiceChannelId = message.member.voice.channel.id;
      }

      storage.updateGuildSettings(message.guild.id, patch, config.defaultPrefix);
      return message.reply(`24/7 Modus ist jetzt **${enabled ? 'AN' : 'AUS'}**.`);
    }

    if (cmd === 'prefix') {
      const newPrefix = args[0];
      if (!newPrefix || newPrefix.length > 3) return message.reply('Bitte gib einen Prefix mit 1-3 Zeichen an.');
      storage.updateGuildSettings(message.guild.id, { prefix: newPrefix }, config.defaultPrefix);
      return message.reply(`Prefix wurde auf \`${newPrefix}\` gesetzt.`);
    }

    if (cmd === 'play') {
      const query = args.join(' ');
      const voice = message.member.voice.channel;
      if (!query) return message.reply(`Nutzung: ${prefix}play <song/url>`);
      if (!voice) return message.reply('Bitte zuerst einem Voice-Channel beitreten.');
      rememberVoiceChannel(message.guild.id, voice.id);
      await distube.play(voice, query, { textChannel: message.channel, member: message.member });
      return;
    }

    if (cmd === 'skip') {
      const queue = getQueue(message);
      if (!queue) return message.reply('Es gibt keine aktive Queue.');
      await distube.skip(message);
      return message.reply('⏭️ Übersprungen.');
    }

    if (cmd === 'stop') {
      const queue = getQueue(message);
      if (!queue) return message.reply('Es gibt keine aktive Queue.');
      await distube.stop(message);
      return message.reply('⏹️ Gestoppt.');
    }

    if (cmd === 'queue') {
      const queue = getQueue(message);
      if (!queue || !queue.songs.length) return message.reply('Queue ist leer.');
      const lines = queue.songs.slice(0, 10).map((song, i) => `${i + 1}. ${song.name}`);
      return message.reply(`**Queue:**\n${lines.join('\n')}`);
    }

    if (cmd === 'playlist') {
      const action = (args.shift() || '').toLowerCase();
      const name = args.shift();
      const db = storage.readDb();
      const guild = storage.ensureGuild(db, message.guild.id, config.defaultPrefix);

      if (!action) return message.reply(`Nutzung: ${prefix}playlist <create|add|show|list|remove|delete|play> ...`);
      if (action === 'list') {
        const names = Object.keys(guild.playlists);
        return message.reply(names.length ? `Playlists: ${names.join(', ')}` : 'Keine Playlists vorhanden.');
      }
      if (!name) return message.reply('Bitte gib einen Playlist-Namen an.');

      if (action === 'create') {
        if (!guild.playlists[name]) guild.playlists[name] = [];
        storage.writeDb(db);
        return message.reply(`Playlist **${name}** erstellt.`);
      }

      if (action === 'delete') {
        delete guild.playlists[name];
        storage.writeDb(db);
        return message.reply(`Playlist **${name}** gelöscht.`);
      }

      if (action === 'add') {
        const query = args.join(' ');
        if (!query) return message.reply(`Nutzung: ${prefix}playlist add <name> <song/url>`);
        if (!guild.playlists[name]) guild.playlists[name] = [];
        guild.playlists[name].push(query);
        storage.writeDb(db);
        return message.reply(`Zu **${name}** hinzugefügt: ${query}`);
      }

      if (action === 'show') {
        const items = guild.playlists[name] || [];
        if (!items.length) return message.reply('Playlist leer oder nicht vorhanden.');
        return message.reply(`**${name}**\n${items.map((x, i) => `${i + 1}. ${x}`).join('\n')}`);
      }

      if (action === 'remove') {
        const index = Number(args[0]);
        if (!Number.isInteger(index) || index < 1) return message.reply(`Nutzung: ${prefix}playlist remove <name> <index>`);
        if (!guild.playlists[name] || !guild.playlists[name][index - 1]) return message.reply('Index ungültig.');
        const [removed] = guild.playlists[name].splice(index - 1, 1);
        storage.writeDb(db);
        return message.reply(`Entfernt: ${removed}`);
      }

      if (action === 'play') {
        const items = guild.playlists[name] || [];
        const voice = message.member.voice.channel;
        if (!items.length) return message.reply('Playlist leer oder nicht vorhanden.');
        if (!voice) return message.reply('Bitte zuerst einem Voice-Channel beitreten.');

        rememberVoiceChannel(message.guild.id, voice.id);
        for (const song of items) {
          await distube.play(voice, song, { textChannel: message.channel, member: message.member });
        }
        return message.reply(`Playlist **${name}** wird abgespielt.`);
      }

      return message.reply('Unbekannte Playlist-Aktion.');
    }
  } catch (error) {
    console.error(error);
    return message.reply(`Fehler: ${error.message}`);
  }
});

distube
  .on('playSong', (queue, song) => {
    const embed = new EmbedBuilder().setTitle('🎶 Jetzt spielt').setDescription(song.name).setColor(0x2b2d31);
    queue.textChannel.send({ embeds: [embed] });
  })
  .on('addSong', (queue, song) => {
    queue.textChannel.send(`➕ **${song.name}** zur Queue hinzugefügt.`);
  })
  .on('error', (channel, error) => {
    console.error(error);
    if (channel) channel.send(`Fehler: ${error.message}`);
  })
  .on('finish', (queue) => {
    const guildId = queue?.textChannel?.guild?.id;
    if (!guildId) return;
    const settings = storage.getGuildSettings(guildId, config.defaultPrefix);
    if (!settings.alwaysOn) queue.voice.leave();
  });

process.on('unhandledRejection', (error) => {
  console.error('Unhandled Rejection:', error);
});

client.login(config.token);
