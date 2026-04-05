class SnakeJoueur extends Vehicle {
  constructor(x, y, initialLength = 12) {
    super(x, y);
    this.r = 14;
    this.segmentSpacing = 12;
    this.length = max(2, initialLength);
    this.segments = [];
    /** Rayon de détection des souris pour le seek */
    this.ratPerceptionRadius = 105;
    /** Nombre de snakeWander tués (teinte, luminosité, r, longueur) */
    this.wanderKills = 0;
    this.rMax = 26;

    for (let i = 0; i < this.length; i++) {
      this.segments.push(createVector(x, y));
    }

    /** Vitesse initiale = slider si déjà créé, sinon valeur proche du défaut setup */
    const sp =
      typeof speedSlider !== "undefined" ? speedSlider.value() : 3.5;
    this.vel = createVector(sp, 0);
  }

  /** Même idée que `Boid.getVehiculeLePlusProche` : plus proche véhicule / boid avec `.pos`. */
  getVehiculeLePlusProche(vehicules) {
    let plusPetiteDistance = Infinity;
    let vehiculeLePlusProche;
    for (const v of vehicules) {
      const distance = this.pos.dist(v.pos);
      if (distance < plusPetiteDistance) {
        plusPetiteDistance = distance;
        vehiculeLePlusProche = v;
      }
    }
    return vehiculeLePlusProche;
  }

  /**
   * Déplacement type « snake continu » : vitesse = maxSpeed (slider), direction = vers la souris.
   * Le slider « turn » (maxForce) contrôle l’agilité du virage.
   */
  applyBehaviors(mousePos, allRatsFlat) {
    const toMouse = p5.Vector.sub(mousePos, this.pos);
    let desired;
    if (toMouse.magSq() > 4) {
      desired = toMouse.copy().normalize().mult(this.maxSpeed);
    } else if (this.vel.magSq() > 1e-8) {
      desired = this.vel.copy().setMag(this.maxSpeed);
    } else {
      desired = createVector(this.maxSpeed, 0);
    }

    let steer = p5.Vector.sub(desired, this.vel);
    steer.limit(this.maxForce);
    this.applyForce(steer);

    if (!allRatsFlat || allRatsFlat.length === 0) return;

    const closest = this.getVehiculeLePlusProche(allRatsFlat);
    if (!closest) return;

    const d = this.pos.dist(closest.pos);
    if (d < this.ratPerceptionRadius && d > 0.0001) {
      const seekRat = this.seek(closest.pos, false, 0);
      seekRat.mult(0.55);
      this.applyForce(seekRat);
    }
  }

  /** Manger une souris : allonger comme une pomme (pas d’épaisseur). */
  eatRatReward() {
    this.grow(1);
  }

  /** Un snakeWander est mort à cause du joueur : plus gros, plus long, teinte + luminosité. */
  applyWanderKillReward() {
    this.wanderKills += 1;
    this.r = min(this.r + 1.15, this.rMax);
    this.grow(1);
  }

  grow(n = 1) {
    for (let i = 0; i < n; i++) {
      const tail = this.segments[this.segments.length - 1] ?? this.pos;
      this.segments.push(tail.copy());
      this.length += 1;
    }
  }

  update() {
    super.update();
    if (this.vel.magSq() > 1e-12) {
      this.vel.setMag(this.maxSpeed);
    }
    this.edges();

    this.segments[0] = this.pos.copy();
    for (let i = 1; i < this.segments.length; i++) {
      const prev = this.segments[i - 1];
      const cur = this.segments[i];
      const toPrev = p5.Vector.sub(prev, cur);
      const d = toPrev.mag();
      if (d > this.segmentSpacing) {
        toPrev.setMag(d - this.segmentSpacing);
        cur.add(toPrev);
      }
    }
  }

  show() {
    push();
    noStroke();

    const hueBase = (200 + this.wanderKills * 17) % 360;
    const k = this.wanderKills;
    const briBoost = min(k * 2.8, 14);
    const bodyBri = min(86 + briBoost, 100);
    const headBri = min(96 + briBoost * 0.65, 100);
    const alphaBody = min(220 + k * 4, 255);

    for (let i = this.segments.length - 1; i >= 1; i--) {
      const p = this.segments[i];
      const inter = map(i, this.segments.length - 1, 1, 0, 1);
      const h = (hueBase + inter * 28) % 360;
      const sat = min(78 + k * 0.35, 92);
      fill(h, sat, bodyBri, alphaBody);
      const rr = lerp(this.r * 0.6, this.r * 0.9, 1 - inter);
      circle(p.x, p.y, rr * 2);
    }

    push();
    translate(this.pos.x, this.pos.y);
    const hd = this.vel.magSq() > 1e-8 ? this.vel.heading() : 0;
    rotate(hd);
    const headHue = (hueBase + 35) % 360;
    const strokeBri = min(28 + k * 3.5, 55);
    stroke(headHue, max(38, 50 - k * 0.4), strokeBri);
    strokeWeight(2);
    fill(headHue, min(72 + k * 0.25, 82), headBri);
    circle(0, 0, this.r * 2);
    fill(headHue, 28, min(32 + k * 4, 55));
    circle(this.r * 0.42, -this.r * 0.22, this.r * 0.32);
    pop();
    pop();
  }
}

