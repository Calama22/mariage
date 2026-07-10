// Diaporama plein écran (version en ligne) — lit les médias depuis Cloudinary.

const IMAGE_DURATION = 6000;      // ms par photo
const REFRESH_INTERVAL = 30000;   // rafraîchit la liste toutes les 30 s

const stage = document.getElementById('stage');
const bg = document.getElementById('bg');
const overlay = document.getElementById('overlay');

document.getElementById('overlayNames').textContent = window.MARIAGE_CONFIG.eventName;

let media = [];
let index = 0;
let playing = true;
let timer = null;
let currentSlide = null;

async function fetchMedia() {
  const list = await Cloudinary.list();
  // Ordre chronologique (ancien -> récent) pour raconter la journée.
  media = list.slice().reverse();
}

function showOverlay(text) {
  overlay.classList.remove('hidden');
  overlay.querySelector('.small').textContent = text;
}

function clearTimer() { if (timer) { clearTimeout(timer); timer = null; } }
function scheduleNext(delay) { clearTimer(); timer = setTimeout(next, delay); }
function next() { index = (index + 1) % Math.max(media.length, 1); render(); }
function prev() { index = (index - 1 + Math.max(media.length, 1)) % Math.max(media.length, 1); render(); }

function render() {
  if (media.length === 0) { showOverlay('En attente des premiers souvenirs…'); return; }
  overlay.classList.add('hidden');

  const m = media[index % media.length];
  // Met à jour le bouton « Enregistrer » pour le média affiché
  const dl = document.getElementById('dlBtn');
  if (dl) dl.href = Cloudinary.downloadUrl(m);
  const old = currentSlide;
  if (old) { old.classList.remove('active'); setTimeout(() => old.remove(), 1300); }

  const slide = document.createElement('div');
  slide.className = 'slide';
  clearTimer();

  if (m.type === 'video') {
    const v = document.createElement('video');
    v.src = Cloudinary.url(m);
    v.autoplay = true; v.muted = true; v.playsInline = true;
    v.onended = () => { if (playing) next(); };
    v.onerror = () => scheduleNext(IMAGE_DURATION);
    slide.appendChild(v);
    bg.style.backgroundImage = 'none';
  } else {
    const img = new Image();
    img.src = Cloudinary.url(m);
    slide.appendChild(img);
    bg.style.backgroundImage = `url("${Cloudinary.thumb(m, 800)}")`;
    if (playing) scheduleNext(IMAGE_DURATION);
  }

  stage.appendChild(slide);
  requestAnimationFrame(() => { slide.classList.add('active'); bg.classList.add('active'); });
  currentSlide = slide;
}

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

function toggleFullscreen() {
  if (!document.fullscreenElement) document.documentElement.requestFullscreen?.();
  else document.exitFullscreen?.();
}

document.getElementById('nextBtn').addEventListener('click', next);
document.getElementById('prevBtn').addEventListener('click', prev);
document.getElementById('playBtn').addEventListener('click', togglePlay);
document.getElementById('fsBtn').addEventListener('click', toggleFullscreen);
document.addEventListener('keydown', (e) => {
  if (e.key === ' ') { e.preventDefault(); togglePlay(); }
  else if (e.key === 'ArrowRight') next();
  else if (e.key === 'ArrowLeft') prev();
  else if (e.key === 'f' || e.key === 'F') toggleFullscreen();
});

(async function init() {
  await fetchMedia();
  render();
  setInterval(async () => {
    const prevLen = media.length;
    await fetchMedia();
    if (media.length === 0) showOverlay('En attente des premiers souvenirs…');
    else if (prevLen === 0) render();
  }, REFRESH_INTERVAL);
})();
