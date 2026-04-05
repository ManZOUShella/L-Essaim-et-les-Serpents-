let target;
let snakes = [];
let vehicles = [];
let points = [];
let mode = "snake";
let apples = [];
let snakeJoueur;
/** Serpents errants (nombre piloté par slider, ≥ 2) */
let snakeWanders = [];
let gameOver = false;
let speedSlider;
let turnSlider;
let wanderCountSlider;
let explosion = null;

let prevWanderCount = -1;

/** Groupes de boids indépendants : chaque entrée est un tableau de BoidSouris */
let boidsSourisGroups = [];

/** Pommes : nombre initial plus élevé ; bonus aléatoire à chaque prise (plafonné). */
const APPLE_INITIAL_COUNT = 12;
const APPLE_MAX_ON_FIELD = 48;
/** Chaque pomme mangée : ajoute un nombre aléatoire de pommes supplémentaires dans [min, max] (inclus). */
const APPLE_BONUS_EXTRA_MIN = 0;
const APPLE_BONUS_EXTRA_MAX = 3;

/** Score (joueur) — réinitialisé avec R / setup */
let score = 0;
/** Figé au moment du Game Over pour l’écran de fin */
let lastRoundScore = 0;
const SCORE_APPLE = 12;
const SCORE_RAT = 42;
/** Joueur fait mourir un snakeWander (tête contre corps joueur ou wander intrus au duel de têtes) */
const SCORE_WANDER_KILL = 58;

/**
 * Longueur : `snakeJoueur` = `SNAKE_JOUEUR_INITIAL_LENGTH` points (segments[]).
 * `snakeWander` = 1 tête + exactement `(SNAKE_JOUEUR_INITIAL_LENGTH - 1)` anneaux (comme le corps du joueur).
 */
const SNAKE_JOUEUR_INITIAL_LENGTH = 12;
const WANDER_BODY_LENGTH = SNAKE_JOUEUR_INITIAL_LENGTH - 1;
/** Plus petit = chaîne plus compacte (arrive vers le maillon précédent) */
const WANDER_FOLLOW_DISTANCE = 2;
/** Vitesse des snakeWander : fixe, indépendante du slider du joueur */
const WANDER_FIXED_MAX_SPEED = 2;

/**
 * Souris (boidsSouris) — pas de slider ; ajuster ici le nombre et la densité de spawn par cellule.
 * Regroupement du vol (cohesion / separation / perception / avoid) : `boidsSouris.js`
 */
const BOIDS_SOURIS_NUM_GROUPS = 3;
const BOIDS_SOURIS_PER_GROUP = 56;
/** Marge dans chaque cellule d’essaim : plus petit = naissance plus serrée */
const BOIDS_SOURIS_CELL_MARGIN = 28;

/** Naissance joueur : éviter chevauchement avec têtes / corps des snakeWander */
const PLAYER_SPAWN_MARGIN = 22;
const PLAYER_SPAWN_MAX_TRIES = 100;

function isPlayerHeadClearOfWanders(p, playerR, wanders, margin) {
  const m = margin;
  for (const w of wanders) {
    if (!w) continue;
    if (p.dist(w.head.pos) < playerR + w.head.r + m) return false;
    for (const seg of w.bodySegments) {
      if (p.dist(seg.pos) < playerR + seg.r + m) return false;
    }
  }
  return true;
}

/** Aléatoire jusqu’à trouver un point hors des serpents errants (même critère que la collision tête). */
function pickSafePlayerSpawn(playerR, wanders, maxTries = PLAYER_SPAWN_MAX_TRIES) {
  const edge = max(48, playerR + 24);
  const m = PLAYER_SPAWN_MARGIN;
  for (let t = 0; t < maxTries; t++) {
    const p = createVector(
      random(edge, width - edge),
      random(edge, height - edge),
    );
    if (isPlayerHeadClearOfWanders(p, playerR, wanders, m)) return p;
  }
  return createVector(width / 2, height / 2);
}

