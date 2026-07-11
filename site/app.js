// Page invité (version en ligne) : envoi vers Cloudinary + galerie en swipe.

const $ = (sel) => document.querySelector(sel);
const cfg = window.MARIAGE_CONFIG;

let selected = [];      // { file, url, type }
let mediaList = [];

// --- Textes de l'événement ---
$('#eventName').textContent = cfg.eventName;
document.title = cfg.eventName + ' — galerie du mariage';
if (cfg.eventDate) $('#eventDate').textContent = cfg.eventDate;
$('#eventSubtitle').textContent = cfg.eventSubtitle;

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

// --- Galerie en swipe ---
async function loadGallery() {
  const state = $('#galleryState');
  const wrap = $('#swipeWrap');
  const swipe = $('#swipe');
  if (mediaList.length === 0) state.innerHTML = '<div class="spinner"></div>';

  // Mémorise la position courante pour ne pas la perdre au rafraîchissement.
  const prevIndex = currentIndex();
  const prevCount = mediaList.length;

  mediaList = await Cloudinary.list();
  state.innerHTML = '';

  if (mediaList.length === 0) {
    wrap.classList.add('hidden');
    state.innerHTML = `<div class="empty"><div class="icon">🕊️</div>
      <p>Aucun souvenir pour l'instant.<br>Soyez le premier à partager une photo !</p></div>`;
    return;
  }

  wrap.classList.remove('hidden');
  const n = mediaList.length;
  $('#countBubble').textContent =
    `💛 ${n} souvenir${n > 1 ? 's' : ''} partagé${n > 1 ? 's' : ''}`;

  swipe.innerHTML = '';
  mediaList.forEach((m) => {
    const item = document.createElement('div');
    item.className = 'swipe-item';
    const media = m.type === 'video'
      ? `<div class="swipe-media"><video src="${Cloudinary.url(m)}" poster="${Cloudinary.thumb(m)}" controls playsinline preload="metadata"></video></div>`
      : `<div class="swipe-media"><img src="${Cloudinary.url(m)}" loading="lazy" alt="Souvenir" /></div>`;
    item.innerHTML = media +
      `<a class="swipe-dl" href="${Cloudinary.downloadUrl(m)}" download>⬇️ Enregistrer</a>`;
    swipe.appendChild(item);
  });

  updatePos();
  // Conserve la position, ou va à la fin si de nouveaux souvenirs sont arrivés.
  if (prevCount === 0) goTo(0);
  else if (n > prevCount) goTo(n - 1); // montre les tout derniers envois
  else goTo(Math.min(prevIndex, n - 1));
}

// Index de la photo actuellement centrée dans le rail
function currentIndex() {
  const swipe = $('#swipe');
  if (!swipe || swipe.children.length === 0) return 0;
  const w = swipe.clientWidth || 1;
  return Math.round(swipe.scrollLeft / w);
}
function goTo(i) {
  const swipe = $('#swipe');
  if (!swipe.children[i]) return;
  swipe.scrollTo({ left: i * swipe.clientWidth, behavior: 'auto' });
  updatePos();
}
function updatePos() {
  const n = mediaList.length;
  if (!n) return;
  const i = Math.min(currentIndex(), n - 1);
  $('#swipePos').textContent = `${i + 1} / ${n}`;
}
$('#swipe').addEventListener('scroll', () => {
  clearTimeout(window.__posT);
  window.__posT = setTimeout(updatePos, 60);
}, { passive: true });

// Flèches clavier pour naviguer (confort ordinateur)
document.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowLeft') goTo(Math.max(0, currentIndex() - 1));
  if (e.key === 'ArrowRight') goTo(Math.min(mediaList.length - 1, currentIndex() + 1));
});

// --- Init ---
loadGallery();
setInterval(loadGallery, 20000); // voit les envois des autres invités
