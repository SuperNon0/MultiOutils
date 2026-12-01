# Mixeur par application (module Son)

Première version volontairement simple : **régler le volume de chaque application Windows séparément**, dans MultiOutils et sur un Stream Deck 15 touches. La soundboard, le micro, les groupes et le choix de sortie par application ne sont pas dans cette version (le premier brouillon complet reste sur la branche `codex/conception-audio`).

## Ce que ça fait

- **Page Son** : une carte par application qui joue du son (logo, volume, sourdine, sortie utilisée) et le volume général en haut. « Garder sur le Stream Deck » épingle une application même silencieuse.
- **Stream Deck** : l’action « Son : mixeur par application » ouvre le profil `profiles/multioutils-son` (15 touches). Colonne 1 : Retour / Suivante / Précédente. Puis une colonne par application : logo (appui = muet), + et − avec la jauge à cheval sur les deux touches. 4 applications par page, 3 si le volume général est affiché.
- Une application disparaît du Deck après 8 s de silence, sauf si elle est en sourdine ou gardée.

## Comment c’est fait

- `desktop-app/src/main/modules/audio/core-audio.ts` : appels directs aux interfaces Windows Core Audio (MMDevice, sessions audio, `ISimpleAudioVolume`, `IAudioEndpointVolume`) via koffi. Seules les sorties sont lues.
- `watch.ts` : **Windows n’est relu que tant que quelqu’un regarde** (page Son visible ou profil affiché sur le Deck), toutes les 400 ms. Chaque changement visible (volume, muet, application qui apparaît ou se tait) fait monter un numéro de révision. Le niveau instantané est ignoré.
- **Pas d’interrogation en boucle** : l’appli et le plugin demandent `wait(since)` / `GET /audio/state?since=N`. MultiOutils garde la demande ouverte jusqu’au prochain changement (25 s maximum). Quand rien ne bouge, il n’y a aucun échange, et le Deck ne redessine que les touches dont l’image a changé.
- Une action (Deck ou appli) relit Windows tout de suite et réveille l’autre côté.
- `/audio/state` et `/audio/control` refusent les requêtes venant d’un navigateur (`nativeOnly`).

## À essayer sur Windows

Lancer de la musique, une vidéo et Discord : vérifier les cartes, le volume et la sourdine dans la page Son et sur le Deck, puis 5 applications pour la page 2. Changer un volume dans le mixeur Windows et vérifier que la page et le Deck suivent.
