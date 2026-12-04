# 04 · Contrat d'API du serveur

Décrit les échanges **app ↔ serveur**. L'app est un **client** qui pousse des captures ;
l'interface web est servie par le même serveur pour la consultation humaine.

- **Base URL** : `https://multioutils.super-nono.cc` (par la passerelle Authentik de
  super-nono.cc). En direct, `http://IP:3010` ne répond qu'à la passerelle (pare-feu Proxmox).
- **Format** : JSON, sauf l'upload d'image (multipart/form-data).
- **Fuseau/dates** : ISO 8601 (UTC).

---

## 1. Authentification

La **passerelle Authentik** de super-nono.cc est devant le site. Deux chemins :

| Public | Par où | Qui vérifie |
|---|---|---|
| **Humain (navigateur)** | toutes les pages (galerie, Clips, Déposer, Réglages…) | **Authentik** (connexion de la passerelle). Le site ne lit aucune identité, n'a ni page de connexion ni mot de passe. |
| **Logiciel PC, Raccourcis iPhone** | `/api/…`, **ouvert** dans le hub (sans connexion) | le site : **jeton d'API** `Authorization: Bearer mo_…` sur **chaque** route, sauf `GET /api/health`. |

- Le jeton est généré dans **Réglages → Jetons d'API** ; seul son **hash** (argon2id)
  est stocké (il n'est affiché qu'une fois à la création). Format strict : `mo_` + 43
  caractères base64url. Vérifications simultanées limitées (429 + `Retry-After: 1`).
- Sous `/api`, **aucun cookie ni session** n'est lu. Une nouvelle route ajoutée sous
  `/api` est sous jeton par défaut (garde-fou posé avant toutes les routes).
- Sans jeton ou avec un faux jeton : **401** `{ "error": "jeton invalide" }` partout,
  sauf `/api/health`.

---

## 2. Endpoints API (pour l'app)

### `GET /api/health`
Vérifie que le serveur répond (utilisé par « Tester la connexion »).
```json
200 → { "status": "ok", "version": "1.0.0" }
```

### `POST /api/captures`
Envoie une capture. `Content-Type: multipart/form-data`.

Champs :
| Champ | Type | Description |
|---|---|---|
| `file` | binaire | l'image (PNG/JPG/WebP) |
| `meta` | JSON | `{ "filename", "createdAt", "width", "height", "folder", "tags": [] }` |

```json
201 → { "id": "srv_abc123", "url": "/captures/srv_abc123" }
401 → { "error": "jeton invalide" }
413 → { "error": "fichier trop volumineux" }
```

