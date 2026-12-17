import type { PowertrainMode } from './types';

export const ARM_BOOM_LENGTH_M = 0.36;
export const ARM_FOREARM_LENGTH_M = 0.35;
export const ARM_WRIST_LENGTH_M = 0.14;

export const BOOM_ACTUATOR_MAX_FORCE_N = 3000;
export const FOREARM_ACTUATOR_MAX_FORCE_N = 1500;

export const SUPPORT_WHEELBASE_M = 0.68;
export const SUPPORT_TRACK_WIDTH_M = 0.56;

export interface ArmKinematicsInput {
  slewDeg: number;
  shoulderDeg: number;
  elbowDeg: number;
  wristDeg: number;
  payloadKg: number;
  powertrainMode: PowertrainMode;
}

export type ArmStabilityStatus = 'STABLE' | 'CAUTION' | 'TIP_OVER_RISK';

export interface ArmKinematicsResult {
  endEffectorPosM: [number, number, number];
  horizontalReachM: number;
  shoulderTorqueNm: number;
  elbowTorqueNm: number;
  boomActuatorForceN: number;
  forearmActuatorForceN: number;
  cogOffsetM: [number, number];
  stabilityMarginPct: number;
  stabilityStatus: ArmStabilityStatus;
  actuatorOverloaded: boolean;
}

export interface ArmKinematicsPreset {
  id: 'FOLDED' | 'REBAR_PICK' | 'MAX_REACH_TIP_TEST';
  label: string;
  description: string;
  pose: {
    slewDeg: number;
    shoulderDeg: number;
    elbowDeg: number;
    wristDeg: number;
    payloadKg: number;
  };
}

export const ARM_KINEMATIC_PRESETS: ReadonlyArray<ArmKinematicsPreset> = [
  {
    id: 'FOLDED',
    label: 'Folded Transport',
    description: 'Stowed high-clearance pose inside support polygon (0 kg)',
    pose: { slewDeg: 0, shoulderDeg: 78, elbowDeg: -125, wristDeg: -40, payloadKg: 0 },
  },
  {
    id: 'REBAR_PICK',
    label: 'Rebar Pick (Nominal)',
    description: 'Balanced mid-reach manipulation pose with 12 kg payload',
    pose: { slewDeg: 0, shoulderDeg: 35, elbowDeg: -45, wristDeg: -15, payloadKg: 12 },
  },
  {
    id: 'MAX_REACH_TIP_TEST',
    label: 'Max Reach Tip-Test',
    description: 'Full horizontal extension @ 35 kg to verify tip-over & actuator limits',
    pose: { slewDeg: 0, shoulderDeg: 5, elbowDeg: -5, wristDeg: 0, payloadKg: 35 },
  },
];

