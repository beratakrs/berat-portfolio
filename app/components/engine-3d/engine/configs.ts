import {
  BankSide,
  CrankMainBearingSpec,
  CrankPinJournalSpec,
  CrankWebSpec,
  CylinderSpec,
  EngineBankSpec,
  EngineConfiguration,
  EngineLayoutId,
  MechanicalDimensions,
} from "app/components/engine-3d/types/engine";

const DEG2RAD = Math.PI / 180;

export const BASE_DIMENSIONS: MechanicalDimensions = {
  boreRadius: 0.43, // 86 mm bore (1 unit = 100 mm)
  crankRadius: 0.43, // 86 mm stroke (2 * 0.43)
  conRodLength: 1.48, // 148 mm rod length (R/L = 0.29)
  pistonCrownHeight: 0.31,
  pistonSkirtDepth: 0.27,
  mainJournalRadius: 0.2,
  crankPinRadius: 0.175,
  deckHeight: 2.28,
  camshaftHeight: 2.98,
  camshaftLateralOffset: 0.26,
  maxValveLift: 0.115,
};

function normalizeDeg360(deg: number): number {
  return ((deg % 360) + 360) % 360;
}

function buildInlineConfig(
  id: EngineLayoutId,
  name: string,
  shortLabel: string,
  subtitle: string,
  cylinderCount: number,
  firingOrder: number[],
  crankshaftType: string,
  displacementCc: number
): EngineConfiguration {
  const pitch = 1.08;
  const mainWidth = 0.22;
  const webThickness = 0.14;
  const pinWidth = pitch - mainWidth - webThickness * 2; // 0.58
  const firingIntervalDeg = 720 / cylinderCount;

  const zOffsetCenter = ((cylinderCount - 1) * pitch) / 2;

  // Map cylinderNumber -> firingAngleDeg
  const firingAngleByCyl = new Map<number, number>();
  firingOrder.forEach((cylNum, orderIdx) => {
    firingAngleByCyl.set(cylNum, orderIdx * firingIntervalDeg);
  });

  const cylinders: CylinderSpec[] = [];
  const mainBearings: CrankMainBearingSpec[] = [];
  const crankPins: CrankPinJournalSpec[] = [];
  const crankWebs: CrankWebSpec[] = [];

  for (let i = 0; i <= cylinderCount; i++) {
    mainBearings.push({
      zPos: i * pitch - pitch / 2 - zOffsetCenter,
      width: mainWidth,
    });
  }

  for (let i = 0; i < cylinderCount; i++) {
    const cylinderNumber = i + 1;
    const zPos = i * pitch - zOffsetCenter;
    const firingAngleDeg = firingAngleByCyl.get(cylinderNumber) ?? 0;
    // TDC invariant: firingAngle + crankPinAngle - bankAngle === 0 (mod 360)
    const crankPinAngleDeg = normalizeDeg360(0 - firingAngleDeg);
    const crankPinAngleRad = crankPinAngleDeg * DEG2RAD;

    cylinders.push({
      index: i,
      cylinderNumber,
      bank: "center",
      bankAngleDeg: 0,
      bankAngleRad: 0,
      zPos,
      throwIndex: i,
      crankPinAngleDeg,
      crankPinAngleRad,
      crankPinWidth: pinWidth,
      crankPinCenterZ: zPos,
      firingAngleDeg,
    });

    crankPins.push({
      zPos,
      width: pinWidth,
      angleRad: crankPinAngleRad,
    });

    const webHalfOffset = pinWidth / 2 + webThickness / 2;
    crankWebs.push(
      {
        zPos: zPos - webHalfOffset,
        thickness: webThickness,
        pinAngleRad: crankPinAngleRad,
      },
      {
        zPos: zPos + webHalfOffset,
        thickness: webThickness,
        pinAngleRad: crankPinAngleRad,
      }
    );
  }

  const banks: EngineBankSpec[] = [
    {
      id: "center",
      angleDeg: 0,
      angleRad: 0,
      zStart: -zOffsetCenter - pitch * 0.58,
      zEnd: (cylinderCount - 1) * pitch - zOffsetCenter + pitch * 0.58,
      cylinderIndices: cylinders.map((c) => c.index),
    },
  ];

  return {
    id,
    name,
    shortLabel,
    subtitle,
    cylinderCount,
    vAngleDeg: 0,
    firingIntervalDeg,
    firingOrder,
    crankshaftType,
    displacementCc,
    dimensions: BASE_DIMENSIONS,
    cylinders,
    mainBearings,
    crankPins,
    crankWebs,
    banks,
    totalLength: cylinderCount * pitch + 0.4,
  };
}

