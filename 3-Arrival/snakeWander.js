class SnakeWander extends Snake {
  constructor(x, y, bodyLength = 14, followDistance = 12) {
    super(x, y, bodyLength);
    this.followDistance = followDistance;

    this.wanderWeight = 0.92;
    this.boundariesWeight = 0.55;
    this.boundariesMargin = 56;

    const spacing = this.followDistance;
    for (let i = 0; i < this.bodySegments.length; i++) {
      const seg = this.bodySegments[i];
      seg.pos.set(x - (i + 1) * spacing, y);
      seg.maxForce *= 1.18;
    }

    /** 8 prises (pomme ou souris) → +1 anneau */
    this._appleBitesTowardGrow = 0;
    this._ratBitesTowardGrow = 0;
    this.preyPerceptionRadius = 92;

    /** Évitement des autres serpents (`wanderObstaclesExcluding` dans sketch.js) */
    this.snakeAvoidWeight = 11;
  }

  /** maxSpeed fixe par frame depuis sketch (`WANDER_FIXED_MAX_SPEED`). */
  syncMaxSpeed(speed) {
    this.head.maxSpeed = speed;
    for (const seg of this.bodySegments) {
      seg.maxSpeed = speed;
    }
  }

  /** Nouveaux anneaux (addSegment) : même maxForce que le reste du corps */
  addSegment() {
    super.addSegment();
    const last = this.bodySegments[this.bodySegments.length - 1];
    if (last) last.maxForce = this.bodySegments[0].maxForce;
  }

  onWanderEatAppleSlow() {
    this._appleBitesTowardGrow += 1;
    if (this._appleBitesTowardGrow >= 8) {
      this._appleBitesTowardGrow = 0;
      this.addSegment();
    }
  }

  onWanderEatRatSlow() {
    this._ratBitesTowardGrow += 1;
    if (this._ratBitesTowardGrow >= 8) {
      this._ratBitesTowardGrow = 0;
      this.addSegment();
    }
  }

  wrapAll() {
    const old = this.head.pos.copy();
    this.head.edges();
    const delta = p5.Vector.sub(this.head.pos, old);
    if (delta.magSq() === 0) return;

    for (const seg of this.bodySegments) {
      seg.pos.add(delta);
      seg.edges();
    }
  }

  update() {
    this.head.updateTongue();
    this.head.update();
    this.wrapAll();

    const nSeg = this.bodySegments.length;
    for (let i = 0; i < nSeg; i++) {
      const target = i === 0 ? this.head.pos : this.bodySegments[i - 1].pos;
      const steeringForce = this.bodySegments[i].arrive(target, this.followDistance);
      this.bodySegments[i].applyForce(steeringForce);
      this.bodySegments[i].update();
      const denom = max(1, nSeg - 1);
      this.bodySegments[i].sizeRatio = 1 - (i / denom) * 0.7;
    }
  }

  /** Proie dans le disque : seek puis manger ; sinon wander + boundaries (fonctions globales dans sketch.js). */
  step() {
    if (typeof getClosestPreyForWander === "function") {
      const prey = getClosestPreyForWander(this.head.pos, this.preyPerceptionRadius);
      if (prey) {
        const d = this.head.pos.dist(prey.ref.pos);
        const biteR = prey.ref.r;
        if (d < this.head.r + biteR * 0.9) {
          if (typeof wanderSnakeTryEat === "function") wanderSnakeTryEat(this, prey);
        } else {
          const seekPrey = this.head.seek(prey.ref.pos, false, 0).mult(1.12);
          this.head.applyForce(seekPrey);
        }
      } else {
        const forceWander = this.head.wander().mult(this.wanderWeight);
        const forceBoundaries = this.head
          .boundaries(0, 0, width, height, this.boundariesMargin)
          .mult(this.boundariesWeight);
        this.head.applyForce(forceWander);
        this.head.applyForce(forceBoundaries);
      }
    } else {
      const forceWander = this.head.wander().mult(this.wanderWeight);
      const forceBoundaries = this.head
        .boundaries(0, 0, width, height, this.boundariesMargin)
        .mult(this.boundariesWeight);
      this.head.applyForce(forceWander);
      this.head.applyForce(forceBoundaries);
    }

    if (typeof wanderObstaclesExcluding === "function") {
      const obs = wanderObstaclesExcluding(this);
      const avoidF = this.head.avoidObstacles(obs);
      avoidF.mult(this.snakeAvoidWeight);
      this.head.applyForce(avoidF);
    }

    this.update();
    this.show();
  }
}