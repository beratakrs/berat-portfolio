/**
 * High-Fidelity 2D D2Q9 Regularized Lattice Boltzmann Method (RLBM) Solver
 *
 * Physics features:
 * - Regularized LBM (Latt & Chopard) collision operator: filters unphysical ghost modes
 *   for razor-smooth pressure (Cp) fields and clean Kármán vortex shedding.
 * - Smagorinsky LES sub-grid eddy viscosity for high-Reynolds numerical stability.
 * - Exact Zou-He velocity inlet (left) & Zou-He pressure outlet with outlet sponge (right).
 * - Specular free-slip tunnel ceiling (top) & moving rolling-road floor (bottom) for true ground effect.
 * - Exact half-way bounce-back Momentum Exchange Method (MEM) for Cd and Cl forces,
 *   with 2D wind-tunnel solid-blockage correction and real-world Newton / kgf force calculation.
 * - Exact dimensionless pressure coefficient Cp = 2(rho - 1) / (3 * u0^2).
 */

export type VisualizationMode = "smoke" | "velocity" | "pressure";

export interface TelemetryData {
  cd: number; // Blockage-corrected Drag coefficient
  cl: number; // Blockage-corrected Lift coefficient (< 0 = Downforce, > 0 = Lift)
  ldRatio: number; // |Cl| / Cd aerodynamic efficiency
  dragForceN: number; // Real-world drag force in Newtons
  liftForceN: number; // Real-world lift (+N) or downforce (-N) in Newtons
  downforceKg: number; // Equivalent downforce/lift mass in kg (+ = downforce, - = lift)
  reynolds: number; // Realistic physical Reynolds number
  maxSpeedKmh: number; // Peak local flow speed in km/h
  windSpeedKmh: number; // Freestream tunnel speed in km/h
  solidCells: number;
  frontalHeightCells: number;
  isDownforce: boolean;
}

export interface ProbeData {
  speedKmh: number;
  cp: number; // Dimensionless pressure coefficient Cp
  deltaPa: number; // Gauge static pressure difference (Pa)
  vorticity: number; // Local curl
  isSolid: boolean;
}

// D2Q9 Lattice constants (Screen coordinates: x -> right, y -> down)
const CX = new Int8Array([0, 1, 0, -1, 0, 1, -1, -1, 1]);
const CY = new Int8Array([0, 0, -1, 0, 1, -1, -1, 1, 1]);
const W = new Float32Array([
  4 / 9,
  1 / 9,
  1 / 9,
  1 / 9,
  1 / 9,
  1 / 36,
  1 / 36,
  1 / 36,
  1 / 36,
]);

// Regularized LBM Q-tensor coefficients: Q_k = (c_k c_k - c_s^2 I), with c_s^2 = 1/3
// Multiplier w_k / (2 * c_s^4) = 4.5 * w_k
const Q_SCALE = new Float32Array(9);
const QXX = new Float32Array(9);
const QYY = new Float32Array(9);
const QXY2 = new Float32Array(9);
for (let k = 0; k < 9; k++) {
  Q_SCALE[k] = 4.5 * W[k];
  QXX[k] = CX[k] * CX[k] - 1 / 3;
  QYY[k] = CY[k] * CY[k] - 1 / 3;
  QXY2[k] = 2 * CX[k] * CY[k];
}

// Smagorinsky LES factor: 18 * sqrt(2) * Cs^2 (Cs = 0.13)
const SMAG_FACTOR = 18 * Math.SQRT2 * 0.13 * 0.13;

export class LBMSolver {
  public readonly nx: number;
  public readonly ny: number;
  public readonly size: number;

  // Populations (9 per cell)
  private f: Float32Array;
  private fNext: Float32Array;

  // Macroscopic fields
  public readonly ux: Float32Array;
  public readonly uy: Float32Array;
  public readonly rho: Float32Array;
  public readonly curl: Float32Array;
  public readonly speed: Float32Array;

  // Obstacle mask (1 = solid, 0 = fluid)
  public readonly solid: Uint8Array;

  // Passive smoke concentration field (0..1)
  public smoke: Float32Array;
  private smokeNext: Float32Array;

  // Physical & simulation parameters
  public windSpeedKmh = 160; // 0..300 km/h
  public viscosity = 0.014; // Kinematic lattice viscosity (0.005..0.05)
  public fluidDensity = 1.225; // Air density kg/m^3
  public referenceAreaM2 = 2.2; // Vehicle frontal area (m^2) for Newton readout
  public characteristicLengthM = 4.6; // Physical length (m) for real Re calculation

  // Smoothed aerodynamic coefficients & smooth inlet velocity ramping
  private cdSmooth = 0;
  private clSmooth = 0;
  private currentLatticeU0 = 0;
  private stepCount = 0;
  private frontalHeight = 0;
  private solidCount = 0;
  private maxLatticeSpeed = 0;

  // Precomputed LUTs for fast RGBA rendering
  private velocityLut: Uint8Array;
  private pressureLut: Uint8Array;