function setGameOver() {
  lastRoundScore = score;
  gameOver = true;
  triggerExplosion();
}

/** Obstacles dynamiques pour flock().avoid : tête + corps des serpents */
function buildDynamicObstacles(snakeJoueur, snakeWanders) {
  const obs = [];
  if (snakeJoueur) {
    obs.push({ pos: snakeJoueur.pos, r: snakeJoueur.r });
    for (let i = 1; i < snakeJoueur.segments.length; i++) {
      const p = snakeJoueur.segments[i];
      obs.push({ pos: p, r: snakeJoueur.r * 0.85 });
    }
  }
  for (const w of snakeWanders) {
    if (!w) continue;
    obs.push({ pos: w.head.pos, r: w.head.r });
    for (const seg of w.bodySegments) {
      obs.push({ pos: seg.pos, r: seg.r * seg.sizeRatio });
    }
  }
  return obs;
}

/**
 * Serpents errants : obstacles = toutes les autres serpents (joueur + autres wanders), pas soi-même.
 */
function wanderObstaclesExcluding(selfWander) {
  const obs = [];
  if (snakeJoueur) {
    obs.push({ pos: snakeJoueur.pos, r: snakeJoueur.r });
    for (let i = 1; i < snakeJoueur.segments.length; i++) {
      obs.push({ pos: snakeJoueur.segments[i], r: snakeJoueur.r * 0.85 });
    }
  }
  for (const w of snakeWanders) {
    if (!w || w === selfWander) continue;
    obs.push({ pos: w.head.pos, r: w.head.r });
    for (const seg of w.bodySegments) {
      obs.push({ pos: seg.pos, r: seg.r * seg.sizeRatio });
    }
  }
  return obs;
}

function refillSnakeWandersToSliderCount() {
  const wn = constrain(floor(wanderCountSlider.value()), 2, 8);
  while (snakeWanders.length < wn) {
    snakeWanders.push(
      new SnakeWander(
        random(width),
        random(height),
        WANDER_BODY_LENGTH,
        WANDER_FOLLOW_DISTANCE,
      ),
    );
  }
  syncWanderFixedSpeed();
}

function checkPlayerHeadHitsWanderBody() {
  for (const w of snakeWanders) {
    for (const seg of w.bodySegments) {
      const rr = seg.r * seg.sizeRatio;
      if (snakeJoueur.pos.dist(seg.pos) < snakeJoueur.r + rr) return true;
    }
  }
  return false;
}

function removeOneWanderWhoseHeadHitsPlayerBody() {
  for (let wi = 0; wi < snakeWanders.length; wi++) {
    const w = snakeWanders[wi];
    for (let si = 1; si < snakeJoueur.segments.length; si++) {
      const seg = snakeJoueur.segments[si];
      const rr = snakeJoueur.r * 0.85;
      if (w.head.pos.dist(seg) < w.head.r + rr) {
        snakeWanders.splice(wi, 1);
        return true;
      }
    }
  }
  return false;
}

/** Tête vs tête : comparaison des vitesses d’approche le long de la droite des centres (intrus = plus agressif). */
function resolvePlayerHeadVsWanderHeads() {
  for (let wi = 0; wi < snakeWanders.length; wi++) {
    const w = snakeWanders[wi];
    const sumR = snakeJoueur.r + w.head.r;
    if (snakeJoueur.pos.dist(w.head.pos) < sumR) {
      const n = p5.Vector.sub(w.head.pos, snakeJoueur.pos);
      if (n.magSq() < 1e-8) return "gameover";
      n.normalize();
      const aJ = p5.Vector.dot(snakeJoueur.vel, n);
      const aW = -p5.Vector.dot(w.head.vel, n);
      if (aJ > aW + 1e-4) return "gameover";
      if (aW > aJ + 1e-4) {
        snakeWanders.splice(wi, 1);
        return "removed";
      }
      snakeWanders.splice(wi, 1);
      return "removed";
    }
  }
  return null;
}

