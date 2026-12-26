import { AspirationType, EngineLayoutId, FuelType } from "app/components/engine-3d/types/engine";

export interface EngineAudioParams {
  rpm: number;
  cylinderCount: number;
  layoutId: EngineLayoutId;
  fuelType: FuelType;
  aspiration: AspirationType;
  slowMotion: number;
  spoolNorm: number;
  /** Throttle opening [0..1] — opens exhaust lowpass, increases saturation & intake air rush */
  throttleNorm: number;
  /** Live boost gauge pressure in Bar */
  boostBar: number;
}

/**
 * Multi-layered procedural Web Audio API Internal Combustion Engine Synthesizer.
 * Zero external audio files — engineered to eliminate synthetic "bee buzz" via:
 *   1. Multi-harmonic detuned oscillator bank (0.5x sub-crank, 1x paired fundamentals, 1.5x/2x exhaust harmonics)
 *   2. Per-layout firing-order amplitude modulation (I3 rough thrum, I4 crisp, I6/V6 velvety, V8 cross-plane lope)
 *   3. Pink & white filtered noise layers (mechanical valvetrain/clatter + throttle-driven intake/exhaust air rush)
 *   4. Warm tanh soft-clip WaveShaper -> Exhaust Body Resonator -> Dynamic Throttle/RPM Lowpass Filter
 *   5. Turbocharger spool whistle + crisp pneumatic Blow-Off Valve ("çuf / flutter")
 *   6. Master DynamicsCompressorNode + setTargetAtTime smoothing everywhere (zero clicks/clipping)
 */
export class EngineAudioSynthesizer {
  private ctx: AudioContext | null = null;
  private isRunning = false;

  // Output bus
  private compressor: DynamicsCompressorNode | null = null;
  private masterGain: GainNode | null = null;

  // Exhaust shaping chain
  private exhaustLowpass: BiquadFilterNode | null = null;
  private exhaustBodyEq: BiquadFilterNode | null = null;
  private preDriveGain: GainNode | null = null;
  private amGain: GainNode | null = null;

  // Multi-harmonic oscillator bank
  private oscSub: OscillatorNode | null = null;
  private oscFundA: OscillatorNode | null = null;
  private oscFundB: OscillatorNode | null = null;
  private oscHarmUpper: OscillatorNode | null = null;

  private subGain: GainNode | null = null;
  private fundGain: GainNode | null = null;
  private harmUpperGain: GainNode | null = null;

  // Firing-order / V8 Cross-plane Lope AM LFO
  private lopeLfo: OscillatorNode | null = null;
  private lopeDepthGain: GainNode | null = null;

  // Filtered Noise Layers (Pink combustion/intake rush + White mechanical valvetrain/clatter)
  private noiseWhiteBuf: AudioBuffer | null = null;
  private noisePinkBuf: AudioBuffer | null = null;

  private intakeRushFilter: BiquadFilterNode | null = null;
  private intakeRushGain: GainNode | null = null;

  private mechValvetrainFilter: BiquadFilterNode | null = null;
  private mechValvetrainGain: GainNode | null = null;

  // Turbocharger Whistle Layer
  private turboWhistleOsc: OscillatorNode | null = null;
  private turboWhistleGain: GainNode | null = null;
  private turboAirFilter: BiquadFilterNode | null = null;
  private turboAirGain: GainNode | null = null;

  private lastBovTimeMs = 0;

  private createWarmTanhCurve(drive = 2.4): Float32Array<ArrayBuffer> {
    const samples = 1024;
    const buffer = new ArrayBuffer(samples * Float32Array.BYTES_PER_ELEMENT);
    const curve = new Float32Array(buffer);
    for (let i = 0; i < samples; i++) {
      const x = (i * 2) / samples - 1;
      // Warm asymmetric soft-clip saturation (adds rich 2nd-order exhaust warmth)
      curve[i] = Math.tanh(x * drive + 0.16 * x * x) * 0.92;
    }
    return curve;
  }