  constructor(nx = 240, ny = 120) {
    this.nx = nx;
    this.ny = ny;
    this.size = nx * ny;

    this.f = new Float32Array(this.size * 9);
    this.fNext = new Float32Array(this.size * 9);

    this.ux = new Float32Array(this.size);
    this.uy = new Float32Array(this.size);
    this.rho = new Float32Array(this.size);
    this.curl = new Float32Array(this.size);
    this.speed = new Float32Array(this.size);

    this.solid = new Uint8Array(this.size);
    this.smoke = new Float32Array(this.size);
    this.smokeNext = new Float32Array(this.size);

    this.velocityLut = this.buildVelocityLUT();
    this.pressureLut = this.buildPressureLUT();

    this.resetFlow();
  }

  /** Map windSpeedKmh (0..300) to strictly incompressible lattice velocity (Ma < 0.22) */
  public getLatticeVelocity(): number {
    const clamped = Math.max(0, Math.min(300, this.windSpeedKmh));
    return (clamped / 300) * 0.125;
  }

  /** Reset fluid state to uniform freestream while keeping current obstacles */
  public resetFlow(): void {
    const u0 = this.getLatticeVelocity();
    const u2 = u0 * u0;
    const { size, f, fNext, ux, uy, rho, curl, speed, smoke, smokeNext, solid } =
      this;

    for (let i = 0; i < size; i++) {
      const isSolid = solid[i] === 1;
      const u = isSolid ? 0 : u0;
      ux[i] = u;
      uy[i] = 0;
      rho[i] = 1.0;
      curl[i] = 0;
      speed[i] = u;
      smoke[i] = 0;
      smokeNext[i] = 0;

      const base = i * 9;
      for (let k = 0; k < 9; k++) {
        const cu = CX[k] * u;
        const feq = W[k] * (1.0 + 3.0 * cu + 4.5 * cu * cu - 1.5 * u2);
        f[base + k] = feq;
        fNext[base + k] = feq;
      }
    }

    this.cdSmooth = 0;
    this.clSmooth = 0;
    this.currentLatticeU0 = u0;
    this.stepCount = 0;
    this.recomputeObstacleStats();
  }

  /** Clear all obstacles and reset aerodynamic accumulators */
  public clearObstacles(): void {
    this.solid.fill(0);
    this.recomputeObstacleStats();
    this.cdSmooth = 0;
    this.clSmooth = 0;
  }

  /** Replace the solid mask smoothly without creating pressure shockwaves */
  public setSolidMask(newSolid: Uint8Array): void {
    const { nx, ny, size, solid, f, ux, uy, rho, speed, smoke } = this;
    const u0 = this.getLatticeVelocity();

    for (let i = 0; i < size; i++) {
      const prev = solid[i];
      const next = newSolid[i] ? 1 : 0;
      if (prev === next) continue;

      solid[i] = next;
      if (next === 1) {
        ux[i] = 0;
        uy[i] = 0;
        speed[i] = 0;
        smoke[i] = 0;
      } else {
        const x = i % nx;
        const y = (i - x) / nx;
        let sumRho = 0;
        let sumUx = 0;
        let sumUy = 0;
        let count = 0;

        for (let k = 1; k <= 4; k++) {
          const nx2 = x + CX[k];
          const ny2 = y + CY[k];
          if (nx2 >= 0 && nx2 < nx && ny2 >= 0 && ny2 < ny) {
            const ni = ny2 * nx + nx2;
            if (solid[ni] === 0) {
              sumRho += rho[ni];
              sumUx += ux[ni];
              sumUy += uy[ni];
              count++;
            }
          }
        }

        const r = count > 0 ? sumRho / count : 1.0;
        const u = count > 0 ? sumUx / count : u0;
        const v = count > 0 ? sumUy / count : 0;
        const u2 = u * u + v * v;

        rho[i] = r;
        ux[i] = u;
        uy[i] = v;
        speed[i] = Math.sqrt(u2);
        const base = i * 9;
        for (let k = 0; k < 9; k++) {
          const cu = CX[k] * u + CY[k] * v;
          f[base + k] = W[k] * r * (1.0 + 3.0 * cu + 4.5 * cu * cu - 1.5 * u2);
        }
      }
    }

    this.recomputeObstacleStats();
  }

  /** Recompute projected frontal height and solid cell count for Cd/Cl normalization */
  public recomputeObstacleStats(): void {
    const { nx, ny, solid } = this;
    let count = 0;
    let frontal = 0;

    for (let y = 1; y < ny - 1; y++) {
      let rowHasSolid = false;
      const rowOffset = y * nx;
      for (let x = 2; x < nx - 2; x++) {
        if (solid[rowOffset + x] === 1) {
          count++;
          rowHasSolid = true;
        }
      }
      if (rowHasSolid) frontal++;
    }

    this.solidCount = count;
    this.frontalHeight = frontal;
  }

