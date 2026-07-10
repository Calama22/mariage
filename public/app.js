// Page invité : sélection de fichiers, envoi, galerie et lightbox.

const $ = (sel) => document.querySelector(sel);

let selected = []; // { file, url, type }
let cfg = { maxFileSize: 200 * 1024 * 1024, maxFilesPerUpload: 20, requireApproval: false };
let mediaList = [];
let lightboxIndex = -1;

// --- Chargement de la config d'événement ---
async function loadConfig() {
  try {
    const res = await fetch('/api/config');
    cfg = await res.json();
    $('#eventName').textContent = cfg.eventName;
    document.title = cfg.eventName + ' — galerie du mariage';
    if (cfg.eventDate) $('#eventDate').textContent = cfg.eventDate;
    $('#eventSubtitle').textContent = cfg.eventSubtitle;
  } catch { /* valeurs par défaut */ }
}

// --- Sélection de fichiers ---
const dropzone = $('#dropzone');
const fileInput = $('#fileInput');

dropzone.addEventListener('click', () => fileInput.click());
fileInput.addEventListener('change', () => addFiles(fileInput.files));

['dragenter', 'dragover'].forEach((ev) =>
  dropzone.addEventListener(ev, (e) => { e.preventDefault(); dropzone.classList.add('drag'); })
);
['dragleave', 'drop'].forEach((ev) =>
  dropzone.addEventListener(ev, (e) => { e.preventDefault(); dropzone.classList.remove('drag'); })
);
dropzone.addEventListener('drop', (e) => addFiles(e.dataTransfer.files));

