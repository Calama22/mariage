// Diaporama plein écran à projeter pendant la soirée.
// - Défilement automatique des photos (durée fixe) et des vidéos (durée réelle)
// - Se rafraîchit tout seul pour intégrer les nouveaux envois
// - Contrôles clavier : espace (pause), flèches, F (plein écran)

const IMAGE_DURATION = 6000; // ms par photo
const REFRESH_INTERVAL = 30000; // rafraîchit la liste toutes les 30 s

const stage = document.getElementById('stage');
const bg = document.getElementById('bg');
const caption = document.getElementById('caption');
const overlay = document.getElementById('overlay');

let media = [];
let index = 0;
let playing = true;
let timer = null;
let currentSlide = null;

async function fetchMedia() {
  try {
    const res = await fetch('/api/media');
    const list = await res.json();
    // On garde l'ordre chronologique (plus ancien -> plus récent) pour un récit.
    media = list.slice().reverse();
  } catch { /* on garde la liste précédente */ }
}

function showEmpty() {
  overlay.classList.remove('hidden');
  overlay.innerHTML = `<div class="big">✦</div>
    <div class="small">En attente des premiers souvenirs…</div>`;
  caption.classList.remove('show');
}

function clearTimer() { if (timer) { clearTimeout(timer); timer = null; } }

function render() {
  if (media.length === 0) { showEmpty(); return; }
  overlay.classList.add('hidden');

  const m = media[index % media.length];

  // Ancien slide : on le retire après la transition.
  const old = currentSlide;
  if (old) {
    old.classList.remove('active');
    setTimeout(() => old.remove(), 1300);
  }

  const slide = document.createElement('div');
  slide.className = 'slide';

  clearTimer();

  if (m.type === 'video') {
    const v = document.createElement('video');
    v.src = m.url;
    v.autoplay = true;
    v.muted = true; // autoplay fiable ; l'ambiance sonore vient de la salle
    v.playsInline = true;
    v.onended = () => { if (playing) next(); };
    // Filet de sécurité si la vidéo ne se déclenche pas.
    v.onerror = () => scheduleNext(IMAGE_DURATION);
    slide.appendChild(v);
    bg.style.backgroundImage = 'none';
  } else {
    const img = new Image();
    img.src = m.url;
    slide.appendChild(img);
    bg.style.backgroundImage = `url("${m.url}")`;
    if (playing) scheduleNext(IMAGE_DURATION);
  }

  stage.appendChild(slide);
  requestAnimationFrame(() => {
    slide.classList.add('active');
    bg.classList.add('active');
  });
  currentSlide = slide;

  // Légende
  if (m.author || m.message) {
    caption.innerHTML =
      (m.author ? `<div class="author">${escapeHtml(m.author)}</div>` : '') +
      (m.message ? `<div class="msg">« ${escapeHtml(m.message)} »</div>` : '');
    caption.classList.add('show');
  } else {
    caption.classList.remove('show');
  }
}

function scheduleNext(delay) {
  clearTimer();
  timer = setTimeout(next, delay);
}

function next() { index = (index + 1) % Math.max(media.length, 1); render(); }
function prev() { index = (index - 1 + Math.max(media.length, 1)) % Math.max(media.length, 1); render(); }

function togglePlay() {
  playing = !playing;
  document.getElementById('playBtn').textContent = playing ? '⏸' : '▶';
  if (playing) {
    const m = media[index % media.length];
    if (m && m.type === 'image') scheduleNext(IMAGE_DURATION);
    else { const v = stage.querySelector('video'); if (v) v.play(); }
  } else {
    clearTimer();
    const v = stage.querySelector('video'); if (v) v.pause();
  }
}

// --- Contrôles ---
document.getElementById('nextBtn').addEventListener('click', () => { next(); });
document.getElementById('prevBtn').addEventListener('click', () => { prev(); });
document.getElementById('playBtn').addEventListener('click', togglePlay);
document.getElementById('fsBtn').addEventListener('click', toggleFullscreen);

document.addEventListener('keydown', (e) => {
  if (e.key === ' ') { e.preventDefault(); togglePlay(); }
  else if (e.key === 'ArrowRight') next();
  else if (e.key === 'ArrowLeft') prev();
  else if (e.key === 'f' || e.key === 'F') toggleFullscreen();
});

function toggleFullscreen() {
  if (!document.fullscreenElement) document.documentElement.requestFullscreen?.();
  else document.exitFullscreen?.();
}

function escapeHtml(str) {
  return String(str || '').replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])
  );
}

// --- Init ---
(async function init() {
  await fetchMedia();
  render();
  // Rafraîchissement périodique de la liste sans casser la lecture en cours.
  setInterval(async () => {
    const prevLen = media.length;
    await fetchMedia();
    if (media.length === 0) showEmpty();
    else if (prevLen === 0) render(); // on démarre dès le premier média
  }, REFRESH_INTERVAL);
})();