  /** Advance the Regularized LBM simulation by `substeps` iterations */
  public step(substeps = 5): void {
    const { nx, ny, solid } = this;
    const targetU0 = this.getLatticeVelocity();
    const densityFactor = Math.max(0.5, Math.min(2.0, this.fluidDensity / 1.225));
    const effectiveNu = Math.max(0.004, this.viscosity / densityFactor);
    const tauBase = 3.0 * effectiveNu + 0.5;
    const spongeStart = nx - 10;

    let fxAccum = 0;
    let fyAccum = 0;
    let unstable = false;

    for (let s = 0; s < substeps; s++) {
      this.stepCount++;

      // Smoothly ramp inlet velocity toward slider target (prevents acoustic shockwaves while responding in ~0.1s)
      const du = targetU0 - this.currentLatticeU0;
      const maxRamp = 0.0035;
      if (Math.abs(du) <= maxRamp) {
        this.currentLatticeU0 = targetU0;
      } else {
        this.currentLatticeU0 += Math.sign(du) * maxRamp;
      }
      const u0 = this.currentLatticeU0;

      const f = this.f;
      const fNext = this.fNext;
      const ux = this.ux;
      const uy = this.uy;
      const rho = this.rho;

      let fxStep = 0;
      let fyStep = 0;

      // 1a. Stream the 4 outer boundary layers INTO the interior fluid nodes
      // (Essential so Zou-He inlet velocity changes immediately propagate into the tunnel!)

      // Left Inlet (x = 0) -> streams k=1 (+1,0), k=5 (+1,-1), k=8 (+1,+1) into x = 1
      for (let y = 0; y < ny; y++) {
        const b = (y * nx) * 9;
        if (y >= 1 && y <= ny - 2) {
          const i1 = y * nx + 1;
          if (solid[i1] === 0) fNext[i1 * 9 + 1] = f[b + 1];
        }
        if (y >= 2 && y <= ny - 1) {
          const i5 = (y - 1) * nx + 1;
          if (solid[i5] === 0) fNext[i5 * 9 + 5] = f[b + 5];
        }
        if (y >= 0 && y <= ny - 3) {
          const i8 = (y + 1) * nx + 1;
          if (solid[i8] === 0) fNext[i8 * 9 + 8] = f[b + 8];
        }
      }

      // Right Outlet (x = nx - 1) -> streams k=3 (-1,0), k=6 (-1,-1), k=7 (-1,+1) into x = nx - 2
      for (let y = 0; y < ny; y++) {
        const b = (y * nx + (nx - 1)) * 9;
        if (y >= 1 && y <= ny - 2) {
          const i3 = y * nx + (nx - 2);
          if (solid[i3] === 0) fNext[i3 * 9 + 3] = f[b + 3];
        }
        if (y >= 2 && y <= ny - 1) {
          const i6 = (y - 1) * nx + (nx - 2);
          if (solid[i6] === 0) fNext[i6 * 9 + 6] = f[b + 6];
        }
        if (y >= 0 && y <= ny - 3) {
          const i7 = (y + 1) * nx + (nx - 2);
          if (solid[i7] === 0) fNext[i7 * 9 + 7] = f[b + 7];
        }
      }

      // Top Ceiling (y = 0) -> streams k=4 (0,+1), k=7 (-1,+1), k=8 (+1,+1) into y = 1
      for (let x = 0; x < nx; x++) {
        const b = x * 9;
        if (x >= 1 && x <= nx - 2) {
          const i4 = nx + x;
          if (solid[i4] === 0) fNext[i4 * 9 + 4] = f[b + 4];
        }
        if (x >= 2 && x <= nx - 1) {
          const i7 = nx + (x - 1);
          if (solid[i7] === 0) fNext[i7 * 9 + 7] = f[b + 7];
        }
        if (x >= 0 && x <= nx - 3) {
          const i8 = nx + (x + 1);
          if (solid[i8] === 0) fNext[i8 * 9 + 8] = f[b + 8];
        }
      }

      // Bottom Rolling-Road Floor (y = ny - 1) -> streams k=2 (0,-1), k=5 (+1,-1), k=6 (-1,-1) into y = ny - 2
      const botRow = (ny - 1) * nx;
      const aboveBotRow = (ny - 2) * nx;
      for (let x = 0; x < nx; x++) {
        const b = (botRow + x) * 9;
        if (x >= 1 && x <= nx - 2) {
          const i2 = aboveBotRow + x;
          if (solid[i2] === 0) fNext[i2 * 9 + 2] = f[b + 2];
        }
        if (x >= 0 && x <= nx - 3) {
          const i5 = aboveBotRow + (x + 1);
          if (solid[i5] === 0) fNext[i5 * 9 + 5] = f[b + 5];
        }
        if (x >= 2 && x <= nx - 1) {
          const i6 = aboveBotRow + (x - 1);
          if (solid[i6] === 0) fNext[i6 * 9 + 6] = f[b + 6];
        }
      }

      // 1b. Regularized Collision + Smagorinsky LES + Streaming + Bounce-Back Momentum Exchange on interior
      for (let y = 1; y < ny - 1; y++) {
        const row = y * nx;
        for (let x = 1; x < nx - 1; x++) {
          const i = row + x;
          if (solid[i] === 1) continue;

          const base = i * 9;
          const f0 = f[base];
          const f1 = f[base + 1];
          const f2 = f[base + 2];
          const f3 = f[base + 3];
          const f4 = f[base + 4];
          const f5 = f[base + 5];
          const f6 = f[base + 6];
          const f7 = f[base + 7];
          const f8 = f[base + 8];

          const r = f0 + f1 + f2 + f3 + f4 + f5 + f6 + f7 + f8;
          if (r <= 0.25 || r > 3.5 || Number.isNaN(r)) {
            unstable = true;
            break;
          }

          const invR = 1.0 / r;
          let u = (f1 - f3 + f5 - f6 - f7 + f8) * invR;
          let v = (-f2 + f4 - f5 - f6 + f7 + f8) * invR;

          // Mach stability limiter (keeps Ma < 0.55 even under extreme user drawing)
          const uSq = u * u + v * v;
          if (uSq > 0.1024) {
            const scale = 0.32 / Math.sqrt(uSq);
            u *= scale;
            v *= scale;
          }

          rho[i] = r;
          ux[i] = u;
          uy[i] = v;

          const u2 = u * u + v * v;
          const baseTerm = 1.0 - 1.5 * u2;

          // Equilibrium populations
          const feq0 = W[0] * r * baseTerm;
          const feq1 = W[1] * r * (baseTerm + 3.0 * u + 4.5 * u * u);
          const feq2 = W[2] * r * (baseTerm - 3.0 * v + 4.5 * v * v);
          const feq3 = W[3] * r * (baseTerm - 3.0 * u + 4.5 * u * u);
          const feq4 = W[4] * r * (baseTerm + 3.0 * v + 4.5 * v * v);
          const cu5 = u - v;
          const feq5 = W[5] * r * (baseTerm + 3.0 * cu5 + 4.5 * cu5 * cu5);
          const cu6 = -u - v;
          const feq6 = W[6] * r * (baseTerm + 3.0 * cu6 + 4.5 * cu6 * cu6);
          const cu7 = -u + v;
          const feq7 = W[7] * r * (baseTerm + 3.0 * cu7 + 4.5 * cu7 * cu7);
          const cu8 = u + v;
          const feq8 = W[8] * r * (baseTerm + 3.0 * cu8 + 4.5 * cu8 * cu8);

          // Non-equilibrium stress tensor P_ab^(1) = sum_k c_ka c_kb (f_k - f_k^eq)
          const n1 = f1 - feq1;
          const n2 = f2 - feq2;
          const n3 = f3 - feq3;
          const n4 = f4 - feq4;
          const n5 = f5 - feq5;
          const n6 = f6 - feq6;
          const n7 = f7 - feq7;
          const n8 = f8 - feq8;

          const pxx = n1 + n3 + n5 + n6 + n7 + n8;
          const pyy = n2 + n4 + n5 + n6 + n7 + n8;
          const pxy = -n5 + n6 - n7 + n8;
          const pi = Math.sqrt(pxx * pxx + pyy * pyy + 2.0 * pxy * pxy);

          // Gentle viscosity ramp in the last 10 columns (outlet sponge layer prevents reflections)
          let tau0 = tauBase;
          if (x > spongeStart) {
            const frac = (x - spongeStart) / 10;
            tau0 += frac * frac * 0.25;
          }

          const tauEff = Math.max(
            0.512,
            0.5 * (tau0 + Math.sqrt(tau0 * tau0 + SMAG_FACTOR * pi * invR))
          );
          const oneMinusOmega = 1.0 - 1.0 / tauEff;

          // Regularized post-collision: f_k^* = f_k^eq + (1 - omega) * f_k^(1)
          const p0 = feq0 + oneMinusOmega * Q_SCALE[0] * (QXX[0] * pxx + QYY[0] * pyy);
          const p1 = feq1 + oneMinusOmega * Q_SCALE[1] * (QXX[1] * pxx + QYY[1] * pyy);
          const p2 = feq2 + oneMinusOmega * Q_SCALE[2] * (QXX[2] * pxx + QYY[2] * pyy);
          const p3 = feq3 + oneMinusOmega * Q_SCALE[3] * (QXX[3] * pxx + QYY[3] * pyy);
          const p4 = feq4 + oneMinusOmega * Q_SCALE[4] * (QXX[4] * pxx + QYY[4] * pyy);
          const p5 = feq5 + oneMinusOmega * Q_SCALE[5] * (QXX[5] * pxx + QYY[5] * pyy + QXY2[5] * pxy);
          const p6 = feq6 + oneMinusOmega * Q_SCALE[6] * (QXX[6] * pxx + QYY[6] * pyy + QXY2[6] * pxy);
          const p7 = feq7 + oneMinusOmega * Q_SCALE[7] * (QXX[7] * pxx + QYY[7] * pyy + QXY2[7] * pxy);
          const p8 = feq8 + oneMinusOmega * Q_SCALE[8] * (QXX[8] * pxx + QYY[8] * pyy + QXY2[8] * pxy);

          // Stream + Half-way Bounce-back + Exact Momentum Exchange
          fNext[base] = p0;

          // k=1: (+1, 0)
          const i1 = i + 1;
          if (solid[i1] === 1) {
            fNext[base + 3] = p1;
            fxStep += 2.0 * p1;
          } else {
            fNext[i1 * 9 + 1] = p1;
          }

          // k=2: (0, -1)
          const i2 = i - nx;
          if (solid[i2] === 1) {
            fNext[base + 4] = p2;
            fyStep -= 2.0 * p2;
          } else {
            fNext[i2 * 9 + 2] = p2;
          }

          // k=3: (-1, 0)
          const i3 = i - 1;
          if (solid[i3] === 1) {
            fNext[base + 1] = p3;
            fxStep -= 2.0 * p3;
          } else {
            fNext[i3 * 9 + 3] = p3;
          }

          // k=4: (0, +1)
          const i4 = i + nx;
          if (solid[i4] === 1) {
            fNext[base + 2] = p4;
            fyStep += 2.0 * p4;
          } else {
            fNext[i4 * 9 + 4] = p4;
          }

          // k=5: (+1, -1)
          const i5 = i - nx + 1;
          if (solid[i5] === 1) {
            fNext[base + 7] = p5;
            fxStep += 2.0 * p5;
            fyStep -= 2.0 * p5;
          } else {
            fNext[i5 * 9 + 5] = p5;
          }

          // k=6: (-1, -1)
          const i6 = i - nx - 1;
          if (solid[i6] === 1) {
            fNext[base + 8] = p6;
            fxStep -= 2.0 * p6;
            fyStep -= 2.0 * p6;
          } else {
            fNext[i6 * 9 + 6] = p6;
          }

          // k=7: (-1, +1)
          const i7 = i + nx - 1;
          if (solid[i7] === 1) {
            fNext[base + 5] = p7;
            fxStep -= 2.0 * p7;
            fyStep += 2.0 * p7;
          } else {
            fNext[i7 * 9 + 7] = p7;
          }

          // k=8: (+1, +1)
          const i8 = i + nx + 1;
          if (solid[i8] === 1) {
            fNext[base + 6] = p8;
            fxStep += 2.0 * p8;
            fyStep += 2.0 * p8;
          } else {
            fNext[i8 * 9 + 8] = p8;
          }
        }
        if (unstable) break;
      }

      if (unstable) {
        this.resetFlow();
        return;
      }

      // 2. Exact Boundary Conditions on fNext

      // 2a. Top Ceiling (y = 0): Free-slip specular reflection (zero shear, zero leakage)
      for (let x = 1; x < nx - 1; x++) {
        const iTop = x;
        const iBelow = nx + x;
        const bTop = iTop * 9;
        const bBelow = iBelow * 9;
        // Reflect upward-going populations from y=1 back down into y=1/y=0
        fNext[bTop + 0] = fNext[bBelow + 0];
        fNext[bTop + 1] = fNext[bBelow + 1];
        fNext[bTop + 3] = fNext[bBelow + 3];
        fNext[bTop + 4] = fNext[bTop + 2];
        fNext[bTop + 7] = fNext[bTop + 6];
        fNext[bTop + 8] = fNext[bTop + 5];
        rho[iTop] = rho[iBelow];
        ux[iTop] = ux[iBelow];
        uy[iTop] = 0;
      }

      // 2b. Bottom Floor (y = ny - 1): Moving Rolling-Road Wall (ux = u0, uy = 0)
      // Uses exact Zou-He moving wall / equilibrium moving belt for realistic ground effect
      const u2Floor = u0 * u0;
      for (let x = 1; x < nx - 1; x++) {
        const iBot = (ny - 1) * nx + x;
        const bBot = iBot * 9;
        const rWall = Math.max(0.85, Math.min(1.15, rho[iBot - nx]));
        rho[iBot] = rWall;
        ux[iBot] = u0;
        uy[iBot] = 0;
        for (let k = 0; k < 9; k++) {
          const cu = CX[k] * u0;
          fNext[bBot + k] =
            W[k] * rWall * (1.0 + 3.0 * cu + 4.5 * cu * cu - 1.5 * u2Floor);
        }
      }

      // 2c. Left Inlet (x = 0): Exact Zou-He Constant Velocity Inlet (ux = u0, uy = vPerturb)
      const vPerturb =
        u0 > 0.008 ? Math.sin(this.stepCount * 0.04) * 0.00018 : 0;
      for (let y = 1; y < ny - 1; y++) {
        const i = y * nx;
        const base = i * 9;
        // Copy neutral populations from x=1 if not streamed, keep streamed f3, f6, f7
        const f0 = fNext[base + 9]; // smooth from interior x=1
        const f2 = fNext[base + 9 + 2];
        const f4 = fNext[base + 9 + 4];
        const f3 = fNext[base + 3];
        const f6 = fNext[base + 6];
        const f7 = fNext[base + 7];

        const rhoIn = Math.max(
          0.85,
          Math.min(1.15, (f0 + f2 + f4 + 2.0 * (f3 + f6 + f7)) / (1.0 - u0))
        );

        fNext[base + 0] = f0;
        fNext[base + 2] = f2;
        fNext[base + 4] = f4;
        fNext[base + 1] = f3 + (2.0 / 3.0) * rhoIn * u0;
        fNext[base + 5] =
          f7 - 0.5 * (f2 - f4) + (1.0 / 6.0) * rhoIn * u0 - 0.5 * rhoIn * vPerturb;
        fNext[base + 8] =
          f6 + 0.5 * (f2 - f4) + (1.0 / 6.0) * rhoIn * u0 + 0.5 * rhoIn * vPerturb;

        rho[i] = rhoIn;
        ux[i] = u0;
        uy[i] = vPerturb;
      }

      // 2d. Right Outlet (x = nx - 1): Exact Zou-He Constant Pressure Outlet (rho = 1.0)
      for (let y = 1; y < ny - 1; y++) {
        const iOut = y * nx + (nx - 1);
        const iIn = iOut - 1;
        const bOut = iOut * 9;
        const bIn = iIn * 9;

        const f0 = fNext[bIn + 0];
        const f2 = fNext[bIn + 2];
        const f4 = fNext[bIn + 4];
        const f1 = fNext[bOut + 1];
        const f5 = fNext[bOut + 5];
        const f8 = fNext[bOut + 8];

        const rhoOut = 1.0;
        const uOut = Math.max(
          -0.05,
          Math.min(0.25, -1.0 + (f0 + f2 + f4 + 2.0 * (f1 + f5 + f8)) / rhoOut)
        );
        const vOut = Math.max(-0.1, Math.min(0.1, uy[iIn] * 0.85));

        fNext[bOut + 0] = f0;
        fNext[bOut + 2] = f2;
        fNext[bOut + 4] = f4;
        fNext[bOut + 3] = f1 - (2.0 / 3.0) * rhoOut * uOut;
        fNext[bOut + 6] =
          f8 - 0.5 * (f2 - f4) - (1.0 / 6.0) * rhoOut * uOut - 0.5 * rhoOut * vOut;
        fNext[bOut + 7] =
          f5 + 0.5 * (f2 - f4) - (1.0 / 6.0) * rhoOut * uOut + 0.5 * rhoOut * vOut;

        rho[iOut] = rhoOut;
        ux[iOut] = uOut;
        uy[iOut] = vOut;
      }

      // Corner nodes (equilibrium at freestream)
      const corners = [0, nx - 1, (ny - 1) * nx, ny * nx - 1];
      for (const ci of corners) {
        const cb = ci * 9;
        rho[ci] = 1.0;
        ux[ci] = u0;
        uy[ci] = 0;
        for (let k = 0; k < 9; k++) {
          const cu = CX[k] * u0;
          fNext[cb + k] = W[k] * (1.0 + 3.0 * cu + 4.5 * cu * cu - 1.5 * u2Floor);
        }
      }

      // Swap buffers
      this.f = fNext;
      this.fNext = f;

      fxAccum += fxStep;
      fyAccum += fyStep;

      if ((s & 1) === 0) {
        this.advectSmoke(u0);
      }
    }

    // 3. Compute derived visualization fields (speed & curl)
    this.computeDerivedFields();

    // 4. Update blockage-corrected aerodynamic coefficients (Cd & Cl)
    const avgFx = fxAccum / substeps;
    const avgFy = fyAccum / substeps;
    const u0Eff = this.currentLatticeU0;

    if (u0Eff > 0.005 && this.frontalHeight >= 2) {
      // Wind-tunnel solid-blockage ratio B = H_frontal / H_tunnel
      // Continuity speeds up flow around the body by ~ 1 / (1 - 0.5*B), inflating raw 2D forces by (1 - 0.5*B)^(-2).
      const blockage = Math.min(0.45, this.frontalHeight / (this.ny - 2));
      const blockageFactor = (1.0 - 0.5 * blockage) * (1.0 - 0.5 * blockage);

      const qDyn = 0.5 * 1.0 * u0Eff * u0Eff * this.frontalHeight;
      const rawCd = Math.max(-0.5, Math.min(3.5, (avgFx / qDyn) * blockageFactor));
      // Negative screen-y force is upward Lift (+Cl); positive screen-y force is downward Downforce (-Cl)
      const rawCl = Math.max(-4.5, Math.min(4.5, (-avgFy / qDyn) * blockageFactor));

      const alpha = 0.1;
      this.cdSmooth = this.cdSmooth * (1 - alpha) + rawCd * alpha;
      this.clSmooth = this.clSmooth * (1 - alpha) + rawCl * alpha;
    } else {
      this.cdSmooth *= 0.88;
      this.clSmooth *= 0.88;
    }
  }