function buildV6Config(): EngineConfiguration {
  // 60-degree V6 with split crankpins (60-deg flying web offset) for smooth 120-deg even firing
  const throwCount = 3;
  const throwPitch = 1.44;
  const mainWidth = 0.24;
  const outerWebThickness = 0.14;
  const flyingWebThickness = 0.12;
  const splitPinWidth =
    (throwPitch - mainWidth - outerWebThickness * 2 - flyingWebThickness) / 2; // 0.40

  const zCenter = ((throwCount - 1) * throwPitch) / 2;
  // Viewing from front (-Z looking +Z): Bank 1 (cyl 1,3,5) at +30 deg, Bank 2 (cyl 2,4,6) at -30 deg
  const firingOrder = [1, 2, 3, 4, 5, 6];
  const firingIntervalDeg = 120;
  const firingAngleByCyl = new Map<number, number>();
  firingOrder.forEach((cyl, idx) => firingAngleByCyl.set(cyl, idx * firingIntervalDeg));

  const mainBearings: CrankMainBearingSpec[] = [];
  for (let t = 0; t <= throwCount; t++) {
    mainBearings.push({
      zPos: t * throwPitch - throwPitch / 2 - zCenter,
      width: mainWidth,
    });
  }

  const cylinders: CylinderSpec[] = [];
  const crankPins: CrankPinJournalSpec[] = [];
  const crankWebs: CrankWebSpec[] = [];

  for (let t = 0; t < throwCount; t++) {
    const zThrow = t * throwPitch - zCenter;
    const pinOffset = flyingWebThickness / 2 + splitPinWidth / 2; // 0.26

    const cylLeftNum = t * 2 + 1; // 1, 3, 5 (+30 deg bank)
    const cylRightNum = t * 2 + 2; // 2, 4, 6 (-30 deg bank)

    const fireL = firingAngleByCyl.get(cylLeftNum) ?? 0;
    const fireR = firingAngleByCyl.get(cylRightNum) ?? 0;

    const bankAngleL = 30;
    const bankAngleR = -30;

    const pinAngleLDeg = normalizeDeg360(bankAngleL - fireL);
    const pinAngleRDeg = normalizeDeg360(bankAngleR - fireR);
    const pinAngleLRad = pinAngleLDeg * DEG2RAD;
    const pinAngleRRad = pinAngleRDeg * DEG2RAD;

    const zL = zThrow - pinOffset;
    const zR = zThrow + pinOffset;

    cylinders.push({
      index: cylinders.length,
      cylinderNumber: cylLeftNum,
      bank: "left",
      bankAngleDeg: bankAngleL,
      bankAngleRad: bankAngleL * DEG2RAD,
      zPos: zL,
      throwIndex: t,
      crankPinAngleDeg: pinAngleLDeg,
      crankPinAngleRad: pinAngleLRad,
      crankPinWidth: splitPinWidth,
      crankPinCenterZ: zL,
      firingAngleDeg: fireL,
    });

    cylinders.push({
      index: cylinders.length,
      cylinderNumber: cylRightNum,
      bank: "right",
      bankAngleDeg: bankAngleR,
      bankAngleRad: bankAngleR * DEG2RAD,
      zPos: zR,
      throwIndex: t,
      crankPinAngleDeg: pinAngleRDeg,
      crankPinAngleRad: pinAngleRRad,
      crankPinWidth: splitPinWidth,
      crankPinCenterZ: zR,
      firingAngleDeg: fireR,
    });

    crankPins.push(
      { zPos: zL, width: splitPinWidth, angleRad: pinAngleLRad },
      { zPos: zR, width: splitPinWidth, angleRad: pinAngleRRad }
    );

    // Front web, center flying web, rear web
    crankWebs.push(
      {
        zPos: zL - splitPinWidth / 2 - outerWebThickness / 2,
        thickness: outerWebThickness,
        pinAngleRad: pinAngleLRad,
      },
      {
        zPos: zThrow,
        thickness: flyingWebThickness,
        pinAngleRad: (pinAngleLRad + pinAngleRRad) / 2,
        isFlyingWeb: true,
        angleA: pinAngleLRad,
        angleB: pinAngleRRad,
      },
      {
        zPos: zR + splitPinWidth / 2 + outerWebThickness / 2,
        thickness: outerWebThickness,
        pinAngleRad: pinAngleRRad,
      }
    );
  }

  const leftCyls = cylinders.filter((c) => c.bank === "left");
  const rightCyls = cylinders.filter((c) => c.bank === "right");

  const banks: EngineBankSpec[] = [
    {
      id: "left",
      angleDeg: 30,
      angleRad: 30 * DEG2RAD,
      zStart: leftCyls[0].zPos - 0.62,
      zEnd: leftCyls[leftCyls.length - 1].zPos + 0.62,
      cylinderIndices: leftCyls.map((c) => c.index),
    },
    {
      id: "right",
      angleDeg: -30,
      angleRad: -30 * DEG2RAD,
      zStart: rightCyls[0].zPos - 0.62,
      zEnd: rightCyls[rightCyls.length - 1].zPos + 0.62,
      cylinderIndices: rightCyls.map((c) => c.index),
    },
  ];

  return {
    id: "V6",
    name: "V6 (60° Split-Pin)",
    shortLabel: "V6 60°",
    subtitle: "60° V-Açısı • Eşit Aralıklı (120°) Split-Pin Krank",
    cylinderCount: 6,
    vAngleDeg: 60,
    firingIntervalDeg: 120,
    firingOrder,
    crankshaftType: "60° Split-Pin (Flying Web)",
    displacementCc: 2998,
    dimensions: BASE_DIMENSIONS,
    cylinders,
    mainBearings,
    crankPins,
    crankWebs,
    banks,
    totalLength: throwCount * throwPitch + 0.5,
  };
}

