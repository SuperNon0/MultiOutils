# MultiOutils

**Boîte à outils modulaire pour Windows**, centrée d'abord sur la **capture et la gestion
d'écran** (capturer, éditer/annoter, ranger, partager) — et conçue pour accueillir
d'autres outils par la suite. Accès distant optionnel via un serveur auto-hébergé.

> ✅ **Les 7 phases du CDC sont développées** : captures complètes + raccourcis +
> tray (1), éditeur Konva avec ré-édition (2), bibliothèque avancée — dossiers,
> tags, favoris, recherche, corbeille (3), mises à jour par bouton + installeur
> auto à chaque tag (4), serveur auto-hébergé + envoi explicite (5), plugin
> Stream Deck (6), pipette de couleur & OCR (7).
> **Depuis la v0.2.0** : module **Presse-papiers** (historique des Ctrl+C, épingle,
> purge auto réglable) + **partage iPhone → PC** via le menu Partager
> ([guide](docs/guide-iphone.md)).
> Décisions techniques : [`docs/06`](docs/06-decisions-techniques.md).

## 🚀 Développer / lancer depuis les sources

```bash
git clone https://github.com/SuperNon0/MultiOutils.git
cd MultiOutils
npm install         # installe tout le monorepo (workspaces)
npm run dev:app     # lance l'app Electron en mode développement
npm test            # tests · npm run typecheck · npm run build:app
```

## 📖 Par où commencer

| Je veux… | Aller à |
|---|---|
| La **vue d'ensemble** (jolie) | [`CDC.html`](CDC.html) (ouvrir dans un navigateur) · [`CDC.md`](CDC.md) |
| La **spec détaillée pour développer** | [`docs/`](docs/) → [`docs/README.md`](docs/README.md) |
| **Lancer** le logiciel et le site (1ʳᵉ fois) | [`docs/02-demarrage.md`](docs/02-demarrage.md) |
| **Installer le serveur** (Proxmox / Docker) | [`install/`](install/) → [`install/README.md`](install/README.md) |
| **Partager depuis l'iPhone** (menu Partager) | [`docs/guide-iphone.md`](docs/guide-iphone.md) |

## 🧩 Contenu prévu (monorepo)

- `desktop-app/` — application Electron (capture, éditeur, bibliothèque, modules)
- `server/` — serveur auto-hébergé + interface web (consultation à distance), branché au panel de la Passerelle (kit, agent, interface commune)
- `streamdeck-plugin/` — plugin Stream Deck

## ✨ Grandes lignes

- Capture plein écran / zone / fenêtre / multi-écran / différée, raccourcis globaux
- Éditeur : formes, flèches, texte, flou, numérotation d'étapes, undo/redo
- Bibliothèque : **dossiers, tags, favoris**, recherche, corbeille
- Lancement au démarrage, system tray, **mise à jour par bouton** depuis GitHub
- **Accès distant** auto-hébergé (Proxmox, derrière la passerelle Authentik de super-nono.cc : `https://multioutils.super-nono.cc`), envoi à la demande
- Bonus : OCR, pipette de couleur
- **Architecture modulaire** : ajouter un nouvel outil sans toucher aux autres

## 📄 Licence

À définir.
