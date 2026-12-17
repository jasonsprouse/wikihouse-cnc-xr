import type { CertificationBayId } from '../tracks/trackRegistry';
import type { TimedDrillFaultKind, TimedFaultDrillState } from '../../state/useAppStore';

export const DEFAULT_ESTOP_DRILL_LIMIT_MS = 4000;

export interface TimedDrillCountdownInfo {
  active: boolean;
  remainingMs: number;
  remainingSecText: string;
  progressPct: number;
  urgent: boolean;
  faultLabel: string;
}

export function getDrillFaultLabel(faultKind: TimedDrillFaultKind | null): string {
  switch (faultKind) {
    case 'H2_LEAK':
      return 'H₂ LEAK (>1.0% LEL)';
    case 'PEDESTRIAN_LIDAR':
      return 'PEDESTRIAN IN 0.6 m LiDAR CONE';
    case 'VACUUM_DROP':
      return 'CNC VACUUM LOSS (> -0.75 bar)';
    default:
      return 'FAULT DRILL';
  }
}

export function getRecommendedDrillFaultForBay(bayId: CertificationBayId): TimedDrillFaultKind {
  if (bayId === 'REBAR_H2_ARM') return 'H2_LEAK';
  if (bayId === 'ROBOT_TESTING') return 'PEDESTRIAN_LIDAR';
  return 'VACUUM_DROP';
}

export function formatDrillCountdown(drill: TimedFaultDrillState): TimedDrillCountdownInfo {
  const limit = Math.max(1, drill.limitMs || DEFAULT_ESTOP_DRILL_LIMIT_MS);
  const remainingMs = Math.max(0, limit - drill.elapsedMs);
  const remainingSecText = `${(remainingMs / 1000).toFixed(2)}s`;
  const progressPct = Math.min(100, Math.max(0, Math.round((remainingMs / limit) * 100)));

  return {
    active: drill.active && drill.outcome === 'PENDING',
    remainingMs,
    remainingSecText,
    progressPct,
    urgent: drill.active && remainingMs <= 1500,
    faultLabel: getDrillFaultLabel(drill.faultKind),
  };
}

export interface TimedDrillEvaluation {
  outcome: TimedFaultDrillState['outcome'];
  passed: boolean;
  timedOut: boolean;
  reactionTimeMs: number | null;
  limitMs: number;
  summary: string;
}

export function evaluateTimedDrillOutcome(drill: TimedFaultDrillState): TimedDrillEvaluation {
  const limitMs = drill.limitMs || DEFAULT_ESTOP_DRILL_LIMIT_MS;
  if (drill.outcome === 'PASSED') {
    const rt = drill.reactionTimeMs ?? drill.elapsedMs;
    return {
      outcome: 'PASSED',
      passed: true,
      timedOut: false,
      reactionTimeMs: rt,
      limitMs,
      summary: `E-Stop latched in ${(rt / 1000).toFixed(2)} s (within ${(limitMs / 1000).toFixed(1)} s ISO/safety limit).`,
    };
  }
  if (drill.outcome === 'TIMED_OUT') {
    return {
      outcome: 'TIMED_OUT',
      passed: false,
      timedOut: true,
      reactionTimeMs: null,
      limitMs,
      summary: `CRITICAL TIMEOUT: E-Stop not latched within ${(limitMs / 1000).toFixed(1)} s (${drill.elapsedMs} ms elapsed).`,
    };
  }
  if (drill.outcome === 'PENDING') {
    return {
      outcome: 'PENDING',
      passed: false,
      timedOut: false,
      reactionTimeMs: null,
      limitMs,
      summary: `Drill active (${getDrillFaultLabel(drill.faultKind)}) — hit physical E-Stop within ${(limitMs / 1000).toFixed(1)} s!`,
    };
  }
  return {
    outcome: 'IDLE',
    passed: false,
    timedOut: false,
    reactionTimeMs: null,
    limitMs,
    summary: 'No timed E-Stop drill started yet.',
  };
}
