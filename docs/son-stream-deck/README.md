# Reprise du module Son

Cette branche part de MultiOutils 0.19.1 (`c87bfc3`). Elle contient le premier développement du module **Son** pour Windows et du profil **Son MultiOutils** pour Stream Deck 15 touches. Le plugin passe en 0.13.0.0.

- [Cahier des charges et état du développement](cahier-des-charges.md)
- [Fiche des fonctionnalités à ajouter](fiche-fonctionnalites.md)
- [Maquette interactive du mixeur](maquette.html) et [maquette du profil Stream Deck](maquette.html#stream-deck)

## Points d’entrée

- [Écran Son](../../desktop-app/src/renderer/src/modules/audio/AudioPanel.tsx) et [styles](../../desktop-app/src/renderer/src/modules/audio/audio.css). Les cartes et le panneau latéral reprennent les composants Encre et suivent Réglages → Apparence. Les réglages du profil restent dans le logiciel Stream Deck.
- [Contrôle Windows](../../desktop-app/src/main/modules/audio/core-audio.ts), [stockage des banques](../../desktop-app/src/main/modules/audio/library.ts) et [lecture des sons](../../desktop-app/src/main/modules/audio/sound-player.ts).
- [Actions du plugin](../../streamdeck-plugin/src/audio/actions.ts) et [répartition des touches](../../streamdeck-plugin/src/audio/layout.ts).

## Vérifications et reprise

`npm run typecheck`, `npm test`, `npm run build:app` et `npm run build -w streamdeck-plugin` ont réussi. Les 358 tests exécutés passent, dont ceux du profil de 15 touches. Un test natif préexistant est ignoré sous Linux. L’interface compilée a été essayée dans Chromium avec des données audio simulées. La CLI officielle Elgato a validé le paquet du plugin.

Sur Windows, essayer le volume d’une application, la sourdine du micro et le bouton physique du Logitech G Pro X. Sur le Deck, vérifier les deux pages du mixeur avec cinq flux, puis ouvrir une banque de douze sons et vérifier l’ordre après un glisser-déposer ainsi que l’arrêt en touche 15 sur les deux pages.

Le changement de sortie par application ouvre actuellement le mixeur Windows. La sélection directe de sorties sur le Deck, la diffusion simultanée sur deux casques et l’envoi des sons dans un appel restent à développer. La soundboard accepte des symboles ou emojis dans les clips. Son intégration avec l’atelier d’icônes reste à relier.

## Mises à jour en direct (révision Claude)

Le premier brouillon relisait tout l’état audio en boucle : le plugin toutes les 0,65 s, la page Son toutes les 0,5 s, même sans changement. Désormais :

- [`watch.ts`](../../desktop-app/src/main/modules/audio/watch.ts) ne relit Windows que tant que quelqu’un regarde (page Son visible ou profil Son affiché sur le Deck). Chaque changement visible fait monter un numéro de révision. Le niveau instantané n’en fait pas partie, seul le passage actif/silencieux compte.
- La page et le plugin demandent `wait(since)` / `GET /audio/state?since=N` : MultiOutils garde la demande ouverte jusqu’au prochain changement (25 s maximum). Sans changement, aucun échange, et le Deck ne redessine que les touches modifiées.
- Une action (Deck ou appli) relit Windows tout de suite et réveille l’autre côté.
- Le chemin des exécutables est gardé d’une lecture à l’autre.

Étape suivante possible, après les essais sur Windows : écouter les notifications de Windows (`IAudioSessionNotification`, `IAudioEndpointVolumeCallback`) pour ne plus relire du tout pendant l’affichage.
