// Page invité (version en ligne) : envoi vers Cloudinary, galerie, lightbox.

const $ = (sel) => document.querySelector(sel);
const cfg = window.MARIAGE_CONFIG;

let selected = [];      // { file, url, type }
let mediaList = [];
let lightboxIndex = -1;

// --- Textes de l'événement ---
$('#eventName').textContent = cfg.eventName;
document.title = cfg.eventName + ' — galerie du mariage';
if (cfg.eventDate) $('#eventDate').textContent = cfg.eventDate;
$('#eventSubtitle').textContent = cfg.eventSubtitle;

// Chien des mariés : photo détourée si fournie, sinon emoji.
(function setupDog() {
  const inner = document.querySelector('#dog .dog-inner');
  if (!inner) return;
  if (cfg.dogImage) {
    inner.innerHTML = `<img src="${cfg.dogImage}" alt="" />`;
    inner.style.transform = 'none'; // la photo est déjà orientée correctement
  } else if (cfg.dogEmoji) {
    inner.textContent = cfg.dogEmoji;
  }
})();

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
  for (const file of Array.from(fileArr)) {
    if (!/^(image|video)\//.test(file.type)) continue;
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

// --- Envoi vers Cloudinary ---
$('#sendBtn').addEventListener('click', sendFiles);

async function sendFiles() {
  if (selected.length === 0) return;
  const btn = $('#sendBtn');
  btn.disabled = true;
  btn.textContent = 'Envoi en cours…';
  const progress = $('#progress');
  const bar = $('#progressBar');
  progress.style.display = 'block';
  hideNotice();

  const total = selected.length;
  let done = 0;
  let failed = 0;

  for (const item of selected) {
    try {
      await Cloudinary.upload(item.file, (p) => {
        const overall = (done + p) / total;
        bar.style.width = Math.round(overall * 100) + '%';
      });
    } catch (e) {
      failed++;
    }
    done++;
    bar.style.width = Math.round((done / total) * 100) + '%';
  }

  progress.style.display = 'none';
  bar.style.width = '0';
  btn.textContent = 'Envoyer mes souvenirs';

  selected.forEach((s) => URL.revokeObjectURL(s.url));
  selected = [];
  renderPreviews();

  if (failed === 0) {
    showNotice('Merci pour vos souvenirs ! Ils apparaissent dans la galerie. 💛', 'ok');
  } else if (failed < total) {
    showNotice(`${total - failed} envoyé(s), ${failed} en échec. Réessayez pour les autres.`, 'err');
  } else {
    btn.disabled = false;
    showNotice("L'envoi a échoué. Vérifiez votre connexion et réessayez.", 'err');
  }
  // Laisse à Cloudinary le temps d'indexer, puis rafraîchit.
  setTimeout(loadGallery, 2500);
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
  mediaList = await Cloudinary.list();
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
    tile.innerHTML = m.type === 'video'
      ? `<img src="${Cloudinary.thumb(m)}" loading="lazy" alt="Vidéo" /><span class="play">▶</span>`
      : `<img src="${Cloudinary.thumb(m)}" loading="lazy" alt="Souvenir" />`;
    tile.addEventListener('click', () => openLightbox(i));
    gallery.appendChild(tile);
  });
}

// --- Lightbox ---
function openLightbox(i) {
  lightboxIndex = i;
  const m = mediaList[i];
  $('#lbContent').innerHTML = m.type === 'video'
    ? `<video src="${Cloudinary.url(m)}" controls autoplay playsinline></video>`
    : `<img src="${Cloudinary.url(m)}" alt="" />`;
  $('#lightbox').classList.add('open');
}
function closeLightbox() {
  $('#lightbox').classList.remove('open');
  $('#lbContent').innerHTML = '';
  lightboxIndex = -1;
}
function step(dir) {
  if (lightboxIndex < 0 || mediaList.length === 0) return;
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
  if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) step(dx < 0 ? 1 : -1);
  else if (dy > 80 && Math.abs(dy) > Math.abs(dx)) closeLightbox();
}, { passive: true });

document.addEventListener('keydown', (e) => {
  if (!$('#lightbox').classList.contains('open')) return;
  if (e.key === 'Escape') closeLightbox();
  if (e.key === 'ArrowLeft') step(-1);
  if (e.key === 'ArrowRight') step(1);
});

// --- Init ---
loadGallery();
setInterval(loadGallery, 20000); // voit les envois des autres invités