function resolveOneWanderWanderHeadHead() {
  for (let i = 0; i < snakeWanders.length; i++) {
    for (let j = i + 1; j < snakeWanders.length; j++) {
      const a = snakeWanders[i];
      const b = snakeWanders[j];
      const sumR = a.head.r + b.head.r;
      if (a.head.pos.dist(b.head.pos) < sumR) {
        const n = p5.Vector.sub(b.head.pos, a.head.pos);
        if (n.magSq() < 1e-8) {
          snakeWanders.splice(j, 1);
          return true;
        }
        n.normalize();
        const aA = p5.Vector.dot(a.head.vel, n);
        const aB = -p5.Vector.dot(b.head.vel, n);
        if (aA > aB + 1e-4) {
          snakeWanders.splice(i, 1);
          return true;
        }
        if (aB > aA + 1e-4) {
          snakeWanders.splice(j, 1);
          return true;
        }
        snakeWanders.splice(j, 1);
        return true;
      }
    }
  }
  return false;
}

function removeOneWanderHeadHittingOtherWanderBody() {
  for (let i = 0; i < snakeWanders.length; i++) {
    const a = snakeWanders[i];
    for (let j = 0; j < snakeWanders.length; j++) {
      if (i === j) continue;
      const b = snakeWanders[j];
      for (const seg of b.bodySegments) {
        const rr = seg.r * seg.sizeRatio;
        if (a.head.pos.dist(seg.pos) < a.head.r + rr) {
          snakeWanders.splice(i, 1);
          return true;
        }
      }
    }
  }
  return false;
}

/**
 * Collisions serpents : tête contre corps → la tête perd ; tête contre tête → intrus = plus forte vitesse d’approche.
 */
function resolveAllSnakeCollisions() {
  if (!snakeJoueur || gameOver) return;
  for (let iter = 0; iter < 32; iter++) {
    if (checkPlayerHeadHitsWanderBody()) {
      setGameOver();
      return;
    }
    if (removeOneWanderWhoseHeadHitsPlayerBody()) {
      score += SCORE_WANDER_KILL;
      snakeJoueur.applyWanderKillReward();
      refillSnakeWandersToSliderCount();
      continue;
    }
    const headVsHead = resolvePlayerHeadVsWanderHeads();
    if (headVsHead === "gameover") {
      setGameOver();
      return;
    }
    if (headVsHead === "removed") {
      score += SCORE_WANDER_KILL;
      snakeJoueur.applyWanderKillReward();
      refillSnakeWandersToSliderCount();
      continue;
    }
    if (resolveOneWanderWanderHeadHead()) {
      refillSnakeWandersToSliderCount();
      continue;
    }
    if (removeOneWanderHeadHittingOtherWanderBody()) {
      refillSnakeWandersToSliderCount();
      continue;
    }
    break;
  }
}

/** Position aléatoire dans une « cellule » d’écran réservée à un groupe (sépare visuellement les essaims). */
function randomPosInGroupCell(groupIndex, totalGroups) {
  const cols = ceil(sqrt(totalGroups));
  const rows = ceil(totalGroups / cols);
  const col = groupIndex % cols;
  const row = floor(groupIndex / cols);
  const cellW = width / cols;
  const cellH = height / rows;
  const m = BOIDS_SOURIS_CELL_MARGIN;
  return createVector(
    random(m + col * cellW, (col + 1) * cellW - m),
    random(m + row * cellH, (row + 1) * cellH - m),
  );
}

/** Crée exactement `count` souris pour un groupe (même nombre pour chaque groupe). */
function createBoidGroup(groupIndex, count, totalGroups) {
  const group = [];
  const n = max(1, floor(count));
  const tg = max(1, floor(totalGroups));
  for (let i = 0; i < n; i++) {
    const p = randomPosInGroupCell(groupIndex, tg);
    group.push(new BoidSouris(p.x, p.y));
  }
  return group;
}

