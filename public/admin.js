// Espace administrateur : connexion, modération, QR code.

const $ = (sel) => document.querySelector(sel);
const TOKEN_KEY = 'mariage_admin_token';

let token = localStorage.getItem(TOKEN_KEY) || null;

// --- Requête authentifiée ---
async function api(path, opts = {}) {
  const res = await fetch(path, {
    ...opts,
    headers: { ...(opts.headers || {}), Authorization: 'Bearer ' + token },
  });
  if (res.status === 401) {
    logout();
    throw new Error('Session expirée');
  }
  return res;
}

// --- Connexion ---
$('#loginBtn').addEventListener('click', login);
$('#password').addEventListener('keydown', (e) => { if (e.key === 'Enter') login(); });

async function login() {
  const password = $('#password').value;
  const notice = $('#loginNotice');
  notice.className = 'notice';
  try {
    const res = await fetch('/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password }),
    });
    const data = await res.json();
    if (!res.ok) {
      notice.textContent = data.error || 'Mot de passe incorrect.';
      notice.className = 'notice err';
      return;
    }
    token = data.token;
    localStorage.setItem(TOKEN_KEY, token);
    showDashboard();
  } catch {
    notice.textContent = 'Erreur de connexion.';
    notice.className = 'notice err';
  }
}

function logout() {
  if (token) api('/api/admin/logout', { method: 'POST' }).catch(() => {});
  token = null;
  localStorage.removeItem(TOKEN_KEY);
  $('#dashSection').classList.add('hidden');
  $('#loginSection').classList.remove('hidden');
}
$('#logoutBtn').addEventListener('click', logout);

// --- Tableau de bord ---
function showDashboard() {
  $('#loginSection').classList.add('hidden');
  $('#dashSection').classList.remove('hidden');
  $('#password').value = '';
  loadMedia();
}

$('#refreshBtn').addEventListener('click', loadMedia);

async function loadMedia() {
  const state = $('#adminState');
  state.innerHTML = '<div class="spinner"></div>';
  let list = [];
  try {
    const res = await api('/api/admin/media');
    list = await res.json();
  } catch {
    state.innerHTML = '<p class="center">Impossible de charger les médias.</p>';
    return;
  }
  state.innerHTML = '';

  const photos = list.filter((m) => m.type === 'image').length;
  const videos = list.filter((m) => m.type === 'video').length;
  const pending = list.filter((m) => !m.approved).length;
  $('#statTotal').textContent = list.length;
  $('#statPhotos').textContent = photos;
  $('#statVideos').textContent = videos;
  $('#statPending').textContent = pending;
  $('#statPendingWrap').classList.toggle('hidden', pending === 0);

  const grid = $('#adminGrid');
  grid.innerHTML = '';
  if (list.length === 0) {
    state.innerHTML = `<div class="empty"><div class="icon">🕊️</div><p>Aucun média pour l'instant.</p></div>`;
    return;
  }

  list.forEach((m) => {
    const tile = document.createElement('div');
    tile.className = 'admin-tile' + (m.approved ? '' : ' pending');
    const media = m.type === 'video'
      ? `<video src="${m.url}#t=0.1" preload="metadata" muted controls></video>`
      : `<img src="${m.url}" loading="lazy" alt="" />`;
    const tag = m.approved ? '' : '<span class="tag">En attente</span>';
    const cap = (m.author || m.message)
      ? `<div class="cap">${m.author ? '<b>' + escapeHtml(m.author) + '</b> ' : ''}${escapeHtml(m.message || '')}</div>`
      : '';
    const approveBtn = m.approved ? '' : `<button class="btn" data-approve="${m.id}">✓ Approuver</button>`;
    tile.innerHTML = `${tag}${media}${cap}
      <div class="actions">
        ${approveBtn}
        <button class="btn danger" data-delete="${m.id}">Supprimer</button>
      </div>`;
    grid.appendChild(tile);
  });

  grid.querySelectorAll('[data-approve]').forEach((b) =>
    b.addEventListener('click', () => approve(b.dataset.approve))
  );
  grid.querySelectorAll('[data-delete]').forEach((b) =>
    b.addEventListener('click', () => remove(b.dataset.delete))
  );
}

async function approve(id) {
  await api(`/api/admin/media/${id}/approve`, { method: 'POST' });
  loadMedia();
}

async function remove(id) {
  if (!confirm('Supprimer définitivement ce média ?')) return;
  await api(`/api/admin/media/${id}`, { method: 'DELETE' });
  loadMedia();
}

// --- QR code ---
$('#qrBtn').addEventListener('click', openQr);
$('#qrClose').addEventListener('click', () => $('#qrModal').classList.remove('open'));
$('#qrModal').addEventListener('click', (e) => { if (e.target.id === 'qrModal') e.currentTarget.classList.remove('open'); });

async function openQr() {
  try {
    const res = await api('/api/admin/qrcode');
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    $('#qrImg').src = url;
    $('#qrDownload').href = url;
    $('#qrUrl').textContent = window.location.origin + '/';
    $('#qrModal').classList.add('open');
  } catch {
    alert('Impossible de générer le QR code.');
  }
}

function escapeHtml(str) {
  return String(str || '').replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])
  );
}

// --- Init : reprend la session si un jeton est déjà présent ---
if (token) {
  api('/api/admin/media')
    .then((res) => { if (res.ok) showDashboard(); else logout(); })
    .catch(() => logout());
}
