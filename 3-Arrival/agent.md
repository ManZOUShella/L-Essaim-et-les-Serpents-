# 3-Arrival

Prototype « serpent + pommes + serpents errants + essaims de souris » : la boucle principale est dans `sketch.js` ; la logique est répartie sur plusieurs modules (pas un seul fichier).

---

## 1. Entités

| Entité | Classe / fichier | Classe de base |
|--------|------------------|----------------|
| Serpent joueur | `SnakeJoueur` — `snakeJoueur.js` | `Vehicle` |
| Serpents errants (plusieurs) | `SnakeWander` — `snakeWander.js` | `Snake` → `Vehicle` |
| Souris (individus) | `BoidSouris` — `boidsSouris.js` | `Boid` (`boid.js`, parallèle à `Vehicle`) |
| Pommes | Objet retourné par `createApple()` (`sketch.js`) | Pas de mouvement, pas un `Vehicle` |

Corps des serpents : `HeadSnake` et `BodySegment` dans `snake.js` sont des sous-classes de `Vehicle`.

---

## 2. Steering / comportements (implémentés)

### `SnakeJoueur`

- **Avance continue** : la vitesse cible pointe de la tête vers la souris, norme fixée à `maxSpeed` (curseur vitesse) ; après `update()`, `vel.setMag(maxSpeed)` chaque frame.
- **Virage** : `desired = normalize(souris − tête) * maxSpeed`, `steer = desired − vel`, limité par `maxForce` (curseur direction).
- **Souris** : dans le rayon de perception, `seek` faible vers la souris la plus proche (`getVehiculeLePlusProche`).
- **Bords** : `Vehicle.edges()` (wrap écran).
- **Pas d’évitement automatique des serpents** : les interactions avec les errants passent par les **règles de collision**, pas par une force `avoid`.

### `SnakeWander` (tête `HeadSnake`)

- **Proie** : `getClosestPreyForWander` — souris ou pomme la plus proche dans le rayon ; loin : `seek`, près : consommation (`wanderSnakeTryEat`).
- **Sans proie** : `wander()` + `boundaries()`.
- **Évitement des autres serpents** : `wanderObstaclesExcluding(this)` + `head.avoidObstacles(obs)`, pondération `snakeAvoidWeight` (voir `snakeWander.js`).
- **Corps** : chaque anneau `arrive` vers le précédent, `followDistance` court ; `wrapAll` pour le wrap global.
- **Croissance** : compteurs pommes / souris ; tous les **8** « morsures », `addSegment` (plus lent que le joueur sur les pommes).

### `BoidSouris` / `Boid.flock`

- **alignment / cohesion / separation / boundaries / avoid** ; obstacles dynamiques via `buildDynamicObstacles(snakeJoueur, snakeWanders)` (têtes + corps de tous les serpents).
- Paramètres dans le constructeur de `boidsSouris.js` (`perceptionRadius`, poids, etc.) ; `boundariesWeight` dans la classe parente `Boid`.

### `Vehicle` (`vehicle.js`)

- Forces et comportements de base : `seek`, `arrive`, `wander`, `boundaries`, `avoidObstacles`, `pursue`, `evade`, `applyForce`, `update`, `edges`, etc.  
- **Note** : le flocking est implémenté dans **`Boid`**, pas fusionné dans `Vehicle` (écart possible avec l’énoncé « tout est `Vehicle` » ; choix volontaire, structure type Shiffman).

---

## 3. UI — curseurs (`sketch.js` / `setup`)

1. **Vitesse joueur** → `snakeJoueur.maxSpeed`  
2. **Force de direction** → `snakeJoueur.maxForce`  
3. **Serpents errants** → nombre dans `snakeWanders`, plage **2–8** (`syncSnakeWanders`)

**Essaims de souris** : pas de curseur ; effectifs et densité réglés par constantes (section suivante).

---

## 4. Constantes réglables (`sketch.js`, etc.)