function initBoidsSouris() {
  const numGroups = max(1, floor(BOIDS_SOURIS_NUM_GROUPS));
  const per = max(1, floor(BOIDS_SOURIS_PER_GROUP));
  boidsSourisGroups = [];
  for (let g = 0; g < numGroups; g++) {
    boidsSourisGroups.push(createBoidGroup(g, per, numGroups));
  }
}

function flattenBoids() {
  const out = [];
  for (const g of boidsSourisGroups) {
    for (const b of g) out.push(b);
  }
  return out;
}

function removeBoidSouris(boid) {
  for (const group of boidsSourisGroups) {
    const i = group.indexOf(boid);
    if (i >= 0) {
      group.splice(i, 1);
      return true;
    }
  }
  return false;
}

/** Proie la plus proche dans le rayon (souris vs pommes) pour les serpents errants */
function getClosestPreyForWander(headPos, maxR) {
  let best = null;
  let bestD = maxR;
  for (const group of boidsSourisGroups) {
    for (const b of group) {
      const d = headPos.dist(b.pos);
      if (d < bestD) {
        bestD = d;
        best = { kind: "rat", ref: b };
      }
    }
  }
  for (const a of apples) {
    const d = headPos.dist(a.pos);
    if (d < bestD) {
      bestD = d;
      best = { kind: "apple", ref: a };
    }
  }
  return bestD < maxR ? best : null;
}

function wanderSnakeTryEat(sw, prey) {
  if (prey.kind === "rat") {
    if (removeBoidSouris(prey.ref)) {
      sw.onWanderEatRatSlow();
    }
  } else if (prey.kind === "apple") {
    const i = apples.indexOf(prey.ref);
    if (i >= 0) {
      apples.splice(i, 1);
      sw.onWanderEatAppleSlow();
    }
  }
}

/** Tête + segments : maxSpeed constant (voir `WANDER_FIXED_MAX_SPEED`). */
function syncWanderFixedSpeed() {
  for (const w of snakeWanders) {
    w.syncMaxSpeed(WANDER_FIXED_MAX_SPEED);
  }
}

/** Ajuste le tableau `snakeWanders` au nombre voulu (min 2). */
function syncSnakeWanders(targetCount) {
  const n = constrain(floor(targetCount), 2, 8);
  while (snakeWanders.length < n) {
    snakeWanders.push(
      new SnakeWander(
        random(width),
        random(height),
        WANDER_BODY_LENGTH,
        WANDER_FOLLOW_DISTANCE,
      ),
    );
  }
  while (snakeWanders.length > n) {
    snakeWanders.pop();
  }
}

function triggerExplosion() {
  const particles = [];
  const now = millis();
  const sources = [];

  if (snakeJoueur?.segments?.length) {
    for (const p of snakeJoueur.segments) sources.push(p);
  } else if (snakeJoueur?.pos) {
    sources.push(snakeJoueur.pos);
  }

  const burst = min(220, max(60, sources.length * 4));
  for (let i = 0; i < burst; i++) {
    const s = sources[int(random(0, sources.length))];
    const angle = random(TWO_PI);
    const speed = random(2, 9);
    particles.push({
      pos: createVector(s.x, s.y),
      vel: createVector(cos(angle), sin(angle)).mult(speed),
      life: random(600, 1400),
      born: now,
      r: random(2, 6),
      hue: random(0, 20),
    });
  }

  explosion = { particles, start: now };
}

