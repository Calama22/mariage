// Serveur de la galerie collaborative de mariage.
// - Les invités envoient photos/vidéos via /  (accessible par QR code, sans compte)
// - Les médias s'affichent dans la galerie
// - L'admin modère depuis /admin  (protégé par mot de passe)
// - Un diaporama plein écran est disponible sur /diaporama

import express from 'express';
import multer from 'multer';
import crypto from 'node:crypto';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import QRCode from 'qrcode';

import { config } from './config.js';
import { db } from './db.js';

const app = express();
app.disable('x-powered-by');
app.use(express.json());

// ---------------------------------------------------------------------------
// Authentification admin (jetons en mémoire, simple et suffisant ici)
// ---------------------------------------------------------------------------
const adminTokens = new Set();

function issueToken() {
  const token = crypto.randomBytes(32).toString('hex');
  adminTokens.add(token);
  return token;
}

function requireAdmin(req, res, next) {
  const header = req.get('authorization') || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (token && adminTokens.has(token)) return next();
  res.status(401).json({ error: 'Non autorisé' });
}

// Comparaison à temps constant pour éviter les attaques par timing.
function safeEqual(a, b) {
  const ba = Buffer.from(String(a));
  const bb = Buffer.from(String(b));
  if (ba.length !== bb.length) return false;
  return crypto.timingSafeEqual(ba, bb);
}

// ---------------------------------------------------------------------------
// Upload (multer -> stockage disque)
// ---------------------------------------------------------------------------
fs.mkdirSync(config.uploadsDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, config.uploadsDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase().slice(0, 10);
    const safeExt = /^\.[a-z0-9]+$/.test(ext) ? ext : '';
    cb(null, `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${safeExt}`);
  },
});

function fileFilter(req, file, cb) {
  if (/^image\//.test(file.mimetype) || /^video\//.test(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Seules les photos et vidéos sont acceptées.'));
  }
}

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: config.maxFileSize, files: config.maxFilesPerUpload },
});

// ---------------------------------------------------------------------------
// API publique
// ---------------------------------------------------------------------------

// Config publique consommée par le frontend.
app.get('/api/config', (req, res) => {
  res.json({
    eventName: config.eventName,
    eventDate: config.eventDate,
    eventSubtitle: config.eventSubtitle,
    requireApproval: config.requireApproval,
    maxFileSize: config.maxFileSize,
    maxFilesPerUpload: config.maxFilesPerUpload,
  });
});

// Envoi de médias par les invités.
app.post('/api/upload', (req, res) => {
  upload.array('files', config.maxFilesPerUpload)(req, res, async (err) => {
    if (err) {
      const msg =
        err.code === 'LIMIT_FILE_SIZE'
          ? `Fichier trop volumineux (max ${Math.round(config.maxFileSize / 1024 / 1024)} Mo).`
          : err.message || "Erreur lors de l'envoi.";
      return res.status(400).json({ error: msg });
    }
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ error: 'Aucun fichier reçu.' });
    }

    const author = String(req.body.author || '').trim().slice(0, 80);
    const message = String(req.body.message || '').trim().slice(0, 500);

    const created = [];
    for (const file of req.files) {
      const entry = {
        id: crypto.randomUUID(),
        filename: file.filename,
        originalName: file.originalname,
        mimetype: file.mimetype,
        type: /^video\//.test(file.mimetype) ? 'video' : 'image',
        size: file.size,
        author,
        message,
        createdAt: Date.now(),
        approved: !config.requireApproval,
      };
      await db.add(entry);
      created.push(entry);
    }

    res.json({
      ok: true,
      count: created.length,
      pending: config.requireApproval,
    });
  });
});

// Nettoie un média avant de l'envoyer côté public (pas de chemins internes).
function toPublic(m) {
  return {
    id: m.id,
    type: m.type,
    url: `/uploads/${m.filename}`,
    author: m.author,
    message: m.message,
    createdAt: m.createdAt,
    approved: m.approved,
  };
}

// Galerie publique : uniquement les médias approuvés.
app.get('/api/media', (req, res) => {
  res.json(db.listPublic().map(toPublic));
});

// ---------------------------------------------------------------------------
// API admin
// ---------------------------------------------------------------------------

app.post('/api/admin/login', (req, res) => {
  const { password } = req.body || {};
  if (!password || !safeEqual(password, config.adminPassword)) {
    return res.status(401).json({ error: 'Mot de passe incorrect.' });
  }
  res.json({ token: issueToken() });
});

app.post('/api/admin/logout', requireAdmin, (req, res) => {
  const token = (req.get('authorization') || '').slice(7);
  adminTokens.delete(token);
  res.json({ ok: true });
});

// Tous les médias, y compris ceux en attente de modération.
app.get('/api/admin/media', requireAdmin, (req, res) => {
  res.json(db.list().map(toPublic));
});

// Approuver un média en attente.
app.post('/api/admin/media/:id/approve', requireAdmin, async (req, res) => {
  const updated = await db.update(req.params.id, { approved: true });
  if (!updated) return res.status(404).json({ error: 'Média introuvable.' });
  res.json({ ok: true });
});

// Supprimer un média (registre + fichier sur disque).
app.delete('/api/admin/media/:id', requireAdmin, async (req, res) => {
  const removed = await db.remove(req.params.id);
  if (!removed) return res.status(404).json({ error: 'Média introuvable.' });
  try {
    await fsp.unlink(path.join(config.uploadsDir, removed.filename));
  } catch {
    // Le fichier est peut-être déjà absent : on ignore.
  }
  res.json({ ok: true });
});

// QR code (PNG) pointant vers la page d'upload.
app.get('/api/admin/qrcode', requireAdmin, async (req, res) => {
  const base =
    config.publicUrl ||
    `${req.protocol}://${req.get('host')}`;
  try {
    const png = await QRCode.toBuffer(base + '/', {
      width: 600,
      margin: 2,
      color: { dark: '#3a3a4a', light: '#ffffff' },
    });
    res.type('png').send(png);
  } catch {
    res.status(500).json({ error: 'Impossible de générer le QR code.' });
  }
});

// ---------------------------------------------------------------------------
// Pages (URL propres)
// ---------------------------------------------------------------------------
app.get('/admin', (req, res) =>
  res.sendFile(path.join(config.publicDir, 'admin.html'))
);
app.get('/diaporama', (req, res) =>
  res.sendFile(path.join(config.publicDir, 'diaporama.html'))
);

// ---------------------------------------------------------------------------
// Fichiers statiques
// ---------------------------------------------------------------------------
app.use(
  '/uploads',
  express.static(config.uploadsDir, {
    maxAge: '30d',
    setHeaders: (res) => res.set('X-Content-Type-Options', 'nosniff'),
  })
);
app.use(express.static(config.publicDir));

// ---------------------------------------------------------------------------
app.listen(config.port, () => {
  console.log('');
  console.log(`  💍  ${config.eventName} — galerie collaborative`);
  console.log(`  ➜  En ligne sur : http://localhost:${config.port}`);
  console.log(`  ➜  Espace admin : http://localhost:${config.port}/admin`);
  if (config.adminPassword === 'mariage2026') {
    console.log('');
    console.log('  ⚠️  Mot de passe admin par défaut actif — définissez ADMIN_PASSWORD !');
  }
  console.log('');
});