### `GET /api/captures?folder=&tag=&from=&to=&page=`
Liste paginée (utile pour vérifier l'état / futures fonctions de sync).
```json
200 → { "items": [ { "id", "filename", "createdAt", "folder", "tags", "thumbUrl" } ], "page": 1, "total": 42 }
```

### `DELETE /api/captures/:id`
Supprime une capture côté serveur.
```json
200 → { "deleted": true }
```

### `POST /api/clips`
Dépose un **clip** (texte, image ou fichier quelconque) — utilisé par les 3
Raccourcis iOS (docs `guide-iphone.md`), la page web « Déposer » et l'app.
- Texte : corps `JSON` → `{ "kind": "text", "text": "…", "source": "iphone", "folder": "Travail / Projet A", "tags": ["idée"] }`
- Image ou fichier : `multipart/form-data` → champ `file` (**n'importe quel type** —
  png/jpg/webp deviennent `kind: "image"`, tout le reste `kind: "file"`) + champs
  `source`, `folder`, `tags` (JSON)
- `folder` et `tags` sont optionnels (organisation comme les captures).
- La taille est bornée par la limite réglable dans **Administration → Taille
  maximale d'envoi** (413 au-delà).
```json
201 → { "id": "clip_ab12…" }
413 → { "error": "fichier trop volumineux" }
```

### `GET /api/clips?since=<ISO>`
Nouveaux clips depuis `since` (200 max, plus récents d'abord). L'app PC interroge
cette route toutes les 30 s pour rapatrier les partages iPhone/iPad.
```json
200 → { "items": [ { "id", "kind", "text", "filename", "sizeBytes", "mime", "createdAt", "source", "folder", "tags" } ] }
```
`kind` vaut `"text"`, `"image"` ou `"file"`.

### `PATCH /api/clips/:id`
Met à jour l'organisation d'un clip : `{ "folder": "…" | null, "tags": ["…"] }`.
```json
200 → { "updated": true }
```

### `GET /api/clips/:id/raw?download=`
Contenu brut (image/fichier, ou texte en `text/plain`). **Jeton seulement**
(le logiciel PC). `?download=1` force le téléchargement avec le nom d'origine.
Les pages web utilisent `GET /clips/:id/raw`, hors de `/api`, derrière Authentik.

### `DELETE /api/clips/:id`
Supprime un clip (et son fichier).

---

## 3. Interface web (pour l'humain)

Servie par le même serveur (pages HTML + assets), protégée par la **passerelle
Authentik** (rien à vérifier dans le site). Les envois de formulaires venus d'un autre
site sont refusés (403).

| Route | Rôle |
|---|---|
| `GET /` | Galerie (grille, filtres dossier/tag/date) |
| `GET /captures/:id` | Aperçu grand + téléchargement |
| `POST /captures/:id/delete` | Supprimer une capture |
| `GET /media/:id` | Image d'une capture (`?download=1` : téléchargement) |
| `GET /clips` | Boîte **Clips** : textes/photos/fichiers partagés, filtres dossier/tag |
| `GET /clips/:id/raw` | Contenu d'un clip pour les pages (`?download=1`) |
| `GET /clips/deposer` · `POST /clips/deposer` | Page « Déposer » (texte, photo ou fichier quelconque) |
| `POST /clips/:id/organize` | Modifier dossier & tags d'un clip |
| `POST /clips/:id/delete` | Supprimer un clip |
| `GET /admin` (`/reglages` y mène) | Réglages |
| `POST /admin/tokens` · `POST /admin/tokens/:id/revoke` · `DELETE /admin/tokens/:id` | Gérer les jetons d'API |
| `POST /admin/settings/max-upload` | Taille maximale d'envoi (Mo, sans redémarrage) |
| `POST /admin/site` | Adresse du site, anciennes adresses, « derrière la passerelle » |
| `POST /admin/update/check` · `POST /admin/update` · `GET /admin/update/status` | « Mettre à jour le site » (main seule, `git pull` + build + redémarrage) |

**Toujours ouverts sans connexion** (le hub les laisse passer, un téléphone les lit
sans cookie) : `/manifest.webmanifest`, `/apple-touch-icon.png`, `/favicon.ico`,
`/favicon.svg`, `/favicon-32.png`, `/icones/…png`. `/sw.js` (service worker) est lu
avec le cookie de connexion : pas besoin de l'ouvrir.

Se déconnecter : `/outpost.goauthentik.io/sign_out`. Mon compte :
`https://auth.super-nono.cc/if/user/`.

---

## 4. Codes d'erreur communs

| Code | Signification |
|---|---|
| 400 | Requête mal formée (métadonnées manquantes) |
| 401 | Jeton invalide ou absent (sous `/api`) |
| 403 | Formulaire envoyé depuis un autre site |
| 429 | Trop de vérifications de jetons en même temps (réessayer après 1 s) |
| 404 | Ressource inconnue |
| 413 | Fichier trop volumineux (dépasse la limite d'upload) |
| 415 | Type de fichier non supporté |
| 500 | Erreur serveur |

---

## 5. Règles de sécurité (rappel)

- HTTPS en distant, assuré par la passerelle (son tunnel Cloudflare).
- Pare-feu Proxmox : port 3010 ouvert **seulement** à l'IP de la passerelle. C'est la
  seule barrière des pages si quelqu'un joint le conteneur en direct.
- Jetons **hachés** (argon2id), format strict, vérifications limitées.
- Validation du **type MIME** et de la **taille** des uploads.
- Aucune image ni aucun fichier lisible sans jeton (sous `/api`) ou sans passer par
  Authentik (pages).
- Journaux sans données sensibles.