function drawExplosion() {
  if (!explosion) return;
  const now = millis();

  for (const p of explosion.particles) {
    const age = now - p.born;
    if (age > p.life) continue;

    p.vel.mult(0.98);
    p.vel.y += 0.05;
    p.pos.add(p.vel);

    const alpha = map(age, 0, p.life, 220, 0);
    push();
    noStroke();
    fill(p.hue, 90, 100, alpha);
    circle(p.pos.x, p.pos.y, p.r * 2);
    pop();
  }

  const alive = explosion.particles.some((p) => now - p.born <= p.life);
  if (!alive) explosion = null;
}

function createApple() {
  const a = {
    pos: createVector(0, 0),
    r: 14,
    respawn() {
      const margin = this.r + 10;
      this.pos.set(
        random(margin, width - margin),
        random(margin, height - margin),
      );
    },
    show() {
      push();
      noStroke();
      const x = this.pos.x;
      const y = this.pos.y;
      const r = this.r;

      fill(0, 85, 95);
      circle(x, y, r * 2);
      fill(0, 90, 80);
      circle(x + r * 0.25, y + r * 0.15, r * 1.75);

      fill(0, 0, 100, 140);
      circle(x - r * 0.35, y - r * 0.35, r * 0.75);

      stroke(30, 80, 40);
      strokeWeight(max(2, r * 0.18));
      line(x, y - r * 0.95, x + r * 0.15, y - r * 1.45);

      noStroke();
      fill(110, 80, 70);
      push();
      translate(x + r * 0.25, y - r * 1.2);
      rotate(-0.5);
      ellipse(0, 0, r * 0.9, r * 0.45);
      pop();

      noFill();
      stroke(0, 0, 0, 140);
      strokeWeight(1.5);
      circle(x, y, r * 2);
      pop();
    },
  };
  a.respawn();
  return a;
}

function resetApples() {
  apples = [];
  for (let i = 0; i < APPLE_INITIAL_COUNT; i++) {
    apples.push(createApple());
  }
}

/** Ajoute jusqu’à `extraCount` pommes (respecte `APPLE_MAX_ON_FIELD`). */
function spawnBonusApples(extraCount) {
  const n = max(0, floor(extraCount));
  const room = max(0, APPLE_MAX_ON_FIELD - apples.length);
  const toAdd = min(n, room);
  for (let i = 0; i < toAdd; i++) {
    apples.push(createApple());
  }
}

function preload() {
  font = loadFont("./assets/inconsolata.otf");
}

function setup() {
  createCanvas(windowWidth, windowHeight);
  colorMode(HSB, 360, 100, 100, 255);

  speedSlider = createSlider(0.5, 6, 3.5, 0.1);
  speedSlider.position(20, 20);
  speedSlider.style("width", "160px");

  turnSlider = createSlider(0.05, 1.0, 0.4, 0.01);
  turnSlider.position(20, 50);
  turnSlider.style("width", "160px");

  wanderCountSlider = createSlider(2, 8, 3, 1);
  wanderCountSlider.position(20, 80);
  wanderCountSlider.style("width", "160px");

  syncSnakeWanders(wanderCountSlider.value());

  const spawn = pickSafePlayerSpawn(14, snakeWanders);
  snakeJoueur = new SnakeJoueur(spawn.x, spawn.y, SNAKE_JOUEUR_INITIAL_LENGTH);

  resetApples();

  initBoidsSouris();
  score = 0;
  prevWanderCount = constrain(floor(wanderCountSlider.value()), 2, 8);
}

/** Manger une souris (tête joueur) : score, `grow(1)`, retrait du boid */
function tryPlayerEatClosestRat() {
  const rats = flattenBoids();
  if (rats.length === 0) return;

  const closest = snakeJoueur.getVehiculeLePlusProche(rats);
  if (!closest) return;

  const d = snakeJoueur.pos.dist(closest.pos);
  if (d >= snakeJoueur.r + closest.r * 0.88) return;

  if (removeBoidSouris(closest)) {
    score += SCORE_RAT;
    snakeJoueur.eatRatReward();
  }
}