const GRAVITY_MS2 = 9.81;
const TURRET_MOUNT_X_M = 0.215;
const TURRET_MOUNT_Y_M = 0.62;
const MASS_BOOM_KG = 4.2;
const MASS_FOREARM_KG = 3.4;
const MASS_WRIST_KG = 2.4;

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function degToRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function evaluateArmKinematics(input: ArmKinematicsInput): ArmKinematicsResult {
  const slewDeg = clamp(input.slewDeg, -180, 180);
  const shoulderDeg = clamp(input.shoulderDeg, 0, 85);
  const elbowDeg = clamp(input.elbowDeg, -135, 20);
  const wristDeg = clamp(input.wristDeg, -90, 90);
  const payloadKg = clamp(input.payloadKg, 0, 35);

  const slewRad = degToRad(slewDeg);
  const theta1 = degToRad(shoulderDeg);
  const theta2 = theta1 + degToRad(elbowDeg);
  const theta3 = theta2 + degToRad(wristDeg);

  // Planar forward kinematics in turret vertical plane (r = radial distance from slew center, y = height)
  const r1 = ARM_BOOM_LENGTH_M * Math.cos(theta1);
  const y1 = ARM_BOOM_LENGTH_M * Math.sin(theta1);

  const r2 = r1 + ARM_FOREARM_LENGTH_M * Math.cos(theta2);
  const y2 = y1 + ARM_FOREARM_LENGTH_M * Math.sin(theta2);

  const r3 = r2 + ARM_WRIST_LENGTH_M * Math.cos(theta3);
  const y3 = y2 + ARM_WRIST_LENGTH_M * Math.sin(theta3);

  const cosSlew = Math.cos(slewRad);
  const sinSlew = Math.sin(slewRad);

  const eeX = TURRET_MOUNT_X_M + r3 * cosSlew;
  const eeY = TURRET_MOUNT_Y_M + y3;
  const eeZ = r3 * sinSlew;

  const horizontalReachM = +Math.hypot(r3, 0).toFixed(3);

  // Gravity torques about elbow and shoulder joints
  const forearmComR = r1 + 0.5 * (r2 - r1);
  const wristComR = r2 + 0.5 * (r3 - r2);
  const boomComR = 0.5 * r1;

  const elbowTorqueNmRaw = Math.abs(
    payloadKg * GRAVITY_MS2 * (r3 - r1) +
      MASS_WRIST_KG * GRAVITY_MS2 * (wristComR - r1) +
      MASS_FOREARM_KG * GRAVITY_MS2 * (forearmComR - r1)
  );

  const shoulderTorqueNmRaw = Math.abs(
    payloadKg * GRAVITY_MS2 * r3 +
      MASS_WRIST_KG * GRAVITY_MS2 * wristComR +
      MASS_FOREARM_KG * GRAVITY_MS2 * forearmComR +
      MASS_BOOM_KG * GRAVITY_MS2 * boomComR
  );

  // Effective linear actuator lever arms (0.095 m boom clevis, 0.085 m forearm clevis)
  const boomActuatorForceN = Math.round(shoulderTorqueNmRaw / 0.095);
  const forearmActuatorForceN = Math.round(elbowTorqueNmRaw / 0.085);

  const actuatorOverloaded =
    boomActuatorForceN > BOOM_ACTUATOR_MAX_FORCE_N ||
    forearmActuatorForceN > FOREARM_ACTUATOR_MAX_FORCE_N;

  // Combined Center of Gravity relative to chassis support polygon center [0, 0]
  const baseMassKg = input.powertrainMode === 'H2_HYBRID' ? 118 : 98;
  const totalMassKg = baseMassKg + MASS_BOOM_KG + MASS_FOREARM_KG + MASS_WRIST_KG + payloadKg;

  const link1X = TURRET_MOUNT_X_M + boomComR * cosSlew;
  const link1Z = boomComR * sinSlew;
  const link2X = TURRET_MOUNT_X_M + forearmComR * cosSlew;
  const link2Z = forearmComR * sinSlew;
  const link3X = TURRET_MOUNT_X_M + wristComR * cosSlew;
  const link3Z = wristComR * sinSlew;

  const cogX =
    (MASS_BOOM_KG * link1X +
      MASS_FOREARM_KG * link2X +
      MASS_WRIST_KG * link3X +
      payloadKg * eeX) /
    totalMassKg;
  const cogZ =
    (MASS_BOOM_KG * link1Z +
      MASS_FOREARM_KG * link2Z +
      MASS_WRIST_KG * link3Z +
      payloadKg * eeZ) /
    totalMassKg;

  const halfLen = SUPPORT_WHEELBASE_M / 2;
  const halfWidth = SUPPORT_TRACK_WIDTH_M / 2;
  // Include 1.18 dynamic safety factor for slew/braking inertia
  const normRatio = Math.max(Math.abs(cogX) / halfLen, Math.abs(cogZ) / halfWidth) * 1.18;
  const stabilityMarginPct = Math.round(clamp((1 - normRatio) * 100, 0, 100));

  const stabilityStatus: ArmStabilityStatus =
    stabilityMarginPct >= 40
      ? 'STABLE'
      : stabilityMarginPct >= 20
        ? 'CAUTION'
        : 'TIP_OVER_RISK';

  return {
    endEffectorPosM: [+eeX.toFixed(3), +eeY.toFixed(3), +eeZ.toFixed(3)],
    horizontalReachM,
    shoulderTorqueNm: +shoulderTorqueNmRaw.toFixed(1),
    elbowTorqueNm: +elbowTorqueNmRaw.toFixed(1),
    boomActuatorForceN,
    forearmActuatorForceN,
    cogOffsetM: [+cogX.toFixed(3), +cogZ.toFixed(3)],
    stabilityMarginPct,
    stabilityStatus,
    actuatorOverloaded,
  };
}
