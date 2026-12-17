import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { evaluateCertificationScore } from '../certification/cncPhysics';
import { issueVerifiableCertificate } from '../certification/certificateGenerator';
import { evaluateProctoredGate } from '../certification/proctoredGating';
import { issueStageAW3cCredential } from '../identity/w3cCredentialService';
import { generateEd25519KeyPairPem } from '../identity/gfpCrypto';
import { provisionVerifiedIdentity } from '../identity/gfpIdentityClient';
import { ROBOT_DESIGNS } from '../robotics/robotCatalog';
import {
  CORE_APPLICATION_TRACKS,
  evaluateTrackEligibility,
  getApplicationTrackById,
  type CertificationBayId,
} from '../tracks/trackRegistry';
import { useAppStore } from '../../state/useAppStore';
import { applyDeepLinkFromSearch } from '../../utils/deepLink';

function collectSourceFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) {
      results.push(...collectSourceFiles(full));
    } else if (full.endsWith('.ts') || full.endsWith('.tsx')) {
      results.push(full);
    }
  }
  return results;
}

function makeScores(
  bays: CertificationBayId[],
  score = 92,
  criticalFaults = 0
) {
  return bays.map((bayId) => ({
    bayId,
    title: bayId,
    score,
    criticalFaults,
    passed: score >= 85 && criticalFaults === 0,
  }));
}