  /** Semi-Lagrangian smoke advection with crisp wind-tunnel smoke rake jets */
  private advectSmoke(u0: number): void {
    const { nx, ny, ux, uy, solid, smoke, smokeNext } = this;

    const numJets = 13;
    const marginY = 8;
    const spacing = (ny - 2 * marginY) / (numJets - 1);

    for (let y = 1; y < ny - 1; y++) {
      const row = y * nx;
      for (let x = 1; x < nx - 1; x++) {
        const i = row + x;
        if (solid[i] === 1) {
          smokeNext[i] = 0;
          continue;
        }

        let bx = x - ux[i] * 2.0;
        let by = y - uy[i] * 2.0;

        if (bx < 0) bx = 0;
        else if (bx > nx - 1.001) bx = nx - 1.001;
        if (by < 0) by = 0;
        else if (by > ny - 1.001) by = ny - 1.001;

        const x0 = bx | 0;
        const y0 = by | 0;
        const tx = bx - x0;
        const ty = by - y0;

        const i00 = y0 * nx + x0;
        const i10 = i00 + 1;
        const i01 = i00 + nx;
        const i11 = i01 + 1;

        const s0 = smoke[i00] * (1 - tx) + smoke[i10] * tx;
        const s1 = smoke[i01] * (1 - tx) + smoke[i11] * tx;
        smokeNext[i] = (s0 * (1 - ty) + s1 * ty) * 0.997;
      }
    }

    if (u0 > 0.003) {
      const strength = Math.min(1.0, u0 / 0.03);
      for (let j = 0; j < numJets; j++) {
        const jy = marginY + j * spacing;
        const yMin = Math.max(2, Math.floor(jy - 1.6));
        const yMax = Math.min(ny - 3, Math.ceil(jy + 1.6));
        for (let y = yMin; y <= yMax; y++) {
          const dist = Math.abs(y - jy);
          const val = Math.max(0, 1.0 - dist / 1.5) * strength;
          for (let x = 1; x <= 3; x++) {
            const idx = y * nx + x;
            if (solid[idx] === 0 && val > smokeNext[idx]) {
              smokeNext[idx] = val;
            }
          }
        }
      }
    }

    const tmp = this.smoke;
    this.smoke = smokeNext;
    this.smokeNext = tmp;
  }

