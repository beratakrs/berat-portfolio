export type EngineLayoutId = "I3" | "I4" | "I6" | "V6" | "V8";

export type FuelType = "gasoline" | "diesel";

export type AspirationType = "na" | "turbo";

export type FuelSystemType = "efi" | "carburetor";

export type BlockViewMode = "cutaway" | "solid" | "hidden";

export type SlowMotionFactor = 1 | 0.2 | 0.05;

export type GearPosition = "N" | 1 | 2 | 3 | 4 | 5 | 6;

export interface DrivetrainTelemetryState {
  rpm: number;
  throttlePct: number;
  gear: GearPosition;
  speedKmh: number;
  thermalLoadNorm: number;
  peakSurfaceTempC: number;
}

export type StrokePhase = "power" | "exhaust" | "intake" | "compression";

export type BankSide = "center" | "left" | "right";

export type InspectablePartId =
  | "crankshaft"
  | "piston_rod"
  | "camshaft_valves"
  | "spark_plug"
  | "diesel_injector"
  | "carburetor"
  | "efi_manifold"
  | "exhaust_headers"
  | "turbocharger"
  | "intercooler"
  | "engine_block";

export interface PartInfoSpec {
  id: InspectablePartId;
  title: string;
  category: string;
  description: string;
}

export interface TurboTelemetryState {
  /** Gauge pressure in Bar (negative = intake vacuum, positive = turbo boost) */
  boostBar: number;
  /** Gauge pressure in PSI */
  boostPsi: number;
  /** Estimated turbocharger shaft speed in RPM */
  turboRpm: number;
  /** Normalized turbine housing thermal glow [0..1] */
  turbineHeatNorm: number;
  /** Normalized spool level [0..1] */
  spoolNorm: number;
}

export interface FuelCycleProfile {
  id: FuelType;
  name: string;
  cycleName: string;
  maxRpm: number;
  idleRpm: number;
  compressionRatio: string;
  ignitionMethod: string;
  /** Extra piston crown deck approach in diesel mode for visibly tighter TDC squish */
  crownHeightOffset: number;
}

export interface MechanicalDimensions {
  boreRadius: number;
  crankRadius: number;
  conRodLength: number;
  pistonCrownHeight: number;
  pistonSkirtDepth: number;
  mainJournalRadius: number;
  crankPinRadius: number;
  deckHeight: number;
  camshaftHeight: number;
  camshaftLateralOffset: number;
  maxValveLift: number;
}

export interface CylinderSpec {
  index: number;
  cylinderNumber: number;
  bank: BankSide;
  bankAngleDeg: number;
  bankAngleRad: number;
  zPos: number;
  throwIndex: number;
  crankPinAngleDeg: number;
  crankPinAngleRad: number;
  crankPinWidth: number;
  crankPinCenterZ: number;
  firingAngleDeg: number;
}

export interface CrankMainBearingSpec {
  zPos: number;
  width: number;
}

export interface CrankWebSpec {
  zPos: number;
  thickness: number;
  pinAngleRad: number;
  isFlyingWeb?: boolean;
  angleA?: number;
  angleB?: number;
}

export interface CrankPinJournalSpec {
  zPos: number;
  width: number;
  angleRad: number;
}

export interface EngineBankSpec {
  id: BankSide;
  angleDeg: number;
  angleRad: number;
  zStart: number;
  zEnd: number;
  cylinderIndices: number[];
}

export interface EngineConfiguration {
  id: EngineLayoutId;
  name: string;
  shortLabel: string;
  subtitle: string;
  cylinderCount: number;
  vAngleDeg: number;
  firingIntervalDeg: number;
  firingOrder: number[];
  crankshaftType: string;
  displacementCc: number;
  dimensions: MechanicalDimensions;
  cylinders: CylinderSpec[];
  mainBearings: CrankMainBearingSpec[];
  crankPins: CrankPinJournalSpec[];
  crankWebs: CrankWebSpec[];
  banks: EngineBankSpec[];
  totalLength: number;
}

export interface CylinderKinematicState {
  cylinderNumber: number;
  pinX: number;
  pinY: number;
  pinZ: number;
  wristX: number;
  wristY: number;
  wristZ: number;
  pistonDisplacement: number;
  normalizedStroke: number;
  rodWorldAngleZ: number;
  cycleDeltaDeg: number;
  strokePhase: StrokePhase;
  phaseProgress: number;
  intakeValveLift: number;
  exhaustValveLift: number;
  sparkIntensity: number;
  injectionIntensity: number;
  /** Port EFI micro-spray intensity during intake stroke [0..1] */
  portInjectionIntensity: number;
  ignitionIntensity: number;
  flameRadiusNorm: number;
  gasColorR: number;
  gasColorG: number;
  gasColorB: number;
  gasOpacity: number;
}
