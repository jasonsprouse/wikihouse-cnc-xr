import { describe, expect, it } from 'vitest';
import { playWorkshopCue, speakForgeGuidance } from '../audio/workshopAudio';
import {
  buildMasterProjectBom,
  convertEurToUsd,
  convertUsdToEur,
  EUR_TO_USD_RATE,
  formatFromEur,
  formatFromUsd,
} from '../bom/masterBom';
import {
  evaluateProctoredGate,
  evaluateQaVerdictAgainstSample,
  generateRandomizedExamSamples,
  MAX_CRITICAL_FAULTS,
  PASSING_SCORE_THRESHOLD,
} from '../certification/proctoredGating';
import { getGuidedBuildSteps, GUIDED_STARTER_BUILDS } from '../guided/guidedBuild';
import { ROBOT_DESIGNS } from '../robotics/robotCatalog';
import { WIKIHOUSE_DESIGNS } from '../skylark/presets';
import {
  CORE_APPLICATION_TRACKS,
  evaluateTrackEligibility,
  getApplicationTrackById,
  getApplicationTracks,
  getTrackRequiredBays,
  MACHINE_BADGE_SPECS,
  registerApplicationTrack,
  type CertificationBayId,
} from '../tracks/trackRegistry';
import { useAppStore } from '../../state/useAppStore';

function makeBayScores(
  bays: CertificationBayId[],
  score = 92,
  criticalFaults = 0
) {
  return bays.map((bayId) => ({
    bayId,
    title: bayId,
    score,
    criticalFaults,
    passed: score >= PASSING_SCORE_THRESHOLD && criticalFaults === 0,
  }));
}