  /** Compute speed magnitude and vorticity (curl) fields */
  private computeDerivedFields(): void {
    const { nx, ny, ux, uy, curl, speed, solid } = this;
    let maxSpd = 0;

    for (let y = 1; y < ny - 1; y++) {
      const row = y * nx;
      for (let x = 1; x < nx - 1; x++) {
        const i = row + x;
        if (solid[i] === 1) {
          curl[i] = 0;
          speed[i] = 0;
          continue;
        }
        const u = ux[i];
        const v = uy[i];
        const spd = Math.sqrt(u * u + v * v);
        speed[i] = spd;
        if (spd > maxSpd) maxSpd = spd;

        curl[i] = (uy[i + 1] - uy[i - 1] - (ux[i + nx] - ux[i - nx])) * 0.5;
      }
    }

    this.maxLatticeSpeed = maxSpd;
  }

  /** Inspect exact physical flow quantities at any grid point (Pitot-Static Probe) */
  public probeAt(gx: number, gy: number): ProbeData {
    const x = Math.max(1, Math.min(this.nx - 2, Math.round(gx)));
    const y = Math.max(1, Math.min(this.ny - 2, Math.round(gy)));
    const i = y * this.nx + x;

    if (this.solid[i] === 1) {
      return { speedKmh: 0, cp: 0, deltaPa: 0, vorticity: 0, isSolid: true };
    }

    // Exact linear conversion: 0.125 lattice velocity == 300 km/h
    const speedKmh = (this.speed[i] / 0.125) * 300;
    const u0 = this.currentLatticeU0;
    const vMs = ((u0 / 0.125) * 300) / 3.6;
    const qReal = 0.5 * this.fluidDensity * vMs * vMs;

    if (u0 < 0.002) {
      return { speedKmh, cp: 0, deltaPa: 0, vorticity: this.curl[i], isSolid: false };
    }

    // Exact LBM pressure coefficient: Cp = (c_s^2 * (rho - 1)) / (0.5 * 1 * u0^2) = 2*(rho - 1) / (3 * u0^2)
    const cp = (2.0 * (this.rho[i] - 1.0)) / (3.0 * u0 * u0);
    const deltaPa = cp * qReal;

    return {
      speedKmh,
      cp: Math.max(-3.0, Math.min(1.5, cp)),
      deltaPa,
      vorticity: this.curl[i],
      isSolid: false,
    };
  }

