// Configuration du site (version en ligne, 100 % statique).
// Ces valeurs ne sont PAS secrètes : elles peuvent apparaître dans le code
// public du site sans aucun risque.
window.MARIAGE_CONFIG = {
  // Ton identifiant Cloudinary (« Cloud name »).
  cloudName: 'pm1xenha',

  // Nom du « preset d'envoi non signé » à créer dans Cloudinary
  // (Settings → Upload → Add upload preset → Signing Mode: Unsigned).
  uploadPreset: 'mariage_unsigned',

  // Étiquette (tag) appliquée à tous les médias du mariage ;
  // sert à retrouver les photos/vidéos pour la galerie.
  tag: 'mariage',

  // Clé d'accès secrète : le site n'est déverrouillé que si on arrive
  // avec « ?k=CETTE_CLÉ » dans l'URL (c'est ce que contient le QR code).
  // Laisser vide ('') pour désactiver la protection.
  accessKey: 'ay2026-souvenirs',

  // Petit clin d'œil : à l'arrivée sur la page, le chien des mariés
  // traverse l'écran puis se cale dans un coin.
  // - dogImage : URL ou data-URI d'une photo détourée du chien (prioritaire)
  // - dogEmoji : utilisé si aucune image n'est fournie
  dogImage: '',
  dogEmoji: '🐕',

  // Textes affichés sur le site.
  eventName: 'Audrey & Yann',
  eventDate: 'Samedi 11 juillet 2026',
  eventSubtitle: 'Partagez vos plus beaux souvenirs de ce jour',
};
