// Configuration centrale de l'application.
// Toutes les valeurs peuvent être surchargées par des variables d'environnement,
// ce qui permet de personnaliser l'app sans toucher au code.

import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const config = {
  // Port d'écoute du serveur web.
  port: Number(process.env.PORT) || 2000,

  // URL publique de l'application (utilisée pour générer le QR code).
  // À définir en production, ex : https://mariage.mondomaine.fr
  publicUrl: process.env.PUBLIC_URL || '',

  // Mot de passe de l'espace d'administration.
  // À CHANGER impérativement avant un vrai usage (variable ADMIN_PASSWORD).
  adminPassword: process.env.ADMIN_PASSWORD || 'mariage2026',

  // Textes personnalisables affichés sur le site.
  eventName: process.env.EVENT_NAME || 'Audrey & Yann',
  eventDate: process.env.EVENT_DATE || 'Samedi 11 juillet 2026',
  eventSubtitle: process.env.EVENT_SUBTITLE || 'Partagez vos plus beaux souvenirs de ce jour',

  // Si true, les médias envoyés doivent être approuvés par l'admin avant
  // d'apparaître dans la galerie. Si false (défaut), ils sont visibles
  // immédiatement — l'admin peut toujours supprimer a posteriori.
  requireApproval: process.env.REQUIRE_APPROVAL === 'true',

  // Taille maximale par fichier (en octets). Par défaut 200 Mo.
  maxFileSize: Number(process.env.MAX_FILE_SIZE) || 200 * 1024 * 1024,

  // Nombre maximal de fichiers par envoi.
  maxFilesPerUpload: Number(process.env.MAX_FILES) || 20,

  // Chemins des dossiers de données.
  uploadsDir: process.env.UPLOADS_DIR || path.join(__dirname, 'uploads'),
  dataDir: process.env.DATA_DIR || path.join(__dirname, 'data'),
  publicDir: path.join(__dirname, 'public'),
};