describe('Milestone 6: Proctored Gating, 4-Track Eligibility & Zero <Html> Static Constraint', () => {
  it('blocks PROCTORED_CERTIFIED below 85% or with any critical fault (EXAM_INCOMPLETE_BLOCKED)', async () => {
    const whBays: CertificationBayId[] = ['ZONING_SAFETY', 'WOOD_CNC', 'HOUSE_RAISING'];

    const below85 = evaluateProctoredGate({
      certMode: 'EXAM',
      trackId: 'TRACK_WIKIHOUSE_TIMBER_RAISING',
      bayScores: makeScores(whBays, 84, 0),
    });
    expect(below85.certified).toBe(false);
    expect(below85.credentialTier).toBe('EXAM_INCOMPLETE_BLOCKED');
    expect(below85.failingBays).toEqual(['ZONING_SAFETY', 'WOOD_CNC', 'HOUSE_RAISING']);

    const withFault = evaluateProctoredGate({
      certMode: 'EXAM',
      trackId: 'TRACK_WIKIHOUSE_TIMBER_RAISING',
      bayScores: makeScores(whBays, 98, 1),
    });
    expect(withFault.certified).toBe(false);
    expect(withFault.credentialTier).toBe('EXAM_INCOMPLETE_BLOCKED');
    expect(withFault.totalCriticalFaults).toBeGreaterThanOrEqual(1);

    // Store integration: incomplete Exam Mode blocks PROCTORED_CERTIFIED
    const store = useAppStore;
    store.getState().startProctoredExam({ randomizeTraps: true, seed: 42 });
    store.getState().setActiveTrackId('TRACK_WIKIHOUSE_TIMBER_RAISING');
    await store.getState().completeExamAndIssueCertificate();
    expect(store.getState().lastCredentialGateResult?.credentialTier).toBe('EXAM_INCOMPLETE_BLOCKED');
    expect(store.getState().lastCredentialGateResult?.certified).toBe(false);
  });

  it('issues only PRACTICE_ONLY watermarked outputs in Training Mode and blocks Stage A W3C VC minting', async () => {
    const store = useAppStore;
    store.getState().startTrainingMode();
    await store.getState().completeExamAndIssueCertificate();

    const gate = store.getState().lastCredentialGateResult;
    expect(gate?.credentialTier).toBe('PRACTICE_ONLY');
    expect(gate?.certified).toBe(false);

    const highScores = evaluateCertificationScore({
      ppeGlasses: true,
      ppeEarmuffs: true,
      ppeDustMask: true,
      ppeLooseGlovesTrap: false,
      spoilboardVerified: true,
      vacuumSafe: true,
      installedBit: 'BIT_12_5MM_COMPRESSION',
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

    const practiceCert = await issueVerifiableCertificate({
      operatorName: 'Training Operator',
      organization: 'Open Microfactory',
      communityId: 'wh-test',
      communityName: 'Test Village',
      activeSheetCode: 'SH-001',
      scores: highScores,
      auditLog: [],
      credentialTier: 'PRACTICE_ONLY',
    });
    expect(practiceCert.certificateSvg).toContain('PRACTICE ONLY — NOT CERTIFIED');

    // Stage A W3C VC gating check in Training Mode vs below-85% score
    const whTrack = getApplicationTrackById('TRACK_WIKIHOUSE_TIMBER_RAISING')!;
    const trainingElig = evaluateTrackEligibility({
      trackId: whTrack.id,
      bayScores: makeScores(whTrack.requiredBays, 100, 0),
      certMode: 'TRAINING',
    });
    expect(trainingElig.eligible).toBe(false);
    expect(trainingElig.credentialTier).toBe('PRACTICE_ONLY');

    const session = await provisionVerifiedIdentity({
      displayName: 'Blocked Operator',
      legalName: 'Blocked Operator',
      dob: '1991-01-01',
      documentLast4: '0001',
      kycTier: 'tier2_plaid_idv',
    });
    const issuerKp = await generateEd25519KeyPairPem();
    await expect(
      issueStageAW3cCredential({
        session,
        track: whTrack,
        scorePct: 80,
        issuerKeyPair: issuerKp,
      })
    ).rejects.toThrow(/below passing threshold/);
  });

  it('evaluates all 4 role-based certification tracks with accurate bay requirements', () => {
    expect(CORE_APPLICATION_TRACKS).toHaveLength(4);

    // 1. WikiHouse Timber CNC & Raising Operator requires Bays 1 + 2 + HOUSE_RAISING
    const whResWithoutRaising = evaluateTrackEligibility({
      trackId: 'TRACK_WIKIHOUSE_TIMBER_RAISING',
      bayScores: makeScores(['ZONING_SAFETY', 'WOOD_CNC'], 95, 0),
      certMode: 'EXAM',
    });
    expect(whResWithoutRaising.eligible).toBe(false);
    expect(whResWithoutRaising.failingBays).toContain('HOUSE_RAISING');

    const whResPass = evaluateTrackEligibility({
      trackId: 'TRACK_WIKIHOUSE_TIMBER_RAISING',
      bayScores: makeScores(['ZONING_SAFETY', 'WOOD_CNC', 'HOUSE_RAISING'], 90, 0),
      certMode: 'EXAM',
    });
    expect(whResPass.eligible).toBe(true);
    expect(whResPass.credentialTier).toBe('PROCTORED_CERTIFIED');

    // 2. Makerspace Metal Fabrication Operator requires Bays 1 + 3 + 4 + 5
    const metalPass = evaluateTrackEligibility({
      trackId: 'TRACK_MAKERSPACE_METAL_FAB',
      bayScores: makeScores(['ZONING_SAFETY', 'WELDING', 'LASER', 'MACHINING'], 88, 0),
      certMode: 'EXAM',
    });
    expect(metalPass.eligible).toBe(true);

    // 3. Modular Robot Technician — Battery-Only adapts to chassis material (Birch DIY omits Welding)
    const birchRobot = ROBOT_DESIGNS.find((d) => d.id === 'RBT_BIRCH_DOG')!;
    const battPass = evaluateTrackEligibility({
      trackId: 'TRACK_ROBOT_TECH_BATTERY',
      bayScores: makeScores(
        ['ZONING_SAFETY', 'WOOD_CNC', 'LASER', 'MACHINING', 'ROBOT_ASSEMBLY', 'ROBOT_TESTING'],
        91,
        0
      ),
      certMode: 'EXAM',
      robotDesign: birchRobot,
    });
    expect(battPass.eligible).toBe(true);

    // 4. Hybrid H2-Electric & 4-DOF Rebar Specialist requires all 8 fabrication/robot bays
    const h2MissingBay8 = evaluateTrackEligibility({
      trackId: 'TRACK_HYBRID_H2_REBAR_ARM',
      bayScores: makeScores(
        ['ZONING_SAFETY', 'WOOD_CNC', 'WELDING', 'LASER', 'MACHINING', 'ROBOT_ASSEMBLY', 'ROBOT_TESTING'],
        95,
        0
      ),
      certMode: 'EXAM',
    });
    expect(h2MissingBay8.eligible).toBe(false);
    expect(h2MissingBay8.failingBays).toEqual(['REBAR_H2_ARM']);

    const h2Pass = evaluateTrackEligibility({
      trackId: 'TRACK_HYBRID_H2_REBAR_ARM',
      bayScores: makeScores(
        [
          'ZONING_SAFETY',
          'WOOD_CNC',
          'WELDING',
          'LASER',
          'MACHINING',
          'ROBOT_ASSEMBLY',
          'ROBOT_TESTING',
          'REBAR_H2_ARM',
        ],
        89,
        0
      ),
      certMode: 'EXAM',
    });
    expect(h2Pass.eligible).toBe(true);
  });

  it('supports section, track, and HOUSE_RAISING deep-link params without breaking legacy links', () => {
    applyDeepLinkFromSearch('?section=HOUSES&track=TRACK_WIKIHOUSE_TIMBER_RAISING&bay=HOUSE_RAISING');
    const s = useAppStore.getState();
    expect(s.activeSection).toBe('HOUSES');
    expect(s.activeTrackId).toBe('TRACK_WIKIHOUSE_TIMBER_RAISING');
    expect(s.activeCertificationStation).toBe('HOUSE_RAISING');
    expect(s.activeTab).toBe('XR_CNC_LAB');
  });

  it('enforces ZERO @react-three/drei <Html> usages or imports across ALL files in src/', () => {
    const srcRoot = resolve(__dirname, '..', '..');
    const files = collectSourceFiles(srcRoot).filter(
      (f) => !f.endsWith('proctoredGatingAndConstraints.test.ts')
    );
    expect(files.length).toBeGreaterThan(20);

    const violations: string[] = [];
    const htmlJsxRegex = /<Html\b/;
    const dreiHtmlImportRegex = /import\s*\{[^}]*\bHtml\b[^}]*\}\s*from\s*['"]@react-three\/drei['"]/;

    for (const file of files) {
      const content = readFileSync(file, 'utf8');
      const codeWithoutComments = content
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/\/\/.*$/gm, '');
      if (htmlJsxRegex.test(codeWithoutComments)) {
        violations.push(`JSX <Html usage found in ${file}`);
      }
      if (dreiHtmlImportRegex.test(codeWithoutComments) || dreiHtmlImportRegex.test(content)) {
        violations.push(`@react-three/drei Html import found in ${file}`);
      }
    }

    expect(violations).toEqual([]);
  });
});
