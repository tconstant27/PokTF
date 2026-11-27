# Pokémon Triforce — fan game

Fan game Pokémon 2D **non commercial**, jouable dans le navigateur, fait par et pour les membres de **Triforce Esport**.
Style Pokémon Noir/Blanc (Gen 5), Pokémon n°1 à 649, combats gérés par le simulateur de Pokémon Showdown.

> Pokémon © Nintendo / Game Freak / Creatures. Ce projet n'est ni affilié ni approuvé par ces sociétés.
> Moteur de combat : [Pokémon Showdown](https://github.com/smogon/pokemon-showdown) via [@pkmn/sim](https://github.com/pkmn/ps) (licence MIT).
> Graphismes et cartes : Pokémon Essentials (Maruno, Poccil, d'après Flameguru) et ses contributeurs. Les sprites des Pokémon sont à copier depuis ton dossier Essentials (voir plus bas).

---

## Lancer le jeu

Prérequis : [Node.js](https://nodejs.org) 20.19 ou plus récent (22 conseillé).

```bash
npm install
npm run dev
```

Puis ouvre l'adresse affichée (en général http://localhost:5173).

**Windows / PowerShell :** si tu as l'erreur « l'exécution de scripts est désactivée sur ce système », tape `npm.cmd install` et `npm.cmd run dev`. Pour régler le problème une fois pour toutes, lance :
`Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned`. Sinon, utilise l'Invite de commandes (`cmd`).

| Commande | Rôle |
|---|---|
| `npm run dev` | serveur de développement avec rechargement automatique |
| `npm run build` | construit le site statique dans `dist/` |
| `npm run preview` | teste le build en local |

### Commandes en jeu

| Action | Clavier | Tactile |
|---|---|---|
| Se déplacer | flèches (Maj enfoncé = courir) | croix |
| Parler / valider | Entrée, Espace ou Z | A |
| Menu / retour | X ou Échap | B |

Les boutons tactiles s'affichent automatiquement sur téléphone et tablette.

## Ce qu'il y a dans le jeu

- **Questionnaire de personnalité** façon Pokémon Donjon Mystère : 10 questions tirées au hasard parmi 20. Ta personnalité (Hardi, Timide, Malin…) détermine ton Pokémon de départ, parmi les starters des Gen 1 à 5 et Pikachu, ainsi que sa nature. On peut refaire le test.
- **Cartes issues de Pokémon Essentials**, converties pour le web : ta maison, Bourg-Départ, le laboratoire, la maison voisine, la Route 1 et sa maison, Cédolan avec son Centre Pokémon et son arène.
  - Portes animées, raccords entre cartes par les bords, sauts de corniche.
  - Herbes hautes avec rencontres sauvages.
  - Dresseurs qui te repèrent (Momo et Vincc sur la Route 1).
  - Soins chez ta mère et au Centre Pokémon.
  - Les portes des bâtiments pas encore convertis affichent « C'est fermé ».
- **Combats** avec les décors, les socles et les sprites de dresseurs d'Essentials, et les vraies règles Gen 5 calculées par Showdown. S'y ajoutent l'XP, les niveaux, les attaques, l'évolution, la capture, les objets et la fuite.
- **Menu de pause** (Pokémon, Sac, carte de dresseur, sauvegarde), **commandes tactiles** et **sauvegarde automatique** dans le navigateur.

## Ajouter les sprites des Pokémon (une seule fois)

Les sprites des Pokémon ne sont pas inclus dans le projet. Copie ces deux dossiers depuis ton dossier Pokémon Essentials :

```
Pokemon Essentials/Graphics/Pokemon/Front   ->   public/sprites/Front
Pokemon Essentials/Graphics/Pokemon/Back    ->   public/sprites/Back
```

Les noms de fichiers suivent ceux d'Essentials (`PIKACHU.png`). Un sprite manquant est remplacé par une silhouette avec le nom du Pokémon. Le format numéroté (`public/sprites/25.png` et `public/sprites/back/25.png`) marche aussi.

## Graphismes utilisés

| Dossier | Contenu | Origine |
|---|---|---|
| `public/tilesets/essentials/` | tuiles des cartes (découpées en images de 1024 tuiles max pour les téléphones) + autotiles pré-calculés | Essentials, via `scripts/convert-essentials.py` |
| `public/characters/` | planches de personnages 4×4 (joueur, PNJ, dresseurs, portes) | `Graphics/Characters` |
| `public/trainers/` | dresseurs en combat | `Graphics/Trainers` |
| `public/battlebacks/` | décors et socles de combat | `Graphics/Battlebacks` |
| `public/sprites/` | Pokémon (à copier, voir plus haut) | `Graphics/Pokemon` |

Pour donner un autre personnage d'Essentials à un PNJ ou à un dresseur, copie sa planche dans `public/characters/` et indique-la dans la fiche (`sprite: 'characters/NPC 12.png'`). Le joueur se règle dans `src/data/story.js` (`playerSprite`, `playerRunSprite`, `playerBattleImage`).

## Personnaliser le contenu (sans toucher au moteur)

Tout le contenu est dans `src/data/`. Les dossiers `maps/`, `trainers/` et `wild/` sont lus automatiquement.

| Fichier | Rôle |
|---|---|
| `story.js` | titre, nom de la région, sprites du joueur, argent et objets de départ, point de départ, crédits |
| `quiz.js` | questions, réponses, personnalités et starter associé à chacune |
| `maps/<id>.js` | **une fiche par carte** : nom, zone sauvage, décor de combat, PNJ et leurs répliques |
| `trainers/<id>.js` | **une fiche par dresseur** : nom, sprites, équipe, récompense, répliques |
| `wild/<id>.js` | **une fiche par zone** de rencontres : espèces, niveaux, probabilités |
| `items.js` | objets (prix, effet) |

### Ajouter un dresseur sur une carte

1. Crée `src/data/trainers/batou.js` :
   ```js
   export default {
     id: 'batou',
     name: 'Batou',
     title: 'Dresseur',
     sprite: 'characters/trainer_PSYCHIC_M.png',   // sur la carte
     portraitImage: 'trainers/PSYCHIC_M.png',      // en combat
     team: [
       { species: 'Elgyem', level: 9 },
       { species: 'Solosis', level: 10, moves: ['Psybeam', 'Rollout'] },
     ],
     reward: 900,
     dialogue: { intro: ['…'], defeat: ['…'], victory: ['…'] },
   };
   ```
   Copie les deux images depuis `Graphics/Characters` et `Graphics/Trainers` d'Essentials. Les champs `species` et `moves` prennent les noms anglais de Showdown ; le jeu les affiche en français.
2. Dans Tiled, ajoute un objet de **type `npc`** nommé `batou` sur la carte. Tu peux aussi ajouter `('batou', x, y)` dans `EXTRA_NPCS` du script de conversion.
3. Dans la fiche de la carte, ajoute `batou: { trainer: 'batou', facing: 'down', sight: 4 },`.

Un PNJ placé dans Tiled sans fiche n'apparaît pas en jeu. C'est volontaire : les PNJ de démonstration d'Essentials sont ignorés tant que tu ne leur as pas écrit de fiche.

## Cartes : Tiled et conversion depuis Essentials

Les cartes sont dans `public/maps/` au format **Tiled JSON**, avec des tuiles de **32×32**. Tu peux les ouvrir et les modifier dans [Tiled](https://www.mapeditor.org).

**Calques :**
- `sol`, `decor`, `decor2` : sous le joueur ;
- `dessus…` : au-dessus du joueur (toits, cimes des arbres) ;
- `collisions` : calque caché, chaque case peinte est bloquante. S'il est absent, le jeu utilise la propriété `collision` des tuiles ;
- `objets` : portes, PNJ, décors, panneaux.

**Propriétés de tuiles :** `herbes` (rencontres), `corniche` (saut vers le bas), `comptoir` (parler par-dessus), `collision`.

**Objets** (champ *Type* ou *Classe* dans Tiled) :

| Type | Propriétés |
|---|---|
| `warp` | `map` (carte d'arrivée, vide = « C'est fermé »), `x`, `y` (case d'arrivée) ou `spawn`, `facing` |
| `npc` | le nom = clé du PNJ dans la fiche de la carte |
| `deco` | `sprite` (planche), `frame` (0 à 15), `solide` |
| `spawn` | point d'arrivée nommé |
| `sign` | `texte` |

Les raccords entre cartes par les bords (village ↔ route) sont décrits dans `public/maps/connections.json`.

**Convertir d'autres cartes d'Essentials.** Essentials contient beaucoup d'autres cartes : villes, routes, grottes, Ligue… Pour en ajouter :

1. Installe Python, puis lance `pip install pillow rubymarshal`.
2. Ajoute les cartes voulues dans la liste `MAPS` en haut de `scripts/convert-essentials.py` (numéro Essentials → identifiant et nom). Les numéros sont visibles dans RPG Maker, ou dans `Data/MapXXX.rxdata`.
3. Lance `python scripts/convert-essentials.py "C:/chemin/vers/Pokemon Essentials v22"`.
4. Crée la fiche `src/data/maps/<id>.js` de chaque nouvelle carte.

Attention : relancer la conversion écrase les fichiers `.json` des cartes listées. Si tu as modifié une carte dans Tiled, retire-la d'abord de la liste.

## Déployer sur GitHub Pages

Le jeu est un site 100 % statique, avec des chemins relatifs : il fonctionne dans n'importe quel sous-dossier.

1. Pousse le projet sur un dépôt GitHub (branche `main`).
2. Dans le dépôt, va dans **Settings > Pages > Build and deployment > Source** et choisis **GitHub Actions**.
3. Le workflow `.github/workflows/deploy.yml` construit et publie le jeu à chaque push, à l'adresse `https://<ton-pseudo>.github.io/<nom-du-depot>/`.

Tu peux aussi faire `npm run build` et publier le contenu de `dist/`.

Tout le contenu de `public/` est publié avec le site, y compris les graphismes d'Essentials : partage le lien uniquement entre membres de l'asso.

## Structure du projet

```
├─ public/
│  ├─ maps/               cartes Tiled (.json) + connections.json
│  ├─ tilesets/           tuiles (essentials/)
│  ├─ characters/         planches de personnages
│  ├─ trainers/           dresseurs en combat
│  ├─ battlebacks/        décors de combat
│  └─ sprites/            sprites Pokémon à copier (Front/, Back/)
├─ scripts/               conversion Essentials, noms FR
└─ src/
   ├─ main.js             configuration Phaser
   ├─ scenes/             Title, Quiz (questionnaire), Overworld (carte), Battle (combat)
   ├─ battle/             pont avec Showdown, traduction FR, IA
   ├─ pokemon/            Pokédex, stats, XP, évolutions, sprites
   ├─ ui/                 dialogues, menus, menu de pause, commandes tactiles, interface de combat
   ├─ art/                personnages et portraits générés en code
   ├─ core/               sauvegarde, traductions
   ├─ styles/ui.css       style Noir/Blanc
   └─ data/               CONTENU : story, quiz, maps/, trainers/, wild/, items
```

## Pas encore fait

- L'arène, son puzzle, le champion, les badges et la boutique (prochaine étape).
- Les EV gagnés en combat, les évolutions par pierre, échange ou bonheur, les chromatiques.