describe('Milestone 1: Track Registry, Master BOM, Audio/Guided Build, Proctored Gating & Store Slices', () => {
  it('registers 5 foundational machine badges, 4 role-based tracks, and supports custom FUTURE track extensions', () => {
    expect(MACHINE_BADGE_SPECS).toHaveLength(5);
    expect(CORE_APPLICATION_TRACKS).toHaveLength(4);

    const whTrack = getApplicationTrackById('TRACK_WIKIHOUSE_TIMBER_RAISING');
    expect(whTrack?.requiredBays).toEqual(['ZONING_SAFETY', 'WOOD_CNC', 'HOUSE_RAISING']);
    expect(whTrack?.gfpVrTrackId).toBe('VR-CERT-CIVIC-05');

    const birchDesign = ROBOT_DESIGNS.find((d) => d.id === 'RBT_BIRCH_DOG')!;
    const rebarDesign = ROBOT_DESIGNS.find((d) => d.id === 'RBT_REBAR_H2_ARM')!;
    expect(getTrackRequiredBays('TRACK_ROBOT_TECH_BATTERY', birchDesign)).toEqual([
      'ZONING_SAFETY',
      'WOOD_CNC',
      'LASER',
      'MACHINING',
      'ROBOT_ASSEMBLY',
      'ROBOT_TESTING',
    ]);
    expect(getTrackRequiredBays('TRACK_ROBOT_TECH_BATTERY', rebarDesign)).toEqual([
      'ZONING_SAFETY',
      'WELDING',
      'LASER',
      'MACHINING',
      'ROBOT_ASSEMBLY',
      'ROBOT_TESTING',
    ]);

    registerApplicationTrack({
      id: 'TRACK_FUTURE_MICRO_MOBILITY',
      section: 'FUTURE',
      code: 'TRK-MM-99',
      title: 'Neighborhood Electric Micro-Mobility & Solar Canopy',
      summary: 'Future plug-in vertical reusing Zoning, Welding, Laser, Machining & 48V Assembly.',
      requiredMachineBadges: ['MACHINE_ZONING', 'MACHINE_WELDING', 'MACHINE_LASER', 'MACHINE_MACHINING'],
      stations: [
        { bayId: 'ZONING_SAFETY', label: 'Bay 1 Zoning', requiredForTrack: true, stepCount: 5 },
        { bayId: 'WELDING', label: 'Bay 3 Frame Weld', requiredForTrack: true, stepCount: 6 },
        { bayId: 'ROBOT_ASSEMBLY', label: 'Bay 6 48V Pack', requiredForTrack: true, stepCount: 6 },
      ],
      requiredBays: ['ZONING_SAFETY', 'WELDING', 'ROBOT_ASSEMBLY'],
      powertrainScope: 'BATTERY_ONLY',
      credentialTrackId: 'VR-CERT-MOBILITY-99',
      gfpVrTrackId: 'VR-CERT-MECH-06',
      passingScorePct: 85,
      requiresZeroCriticalFaults: true,
      supportsItemPassport: true,
      extensionMeta: { vertical: 'Micro-Mobility', version: '1.0' },
    });

    const futureTracks = getApplicationTracks('FUTURE');
    expect(futureTracks.some((t) => t.id === 'TRACK_FUTURE_MICRO_MOBILITY')).toBe(true);

    const eligPass = evaluateTrackEligibility({
      trackId: 'TRACK_FUTURE_MICRO_MOBILITY',
      bayScores: makeBayScores(['ZONING_SAFETY', 'WELDING', 'ROBOT_ASSEMBLY'], 90, 0),
      certMode: 'EXAM',
    });
    expect(eligPass.eligible).toBe(true);
    expect(eligPass.credentialTier).toBe('PROCTORED_CERTIFIED');
  });

  it('converts and formats USD/EUR unambiguously and rolls up full Master BOM with vendor alternates & build hours', () => {
    expect(EUR_TO_USD_RATE).toBe(1.08);
    expect(convertEurToUsd(100)).toBe(108);
    expect(convertUsdToEur(108)).toBe(100);
    expect(formatFromUsd(3200, 'USD')).toBe('$3,200');
    expect(formatFromEur(100, 'USD')).toBe('$108');
    expect(formatFromEur(100, 'EUR')).toBe('€100');

    const wh = WIKIHOUSE_DESIGNS[0]; // WH-XXXS
    const rbt = ROBOT_DESIGNS[4]; // RBT-05 Rebar H2

    const houseBom = buildMasterProjectBom({
      scope: 'HOUSE',
      wikihouseDesign: wh,
      sourcingTier: 'LOCAL_OPENSOURCE',
      currency: 'USD',
    });
    expect(houseBom.items.some((i) => i.category === 'H2_DROPIN')).toBe(false);
    expect(houseBom.items.some((i) => i.category === 'FASTENERS_HARDWARE')).toBe(true);
    expect(houseBom.items.some((i) => i.category === 'CONSUMABLES')).toBe(true);
    expect(houseBom.estimatedBuildHours).toBeGreaterThan(5);

    const robotBatteryBom = buildMasterProjectBom({
      scope: 'ROBOT',
      robotDesign: rbt,
      powertrainMode: 'BATTERY_ONLY',
      sourcingTier: 'LOCAL_OPENSOURCE',
      currency: 'USD',
    });
    const robotH2Bom = buildMasterProjectBom({
      scope: 'ROBOT',
      robotDesign: rbt,
      powertrainMode: 'H2_HYBRID',
      sourcingTier: 'LOCAL_OPENSOURCE',
      currency: 'USD',
    });
    expect(robotBatteryBom.items.some((i) => i.category === 'H2_DROPIN')).toBe(false);
    expect(robotH2Bom.items.some((i) => i.category === 'H2_DROPIN')).toBe(true);
    expect(robotH2Bom.activeTotalUsd).toBeGreaterThan(robotBatteryBom.activeTotalUsd);

    const combinedOemEur = buildMasterProjectBom({
      scope: 'COMBINED',
      wikihouseDesign: wh,
      robotDesign: rbt,
      powertrainMode: 'H2_HYBRID',
      sourcingTier: 'INDUSTRIAL_OEM',
      currency: 'EUR',
    });
    expect(combinedOemEur.formattedActiveTotal).toContain('€');
    expect(combinedOemEur.totalIndustrialOemUsd).toBeGreaterThan(combinedOemEur.totalLocalOpenSourceUsd);
    expect(combinedOemEur.savingsVsOemUsd).toBeGreaterThan(0);

    // Check explicit fastener & consumable schedule coverage
    const combinedNames = combinedOemEur.items.map((i) => i.name).join(' | ');
    expect(combinedNames).toContain('Grade 8');
    expect(combinedNames).toContain('Clevis');
    expect(combinedNames).toContain('Nylock');
    expect(combinedNames).toContain('150 mm Slewing-Ring');
    expect(combinedNames).toContain('8 AWG');
    expect(combinedNames).toContain('ANL 100A');
    expect(combinedNames).toContain('ER32');
    expect(combinedNames).toContain('ER70S-6');
  });

  it('safely no-ops Web Speech & Web Audio in Node and exposes 6-step guided builds', () => {
    expect(speakForgeGuidance('Check vacuum hold-down.', false)).toBe(false);
    expect(playWorkshopCue('VACUUM_SEAL', false)).toBe(false);
    expect(playWorkshopCue('PASS_CHIME', true)).toBe(false);

    for (const key of Object.keys(GUIDED_STARTER_BUILDS) as Array<keyof typeof GUIDED_STARTER_BUILDS>) {
      const steps = getGuidedBuildSteps(key);
      expect(steps).toHaveLength(6);
      expect(steps[0].targetTab).toBeDefined();
      expect(steps[5].targetTab).toBe('CERTIFICATE');
    }
  });

  it('enforces Proctored Exam gating and deterministic randomized QA samples', () => {
    expect(PASSING_SCORE_THRESHOLD).toBe(85);
    expect(MAX_CRITICAL_FAULTS).toBe(0);

    const whBays: CertificationBayId[] = ['ZONING_SAFETY', 'WOOD_CNC', 'HOUSE_RAISING'];

    const trainingDecision = evaluateProctoredGate({
      certMode: 'TRAINING',
      trackId: 'TRACK_WIKIHOUSE_TIMBER_RAISING',
      bayScores: makeBayScores(whBays, 100, 0),
    });
    expect(trainingDecision.certified).toBe(false);
    expect(trainingDecision.credentialTier).toBe('PRACTICE_ONLY');

    const lowScoreDecision = evaluateProctoredGate({
      certMode: 'EXAM',
      trackId: 'TRACK_WIKIHOUSE_TIMBER_RAISING',
      bayScores: makeBayScores(whBays, 82, 0),
    });
    expect(lowScoreDecision.certified).toBe(false);
    expect(lowScoreDecision.credentialTier).toBe('EXAM_INCOMPLETE_BLOCKED');

    const faultDecision = evaluateProctoredGate({
      certMode: 'EXAM',
      trackId: 'TRACK_WIKIHOUSE_TIMBER_RAISING',
      bayScores: makeBayScores(whBays, 95, 1),
    });
    expect(faultDecision.certified).toBe(false);
    expect(faultDecision.credentialTier).toBe('EXAM_INCOMPLETE_BLOCKED');

    const passDecision = evaluateProctoredGate({
      certMode: 'EXAM',
      trackId: 'TRACK_WIKIHOUSE_TIMBER_RAISING',
      bayScores: makeBayScores(whBays, 90, 0),
      timedDrillPassed: true,
    });
    expect(passDecision.certified).toBe(true);
    expect(passDecision.credentialTier).toBe('PROCTORED_CERTIFIED');

    const s1 = generateRandomizedExamSamples(101);
    const s2 = generateRandomizedExamSamples(202);
    expect(s1.caliperSampleMm).toBeGreaterThan(17);
    expect(s2.weldFilletSampleMm).toBeGreaterThan(4);

    expect(evaluateQaVerdictAgainstSample('PASS', 0.19, 0.13, 0.23).correct).toBe(true);
    expect(evaluateQaVerdictAgainstSample('FAIL', 0.29, 0.13, 0.23).correct).toBe(true);
  });

  it('exercises M1 store slices: sections, BOM selection, guided build, house raising, timed drills, kinematics & Phase 3 state', async () => {
    const store = useAppStore;

    // 8 base bay badges remain backward-compatible
    expect(store.getState().getAllBayBadges()).toHaveLength(8);

    store.getState().setActiveSection('ROBOTS');
    store.getState().setActiveTrackId('TRACK_HYBRID_H2_REBAR_ARM');
    store.getState().setBomCurrency('EUR');
    store.getState().setBomSourcingTier('INDUSTRIAL_OEM');
    store.getState().selectBomPart('RBT_4DOF_ARM', ['HW_SLEWING_RING_BOLTS', 'RBT-LSR6-SLEW-1']);
    store.getState().setPostProcessorId('SHOPBOT');
    store.getState().toggleAudioMuted();

    let s = store.getState();
    expect(s.activeSection).toBe('ROBOTS');
    expect(s.bomCurrency).toBe('EUR');
    expect(s.bomSourcingTier).toBe('INDUSTRIAL_OEM');
    expect(s.selectedBomPartId).toBe('RBT_4DOF_ARM');
    expect(s.highlightedPartIds).toContain('HW_SLEWING_RING_BOLTS');
    expect(s.postProcessorId).toBe('SHOPBOT');
    expect(s.audioMuted).toBe(true);

    // Guided build walkthrough
    store.getState().startGuidedBuild('WH_MICRO_STUDIO_XXXS');
    expect(store.getState().guidedBuild.active).toBe(true);
    expect(store.getState().activeWikihouseDesignId).toBe('WH_MICRO_STUDIO_XXXS');
    store.getState().advanceGuidedBuildStep();
    expect(store.getState().guidedBuild.stepIndex).toBe(1);
    expect(store.getState().activeTab).toBe('CUTLIST');
    store.getState().setGuidedBuildStep(4);
    expect(store.getState().activeCertificationStation).toBe('HOUSE_RAISING');
    store.getState().exitGuidedBuild();
    expect(store.getState().guidedBuild.active).toBe(false);

    // House Raising Bay & Track Badges
    store.getState().resetHouseRaisingBay();
    store.getState().toggleHouseRaisingStep('solePlateAnchorBoltsTorqued');
    store.getState().toggleHouseRaisingStep('floorCassettesSquared');
    store.getState().toggleHouseRaisingStep('wallCassettesRaised');
    store.getState().toggleHouseRaisingStep('bowtieKeysLocked');
    store.getState().toggleHouseRaisingStep('roofCassettesSeated');
    store.getState().setHouseRaisingDiagonal(2.2);
    store.getState().toggleHouseRaisingStep('plumbVerified');
    store.getState().submitHouseRaisingQa('PASS');
    const raisingBadge = store.getState().getHouseRaisingBadge();
    expect(raisingBadge.bayId).toBe('HOUSE_RAISING');
    expect(raisingBadge.score).toBe(100);
    expect(raisingBadge.passed).toBe(true);
    expect(store.getState().getTrackBadges('TRACK_WIKIHOUSE_TIMBER_RAISING')).toHaveLength(3);

    // Timed Fault Drill: pass under 4s vs timeout > 4s
    store.getState().startTimedFaultDrill('ROBOT_TESTING', 'PEDESTRIAN_LIDAR', 4000);
    store.getState().tickTimedDrill(1.5);
    store.getState().resolveTimedDrillByEStop();
    expect(store.getState().timedFaultDrills.outcome).toBe('PASSED');
    expect(store.getState().timedFaultDrills.reactionTimeMs).toBe(1500);

    store.getState().startTimedFaultDrill('REBAR_H2_ARM', 'H2_LEAK', 4000);
    store.getState().tickTimedDrill(4.2);
    expect(store.getState().timedFaultDrills.outcome).toBe('TIMED_OUT');

    // Inspection Tool, Kinematics & Assembly Step
    store.getState().setActiveInspectionTool('VIRTUAL_CALIPER');
    store.getState().recordInspectionProbe('WOOD_CNC', {
      toolId: 'VIRTUAL_CALIPER',
      measuredValue: 18.22,
      unit: 'mm',
      specLabel: '18.25 ± 0.25 mm',
      inSpec: true,
      probedAtIso: new Date().toISOString(),
    });
    expect(store.getState().inspectionReadings.WOOD_CNC.inSpec).toBe(true);

    store.getState().setArmKinematics({ slewDeg: 45, shoulderDeg: 50, payloadKg: 18 });
    expect(store.getState().armKinematics.slewDeg).toBe(45);
    expect(store.getState().armKinematics.payloadKg).toBe(18);
    store.getState().setAssemblyManualStep(3);
    expect(store.getState().assemblyManualStep).toBe(3);
    expect(store.getState().robotExplodedFactor).toBe(0.5);

    // Training Mode gating blocks CERTIFIED credential & watermarks SVG
    store.getState().startTrainingMode();
    await store.getState().completeExamAndIssueCertificate();
    expect(store.getState().lastCredentialGateResult?.credentialTier).toBe('PRACTICE_ONLY');
    expect(store.getState().lastCredentialGateResult?.certified).toBe(false);
    expect(store.getState().issuedCertificate?.certificateSvg).toContain('PRACTICE ONLY — NOT CERTIFIED');

    // Exam incomplete blocked SVG badge
    store.getState().startProctoredExam();
    await store.getState().completeExamAndIssueCertificate();
    expect(store.getState().lastCredentialGateResult?.credentialTier).toBe('EXAM_INCOMPLETE_BLOCKED');
    expect(store.getState().issuedCertificate?.certificateSvg).toContain('EXAM INCOMPLETE — NOT CERTIFIED');

    // Seeded randomized exam traps
    store.getState().startProctoredExam({ randomizeTraps: true, seed: 777 });
    expect(store.getState().certMode).toBe('EXAM');
    expect(store.getState().lastCredentialGateResult).toBeNull();
  });

  it('logs CRITICAL_SAFETY on wrong QA verdict (blocking PROCTORED_CERTIFIED even >= 85%) and enforces exact 3999 ms vs 4000 ms E-stop drill boundary', () => {
    const store = useAppStore;
    store.getState().startProctoredExam();

    // Complete all House Raising steps (90 pts without QA) then submit WRONG QA ('FAIL' for 2.1 mm <= 3.0 mm)
    store.getState().toggleHouseRaisingStep('solePlateAnchorBoltsTorqued');
    store.getState().toggleHouseRaisingStep('floorCassettesSquared');
    store.getState().toggleHouseRaisingStep('wallCassettesRaised');
    store.getState().toggleHouseRaisingStep('bowtieKeysLocked');
    store.getState().toggleHouseRaisingStep('roofCassettesSeated');
    store.getState().toggleHouseRaisingStep('plumbVerified');
    store.getState().submitHouseRaisingQa('FAIL');

    const raisingBadge = store.getState().getHouseRaisingBadge();
    expect(raisingBadge.score).toBe(90);
    expect(raisingBadge.criticalFaults).toBe(1);
    expect(raisingBadge.passed).toBe(false);

    const gate = evaluateProctoredGate({
      certMode: 'EXAM',
      trackId: 'TRACK_WIKIHOUSE_TIMBER_RAISING',
      bayScores: [
        ...makeBayScores(['ZONING_SAFETY', 'WOOD_CNC'], 100, 0),
        raisingBadge,
      ],
    });
    expect(gate.certified).toBe(false);
    expect(gate.credentialTier).toBe('EXAM_INCOMPLETE_BLOCKED');

    // Wrong Laser QA verdict also logs CRITICAL_SAFETY even at 90% step score
    store.getState().selectLaserMaterial('MILD_STEEL_4MM');
    store.getState().toggleLaserFlag('ppeLaserGoggles');
    store.getState().toggleLaserFlag('fumeExtractorOn');
    store.getState().toggleLaserFlag('assistGasOn');
    store.getState().toggleLaserFlag('focusCalibrated');
    store.getState().toggleLaserFlag('lidClosed');
    store.getState().startOrResumeLaser();
    for (let i = 0; i < 30 && !store.getState().laserCert.cutCompleted; i++) {
      store.getState().tickLaserSim(0.4);
      const l = store.getState().laserCert;
      if (l.flareFaultActive && l.laserRunning) {
        store.getState().toggleLaserEStop();
        store.getState().clearLaserFlareFault();
        store.getState().toggleLaserEStop();
        store.getState().startOrResumeLaser();
      }
    }
    store.getState().submitLaserQa('FAIL'); // 0.19 mm is in spec 0.13..0.23 -> FAIL is wrong!
    const laserBadge = store.getState().getAllBayBadges().find((b) => b.bayId === 'LASER')!;
    expect(laserBadge.score).toBe(90);
    expect(laserBadge.criticalFaults).toBe(1);
    expect(laserBadge.passed).toBe(false);

    // 3999 ms -> PASSED; exactly 4000 ms -> TIMED_OUT + CRITICAL_SAFETY
    store.getState().startTimedFaultDrill('ROBOT_TESTING', 'PEDESTRIAN_LIDAR', 4000);
    store.getState().tickTimedDrill(3.999);
    expect(store.getState().timedFaultDrills.outcome).toBe('PENDING');
    store.getState().resolveTimedDrillByEStop();
    expect(store.getState().timedFaultDrills.outcome).toBe('PASSED');
    expect(store.getState().timedFaultDrills.reactionTimeMs).toBe(3999);

    store.getState().startTimedFaultDrill('REBAR_H2_ARM', 'H2_LEAK', 4000);
    const critBefore = store.getState().auditLog.filter((e) => e.severity === 'CRITICAL_SAFETY').length;
    store.getState().tickTimedDrill(4.0);
    expect(store.getState().timedFaultDrills.outcome).toBe('TIMED_OUT');
    expect(store.getState().timedFaultDrills.active).toBe(false);
    const critAfter = store.getState().auditLog.filter((e) => e.severity === 'CRITICAL_SAFETY').length;
    expect(critAfter).toBe(critBefore + 1);
  });
});