  /** Return current real-time physical telemetry snapshot */
  public getTelemetry(): TelemetryData {
    const u0 = this.getLatticeVelocity();
    const speedRatio = u0 > 0.001 ? this.maxLatticeSpeed / u0 : 0;
    const maxSpeedKmh = this.windSpeedKmh * speedRatio;

    // Real-world physical quantities
    const vMs = this.windSpeedKmh / 3.6;
    const qReal = 0.5 * this.fluidDensity * vMs * vMs; // Dynamic pressure (Pa)
    const dragForceN =
      this.solidCount > 0 ? Math.max(0, qReal * this.referenceAreaM2 * this.cdSmooth) : 0;
    const liftForceN =
      this.solidCount > 0 ? qReal * this.referenceAreaM2 * this.clSmooth : 0;
    // Downforce in kgf (positive when pushing car onto the road)
    const downforceKg = -liftForceN / 9.80665;

    // Physical air kinematic viscosity at 20°C ~ 1.51e-5 m^2/s, scaled by user's viscosity slider
    const nuPhysical = 1.51e-5 * (this.viscosity / 0.014) * (1.225 / this.fluidDensity);
    const reynolds = vMs > 0.1 ? (vMs * this.characteristicLengthM) / nuPhysical : 0;

    const absCd = Math.max(0.01, Math.abs(this.cdSmooth));
    const ldRatio = this.solidCount > 0 ? Math.abs(this.clSmooth) / absCd : 0;

    return {
      cd: this.cdSmooth,
      cl: this.clSmooth,
      ldRatio,
      dragForceN,
      liftForceN,
      downforceKg,
      reynolds,
      maxSpeedKmh,
      windSpeedKmh: this.windSpeedKmh,
      solidCells: this.solidCount,
      frontalHeightCells: this.frontalHeight,
      isDownforce: this.clSmooth < -0.02,
    };
  }

