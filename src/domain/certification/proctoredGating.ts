import {
  evaluateTrackEligibility,
  getTrackRequiredBays,
  type BayScoreInput,
  type CertificationBayId,
} from '../tracks/trackRegistry';
import type { RobotChassisMaterial, RobotDesignPreset } from '../robotics/types';
import type { CertificationMode } from './certificationSchema';

export const PASSING_SCORE_THRESHOLD = 85;
export const MAX_CRITICAL_FAULTS = 0;

export type CredentialTier =
  | 'PRACTICE_ONLY'
  | 'EXAM_INCOMPLETE_BLOCKED'
  | 'PROCTORED_CERTIFIED';

export interface ExamTrapSamples {
  caliperSampleMm: number;
  weldFilletSampleMm: number;
  laserKerfSampleMm: number;
  machiningBoreSampleMm: number;
  assemblyInsulationMOhm: number;
  testStopDistanceM: number;
  houseRaisingDiagonalDiffMm: number;
}

export const DEFAULT_PLANTED_TRAP_SAMPLES: ExamTrapSamples = {
  caliperSampleMm: 18.64,
  weldFilletSampleMm: 4.6,
  laserKerfSampleMm: 0.19,
  machiningBoreSampleMm: 20.09,
  assemblyInsulationMOhm: 0.4,
  testStopDistanceM: 0.41,
  houseRaisingDiagonalDiffMm: 2.1,
};

function createPrng(seed?: number): () => number {
  if (typeof seed !== 'number' || !Number.isFinite(seed)) {
    return () => Math.random();
  }
  let state = (Math.floor(seed) >>> 0) || 1;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

function pickFrom<T>(arr: ReadonlyArray<T>, rng: () => number): T {
  return arr[Math.floor(rng() * arr.length) % arr.length];
}

/**
 * Generates randomized pass/fail metrology samples across all inspection bays
 * so operators in Proctored Exam Mode must actually measure and evaluate specs
 * rather than memorizing static PASS/FAIL answers.
 */
export function generateRandomizedExamSamples(seed?: number): ExamTrapSamples {
  const rng = createPrng(seed);
  return {
    caliperSampleMm: pickFrom([17.84, 18.18, 18.31, 18.64, 18.72], rng),
    weldFilletSampleMm: pickFrom([4.4, 4.7, 5.8, 6.1, 6.9], rng),
    laserKerfSampleMm: pickFrom([0.09, 0.16, 0.19, 0.21, 0.29], rng),
    machiningBoreSampleMm: pickFrom([19.89, 19.98, 20.02, 20.09, 20.14], rng),
    assemblyInsulationMOhm: pickFrom([0.4, 2.1, 14.5, 42.0], rng),
    testStopDistanceM: pickFrom([0.36, 0.41, 0.48, 0.63, 0.74], rng),
    houseRaisingDiagonalDiffMm: pickFrom([1.4, 2.2, 2.8, 5.4, 7.1], rng),
  };
}

export function evaluateSampleInRange(value: number, min: number, max: number): boolean {
  if (!Number.isFinite(value)) return false;
  return value >= min - 1e-6 && value <= max + 1e-6;
}

export function evaluateQaVerdictAgainstSample(
  verdict: 'PASS' | 'FAIL',
  value: number,
  min: number,
  max: number
): { expected: 'PASS' | 'FAIL'; correct: boolean; inSpec: boolean } {
  const inSpec = evaluateSampleInRange(value, min, max);
  const expected: 'PASS' | 'FAIL' = inSpec ? 'PASS' : 'FAIL';
  return {
    expected,
    correct: verdict === expected,
    inSpec,
  };
}

export interface ProctoredGateInput {
  certMode: CertificationMode;
  trackId: string;
  bayScores: BayScoreInput[];
  criticalFaults?: number;
  timedDrillPassed?: boolean;
  robotDesign?: RobotDesignPreset | RobotChassisMaterial;
}

export interface ProctoredGateDecision {
  credentialTier: CredentialTier;
  certified: boolean;
  passed: boolean;
  certMode: CertificationMode;
  trackId: string;
  requiredBays: CertificationBayId[];
  failingBays: CertificationBayId[];
  lowestScorePct: number;
  totalCriticalFaults: number;
  reasons: string[];
}

export function evaluateProctoredGate(input: ProctoredGateInput): ProctoredGateDecision {
  const requiredBays = getTrackRequiredBays(input.trackId, input.robotDesign);
  const eligibility = evaluateTrackEligibility({
    trackId: input.trackId,
    bayScores: input.bayScores,
    certMode: input.certMode,
    robotDesign: input.robotDesign,
    timedDrillPassed: input.timedDrillPassed,
  });

  const explicitCriticalFaults = input.criticalFaults ?? 0;
  const totalCriticalFaults = Math.max(eligibility.criticalFaultCount, explicitCriticalFaults);
  const reasons = [...eligibility.reasons];

  if (explicitCriticalFaults > MAX_CRITICAL_FAULTS && eligibility.criticalFaultCount === 0) {
    reasons.push(
      `${explicitCriticalFaults} critical safety fault(s) recorded (gate requires ${MAX_CRITICAL_FAULTS}).`
    );
  }

  const certified =
    input.certMode === 'EXAM' &&
    eligibility.eligible &&
    totalCriticalFaults <= MAX_CRITICAL_FAULTS;

  const credentialTier: CredentialTier =
    input.certMode === 'TRAINING'
      ? 'PRACTICE_ONLY'
      : certified
        ? 'PROCTORED_CERTIFIED'
        : 'EXAM_INCOMPLETE_BLOCKED';

  return {
    credentialTier,
    certified,
    passed: certified,
    certMode: input.certMode,
    trackId: input.trackId,
    requiredBays,
    failingBays: eligibility.failingBays,
    lowestScorePct: eligibility.lowestRequiredScorePct,
    totalCriticalFaults,
    reasons,
  };
}
