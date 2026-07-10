// Contrôle d'accès : la galerie n'est déverrouillée que si l'on arrive
// avec la clé secrète dans l'URL (« ?k=… », contenue dans le QR code).
// Une fois entré, l'accès est mémorisé sur l'appareil (plus besoin de rescanner).
(function () {
  const KEY = (window.MARIAGE_CONFIG || {}).accessKey;
  if (!KEY) return; // protection désactivée

  const provided = new URLSearchParams(location.search).get('k');
  if (provided === KEY) {
    try { localStorage.setItem('mariage_access', KEY); } catch {}
    // Nettoie l'URL pour ne pas laisser traîner la clé en clair.
    if (history.replaceState) history.replaceState(null, '', location.pathname);
  }

  let ok = false;
  try { ok = localStorage.getItem('mariage_access') === KEY; } catch {}
  if (provided === KEY) ok = true;

  if (!ok) {
    document.documentElement.innerHTML =
      '<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0">' +
      '<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@600&family=Great+Vibes&display=swap" rel="stylesheet"></head>' +
      '<body style="margin:0;min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;' +
      'text-align:center;padding:40px;background:#f4f2ea;color:#3b4636;font-family:-apple-system,BlinkMacSystemFont,Segoe UI,sans-serif;">' +
      '<div style="font-size:3rem">🌿</div>' +
      '<h1 style="font-family:\'Great Vibes\',cursive;font-weight:400;font-size:3.4rem;color:#5b6e4e;margin:6px 0">Audrey &amp; Yann</h1>' +
      '<p style="max-width:320px;font-size:1.05rem;color:#7c8574;line-height:1.6">Cette galerie est privée.<br>' +
      'Scannez le QR&nbsp;code du mariage pour découvrir et partager les souvenirs. 💛</p>' +
      '</body>';
    // Stoppe l'exécution des scripts suivants.
    throw new Error('Accès refusé : clé requise.');
  }
})();