function buildV8Config(): EngineConfiguration {
  // Authentic 90-degree Cross-plane V8:
  // 4 shared crankpins at 0°/90°/270°/180° (shifted +45° to align Cyl #1 TDC at 0°),
  // side-by-side connecting rods per pin, legendary firing order 1-8-4-3-6-5-7-2!
  const throwCount = 4;
  const throwPitch = 1.32;
  const mainWidth = 0.24;
  const webThickness = 0.15;
  const sharedPinWidth = throwPitch - mainWidth - webThickness * 2; // 0.78
  const sideBySideOffset = 0.185; // 2 rods sit at zThrow - 0.185 and zThrow + 0.185

  const zCenter = ((throwCount - 1) * throwPitch) / 2;
  const firingOrder = [1, 8, 4, 3, 6, 5, 7, 2];
  const firingIntervalDeg = 90;

  const firingAngleByCyl = new Map<number, number>();
  firingOrder.forEach((cyl, idx) => firingAngleByCyl.set(cyl, idx * firingIntervalDeg));

  const mainBearings: CrankMainBearingSpec[] = [];
  for (let t = 0; t <= throwCount; t++) {
    mainBearings.push({
      zPos: t * throwPitch - throwPitch / 2 - zCenter,
      width: mainWidth,
    });
  }

  const cylinders: CylinderSpec[] = [];
  const crankPins: CrankPinJournalSpec[] = [];
  const crankWebs: CrankWebSpec[] = [];

  for (let t = 0; t < throwCount; t++) {
    const zThrow = t * throwPitch - zCenter;
    const cylLeftNum = t * 2 + 1; // 1, 3, 5, 7 (+45 deg bank)
    const cylRightNum = t * 2 + 2; // 2, 4, 6, 8 (-45 deg bank)

    const fireL = firingAngleByCyl.get(cylLeftNum) ?? 0;
    const fireR = firingAngleByCyl.get(cylRightNum) ?? 0;

    const bankAngleL = 45;
    const bankAngleR = -45;

    // Both cylinders on a 90° V8 throw yield the EXACT same crankpin angle!
    const pinAngleDeg = normalizeDeg360(bankAngleL - fireL);
    const pinAngleRad = pinAngleDeg * DEG2RAD;

    const zL = zThrow - sideBySideOffset;
    const zR = zThrow + sideBySideOffset;

    cylinders.push({
      index: cylinders.length,
      cylinderNumber: cylLeftNum,
      bank: "left" as BankSide,
      bankAngleDeg: bankAngleL,
      bankAngleRad: bankAngleL * DEG2RAD,
      zPos: zL,
      throwIndex: t,
      crankPinAngleDeg: pinAngleDeg,
      crankPinAngleRad: pinAngleRad,
      crankPinWidth: sharedPinWidth * 0.46,
      crankPinCenterZ: zThrow,
      firingAngleDeg: fireL,
    });

    cylinders.push({
      index: cylinders.length,
      cylinderNumber: cylRightNum,
      bank: "right" as BankSide,
      bankAngleDeg: bankAngleR,
      bankAngleRad: bankAngleR * DEG2RAD,
      zPos: zR,
      throwIndex: t,
      crankPinAngleDeg: pinAngleDeg,
      crankPinAngleRad: pinAngleRad,
      crankPinWidth: sharedPinWidth * 0.46,
      crankPinCenterZ: zThrow,
      firingAngleDeg: fireR,
    });

    crankPins.push({
      zPos: zThrow,
      width: sharedPinWidth,
      angleRad: pinAngleRad,
    });

    const webOffset = sharedPinWidth / 2 + webThickness / 2;
    crankWebs.push(
      {
        zPos: zThrow - webOffset,
        thickness: webThickness,
        pinAngleRad,
      },
      {
        zPos: zThrow + webOffset,
        thickness: webThickness,
        pinAngleRad,
      }
    );
  }

  const leftCyls = cylinders.filter((c) => c.bank === "left");
  const rightCyls = cylinders.filter((c) => c.bank === "right");

  const banks: EngineBankSpec[] = [
    {
      id: "left",
      angleDeg: 45,
      angleRad: 45 * DEG2RAD,
      zStart: leftCyls[0].zPos - 0.62,
      zEnd: leftCyls[leftCyls.length - 1].zPos + 0.62,
      cylinderIndices: leftCyls.map((c) => c.index),
    },
    {
      id: "right",
      angleDeg: -45,
      angleRad: -45 * DEG2RAD,
      zStart: rightCyls[0].zPos - 0.62,
      zEnd: rightCyls[rightCyls.length - 1].zPos + 0.62,
      cylinderIndices: rightCyls.map((c) => c.index),
    },
  ];

  return {
    id: "V8",
    name: "V8 (90° Cross-Plane)",
    shortLabel: "V8 90°",
    subtitle: "90° Cross-Plane Krank • Çift Bank Simetrik V8",
    cylinderCount: 8,
    vAngleDeg: 90,
    firingIntervalDeg: 90,
    firingOrder,
    crankshaftType: "90° Cross-Plane (0°-90°-270°-180°)",
    displacementCc: 3996,
    dimensions: BASE_DIMENSIONS,
    cylinders,
    mainBearings,
    crankPins,
    crankWebs,
    banks,
    totalLength: throwCount * throwPitch + 0.55,
  };
}

export const ENGINE_CONFIGS: Record<EngineLayoutId, EngineConfiguration> = {
  I3: buildInlineConfig(
    "I3",
    "Sıralı 3 (Inline-3)",
    "Sıralı 3",
    "120° Krank Fazlı Kompakt 3 Silindir",
    3,
    [1, 3, 2],
    "120° Üç Fazlı Krank",
    1498
  ),
  I4: buildInlineConfig(
    "I4",
    "Sıralı 4 (Inline-4)",
    "Sıralı 4",
    "180° Flat-Plane Standart 4 Silindir",
    4,
    [1, 3, 4, 2],
    "180° Flat-Plane (0°-180°-180°-0°)",
    1998
  ),
  I6: buildInlineConfig(
    "I6",
    "Sıralı 6 (Inline-6)",
    "Sıralı 6",
    "Doğal Birincil & İkincil Dengeli 6 Silindir",
    6,
    [1, 5, 3, 6, 2, 4],
    "120° Ayna Simetrik Dengeli Krank",
    2998
  ),
  V6: buildV6Config(),
  V8: buildV8Config(),
};

export const ENGINE_LAYOUT_ORDER: EngineLayoutId[] = ["I3", "I4", "I6", "V6", "V8"];
