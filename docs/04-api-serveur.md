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
| **Humain (navigateur)** | toutes les pages (galerie, Clips, Déposer, Paramètres…) | **Authentik**, puis le **kit de la Passerelle** dans le site (mode « Moi seul ») : il ne croit les en-têtes `X-Authentik-*` que si `X-Passerelle-Cle` est une clé acceptée (`site.json` écrit par l'agent, sinon `PASSERELLE_CLE`). Sans personne reconnue : 401. Pas de page de connexion ni de mot de passe dans le site. |
| **Logiciel PC, Raccourcis iPhone** | `/api/health`, `/api/captures`, `/api/clips` (et ce qui est dessous), **ouverts** dans le hub (sans connexion) | le site : **jeton d'API** `Authorization: Bearer mo_…` sur **chaque** route, sauf `GET /api/health`. |

- Le jeton est créé dans **Paramètres → Jetons d'API** ; seul son **hash** (argon2id)
  est stocké (il n'est affiché qu'une fois à la création). Format strict : `mo_` + 43
  caractères base64url. Vérifications simultanées limitées (429 + `Retry-After: 1`).
- Sous `/api`, **aucun cookie ni session** n'est lu. Une nouvelle route ajoutée sous
  `/api` est sous jeton par défaut (garde-fou posé avant toutes les routes).
- Sans jeton ou avec un faux jeton : **401** `{ "error": "jeton invalide" }` sur ces
  trois adresses, sauf `/api/health`. Toute autre adresse sous `/api` (par exemple
  `/api/commun/…`, servie par le kit) demande la connexion : 401 sans personne reconnue.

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
| `GET /parametres` (`/admin` et `/reglages` y mènent) | Paramètres communs du panel (Apparence, Mise à jour, Mes données…) + sections du site |
| `GET /admin/tokens` · `POST /admin/tokens` · `POST /admin/tokens/:id/revoke` · `POST /admin/tokens/:id/supprimer` · `DELETE /admin/tokens/:id` | Gérer les jetons d'API (en-tête `X-Site: 1` exigé pour les envois) |
| `GET/PUT /api/commun/reglages` (kit) | Envois (taille max) et Adresse (adresse du site, anciennes adresses, derrière la passerelle) |
| `GET /api/commun/donnees/export` · `POST /api/commun/donnees/import` (kit) | Mes données, format `multioutils-export/1` : dossiers, étiquettes, captures et clips (textes et réglages, sans les fichiers, jamais les jetons). L'import montre d'abord ce qu'il remplace et ne supprime rien. |
| `GET /sante` · `GET /statut` (kit) | État du site pour l'agent et le hub |

Les mises à jour passent par le panel de la Passerelle (agent) : le site n'a plus de
route de mise à jour à lui.

**Toujours ouverts sans connexion** (servis par le kit, le hub les laisse passer) :
`/manifest.webmanifest`, `/icones/…png`, `/sw.js` et l'interface commune `/commun/`.

Se déconnecter : dans Paramètres (lien commun du kit).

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
