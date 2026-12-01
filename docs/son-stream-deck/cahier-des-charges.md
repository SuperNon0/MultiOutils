# Son dans MultiOutils · cahier des charges

**Proposition pour Windows 11 et Stream Deck 15 touches.** Le module **Son** réunit le mixeur, les entrées micro et les soundboards. MultiOutils gère l’audio du PC et les banques. Le logiciel Stream Deck gère les profils, les touches et leurs icônes. Les deux se synchronisent en local. L’application MultiOutils ne présente ni grille de touches ni écran de configuration du Deck.

[Maquette de l’application](maquette.html) · [Aperçu indépendant du Stream Deck](maquette.html#stream-deck) · [Kit Encre fourni](https://github.com/SuperNon0/MultiOutils/tree/claude/project-thread-aglmvh/kit-design)

## État du brouillon de développement

Le module **Son** figure dans la barre latérale de l’application. Il reprend ses composants Encre, ses icônes et ses réglages d’apparence. Il contient le mixeur par application, les commandes Windows du volume général et du micro, les groupes et les soundboards locales. Les fichiers importés sont copiés dans la bibliothèque. Les noms, symboles, volumes et l’ordre des sons sont enregistrés en base. La lecture locale fonctionne via une fenêtre de lecture dédiée, y compris lorsque la fenêtre principale est réduite.

Le plugin **0.13.0.0** ajoute l’action **Son : ouvrir un profil**. Dans Stream Deck, elle donne le choix entre Mixeur, Micro et audio PC ou Soundboards, avec accès direct à une banque en option. Le profil de 15 touches comprend les jauges verticales, le volume en pourcentage et les boutons de navigation personnalisables. Chaque page de sons conserve **Arrêt** en touche 15.

Pour cette première intégration, la sortie observée s’affiche dans le panneau de piste et le bouton **Changer dans Windows** ouvre le mixeur Windows. Sur le Deck, l’appui long sur le logo donne accès au même réglage. La sélection directe de deux sorties, la duplication sur les deux casques et la diffusion des clips dans un appel restent des étapes à valider. Les icônes de clips acceptent actuellement un symbole ou un emoji. La réutilisation des créations de l’atelier reste à relier.

Avant de valider sur Windows, vérifier le choix du microphone et la réaction au bouton physique du casque, puis lancer cinq flux pour vérifier le passage en page 2 du Deck. Importer douze clips dans une banque, changer leur ordre dans MultiOutils et vérifier l’ordre et la touche Arrêt sur les deux pages. La fiche distincte regroupe les autres fonctionnalités proposées. [Fiche des fonctionnalités](fiche-fonctionnalites.md)

## Ce que la relecture change

La branche principale examinée est **0.19.1** (`c87bfc3`). Depuis la 0.19.0, elle corrige le retour des zones sur leur écran et affine le lanceur Verre. Le plugin reste en **0.12.2.0**. Ses changements récents ajoutent le panneau Lumière Home Assistant, les icônes à deux états et les couleurs de la pipette. Le panneau Lumière fournit déjà le modèle technique utile ici : ouvrir un profil embarqué, gérer l’appui long et redessiner les touches dont l’image a changé. L’atelier sait déjà rendre et réutiliser une icône personnalisée. Le volume du lanceur Spotify ne pilote que Spotify, via son API.

Sur cette base, les 350 tests exécutés, la vérification TypeScript et les compilations de l’application, du serveur et du plugin passent. Le test natif d’extraction d’icônes Windows est ignoré sous Linux. Les essais de la maquette dans Chromium couvrent la pagination, les volumes, le muet, l’appui long, la sauvegarde d’une icône, l’import et la lecture d’un son et les thèmes Encre clair et sombre. La révision vérifie aussi la séparation des deux vues, le choix du micro et la jauge partagée.

Le paquet **Elgato Volume Controller 2.0.5.201** fourni contient un profil automatique pour le Stream Deck standard et des variantes pour d’autres appareils. Il sert de référence d’usage. Le dessin des commandes et leur organisation suivent la grille demandée et le kit MultiOutils.

La page Son réutilise Encre, le mode clair/sombre/automatique et l’accent de l’application. La grille de touches utilise la même palette et garde un contraste lisible sur le matériel. Le style Verre est hors périmètre de cette première version.

## Mixeur et écran de contrôle

Les pistes s’affichent sous forme de petits blocs rectangulaires de gauche à droite. Chaque bloc indique le nom de l’application, son logo, son volume et son groupe ou son état. Un clic ouvre le panneau de réglages à droite. Sur une fenêtre étroite, les blocs passent sur plusieurs rangées et le panneau s’ouvre en dessous. Les flèches du panneau passent à la piste précédente ou suivante parmi les pistes visibles.

Dans le panneau, on peut régler le volume, couper ou rétablir le son, choisir une sortie ou un groupe et épingler la piste. Le verrouillage protège le volume, la sourdine et la sortie des modifications depuis MultiOutils et son profil Stream Deck jusqu’au déverrouillage. L’épinglage garde la piste visible. Dans la maquette, le verrouillage dure jusqu’au rechargement de la page. Le volume général contrôle la sortie sélectionnée.

Les niveaux d’activité et les volumes sont deux mesures distinctes. Le niveau suit le signal, tandis que le réglage de volume reste en place pendant les silences. Les applications sans logo ont une initiale de secours. Les sessions d’une même application se regroupent par identité stable, avec une vue détaillée dans l’application si elles utilisent des sorties différentes. Plusieurs onglets d’un navigateur peuvent partager la même session Windows.

Une nouvelle application apparaît dès qu’elle émet. Après **8 secondes** de silence (réglable), elle disparaît du Deck. Les applications **épinglées** restent disponibles. Une application que tu mets en sourdine reste accessible pour pouvoir la réactiver, jusqu’à fermeture de sa session ou retrait manuel. L’ordre reste stable pendant un geste et une application garde sa place tant qu’elle est visible. Si des flux disparaissent et que la page courante devient vide, retour à la dernière page existante. La liste PC peut aussi montrer les sessions silencieuses.

### Groupes de pistes

Le mixeur s’inspire du fonctionnement par pistes de Wave Link, avec la présentation Encre. Chaque application garde son propre volume. On peut afficher toutes les pistes ou filtrer par groupe. L’utilisateur peut créer un groupe, déplacer une piste vers un autre groupe ou la laisser « Sans groupe ». L’affectation est sauvegardée par application. Une piste silencieuse peut rester visible dans la vue de toutes les pistes tant que sa session est ouverte.

Par défaut, Discord et TeamSpeak vont dans **Vocal**. Les exécutables identifiés dans une bibliothèque Steam vont dans **Jeux**. Le classement d’un jeu doit se baser sur les installations et exécutables détectés, avec une proposition manuelle en cas de doute. Une affectation manuelle a priorité. Les nouvelles sessions d’une application reprennent le groupe mémorisé. La première version utilise les groupes pour organiser l’affichage. Un contrôle de volume par groupe reste une extension.

[Référence Wave Link](https://www.elgato.com/us/en/s/wave-link)

## Profil Mixeur sur 15 touches

Numérotation de gauche à droite. La première colonne ne sert qu’à naviguer. Un bloc d’application prend trois touches verticales.

| | Navigation | Application 1 | Application 2 | Application 3 | Application 4 |
|---|---|---|---|---|---|
| Haut | **1** Retour au profil d’origine | **2** Logo · muet · sortie | **3** Logo | **4** Logo | **5** Logo |
| Milieu | **6** Suivante si disponible | **7** Monter et afficher le % | **8** +5 % | **9** +5 % | **10** +5 % |
| Bas | **11** Précédente si disponible | **12** Baisser | **13** −5 % | **14** −5 % | **15** −5 % |

- **1 à 4 flux** : une page. Le cinquième affiche la flèche en touche 6. En page 2, la touche 11 revient en page 1. Une touche de navigation indisponible est noire et inactive.
- **Volume général** : action autonome à placer sur le profil habituel, ou colonne fixe optionnelle dans le mixeur. Avec cette colonne, trois applications par page et une flèche dès la quatrième. Le pas par défaut est de cinq points de volume et se règle côté Stream Deck. Une jauge verticale se prolonge sur les deux touches et se remplit du bas vers le haut. La touche du haut montre aussi le volume en pourcentage. La jauge est découpée en deux images alignées sur le matériel.
- **Appui bref sur le logo** : bascule muet. **Appui long (500 ms)** : ouvre le choix des sorties, sans déclencher le muet en fin d’appui. L’identité de l’application est capturée dès le début du geste, même si la liste évolue.
- **Retour, précédente, suivante** : choisis une icône ou une image dans les réglages de l’action du logiciel Stream Deck. Un son de la bibliothèque peut aussi réutiliser l’icône choisie dans MultiOutils. Les trois choix se sauvegardent séparément et se réutilisent après redémarrage. Le profil conserve ses raccourcis si l’image a été supprimée, grâce à l’icône par défaut.

### Sorties 1 et 2

Dans **Son → Sorties**, tu associes deux périphériques Windows à des noms lisibles, par exemple « Casque principal » et « Casque USB ». Par appui long, le mixeur affiche une page temporaire avec **1 Annuler**, **2 Sortie 1**, **3 Sortie 2** et **15 Toutes les pistes**. La touche 15 sélectionne le périmètre. La touche de sortie applique ensuite le choix aux pistes actuellement visibles et déverrouillées, y compris sur les autres pages. Les futures pistes et la sortie générale de Windows conservent leurs réglages. La maquette propose aussi **4 Les deux casques**, en simulation. La duplication simultanée demande un moteur audio et une validation supplémentaire. Le choix de la sortie unique demande à Windows de diriger cette application vers la sortie choisie, puis l’interface affiche la sortie effectivement observée. Dans MultiOutils, on dispose aussi de « Suivre Windows » pour enlever une affectation.

L’identifiant Windows du périphérique est mémorisé. Une sortie débranchée est grisée et le réglage conservé. La sortie par défaut globale ne change pas en déplaçant une seule application. Le changement de sortie peut être immédiat ou nécessiter une relance de la lecture selon l’app. Si Windows ne confirme pas la nouvelle sortie, le profil indique « En attente » ou renvoie vers son mixeur.

**Validation technique indispensable.** Core Audio expose la liste des sessions, le volume, le muet, les niveaux et les périphériques. L’affectation persistante par application n’est pas couverte par les interfaces Core Audio publiques utilisées pour ce mixeur. Il faut valider le routage automatisé sur la version Windows visée et avec des applications réelles. Le repli supporté ouvre le mixeur Windows pour terminer l’affectation manuellement. L’interface doit rester honnête sur la disponibilité du contrôle.

## Micro et audio PC

Le profil Micro présente deux colonnes indépendantes. La colonne Micro contrôle le muet et le **niveau d’entrée −/+**. La colonne Audio PC contrôle le muet et le **volume de sortie −/+**. Dans Son → Micro et audio PC, le choix initial « Par défaut de Windows » suit le périphérique de capture par défaut et affiche son nom. On peut fixer une entrée précise, par exemple un micro USB. Si elle disparaît, afficher « Débranché » et garder le réglage. Une application comme Discord peut avoir sa propre entrée. Pour que le bouton agisse sur le micro utilisé en appel, vérifier qu’elle a sélectionné la même entrée. Un changement exécuté dans Windows met à jour l’état des touches.

**Sourdine native et bouton du casque.** Appeler `IAudioEndpointVolume::SetMute` sur l’entrée Windows sélectionnée, et observer ses changements avec `IAudioEndpointVolumeCallback`. Si le bouton de ton Logitech G Pro X met à jour le même état exposé par Windows, le bouton dans MultiOutils et la touche du Deck se mettent à jour sans action supplémentaire. Si le casque coupe le signal dans le matériel, le changement peut ne pas être exposé. Tester ton modèle et ta connexion. Le silence seul est insuffisant pour déterminer si le micro est coupé.

L’icône micro de Windows indique qu’une application utilise le micro. Windows peut la laisser affichée pendant que l’entrée est en sourdine et que Discord la garde ouverte. Le produit utilise la sourdine Windows et peut proposer, en complément, une pastille d’état MultiOutils dans la zone de notification. La maquette simule cet affichage et le bouton du casque.

[Contrôle natif de la sourdine](https://learn.microsoft.com/en-us/windows/win32/api/endpointvolume/nf-endpointvolume-iaudioendpointvolume-setmute) · [Notifications de changement](https://learn.microsoft.com/en-us/windows/win32/api/endpointvolume/nn-endpointvolume-iaudioendpointvolumecallback) · [Indicateur de confidentialité Windows](https://support.microsoft.com/en-us/windows/windows-camera-microphone-and-privacy-a83257bc-e990-d54a-d212-b5e41beba857)

Option à traiter à part si « audio du micro » désigne le **retour casque du micro** ou le **son injecté dans Discord**. Ce sont des circuits différents. Une commande de retour casque dépend du matériel ou d’un chemin de monitoring MultiOutils. L’injection du son de la soundboard comme entrée nécessite une entrée virtuelle configurée explicitement.

## Soundboards

Le module vise l’usage soundboard de Voicemod. Les fichiers, banques, volumes et icônes restent locaux et fonctionnent sans compte. Le périmètre couvre les extraits sonores et le micro naturel. Le logiciel ne dépend pas de Voicemod.

- Dans Son, créer et nommer une banque, importer des fichiers WAV, MP3 ou OGG, écouter un extrait, choisir le nom, l’image et le volume de chaque son. Le fichier est copié dans la bibliothèque locale pour rester disponible après déplacement de l’original.
- La touche **Soundboards** ouvre toujours la liste des banques. Ouvrir une banque affiche ses sons. « Studio » est une banque d’exemple, et Bip, Signal et Fin sont ses sons. Une action sur le Deck peut démarrer directement sur la banque choisie. Chaque page d’une banque propose jusqu’à **11 sons**. La touche **1** revient aux banques, **6** ouvre la suivante, **11** revient à la précédente et **15** arrête la lecture sur toutes les pages.
- Les sons sont présentés en carrés nommés. Cliquer ouvre un panneau à droite pour modifier le nom, le volume et l’icône ou écouter un extrait. L’ordre initial est celui de l’ajout. Pour le modifier, maintenir le clic sur un carré, le glisser et le relâcher sur sa nouvelle position. L’ordre se sauvegarde et le profil Stream Deck le reprend sur toutes ses pages.
- Au lancement, jouer sur la sortie choisie par banque (ou la sortie Windows). Une touche arrête les sons de la banque. Proposition par défaut : un seul son à la fois, plus un réglage pour autoriser les superpositions. Éviter les écarts de niveau avec une écoute de contrôle et un gain par son.
- Pour illustrer un bouton : choisir un symbole de l’atelier, saisir un emoji avec le clavier système, ou importer une image. Une carte 144 × 144 est rendue localement avec le fond, le symbole et le nom courts choisis. Une bibliothèque complète d’emojis avec recherche et catégories peut venir ensuite.

### Installation et mise à jour

Livrer le profil Son avec la mise à jour du plugin MultiOutils, en réutilisant son paquet `.streamDeckPlugin`. Le logiciel Stream Deck installe le paquet et peut demander de confirmer le profil au premier lancement. MultiOutils fournit le service audio et la bibliothèque. La configuration du profil, les raccourcis et les icônes de navigation se font ensuite dans le logiciel Stream Deck.

Une fois installé, le profil reçoit les ajouts et changements de banques par la connexion locale. Ajouter un son ou une banque ne demande aucune réinstallation. Les mises à jour conservent la bibliothèque et les réglages. Le plugin signale si l’application est fermée ou si les versions sont incompatibles. Le contrôle de version et l’installation du paquet réutilisent le circuit de mise à jour existant. [Code du programme d’installation du plugin](../../desktop-app/src/main/streamdeck-plugin.ts#L45)

### Écoute et diffusion dans un appel

| Usage | Parcours prévu |
|---|---|
| Écouter dans ton casque | Importer ou choisir un son, puis le lancer depuis une touche. MultiOutils joue le fichier sur la sortie de la banque. |
| Faire entendre le son dans Discord | Mélanger le micro naturel et le son lu, puis présenter ce mélange comme **entrée virtuelle** à Discord. Choisir cette entrée une fois dans Discord. Le retour dans le casque reste indépendant. |

Une piste audio n’a pas besoin d’être créée pour chaque son. En local, un fichier importé suffit. Pour un appel, la piste supplémentaire est le **périphérique d’entrée virtuel** partagé par le micro et la soundboard. Réutiliser d’abord un périphérique virtuel compatible déjà présent ou sélectionner une solution distribuable. Un périphérique dédié MultiOutils impliquerait un composant signé, une installation Windows séparée et potentiellement une validation administrateur. La mise à jour du plugin seule ne peut pas créer cette entrée.

L’arrêt coupe uniquement les clips. Le micro naturel garde son état et ses réglages. Tester la reprise après veille, déconnexion du casque et mise à jour, ainsi que le gain et l’absence de retour en boucle dans un appel.

Le SDK Elgato permet au plugin d’ouvrir ses **profils distribués**. Il n’autorise pas le changement vers n’importe quel profil utilisateur par son nom. Le profil dynamique s’appuie donc sur des touches préinstallées dont le plugin change le contenu. L’ajout d’une banque apparaît automatiquement **dans** le profil Soundboards. Un fichier de profil par banque, importable manuellement, serait une option distincte.

## Architecture proposée et étapes

1. **Socle Windows et mixeur PC.** Créer un module Son et un adaptateur Core Audio isolé du processus qui dessine l’interface. Énumérer les sorties et les entrées avec MMDevice, suivre les sessions avec `IAudioSessionManager2`, piloter leur son via `ISimpleAudioVolume` et le périphérique avec `IAudioEndpointVolume`. Suivre les événements pour les changements et mesurer les niveaux à fréquence limitée, surtout quand une vue audio est visible. La maquette valide les gestes et l’ordre des touches.
2. **Mixeur Stream Deck.** Reprendre la mécanique du panneau Lumière dans un profil audio. État par appareil, état audio partagé, rafraîchissement des seules touches modifiées. Ajouter un appairage pour écrire sur le pont local, afficher un état clair si MultiOutils est fermé, et revenir au profil d’origine par l’API Elgato.
3. **Sorties et micro.** Tester le routage Discord, navigateur et lecteur, y compris deux sorties USB puis déconnexion/reconnexion. Mettre en place le repli Windows et les actions micro/audio indépendantes.
4. **Soundboards et éditeur d’icônes.** Ajouter la bibliothèque locale, la lecture et les banques dynamiques. L’entrée micro virtuelle peut rester une extension après validation du flux d’écoute local.

### Recette sur le véritable matériel

Vérifier 0, 1, 4, 5 puis 9 flux. Vérifier la disparition après silence, une application muette à réactiver, une disparition pendant un appui et une page qui se vide. Tester le dernier état des icônes après relance et le retour au profil précédent. Tester changement de son depuis Windows, deux Decks ouverts, casque débranché, mise en veille du PC, app fermée et reprise. Contrôler la charge CPU avec de nombreuses sessions et l’absence de rafraîchissement permanent de toutes les touches. Tester une banque importée, le changement de sortie, l’arrêt des sons et un fichier d’origine supprimé.

[SDK Elgato · Profils](https://docs.elgato.com/streamdeck/sdk/guides/profiles/) · [Microsoft · Sessions audio](https://learn.microsoft.com/en-us/windows/win32/coreaudio/audio-sessions) · [Microsoft · Gestionnaire de sessions](https://learn.microsoft.com/en-us/windows/win32/api/audiopolicy/nn-audiopolicy-iaudiosessionmanager2) · [Microsoft · Paramètres Windows](https://learn.microsoft.com/en-us/windows/apps/develop/launch/launch-settings-app)

### Propositions pour après la première version

| Proposition | Ce que ça apporterait |
|---|---|
| Favoris et recherche de sons | Retrouver rapidement un clip à l’intérieur d’une grande banque. |
| Raccourci clavier pour quelques sons | Jouer ou arrêter un son même si le Stream Deck est occupé par un autre profil. |
| Niveau homogène entre les sons | Éviter qu’un clip très fort couvre la voix, avec aperçu avant d’appliquer la correction. |
| Sauvegarde et export des banques | Déplacer les sons, leurs icônes et leur ordre vers un autre PC, ou les restaurer ensemble. |
| Volume et sourdine de groupe | Baisser Jeux pendant un appel tout en gardant l’équilibre entre les applications du groupe. |

Pour commencer le développement, je recommande le mixeur de sessions et la sourdine native, puis le profil de 15 touches et la soundboard locale. La diffusion dans un appel et la détection du bouton du casque doivent être validées sur Windows avant de s’engager sur leur fonctionnement exact.

### Aperçu de la maquette

Les logos de démonstration viennent de [Simple Icons](https://simpleicons.org/). Les deux vues utilisent les polices, jetons et symboles du kit Encre fourni. Dans la maquette, les flux et le routage Windows sont simulés, tandis que les sons importés sont lus par le navigateur.

Vérifications dans Chromium. Import d’un WAV, lecture et arrêt, édition dans le panneau latéral, glisser-déposer à la souris, conservation du tri après rechargement, reprise du tri dans la banque du profil et navigation entre les pages.

Captures de l’application. [Mixeur](apercu.png), [Mixeur sur téléphone](apercu-mixeur-mobile.png), [Micro et audio PC](apercu-micro.png), [Soundboards](apercu-soundboards.png), [Groupes](apercu-groupes.png), [Sorties](apercu-reglages.png).

Captures du profil séparé : [Jauges et pages](apercu-stream-deck.png), [Choix de sortie](apercu-routage.png), [Banque de sons sur le Deck](apercu-deck-soundboards.png).
