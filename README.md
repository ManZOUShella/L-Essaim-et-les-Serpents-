# Projet steering — L’Essaim et les Serpents 

Ouvrir **`index.html`** à la **racine du dépôt** (Live Server sur le dossier du repo, ou double-clic). Un raccourci redirige depuis `3-Arrival/index.html`.
Youtube: https://youtu.be/oSNBW_i9Irw

---

## Mon expérience

J’ai orienté le prototype vers des **serpents** parce que pour moi c’est un cas où les steering se voient bien : tête qui **seek** ou **wander**, corps qui **arrive** derrière, et côté « foule » les souris en **flock**. Ça reste lisible à l’écran sans être qu’un point qui fonce vers une cible.

---

## Comportements utilisés

- **Joueur** (`SnakeJoueur`, `Vehicle`) : avance à vitesse quasi constante vers la souris (steering type « direction cible »), plus un **seek** léger vers la souris (boid) la plus proche ; **edges** pour le wrap.
- **Errants** (`SnakeWander`) : **seek** pomme/souris dans un rayon, sinon **wander** + **boundaries** ; **avoidObstacles** sur les autres serpents ; corps en **arrive** maillon par maillon.
- **Souris** (`BoidSouris` / `Boid`) : **alignment**, **cohesion**, **separation**, **boundaries**, **avoid** sur les serpents (obstacles dynamiques).

Les détails fichiers / constantes sont dans **`3-Arrival/agent.md`**.

---

## Comment je les ai réglés

- Deux curseurs pour le joueur : **vitesse** → `maxSpeed`, **force de virage** → `maxForce`.
- Nombre d’errants : troisième curseur (2–8).
- Flock des souris : surtout dans **`boidsSouris.js`** (poids, `perceptionRadius`, `avoidWeight`) et constantes en tête de **`sketch.js`** pour le nombre de groupes / souris par groupe.
- Errants : vitesses fixes dans les constantes, `snakeAvoidWeight` dans **`snakeWander.js`** pour ne pas qu’ils se rentrent dedans tout le temps.

Le reste c’était surtout des essais en lançant le sketch et en regardant si ça restait jouable.

---

## Difficultés

Les **règles du jeu** n’étaient pas figées au départ (collisions joueur/errants, qui meurt en tête-à-tête, récompense si un errant meurt, pommes bonus, etc.). Du coup j’ai souvent dû **retoucher le code** quand une nouvelle idée entrait en conflit avec l’ancienne. C’est le genre de projet où tout s’accouple vite dans `sketch.js`.

---

## Comment j’ai avancé

Beaucoup de **tâtonnement** : changer un poids, relancer, voir si les souris se dispersent trop ou si les errants traversent les corps. Quand un comportement bloquait, je revenais à l’exemple cours (Boid / Vehicle) et je recollais morceau par morceau.

---

## Outils

- **VS Code** + **Cursor**, mode Agent quand il fallait modifier plusieurs fichiers d’un coup.
- J’ai tenu **`3-Arrival/agent.md`** à jour pour noter ce qui était en place ; après chaque gros morceau je cochais / marquais **done** dans ma todo pour ne pas me perdre.