  /** Sample velocity at fractional grid coordinates (for RK2 particle advection) */
  public sampleVelocity(gx: number, gy: number): [number, number] {
    const { nx, ny, ux, uy } = this;
    const cx = Math.max(0, Math.min(nx - 1.001, gx));
    const cy = Math.max(0, Math.min(ny - 1.001, gy));
    const x0 = cx | 0;
    const y0 = cy | 0;
    const tx = cx - x0;
    const ty = cy - y0;

    const i00 = y0 * nx + x0;
    const i10 = i00 + 1;
    const i01 = i00 + nx;
    const i11 = i01 + 1;

    const u0 = ux[i00] * (1 - tx) + ux[i10] * tx;
    const u1 = ux[i01] * (1 - tx) + ux[i11] * tx;
    const v0 = uy[i00] * (1 - tx) + uy[i10] * tx;
    const v1 = uy[i01] * (1 - tx) + uy[i11] * tx;

    return [u0 * (1 - ty) + u1 * ty, v0 * (1 - ty) + v1 * ty];
  }

  /** Render the selected fluid visualization directly into an RGBA ImageData buffer */
  public renderToImageData(data: Uint8ClampedArray, mode: VisualizationMode): void {
    const { size, solid, speed, rho, curl, smoke, velocityLut, pressureLut } = this;
    const u0 = Math.max(0.02, this.getLatticeVelocity());
    const invMaxSpeed = 1.0 / (u0 * 1.9);
    const invCpDenom = 2.0 / (3.0 * u0 * u0);

    if (mode === "smoke") {
      for (let i = 0; i < size; i++) {
        const p = i * 4;
        if (solid[i] === 1) {
          data[p] = 20;
          data[p + 1] = 20;
          data[p + 2] = 24;
          data[p + 3] = 255;
          continue;
        }

        const s = Math.min(1.0, smoke[i] * 1.28);
        const vort = Math.min(1.0, Math.abs(curl[i]) * 26.0);
        const r = 9 + s * 165 + vort * s * 50;
        const g = 9 + s * 225 + vort * s * 18;
        const b = 11 + s * 244 + vort * 42;

        data[p] = r > 255 ? 255 : r;
        data[p + 1] = g > 255 ? 255 : g;
        data[p + 2] = b > 255 ? 255 : b;
        data[p + 3] = 255;
      }
    } else if (mode === "velocity") {
      for (let i = 0; i < size; i++) {
        const p = i * 4;
        if (solid[i] === 1) {
          data[p] = 18;
          data[p + 1] = 18;
          data[p + 2] = 22;
          data[p + 3] = 255;
          continue;
        }

        let t = speed[i] * invMaxSpeed;
        if (t < 0) t = 0;
        else if (t > 1) t = 1;
        const idx = ((t * 255) | 0) * 3;
        data[p] = velocityLut[idx];
        data[p + 1] = velocityLut[idx + 1];
        data[p + 2] = velocityLut[idx + 2];
        data[p + 3] = 255;
      }
    } else {
      // Exact Pressure Coefficient (Cp) + Vorticity (Curl) hybrid mode
      // Cp = +1.0 (stagnation) -> crimson red; Cp = 0 -> dark ambient; Cp = -1.2 (suction/downforce) -> electric violet/blue
      for (let i = 0; i < size; i++) {
        const p = i * 4;
        if (solid[i] === 1) {
          data[p] = 18;
          data[p + 1] = 18;
          data[p + 2] = 22;
          data[p + 3] = 255;
          continue;
        }

        const cp = (rho[i] - 1.0) * invCpDenom;
        const c = curl[i] * 18.0;
        let t = 0.5 + 0.42 * Math.tanh(cp * 0.95) + 0.14 * Math.tanh(c);
        if (t < 0) t = 0;
        else if (t > 1) t = 1;

        const idx = ((t * 255) | 0) * 3;
        data[p] = pressureLut[idx];
        data[p + 1] = pressureLut[idx + 1];
        data[p + 2] = pressureLut[idx + 2];
        data[p + 3] = 255;
      }
    }
  }

