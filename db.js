// Petit magasin de métadonnées basé sur un fichier JSON.
// Suffisant et robuste pour l'échelle d'un mariage (faible concurrence),
// et surtout 100 % autonome : aucune base de données à installer.

import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { config } from './config.js';

const DB_FILE = path.join(config.dataDir, 'media.json');

// Sérialise les écritures pour éviter que deux uploads simultanés
// n'écrasent le fichier l'un l'autre.
let writeChain = Promise.resolve();

function ensureDirs() {
  fs.mkdirSync(config.dataDir, { recursive: true });
  fs.mkdirSync(config.uploadsDir, { recursive: true });
}

function readAll() {
  ensureDirs();
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf-8');
    const data = JSON.parse(raw);
    return Array.isArray(data.media) ? data.media : [];
  } catch {
    return [];
  }
}

async function writeAll(media) {
  ensureDirs();
  // Écriture atomique : on écrit dans un fichier temporaire puis on renomme.
  const tmp = DB_FILE + '.tmp';
  await fsp.writeFile(tmp, JSON.stringify({ media }, null, 2), 'utf-8');
  await fsp.rename(tmp, DB_FILE);
}

// Enchaîne une opération de mutation sur la file d'écriture.
function mutate(fn) {
  const run = writeChain.then(async () => {
    const media = readAll();
    const result = await fn(media);
    await writeAll(media);
    return result;
  });
  // On garde la chaîne vivante même en cas d'erreur.
  writeChain = run.catch(() => {});
  return run;
}

export const db = {
  // Liste tous les médias, du plus récent au plus ancien.
  list() {
    return readAll().sort((a, b) => b.createdAt - a.createdAt);
  },

  // Liste uniquement les médias visibles publiquement.
  listPublic() {
    return this.list().filter((m) => m.approved);
  },

  get(id) {
    return readAll().find((m) => m.id === id) || null;
  },

  // Ajoute un média et retourne l'objet créé.
  add(entry) {
    return mutate((media) => {
      media.push(entry);
      return entry;
    });
  },

  // Met à jour un média (ex : approbation) et retourne l'objet modifié.
  update(id, patch) {
    return mutate((media) => {
      const item = media.find((m) => m.id === id);
      if (!item) return null;
      Object.assign(item, patch);
      return item;
    });
  },

  // Supprime un média du registre et retourne l'objet supprimé.
  remove(id) {
    return mutate((media) => {
      const idx = media.findIndex((m) => m.id === id);
      if (idx === -1) return null;
      const [removed] = media.splice(idx, 1);
      return removed;
    });
  },
};