  private createWhiteNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * 2.5);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  /**
   * Paul Kellet's precision Pink Noise (-3dB/octave) generator for organic airflow & combustion rumble.
   */
  private createPinkNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * 2.5);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let b4 = 0;
    let b5 = 0;
    let b6 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.969 * b2 + white * 0.153852;
      b3 = 0.8665 * b3 + white * 0.3104856;
      b4 = 0.55 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.016898;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
      b6 = white * 0.115926;
    }
    return buffer;
  }

  public start(): void {
    if (typeof window === "undefined") return;

    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return;

      const ctx = new AudioCtx();
      this.ctx = ctx;

      // 0. Master Dynamics Compressor (prevents clipping & audio harshness across all peaks)
      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -14;
      compressor.knee.value = 18;
      compressor.ratio.value = 6;
      compressor.attack.value = 0.005;
      compressor.release.value = 0.12;
      compressor.connect(ctx.destination);
      this.compressor = compressor;

      const masterGain = ctx.createGain();
      masterGain.gain.value = 0;
      masterGain.connect(compressor);
      this.masterGain = masterGain;

      // 1. Dynamic Exhaust Lowpass Filter (muffled warm bass at idle -> aggressive open roar at WOT)
      const exhaustLowpass = ctx.createBiquadFilter();
      exhaustLowpass.type = "lowpass";
      exhaustLowpass.frequency.value = 220;
      exhaustLowpass.Q.value = 1.5;
      exhaustLowpass.connect(masterGain);
      this.exhaustLowpass = exhaustLowpass;

      // 2. Exhaust Body Resonator EQ (adds authentic 70-120 Hz mechanical chest fullness)
      const exhaustBodyEq = ctx.createBiquadFilter();
      exhaustBodyEq.type = "peaking";
      exhaustBodyEq.frequency.value = 95;
      exhaustBodyEq.Q.value = 1.3;
      exhaustBodyEq.gain.value = 6.5;
      exhaustBodyEq.connect(exhaustLowpass);
      this.exhaustBodyEq = exhaustBodyEq;

      // 3. Soft-Clip Saturation WaveShaper (4x oversampled tanh curve for zero digital aliasing buzz)
      const shaper = ctx.createWaveShaper();
      shaper.curve = this.createWarmTanhCurve(2.5);
      shaper.oversample = "4x";
      shaper.connect(exhaustBodyEq);

      // 4. Pre-Drive Gain (pushes shaper harder on throttle for realistic load growl)
      const preDriveGain = ctx.createGain();
      preDriveGain.gain.value = 0.55;
      preDriveGain.connect(shaper);
      this.preDriveGain = preDriveGain;

      // 5. Firing-Order Amplitude Modulation Stage (gives rhythmic lope / V8 gurgle)
      const amGain = ctx.createGain();
      amGain.gain.value = 0.78;
      amGain.connect(preDriveGain);
      this.amGain = amGain;

      const lopeLfo = ctx.createOscillator();
      lopeLfo.type = "sine";
      lopeLfo.frequency.value = 12;
      const lopeDepthGain = ctx.createGain();
      lopeDepthGain.gain.value = 0.22;
      lopeLfo.connect(lopeDepthGain);
      lopeDepthGain.connect(amGain.gain);
      lopeLfo.start();
      this.lopeLfo = lopeLfo;
      this.lopeDepthGain = lopeDepthGain;

      // 6. Multi-Harmonic Engine Oscillator Bank
      // 6a. 0.5x Sub-Fundamental Crankshaft Bass (Triangle)
      const oscSub = ctx.createOscillator();
      oscSub.type = "triangle";
      oscSub.frequency.value = 22;
      const subGain = ctx.createGain();
      subGain.gain.value = 0.58;
      oscSub.connect(subGain);
      subGain.connect(amGain);
      oscSub.start();
      this.oscSub = oscSub;
      this.subGain = subGain;

      // 6b. 1.0x Dual Slightly-Detuned Fundamental Firing Oscillators (eliminates sterile buzz!)
      const fundGain = ctx.createGain();
      fundGain.gain.value = 0.34;
      fundGain.connect(amGain);
      this.fundGain = fundGain;

      const oscFundA = ctx.createOscillator();
      oscFundA.type = "sawtooth";
      oscFundA.frequency.value = 44;
      oscFundA.connect(fundGain);
      oscFundA.start();
      this.oscFundA = oscFundA;

      const oscFundB = ctx.createOscillator();
      oscFundB.type = "triangle";
      oscFundB.frequency.value = 44.3;
      oscFundB.connect(fundGain);
      oscFundB.start();
      this.oscFundB = oscFundB;

      // 6c. 2.0x / 1.5x Upper Exhaust Harmonics (Sawtooth, soft-filtered before waveshaper)
      const oscHarmUpper = ctx.createOscillator();
      oscHarmUpper.type = "sawtooth";
      oscHarmUpper.frequency.value = 88;
      const harmSoftLp = ctx.createBiquadFilter();
      harmSoftLp.type = "lowpass";
      harmSoftLp.frequency.value = 950;
      const harmUpperGain = ctx.createGain();
      harmUpperGain.gain.value = 0.18;
      oscHarmUpper.connect(harmSoftLp);
      harmSoftLp.connect(harmUpperGain);
      harmUpperGain.connect(amGain);
      oscHarmUpper.start();
      this.oscHarmUpper = oscHarmUpper;
      this.harmUpperGain = harmUpperGain;

      // 7. Filtered Noise Buffers (Combustion/Intake Air Rush + Mechanical Valvetrain/Chain)
      const whiteBuf = this.createWhiteNoiseBuffer(ctx);
      const pinkBuf = this.createPinkNoiseBuffer(ctx);
      this.noiseWhiteBuf = whiteBuf;
      this.noisePinkBuf = pinkBuf;

      // 7a. Pink Noise -> High-Q Bandpass for Intake Airflow & Combustion Breath ("Hışırtı")
      const intakeSrc = ctx.createBufferSource();
      intakeSrc.buffer = pinkBuf;
      intakeSrc.loop = true;
      const intakeRushFilter = ctx.createBiquadFilter();
      intakeRushFilter.type = "bandpass";
      intakeRushFilter.frequency.value = 520;
      intakeRushFilter.Q.value = 2.8;
      const intakeRushGain = ctx.createGain();
      intakeRushGain.gain.value = 0.14;
      intakeSrc.connect(intakeRushFilter);
      intakeRushFilter.connect(intakeRushGain);
      intakeRushGain.connect(amGain);
      intakeSrc.start();
      this.intakeRushFilter = intakeRushFilter;
      this.intakeRushGain = intakeRushGain;

      // 7b. White Noise -> High-Q Bandpass for Mechanical Valvetrain / Timing Chain / Diesel Clatter
      const mechSrc = ctx.createBufferSource();
      mechSrc.buffer = whiteBuf;
      mechSrc.loop = true;
      const mechValvetrainFilter = ctx.createBiquadFilter();
      mechValvetrainFilter.type = "bandpass";
      mechValvetrainFilter.frequency.value = 1450;
      mechValvetrainFilter.Q.value = 4.6;
      const mechValvetrainGain = ctx.createGain();
      mechValvetrainGain.gain.value = 0.03;
      mechSrc.connect(mechValvetrainFilter);
      mechValvetrainFilter.connect(mechValvetrainGain);
      mechValvetrainGain.connect(amGain);
      mechSrc.start();
      this.mechValvetrainFilter = mechValvetrainFilter;
      this.mechValvetrainGain = mechValvetrainGain;

      // 8. Turbocharger Spool Whistle (High-frequency Sine + Narrow-Bandpass Air Stream -> Master)
      const turboWhistleOsc = ctx.createOscillator();
      turboWhistleOsc.type = "sine";
      turboWhistleOsc.frequency.value = 1800;
      const turboWhistleGain = ctx.createGain();
      turboWhistleGain.gain.value = 0;
      turboWhistleOsc.connect(turboWhistleGain);
      turboWhistleGain.connect(masterGain);
      turboWhistleOsc.start();
      this.turboWhistleOsc = turboWhistleOsc;
      this.turboWhistleGain = turboWhistleGain;

      const turboAirSrc = ctx.createBufferSource();
      turboAirSrc.buffer = whiteBuf;
      turboAirSrc.loop = true;
      const turboAirFilter = ctx.createBiquadFilter();
      turboAirFilter.type = "bandpass";
      turboAirFilter.frequency.value = 2800;
      turboAirFilter.Q.value = 6.2;
      const turboAirGain = ctx.createGain();
      turboAirGain.gain.value = 0;
      turboAirSrc.connect(turboAirFilter);
      turboAirFilter.connect(turboAirGain);
      turboAirGain.connect(masterGain);
      turboAirSrc.start();
      this.turboAirFilter = turboAirFilter;
      this.turboAirGain = turboAirGain;
    }

    if (this.ctx.state === "suspended") {
      void this.ctx.resume();
    }
    this.isRunning = true;
  }

  public stop(): void {
    this.isRunning = false;
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.045);
    }
  }

  public update(params: EngineAudioParams): void {
    if (!this.isRunning || !this.ctx || !this.masterGain) return;

    const now = this.ctx.currentTime;
    const {
      rpm,
      cylinderCount,
      layoutId,
      fuelType,
      aspiration,
      slowMotion,
      spoolNorm,
      throttleNorm,
      boostBar,
    } = params;

    if (rpm <= 15) {
      this.masterGain.gain.setTargetAtTime(0, now, 0.055);
      return;
    }

    const maxRpm = fuelType === "diesel" ? 5000 : 8000;
    const rpmNorm = Math.min(1, rpm / maxRpm);
    const load = Math.max(0, Math.min(1, throttleNorm));

    // Fundamental 4-stroke firing frequency: f = (RPM / 60) * (cylinders / 2)
    const audibleTimeScale = slowMotion < 1 ? Math.pow(slowMotion, 0.34) : 1;
    const fundHz = Math.max(
      15,
      (rpm / 60) * (cylinderCount / 2) * audibleTimeScale
    );

    // Distinct acoustic voicing per engine configuration
    let subGainTarget = 0.54;
    let fundGainTarget = 0.32;
    let upperRatio = 2.0;
    let upperGainTarget = 0.16;
    let lopeRatio = 0.5;
    let lopeDepth = 0.18;
    let bodyEqHz = 105;
    let bodyEqGainDb = 5.5;
    let detuneFactor = 1.007;

    switch (layoutId) {
      case "I3":
        // Rough, throaty, slightly uneven 3-cylinder growl (strong 0.5x & 1.5x off-beat thrum)
        subGainTarget = 0.64;
        fundGainTarget = 0.34;
        upperRatio = 1.5;
        upperGainTarget = 0.24;
        lopeRatio = 0.333;
        lopeDepth = 0.32;
        bodyEqHz = 95;
        bodyEqGainDb = 6.5;
        detuneFactor = 1.012;
        break;

      case "I4":
        // Clean, crisp, eager-to-rev 4-cylinder cadence
        subGainTarget = 0.46;
        fundGainTarget = 0.33;
        upperRatio = 2.0;
        upperGainTarget = 0.22;
        lopeRatio = 0.5;
        lopeDepth = 0.16;
        bodyEqHz = 115;
        bodyEqGainDb = 4.5;
        detuneFactor = 1.005;
        break;

      case "I6":
        // Silky, velvety, naturally balanced 6-cylinder musical mid-range
        subGainTarget = 0.48;
        fundGainTarget = 0.35;
        upperRatio = 2.0;
        upperGainTarget = 0.26;
        lopeRatio = 0.5;
        lopeDepth = 0.08;
        bodyEqHz = 125;
        bodyEqGainDb = 5.5;
        detuneFactor = 1.004;
        break;

      case "V6":
        // Full-bodied, punchy 60-degree V6 mid-growl
        subGainTarget = 0.54;
        fundGainTarget = 0.34;
        upperRatio = 1.5;
        upperGainTarget = 0.24;
        lopeRatio = 0.5;
        lopeDepth = 0.14;
        bodyEqHz = 108;
        bodyEqGainDb = 6.0;
        detuneFactor = 1.008;
        break;

      case "V8":
        // Deep, resonant 90-degree Cross-Plane American V8 "gurgle / lope" (60-120 Hz bass punch!)
        subGainTarget = 0.78;
        fundGainTarget = 0.3;
        upperRatio = 1.5;
        upperGainTarget = 0.2;
        lopeRatio = 0.25; // Characteristic cross-plane uneven bank-firing pulse!
        lopeDepth = 0.38;
        bodyEqHz = 82;
        bodyEqGainDb = 8.5;
        detuneFactor = 1.014;
        break;
    }

    // 1. Update Multi-Harmonic Oscillator Frequencies smoothly (zero clicking)
    this.oscSub?.frequency.setTargetAtTime(Math.max(12, fundHz * 0.5), now, 0.04);
    this.oscFundA?.frequency.setTargetAtTime(fundHz, now, 0.04);
    this.oscFundB?.frequency.setTargetAtTime(fundHz * detuneFactor, now, 0.04);
    this.oscHarmUpper?.frequency.setTargetAtTime(fundHz * upperRatio, now, 0.04);

    this.subGain?.gain.setTargetAtTime(subGainTarget * (0.82 + 0.28 * load), now, 0.05);
    this.fundGain?.gain.setTargetAtTime(fundGainTarget * (0.75 + 0.35 * load), now, 0.05);
    this.harmUpperGain?.gain.setTargetAtTime(
      upperGainTarget * (0.45 + 0.85 * rpmNorm * (0.4 + 0.6 * load)),
      now,
      0.05
    );

    // 2. Firing-Order / V8 Cross-Plane AM Lope (deepest at idle/low RPM, smooths out near redline)
    const lopeHz = Math.max(4.5, fundHz * lopeRatio);
    this.lopeLfo?.frequency.setTargetAtTime(lopeHz, now, 0.045);
    this.lopeDepthGain?.gain.setTargetAtTime(
      lopeDepth * (1 - rpmNorm * 0.56) * (0.7 + 0.3 * load),
      now,
      0.055
    );

    // 3. Exhaust Body EQ & Pre-Saturation Drive (throttle-sensitive warmth & roar)
    this.exhaustBodyEq?.frequency.setTargetAtTime(
      bodyEqHz + rpmNorm * 35,
      now,
      0.06
    );
    this.exhaustBodyEq?.gain.setTargetAtTime(bodyEqGainDb, now, 0.06);

    const driveLevel = 0.42 + load * 0.48 + rpmNorm * 0.25;
    this.preDriveGain?.gain.setTargetAtTime(driveLevel, now, 0.05);

    // 4. Dynamic Exhaust Lowpass Cutoff (deep & muffled at idle, opens wide under throttle & high RPM!)
    const idleCutoff = fuelType === "diesel" ? 135 : 165;
    const maxCutoff = fuelType === "diesel" ? 1150 : 2250;
    const openingFactor = Math.pow(rpmNorm, 1.05) * 0.62 + load * 0.38;
    const cutoffHz = idleCutoff + Math.pow(openingFactor, 1.15) * (maxCutoff - idleCutoff);
    this.exhaustLowpass?.frequency.setTargetAtTime(cutoffHz, now, 0.045);
    this.exhaustLowpass?.Q.setTargetAtTime(1.3 + load * 1.1, now, 0.06);

    // 5. Pink-Noise Intake Airflow & Exhaust Breath ("Hışırtı") — swells dramatically when pressing Throttle!
    const rushFreq = 320 + rpmNorm * 850 + load * 520;
    const rushGain = 0.06 + load * 0.22 + rpmNorm * 0.1;
    this.intakeRushFilter?.frequency.setTargetAtTime(rushFreq, now, 0.05);
    this.intakeRushGain?.gain.setTargetAtTime(rushGain, now, 0.05);

    // 6. White-Noise Mechanical Valvetrain / Chain / Diesel Injection Clatter
    const mechFreq =
      fuelType === "diesel" ? 1050 + rpmNorm * 750 : 1650 + rpmNorm * 1100;
    const mechGain =
      fuelType === "diesel"
        ? 0.14 * (1 - rpmNorm * 0.35) + 0.04 * load
        : 0.025 + rpmNorm * 0.045;
    this.mechValvetrainFilter?.frequency.setTargetAtTime(mechFreq, now, 0.05);
    this.mechValvetrainGain?.gain.setTargetAtTime(mechGain, now, 0.05);

    // 7. Turbocharger Spool Whistle (subtle, non-piercing sine + narrow bandpass air stream under boost)
    if (aspiration === "turbo" && spoolNorm > 0.14) {
      const wNorm = Math.max(0, (spoolNorm - 0.14) / 0.86);
      const boostFactor = Math.max(0.25, Math.min(1, (boostBar + 0.2) / 1.5));
      const whistleFreq = 1600 + wNorm * 3550;
      this.turboWhistleOsc?.frequency.setTargetAtTime(whistleFreq, now, 0.055);
      this.turboWhistleGain?.gain.setTargetAtTime(
        Math.pow(wNorm, 1.45) * 0.036 * boostFactor,
        now,
        0.065
      );
      this.turboAirFilter?.frequency.setTargetAtTime(
        2200 + wNorm * 2800,
        now,
        0.06
      );
      this.turboAirGain?.gain.setTargetAtTime(
        Math.pow(wNorm, 1.35) * 0.032 * boostFactor,
        now,
        0.065
      );
    } else {
      this.turboWhistleGain?.gain.setTargetAtTime(0, now, 0.06);
      this.turboAirGain?.gain.setTargetAtTime(0, now, 0.06);
    }

    // 8. Smooth Master Volume Envelope
    const masterVol = 0.22 + rpmNorm * 0.14 + load * 0.12;
    this.masterGain.gain.setTargetAtTime(masterVol, now, 0.055);
  }

  /**
   * Synthesizes a crisp pneumatic Turbo Blow-Off / Flutter ("çuf-tu-tu") pressure dump
   * when throttle suddenly snaps closed under positive boost.
   */
  public triggerBlowOff(boostIntensity: number): void {
    if (!this.isRunning || !this.ctx || !this.noiseWhiteBuf || !this.compressor) {
      return;
    }

    const nowMs = performance.now();
    if (nowMs - this.lastBovTimeMs < 360) return;
    this.lastBovTimeMs = nowMs;

    const ctx = this.ctx;
    const t0 = ctx.currentTime;
    const strength = Math.max(0.25, Math.min(1, boostIntensity));
    const duration = 0.26 + strength * 0.18;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseWhiteBuf;
    src.loop = true;

    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.Q.setValueAtTime(4.2, t0);
    bp.frequency.setValueAtTime(4200, t0);
    bp.frequency.exponentialRampToValueAtTime(1080, t0 + duration);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.linearRampToValueAtTime(0.24 * strength, t0 + 0.01);
    env.gain.exponentialRampToValueAtTime(0.001, t0 + duration);

    // Subtle compressor surge flutter modulation ("çuf-tu-tu")
    const flutterOsc = ctx.createOscillator();
    flutterOsc.type = "sine";
    flutterOsc.frequency.setValueAtTime(25, t0);
    const flutterDepth = ctx.createGain();
    flutterDepth.gain.setValueAtTime(0.065 * strength, t0);
    flutterDepth.gain.linearRampToValueAtTime(0, t0 + duration * 0.85);
    flutterOsc.connect(flutterDepth);
    flutterDepth.connect(env.gain);

    src.connect(bp);
    bp.connect(env);
    env.connect(this.compressor);

    src.start(t0);
    flutterOsc.start(t0);
    src.stop(t0 + duration + 0.03);
    flutterOsc.stop(t0 + duration + 0.03);
  }

  public dispose(): void {
    this.isRunning = false;
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