  private buildVelocityLUT(): Uint8Array {
    const lut = new Uint8Array(256 * 3);
    const stops: [number, number, number, number][] = [
      [0.0, 9, 12, 28],
      [0.2, 12, 42, 108],
      [0.42, 6, 182, 212],
      [0.64, 34, 197, 94],
      [0.82, 250, 204, 21],
      [1.0, 239, 68, 68],
    ];
    this.fillGradientLUT(lut, stops);
    return lut;
  }

  private buildPressureLUT(): Uint8Array {
    const lut = new Uint8Array(256 * 3);
    const stops: [number, number, number, number][] = [
      [0.0, 124, 58, 237],
      [0.22, 37, 99, 235],
      [0.4, 15, 36, 68],
      [0.5, 12, 13, 18],
      [0.64, 124, 45, 18],
      [0.82, 249, 115, 22],
      [1.0, 239, 68, 68],
    ];
    this.fillGradientLUT(lut, stops);
    return lut;
  }

  private fillGradientLUT(
    lut: Uint8Array,
    stops: [number, number, number, number][]
  ): void {
    for (let i = 0; i < 256; i++) {
      const t = i / 255;
      let s0 = stops[0];
      let s1 = stops[stops.length - 1];
      for (let j = 0; j < stops.length - 1; j++) {
        if (t >= stops[j][0] && t <= stops[j + 1][0]) {
          s0 = stops[j];
          s1 = stops[j + 1];
          break;
        }
      }
      const span = Math.max(1e-6, s1[0] - s0[0]);
      const f = (t - s0[0]) / span;
      lut[i * 3] = Math.round(s0[1] + (s1[1] - s0[1]) * f);
      lut[i * 3 + 1] = Math.round(s0[2] + (s1[2] - s0[2]) * f);
      lut[i * 3 + 2] = Math.round(s0[3] + (s1[3] - s0[3]) * f);
    }
  }
}