function creerVehicules(n) {
  for (let i = 0; i < n; i++) {
    let v = new Vehicle(random(width), random(height));
    vehicles.push(v);
  }
}

function draw() {
  background(0);

  push();
  fill(0, 0, 100);
  noStroke();
  textSize(14);
  textAlign(LEFT, TOP);
  text(`Player speed: ${nf(speedSlider.value(), 1, 2)}`, 200, 18);
  text(`Steering strength: ${nf(turnSlider.value(), 1, 2)}`, 200, 48);
  text(`Wandering snakes: ${floor(wanderCountSlider.value())}`, 200, 78);
  text(`Apples: ${apples.length} / ${APPLE_MAX_ON_FIELD}`, 200, 108);
  text(`Score: ${gameOver ? lastRoundScore : score}`, 200, 138);
  pop();

  apples.forEach((a) => a.show());

  push();
  fill("red");
  noStroke();
  ellipse(mouseX, mouseY, 32);
  pop();

  if (mode === "snake") {
    if (gameOver) {
      drawExplosion();
      push();
      fill(0, 0, 100);
      noStroke();
      textAlign(CENTER, CENTER);
      textSize(36);
      text("Game Over", width / 2, height / 2 - 56);
      textSize(26);
      text(`Round score: ${lastRoundScore}`, width / 2, height / 2);
      textSize(18);
      fill(0, 0, 75);
      text("Press R to restart", width / 2, height / 2 + 48);
      pop();
      return;
    }

    const wn = constrain(floor(wanderCountSlider.value()), 2, 8);
    if (wn !== prevWanderCount) {
      syncSnakeWanders(wn);
      prevWanderCount = wn;
    }

    snakeJoueur.maxSpeed = speedSlider.value();
    snakeJoueur.maxForce = turnSlider.value();
    syncWanderFixedSpeed();

    for (const w of snakeWanders) {
      w.step();
    }

    const mousePos = createVector(mouseX, mouseY);
    snakeJoueur.applyBehaviors(mousePos, flattenBoids());
    snakeJoueur.update();

    const dynObs = buildDynamicObstacles(snakeJoueur, snakeWanders);
    for (const group of boidsSourisGroups) {
      for (const b of group) {
        b.flock(group, dynObs);
        b.update();
      }
    }

    tryPlayerEatClosestRat();

    snakeJoueur.show();
    for (const group of boidsSourisGroups) {
      for (const b of group) {
        b.show();
      }
    }

    for (const a of apples) {
      if (snakeJoueur.pos.dist(a.pos) < snakeJoueur.r + a.r) {
        score += SCORE_APPLE;
        snakeJoueur.grow(1);
        a.respawn();
        const extra = floor(
          random(APPLE_BONUS_EXTRA_MIN, APPLE_BONUS_EXTRA_MAX + 1),
        );
        spawnBonusApples(extra);
        break;
      }
    }

    resolveAllSnakeCollisions();
  } else if (mode === "text") {
    vehicles.forEach((vehicle, index) => {
      let steeringForce = vehicle.arrive(new createVector(points[index].x, points[index].y), 0);
      vehicle.applyForce(steeringForce);
      vehicle.update();
      vehicle.show();
    });
  }
}

function keyPressed() {
  if (key === "d") {
    Vehicle.debug = !Vehicle.debug;
  } else if (key === "s") {
    mode = "snake";
  } else if (key === "t") {
    mode = "text";
  } else if (key === "r" || key === "R") {
    gameOver = false;
    syncSnakeWanders(wanderCountSlider.value());
    prevWanderCount = constrain(floor(wanderCountSlider.value()), 2, 8);
    const spawn = pickSafePlayerSpawn(14, snakeWanders);
    snakeJoueur = new SnakeJoueur(spawn.x, spawn.y, SNAKE_JOUEUR_INITIAL_LENGTH);
    resetApples();
    score = 0;
    explosion = null;
    initBoidsSouris();
  }
}
