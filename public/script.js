const guildIdInput = document.getElementById('guildId');
const loadBtn = document.getElementById('loadBtn');
const settingsCard = document.getElementById('settingsCard');
const playlistCard = document.getElementById('playlistCard');
const prefixInput = document.getElementById('prefixInput');
const alwaysOnInput = document.getElementById('alwaysOnInput');
const saveSettingsBtn = document.getElementById('saveSettingsBtn');
const playlistNameInput = document.getElementById('playlistName');
const createPlaylistBtn = document.getElementById('createPlaylistBtn');
const trackPlaylistNameInput = document.getElementById('trackPlaylistName');
const trackQueryInput = document.getElementById('trackQuery');
const addTrackBtn = document.getElementById('addTrackBtn');
const playlistList = document.getElementById('playlistList');

let currentGuildId = null;

function renderPlaylists(playlists) {
  playlistList.innerHTML = '';
  for (const [name, tracks] of Object.entries(playlists)) {
    const item = document.createElement('li');
    item.innerHTML = `<strong>${name}</strong> (${tracks.length} Songs)`;
    const del = document.createElement('button');
    del.className = 'delete-btn';
    del.textContent = 'Löschen';
    del.onclick = async () => {
      await fetch(`/api/guild/${currentGuildId}/playlists/${encodeURIComponent(name)}`, { method: 'DELETE' });
      await loadGuild();
    };
    item.appendChild(del);

    const sub = document.createElement('ul');
    tracks.forEach((track) => {
      const t = document.createElement('li');
      t.textContent = track;
      sub.appendChild(t);
    });
    item.appendChild(sub);
    playlistList.appendChild(item);
  }
}

async function loadGuild() {
  if (!currentGuildId) return;
  const res = await fetch(`/api/guild/${currentGuildId}`);
  const data = await res.json();
  prefixInput.value = data.settings.prefix;
  alwaysOnInput.checked = data.settings.alwaysOn;
  renderPlaylists(data.settings.playlists || {});
  settingsCard.hidden = false;
  playlistCard.hidden = false;
}

loadBtn.onclick = async () => {
  currentGuildId = guildIdInput.value.trim();
  if (!currentGuildId) return;
  await loadGuild();
};

saveSettingsBtn.onclick = async () => {
  await fetch(`/api/guild/${currentGuildId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prefix: prefixInput.value, alwaysOn: alwaysOnInput.checked })
  });
  await loadGuild();
};

createPlaylistBtn.onclick = async () => {
  await fetch(`/api/guild/${currentGuildId}/playlists`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: playlistNameInput.value.trim() })
  });
  playlistNameInput.value = '';
  await loadGuild();
};

addTrackBtn.onclick = async () => {
  await fetch(`/api/guild/${currentGuildId}/playlists/${encodeURIComponent(trackPlaylistNameInput.value.trim())}/tracks`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: trackQueryInput.value.trim() })
  });
  trackQueryInput.value = '';
  await loadGuild();
};
