# 💍 Galerie collaborative de mariage

Une application web simple et élégante pour **collecter les photos et vidéos prises par vos invités** pendant un mariage. Les invités scannent un QR code, arrivent sur une page et envoient leurs souvenirs **sans créer de compte**. Tout apparaît en temps réel dans une jolie galerie, et vous pouvez tout projeter en mode diaporama pendant la soirée.

100 % autonome : aucun service tiers, aucune base de données à installer. Les fichiers sont stockés localement sur le serveur.

## ✨ Fonctionnalités

- **Envoi sans compte** — photos & vidéos, par glisser-déposer ou depuis le téléphone
- **Nom + petit mot** optionnels pour chaque envoi (façon livre d'or)
- **Galerie temps réel** avec vue plein écran (lightbox)
- **Espace admin** protégé par mot de passe : modération, suppression, statistiques
- **QR code invités** généré automatiquement (à imprimer / afficher)
- **Mode diaporama** plein écran à projeter pendant la soirée
- **Modération optionnelle** : validation avant publication si vous le souhaitez

## 🚀 Démarrage rapide

```bash
# 1. Installer les dépendances
npm install

# 2. (Recommandé) configurer l'app
cp .env.example .env
#   … puis éditez .env (mot de passe admin, nom de l'événement, etc.)

# 3. Lancer le serveur
node --env-file=.env server.js
# ou sans fichier .env :
npm start
```

Ouvrez ensuite :

- **Page invités** (à partager via QR code) : http://localhost:2000/
- **Espace admin** : http://localhost:2000/admin
- **Diaporama** : http://localhost:2000/diaporama

> ⚠️ Le mot de passe admin par défaut est `mariage2026`. **Changez-le** via la variable `ADMIN_PASSWORD` avant tout usage réel.

## 📱 Le jour J

1. Ouvrez l'espace admin et cliquez sur **« QR code invités »**.
2. Téléchargez et imprimez le QR code (sur les tables, un chevalet à l'entrée…).
3. Les invités le scannent → ils tombent sur la page d'envoi.
4. Leurs photos apparaissent dans la galerie (et dans le diaporama projeté).

## ⚙️ Configuration

Toutes les options se règlent par variables d'environnement (voir `.env.example`) :

| Variable | Rôle | Défaut |
|---|---|---|
| `PORT` | Port d'écoute | `2000` |
| `PUBLIC_URL` | URL publique (pour le QR code) | auto-détectée |
| `ADMIN_PASSWORD` | Mot de passe admin | `mariage2026` |
| `EVENT_NAME` | Titre affiché | `Notre Mariage` |
| `EVENT_SUBTITLE` | Sous-titre affiché | … |
| `REQUIRE_APPROVAL` | Modération avant publication | `false` |
| `MAX_FILE_SIZE` | Taille max par fichier (octets) | `200 Mo` |
| `MAX_FILES` | Fichiers max par envoi | `20` |

## 🗂️ Où sont stockées les données ?

- Les fichiers envoyés : dossier `uploads/`
- Les métadonnées (auteur, message, date…) : `data/media.json`

Ces deux dossiers ne sont **pas** versionnés (voir `.gitignore`). Pour conserver les souvenirs après l'événement, il suffit de sauvegarder ces dossiers.

## 🔒 Notes de sécurité

- Changez impérativement `ADMIN_PASSWORD`.
- Pour une mise en ligne publique, servez l'app derrière **HTTPS** (reverse proxy type Nginx/Caddy).
- Seuls les fichiers `image/*` et `video/*` sont acceptés, avec une limite de taille.

## 🛠️ Stack technique

- **Backend** : Node.js + Express
- **Uploads** : Multer (stockage disque)
- **QR code** : `qrcode`
- **Frontend** : HTML / CSS / JavaScript natif (aucune étape de build)

---

Fait avec ♥ pour ce beau jour.
