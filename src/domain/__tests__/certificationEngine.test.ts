import { describe, expect, it } from 'vitest';
import {
  computeChipLoadTelemetry,
  computeVacuumTelemetry,
  evaluateCaliperMeasurement,
  evaluateCertificationScore,
} from '../certification/cncPhysics';
import {
  issueVerifiableCertificate,
  verifyCertificateProof,
} from '../certification/certificateGenerator';

describe('CNC Physics, Certification Rubric & SHA-256 Credentials', () => {
  it('classifies router chip load accurately across burn, optimal, and chatter regimes', () => {
    expect(computeChipLoadTelemetry(3500, 18000, 2).status).toBe('BURN_RISK');
    expect(computeChipLoadTelemetry(10500, 16000, 2).status).toBe('OPTIMAL');
    expect(computeChipLoadTelemetry(18000, 14000, 2).status).toBe('CHATTER_RISK');
  });

  it('detects vacuum hold-down pressure loss under leak faults', () => {
    const healthy = computeVacuumTelemetry({
      pumpOn: true,
      zonesEnabled: [true, true, true, true],
      spoilboardFlycutVerified: true,
      leakFaultActive: false,
    });
    expect(healthy.safeHoldDown).toBe(true);
    expect(healthy.pressureBar).toBeLessThanOrEqual(-0.75);

    const leaking = computeVacuumTelemetry({
      pumpOn: true,
      zonesEnabled: [true, true, true, true],
      spoilboardFlycutVerified: true,
      leakFaultActive: true,
    });
    expect(leaking.safeHoldDown).toBe(false);
    expect(leaking.pressureBar).toBeGreaterThan(-0.5);
  });

  it('evaluates bowtie slot caliper readings against WikiHouse ±0.25 mm tolerance', () => {
    expect(evaluateCaliperMeasurement(18.25).inTolerance).toBe(true);
    expect(evaluateCaliperMeasurement(18.49).inTolerance).toBe(true);
    expect(evaluateCaliperMeasurement(18.62).verdict).toBe('FAIL_TOO_LOOSE');
    expect(evaluateCaliperMeasurement(17.88).verdict).toBe('FAIL_TOO_TIGHT');
  });

  it('enforces critical safety gate even when rubric score exceeds 85%', () => {
    const baseInput = {
      ppeGlasses: true,
      ppeEarmuffs: true,
      ppeDustMask: true,
      ppeLooseGlovesTrap: false,
      spoilboardVerified: true,
      vacuumSafe: true,
      installedBit: 'BIT_12_5MM_COMPRESSION' as const,
      colletTorqued: true,
      machineHomed: true,
      xyzZeroed: true,
      eStopTested: true,
      layersAuditedCount: 7,
      camDefectsFixedCount: 4,
      cutCompleted: true,
      vacuumFaultHandledSafely: true,
      chatterFaultHandledSafely: true,
      caliperQaSubmittedCorrectly: true,
      examModeCompleted: true,
      auditLog: [],
    };

    const cleanScore = evaluateCertificationScore(baseInput);
    expect(cleanScore.total).toBe(100);
    expect(cleanScore.passed).toBe(true);

    const unsafeScore = evaluateCertificationScore({
      ...baseInput,
      auditLog: [
        {
          id: 'ev-1',
          timestampIso: '2026-12-11T00:00:00Z',
          module: 'M1_SETUP',
          severity: 'CRITICAL_SAFETY',
          message: 'Attempted spindle start without eye protection.',
        },
      ],
    });
    expect(unsafeScore.total).toBe(90);
    expect(unsafeScore.passed).toBe(false);
  });

  it('issues SHA-256 verifiable certificate and detects tampering', async () => {
    const scores = evaluateCertificationScore({
      ppeGlasses: true,
      ppeEarmuffs: true,
      ppeDustMask: true,
      ppeLooseGlovesTrap: false,
      spoilboardVerified: true,
      vacuumSafe: true,
      installedBit: 'BIT_9_5MM_COMPRESSION',
      colletTorqued: true,
      machineHomed: true,
      xyzZeroed: true,
      eStopTested: true,
      layersAuditedCount: 7,
      camDefectsFixedCount: 4,
      cutCompleted: true,
      vacuumFaultHandledSafely: true,
      chatterFaultHandledSafely: true,
      caliperQaSubmittedCorrectly: true,
      examModeCompleted: true,
      auditLog: [],
    });

    const cert = await issueVerifiableCertificate({
      operatorName: 'Ada Lovelace',
      organization: 'Bristol WikiHouse Microfactory',
      communityId: 'meadowbrook-courtyard',
      communityName: 'Meadowbrook Courtyard',
      activeSheetCode: 'SH-001-PLY',
      scores,
      auditLog: [],
    });

    expect(cert.sha256Hex).toMatch(/^[a-f0-9]{64}$/);
    expect(cert.certificateSvg).toContain('Ada Lovelace');
    expect(cert.certificateSvg).toContain('CERTIFIED CNC MICROFACTORY OPERATOR');

    const ok = await verifyCertificateProof(cert.verificationJson);
    expect(ok.valid).toBe(true);

    // Tamper with operator name or score
    const tampered = cert.verificationJson.replace('Ada Lovelace', 'Tampered Name');
    const bad = await verifyCertificateProof(tampered);
    expect(bad.valid).toBe(false);
  });
});
