import { describe, expect, it } from 'vitest';
import { DEFAULT_NESTING_OPTIONS } from '../skylark/catalog';
import { COMMUNITY_PRESETS } from '../skylark/presets';
import { deriveCommunityCutList } from '../nesting/cutListPipeline';
import {
  DEFAULT_MAKERSPACE_CONFIG,
  evaluateMakerspaceFacility,
} from '../makerspace/facilityEngine';
import {
  deriveMultiProcessFabrication,
  exportMultiProcessTravelerCsv,
  generateLaserSheetDxf,
  packLinearStock1D,
} from '../makerspace/multiProcessDeriver';
import {
  evaluateMachiningPhysics,
  evaluateWeldPhysics,
  issueMasterMakerspaceCredential,
} from '../makerspace/makerspaceCertification';

describe('Makerspace Facility Safety & Multi-Process Cut-List Engine', () => {
  it('validates NFPA 51B hot-work separation, dust-spark isolation, and 3-phase power limits', () => {
    const clean = evaluateMakerspaceFacility(DEFAULT_MAKERSPACE_CONFIG);
    expect(clean.facilityReadyForCertification).toBe(true);
    expect(clean.safetyIssues).toHaveLength(0);

    // Violate NFPA 51B (<11 m without firewall), share wood dust duct, and undersize 3-phase supply
    const unsafe = evaluateMakerspaceFacility({
      ...DEFAULT_MAKERSPACE_CONFIG,
      fireRatedHotWorkWall: false,
      separateDustAndSparkDucts: false,
      mainSupplyKva: 32,
      bays: DEFAULT_MAKERSPACE_CONFIG.bays.map((b) =>
        b.bayId === 'WELDING' ? { ...b, xM: 2.0 } : b
      ),
    });

    expect(unsafe.facilityReadyForCertification).toBe(false);
    const codes = unsafe.safetyIssues.map((i) => i.code);
    expect(codes).toContain('NFPA_51B_HOTWORK_VIOLATION');
    expect(codes).toContain('COMBUSTIBLE_DUST_EXPLOSION');
    expect(codes).toContain('THREE_PHASE_OVERLOAD');
  });

  it('derives zero-overlap Laser nests, 1D 6m/3m steel & bar stock, Laser DXF, and All-Shop CSV', () => {
    const community = COMMUNITY_PRESETS[0];
    const wood = deriveCommunityCutList(community, DEFAULT_NESTING_OPTIONS);
    const fab = deriveMultiProcessFabrication(community, wood, DEFAULT_MAKERSPACE_CONFIG);

    // Laser 2D sheet validation
    expect(fab.laser.steelSheetsCount).toBeGreaterThan(0);
    expect(fab.laser.acrylicSheetsCount).toBeGreaterThan(0);
    for (const sh of fab.laser.sheets) {
      for (let i = 0; i < sh.parts.length; i++) {
        const a = sh.parts[i];
        expect(a.xMm + a.placedWidthMm).toBeLessThanOrEqual(sh.sheetWidthMm);
        expect(a.yMm + a.placedHeightMm).toBeLessThanOrEqual(sh.sheetHeightMm);
        for (let j = i + 1; j < sh.parts.length; j++) {
          const b = sh.parts[j];
          const ox = a.xMm < b.xMm + b.placedWidthMm && a.xMm + a.placedWidthMm > b.xMm;
          const oy = a.yMm < b.yMm + b.placedHeightMm && a.yMm + a.placedHeightMm > b.yMm;
          expect(ox && oy).toBe(false);
        }
      }
    }

    // Laser R12 DXF check
    const dxf = generateLaserSheetDxf(fab.laser.sheets[0], community.name);
    expect(dxf).toContain('0_SHEET_BOUNDARY');
    expect(dxf).toContain('1_LASER_ETCH_UID');
    expect(dxf).toContain('2_LASER_CUT_OUTSIDE');
    expect(dxf.trimEnd().endsWith('EOF')).toBe(true);

    // Welding 1D 6000 mm stock bars check
    expect(fab.welding.totalBars6m).toBeGreaterThan(5);
    expect(fab.welding.totalWeldSeamM).toBeGreaterThan(20);
    expect(fab.welding.migWireKg).toBeGreaterThan(2);
    const placedWeldPieces = fab.welding.stockBars.reduce((s, b) => s + b.cuts.length, 0);
    expect(placedWeldPieces).toBe(fab.welding.pieces.length);
    for (const bar of fab.welding.stockBars) {
      expect(bar.usedMm).toBeLessThanOrEqual(6000);
      for (let k = 1; k < bar.cuts.length; k++) {
        expect(bar.cuts[k].startMm - bar.cuts[k - 1].endMm).toBeGreaterThanOrEqual(3);
      }
    }

    // Machining 1D 3000 mm bar stock check
    expect(fab.machining.totalBars3m).toBeGreaterThan(2);
    const placedMachPieces = fab.machining.stockBars.reduce((s, b) => s + b.cuts.length, 0);
    expect(placedMachPieces).toBe(fab.machining.pieces.length);

    // All-Shop CSV traveler contains all three metal/acrylic shops
    const csv = exportMultiProcessTravelerCsv(fab);
    expect(csv).toContain('LASER,');
    expect(csv).toContain('WELDING,');
    expect(csv).toContain('MACHINING,');
  });

  it('packs 1D stock deterministically respecting 3 mm kerf', () => {
    const bars = packLinearStock1D(
      [
        { pieceUid: 'A', buildingCode: 'P1', assemblyName: 'Test', profile: 'SHS', materialGrade: 'S275', lengthMm: 3000, operation: 'WELDING', toleranceMm: 1, notes: '' },
        { pieceUid: 'B', buildingCode: 'P1', assemblyName: 'Test', profile: 'SHS', materialGrade: 'S275', lengthMm: 2997, operation: 'WELDING', toleranceMm: 1, notes: '' },
        { pieceUid: 'C', buildingCode: 'P1', assemblyName: 'Test', profile: 'SHS', materialGrade: 'S275', lengthMm: 1000, operation: 'WELDING', toleranceMm: 1, notes: '' },
      ],
      6000,
      3
    );
    // 3000 + 3 + 2997 = 6000 fits on Bar 1; 1000 spills cleanly onto Bar 2
    expect(bars).toHaveLength(2);
    expect(bars[0].cuts).toHaveLength(2);
    expect(bars[1].cuts).toHaveLength(1);
  });

  it('evaluates welding & machining physics and signs 5-badge master credential via SHA-256', async () => {
    expect(
      evaluateWeldPhysics({ voltageV: 20.5, wireFeedMMin: 7.5, gasFlowLMin: 16, gasLeakActive: false }).status
    ).toBe('OPTIMAL');
    expect(
      evaluateWeldPhysics({ voltageV: 20.5, wireFeedMMin: 7.5, gasFlowLMin: 16, gasLeakActive: true }).status
    ).toBe('POROSITY_RISK');
    expect(
      evaluateWeldPhysics({ voltageV: 25.5, wireFeedMMin: 7.5, gasFlowLMin: 16, gasLeakActive: false }).status
    ).toBe('BURN_THROUGH');

    expect(
      evaluateMachiningPhysics({ spindleRpm: 880, diameterMm: 40, coolantOn: true, overloadFaultActive: false }).status
    ).toBe('OPTIMAL');
    expect(
      evaluateMachiningPhysics({ spindleRpm: 880, diameterMm: 40, coolantOn: false, overloadFaultActive: false }).status
    ).toBe('TOOL_OVERLOAD');

    const master = await issueMasterMakerspaceCredential({
      operatorName: 'Grace Hopper',
      organization: 'WikiHouse Microfactory',
      facilityName: DEFAULT_MAKERSPACE_CONFIG.facilityName,
      badges: [
        { bayId: 'ZONING_SAFETY', title: 'Zoning', score: 100, criticalFaults: 0, passed: true },
        { bayId: 'WOOD_CNC', title: 'Wood CNC', score: 100, criticalFaults: 0, passed: true },
        { bayId: 'WELDING', title: 'Welding', score: 100, criticalFaults: 0, passed: true },
        { bayId: 'LASER', title: 'Laser', score: 100, criticalFaults: 0, passed: true },
        { bayId: 'MACHINING', title: 'Machining', score: 100, criticalFaults: 0, passed: true },
      ],
    });
    expect(master.sha256Hex).toMatch(/^[a-f0-9]{64}$/);
    expect(master.payload.masterCertified).toBe(true);
    expect(master.payload.certifiedBadgesCount).toBe(5);
  });
});