| Constante | Rôle |
|-----------|------|
| `APPLE_INITIAL_COUNT` / `APPLE_MAX_ON_FIELD` | Nombre initial de pommes et plafond sur le terrain |
| `APPLE_BONUS_EXTRA_MIN` / `MAX` | Nombre aléatoire de pommes bonus par prise |
| `SCORE_APPLE` / `SCORE_RAT` / `SCORE_WANDER_KILL` | Points |
| `SNAKE_JOUEUR_INITIAL_LENGTH` | Longueur initiale du joueur (segments) |
| `WANDER_BODY_LENGTH` / `WANDER_FOLLOW_DISTANCE` / `WANDER_FIXED_MAX_SPEED` | Corps errant, espacement, vitesse fixe |
| `BOIDS_SOURIS_NUM_GROUPS` / `PER_GROUP` / `CELL_MARGIN` | Nombre d’essaims, souris par essaim, marge des cellules |

---

## 5. Règles de jeu

### Pommes

- Distance tête–pomme inférieure à la somme des rayons → `SCORE_APPLE`, `grow(1)`, `respawn`, puis `spawnBonusApples` aléatoire (sans dépasser `APPLE_MAX_ON_FIELD`).

### Souris

- Tête assez proche de la souris la plus proche → `SCORE_RAT`, `eatRatReward()` (actuellement **allongement** `grow(1)`), retrait du boid du groupe (`splice`).

### Joueur vs errants (`resolveAllSnakeCollisions`)

- **Tête joueur touche le corps d’un errant** → **Game Over** (particules + arrêt de la boucle de jeu).  
- **Tête errante touche le corps du joueur** (pas la tête) → cet errant est **retiré**, **réapprovisionnement** jusqu’au nombre du curseur ; **récompense de frag** : `SCORE_WANDER_KILL`, `applyWanderKillReward()` (rayon plafonné, teinte, luminosité, `grow(1)`, `wanderKills++`).  
- **Tête contre tête** : comparaison des vitesses d’approche le long de la ligne des centres ; l’**intrus** perd ; intrus joueur → Game Over ; intrus errant → même récompense de frag ; égalité selon l’implémentation : errant retiré + récompense joueur.  
- **Collisions errant–errant** : uniquement règles entre serpents, **pas** de points de frag pour le joueur.

### Autres touches

- **R** : nouvelle partie (score à zéro, serpent, pommes, essaims, errants alignés sur le curseur).  
- **D** : bascule `Vehicle.debug`.  
- **S / T** : bascule entre modes `text` et `snake` (héritage de l’exemple ; défaut `mode === "snake"`).

---

## 6. Ordre de chargement des scripts

Fichier **`index.html`** à la **racine du dépôt**, avec `<base href="3-Arrival/">` pour résoudre scripts, CSS et `./assets/` vers le dossier `3-Arrival/`.

`vehicle.js` → `snake.js` → `snakeWander.js` → `snakeJoueur.js` → `boid.js` → `boidsSouris.js` → `sketch.js`

---

## 7. Cohérence avec l’énoncé du cours (bref)

- **Plusieurs steerings** : joueur (vitesse constante + virage + seek souris), errants (wander / boundaries / avoid / seek), souris (flock complet) — **OK**.  
- **« Tous les objets animés héritent de `Vehicle` »** : les souris sont des **`Boid`** — **pas** des `Vehicle` ; à mentionner en soutenance ou à refactoriser si l’énoncé est strict.  
- **« Comportements de base uniquement dans `Vehicle` »** : le flocking est dans **`Boid`** — même remarque.

---

## 8. Où régler quoi

| Besoin | Fichier |
|--------|---------|
| Apparence joueur / récompense frag | `snakeJoueur.js` (`applyWanderKillReward`, `show`, HSB) |
| Intensité d’évitement des errants | `snakeWander.js` — `snakeAvoidWeight` |
| Flock des souris | `boidsSouris.js` — poids et `perceptionRadius` ; `boid.js` — `boundariesWeight` |
| Effectifs et scores | constantes en tête de `sketch.js` |