function addFiles(fileArr) {
  const files = Array.from(fileArr);
  for (const file of files) {
    if (selected.length >= cfg.maxFilesPerUpload) {
      showNotice(`Maximum ${cfg.maxFilesPerUpload} fichiers par envoi.`, 'err');
      break;
    }
    if (!/^(image|video)\//.test(file.type)) continue;
    if (file.size > cfg.maxFileSize) {
      showNotice(`"${file.name}" dépasse ${Math.round(cfg.maxFileSize / 1024 / 1024)} Mo.`, 'err');
      continue;
    }
    selected.push({
      file,
      url: URL.createObjectURL(file),
      type: /^video\//.test(file.type) ? 'video' : 'image',
    });
  }
  fileInput.value = '';
  renderPreviews();
}

function renderPreviews() {
  const box = $('#previews');
  box.innerHTML = '';
  selected.forEach((item, i) => {
    const el = document.createElement('div');
    el.className = 'preview';
    const media = item.type === 'video'
      ? `<video src="${item.url}" muted></video><span class="badge">▶ vidéo</span>`
      : `<img src="${item.url}" alt="" />`;
    el.innerHTML = `${media}<button class="remove" data-i="${i}" aria-label="Retirer">✕</button>`;
    box.appendChild(el);
  });
  box.querySelectorAll('.remove').forEach((btn) =>
    btn.addEventListener('click', () => {
      const i = Number(btn.dataset.i);
      URL.revokeObjectURL(selected[i].url);
      selected.splice(i, 1);
      renderPreviews();
    })
  );
  $('#sendBtn').disabled = selected.length === 0;
}

// --- Envoi ---
$('#sendBtn').addEventListener('click', sendFiles);

function sendFiles() {
  if (selected.length === 0) return;
  const form = new FormData();
  selected.forEach((item) => form.append('files', item.file));

  const btn = $('#sendBtn');
  btn.disabled = true;
  btn.textContent = 'Envoi en cours…';
  const progress = $('#progress');
  const bar = $('#progressBar');
  progress.style.display = 'block';
  hideNotice();

  const xhr = new XMLHttpRequest();
  xhr.open('POST', '/api/upload');
  xhr.upload.onprogress = (e) => {
    if (e.lengthComputable) bar.style.width = Math.round((e.loaded / e.total) * 100) + '%';
  };
  xhr.onload = () => {
    progress.style.display = 'none';
    bar.style.width = '0';
    btn.textContent = 'Envoyer mes souvenirs';
    let data = {};
    try { data = JSON.parse(xhr.responseText); } catch {}
    if (xhr.status >= 200 && xhr.status < 300) {
      selected.forEach((s) => URL.revokeObjectURL(s.url));
      selected = [];
      renderPreviews();
      showNotice(
        data.pending
          ? 'Merci ! Vos médias seront visibles après validation. 💛'
          : 'Merci pour vos souvenirs ! Ils apparaissent dans la galerie. 💛',
        'ok'
      );
      loadGallery();
    } else {
      btn.disabled = false;
      showNotice(data.error || "Une erreur est survenue lors de l'envoi.", 'err');
    }
  };
  xhr.onerror = () => {
    progress.style.display = 'none';
    btn.disabled = false;
    btn.textContent = 'Envoyer mes souvenirs';
    showNotice('Connexion interrompue. Réessayez.', 'err');
  };
  xhr.send(form);
}

function showNotice(msg, kind) {
  const n = $('#notice');
  n.textContent = msg;
  n.className = 'notice ' + (kind === 'ok' ? 'ok' : 'err');
  if (kind === 'ok') setTimeout(hideNotice, 6000);
}
function hideNotice() { $('#notice').className = 'notice'; }

// --- Galerie ---
async function loadGallery() {
  const state = $('#galleryState');
  if (mediaList.length === 0) state.innerHTML = '<div class="spinner"></div>';
  try {
    const res = await fetch('/api/media');
    mediaList = await res.json();
  } catch {
    state.innerHTML = '<p class="center">Impossible de charger la galerie.</p>';
    return;
  }
  state.innerHTML = '';
  const gallery = $('#gallery');
  gallery.innerHTML = '';

  if (mediaList.length === 0) {
    state.innerHTML = `<div class="empty"><div class="icon">🕊️</div>
      <p>Aucun souvenir pour l'instant.<br>Soyez le premier à partager une photo !</p></div>`;
    $('#count').textContent = '';
    return;
  }

  $('#count').textContent =
    `${mediaList.length} souvenir${mediaList.length > 1 ? 's' : ''} partagé${mediaList.length > 1 ? 's' : ''}`;

  mediaList.forEach((m, i) => {
    const tile = document.createElement('div');
    tile.className = 'tile';
    const media = m.type === 'video'
      ? `<video src="${m.url}#t=0.1" preload="metadata" muted playsinline></video><span class="play">▶</span>`
      : `<img src="${m.url}" loading="lazy" alt="Souvenir de ${escapeHtml(m.author) || 'un invité'}" />`;
    const meta = (m.author || m.message)
      ? `<div class="meta">
           ${m.author ? `<span class="author">${escapeHtml(m.author)}</span>` : ''}
           ${m.message ? `<div class="msg">${escapeHtml(m.message)}</div>` : ''}
         </div>`
      : '';
    tile.innerHTML = media + meta;
    tile.addEventListener('click', () => openLightbox(i));
    gallery.appendChild(tile);
  });
}

// --- Lightbox ---
function openLightbox(i) {
  lightboxIndex = i;
  const m = mediaList[i];
  const content = m.type === 'video'
    ? `<video src="${m.url}" controls autoplay playsinline></video>`
    : `<img src="${m.url}" alt="" />`;
  const meta = (m.author || m.message)
    ? `<div class="lb-meta">
         ${m.author ? `<span class="author">${escapeHtml(m.author)}</span>` : ''}
         ${m.message ? ` — ${escapeHtml(m.message)}` : ''}
       </div>`
    : '';
  $('#lbContent').innerHTML = content + meta;
  $('#lightbox').classList.add('open');
}
function closeLightbox() {
  $('#lightbox').classList.remove('open');
  $('#lbContent').innerHTML = '';
  lightboxIndex = -1;
}
function step(dir) {
  if (lightboxIndex < 0) return;
  const n = mediaList.length;
  openLightbox((lightboxIndex + dir + n) % n);
}
$('#lbClose').addEventListener('click', closeLightbox);
$('#lbPrev').addEventListener('click', () => step(-1));
$('#lbNext').addEventListener('click', () => step(1));
$('#lightbox').addEventListener('click', (e) => { if (e.target.id === 'lightbox') closeLightbox(); });

// Navigation par glissement (swipe) sur mobile.
let touchStartX = 0, touchStartY = 0;
const lb = $('#lightbox');
lb.addEventListener('touchstart', (e) => {
  touchStartX = e.changedTouches[0].clientX;
  touchStartY = e.changedTouches[0].clientY;
}, { passive: true });
lb.addEventListener('touchend', (e) => {
  const dx = e.changedTouches[0].clientX - touchStartX;
  const dy = e.changedTouches[0].clientY - touchStartY;
  // Swipe horizontal net = photo précédente/suivante
  if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) {
    step(dx < 0 ? 1 : -1);
  } else if (dy > 80 && Math.abs(dy) > Math.abs(dx)) {
    // Glissement vers le bas = fermer
    closeLightbox();
  }
}, { passive: true });

document.addEventListener('keydown', (e) => {
  if (!$('#lightbox').classList.contains('open')) return;
  if (e.key === 'Escape') closeLightbox();
  if (e.key === 'ArrowLeft') step(-1);
  if (e.key === 'ArrowRight') step(1);
});

function escapeHtml(str) {
  return String(str || '').replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])
  );
}

// --- Init ---
loadConfig();
loadGallery();
// Rafraîchit la galerie régulièrement pour voir les envois des autres.
setInterval(loadGallery, 20000);
