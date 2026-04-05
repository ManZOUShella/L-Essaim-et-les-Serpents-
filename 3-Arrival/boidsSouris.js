/** Souris : sous-classe de `Boid` (flock type 7-Boids). `boundariesWeight` dans la classe parente. */
class BoidSouris extends Boid {
  constructor(x, y) {
    super(x, y);
    this.r = 6;
    this.perceptionRadius = 25;
    this.alignWeight = 1.5;
    this.cohesionWeight = 1.2;
    this.separationWeight = 3;
    this.avoidWeight = 12;
  }

  show() {
    const ang =
      this.vel.magSq() > 1e-8 ? this.vel.heading() : 0;

    push();
    translate(this.pos.x, this.pos.y);
    rotate(ang);

    const r = this.r;

    noStroke();
    stroke(28, 50, 55);
    strokeWeight(max(1.2, r * 0.22));
    noFill();
    bezier(
      -r * 1.1,
      0,
      -r * 2.2,
      r * 0.9,
      -r * 3.0,
      -r * 0.6,
      -r * 4.2,
      r * 0.15,
    );

    noStroke();
    fill(32, 42, 72);
    ellipse(0, 0, r * 2.4, r * 1.55);

    fill(30, 48, 68);
    circle(-r * 0.5, -r * 0.85, r * 0.85);
    circle(r * 0.5, -r * 0.85, r * 0.85);
    fill(340, 35, 88);
    circle(-r * 0.5, -r * 0.82, r * 0.38);
    circle(r * 0.5, -r * 0.82, r * 0.38);

    fill(38, 32, 92);
    ellipse(r * 0.95, 0, r * 1.0, r * 0.72);

    fill(0, 0, 12);
    circle(r * 0.42, -r * 0.22, r * 0.28);
    fill(0, 0, 100);
    circle(r * 0.48, -r * 0.26, r * 0.1);

    stroke(28, 45, 58);
    strokeWeight(r * 0.12);
    line(-r * 0.35, r * 0.55, -r * 0.55, r * 0.85);
    line(r * 0.35, r * 0.55, r * 0.55, r * 0.85);

    pop();
  }
}
