import { clamp } from './palette';

/**
 * Sub-stepped second-order spring-damper solver for organic cartoon motion
 * (anticipation, soft elastic overshoot, jelly squash, and boneless cloth lag).
 */
export class SecondOrderDynamics {
  private xp: number;
  public y: number;
  public yd: number;
  private k1 = 0;
  private k2 = 0;
  private k3 = 0;

  constructor(f: number, z: number, r = 0, x0 = 0) {
    this.xp = x0;
    this.y = x0;
    this.yd = 0;
    this.setParams(f, z, r);
  }

  setParams(f: number, z: number, r = 0): void {
    const piF = Math.PI * Math.max(0.05, f);
    this.k1 = z / piF;
    this.k2 = 1 / (4 * piF * piF);
    this.k3 = (r * z) / (2 * piF);
  }

  reset(x0: number): void {
    this.xp = x0;
    this.y = x0;
    this.yd = 0;
  }

  impulse(velDelta: number): void {
    this.yd += velDelta;
  }

  update(dt: number, x: number, xd: number | null = null): number {
    const safeDt = clamp(dt, 0.001, 0.04);
    const estXd =
      this.k3 === 0 ? 0 : clamp(xd === null ? (x - this.xp) / safeDt : xd, -1200, 1200);
    this.xp = x;

    const subSteps = 2;
    const h = safeDt / subSteps;
    const k2Stable = Math.max(this.k2, (h * h) / 2 + (h * this.k1) / 2, h * this.k1);

    for (let i = 0; i < subSteps; i++) {
      this.y = this.y + h * this.yd;
      this.yd =
        this.yd + (h * (x + this.k3 * estXd - this.y - this.k1 * this.yd)) / k2Stable;
    }

    return this.y;
  }
}
