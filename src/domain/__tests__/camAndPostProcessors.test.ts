import { describe, expect, it } from 'vitest';
import {
  computeToolpathStats,
  extractLaserToolpathSegments,
  extractWoodToolpathSegments,
} from '../cam/toolpathSimulator';
import { generatePostProcessedDxf, generateWikiHouseSheetDxf } from '../exporters/dxfExporter';
import { generateLaserGcode, generateWoodCncGcode } from '../exporters/gcodeExporter';
import {
  POST_PROCESSOR_LIST,
  POST_PROCESSORS,
  type PostProcessorId,
} from '../exporters/postProcessors';
import { DEFAULT_MAKERSPACE_CONFIG } from '../makerspace/facilityEngine';
import { deriveMultiProcessFabrication } from '../makerspace/multiProcessDeriver';
import { deriveCommunityCutList } from '../nesting/cutListPipeline';
import {
  deriveRebarCutBendSequence,
  renderRebarScheduleMarkdown,
  renderRebarScheduleSvg,
} from '../robotics/rebarSchedule';
import { ROBOT_DESIGNS } from '../robotics/robotCatalog';
import { deriveRobotWoodParts } from '../robotics/robotDeriver';
import type { RobotFleetPlan } from '../robotics/types';
import { DEFAULT_NESTING_OPTIONS, WIKIHOUSE_DXF_LAYERS } from '../skylark/catalog';
import { WIKIHOUSE_DESIGNS } from '../skylark/presets';
import type { CommunityPlan } from '../skylark/types';

function makeTestCutListAndLaser() {
  const wh = WIKIHOUSE_DESIGNS[0]; // WH-XXXS
  const plan: CommunityPlan = {
    id: wh.id,
    name: wh.name,
    description: wh.summary,
    siteWidthM: wh.siteWidthM,
    siteDepthM: wh.siteDepthM,
    buildings: [wh.building],
  };
  const rbt = ROBOT_DESIGNS[4]; // RBT-05 Rebar H2
  const fleet: RobotFleetPlan = {
    fleetName: 'Test Fleet',
    activeUnit: {
      id: 'u-rbt05',
      unitCode: rbt.code,
      name: rbt.name,
      baseId: rbt.baseId,
      payloadId: rbt.payloadId,
      chassisMaterial: rbt.chassisMaterial,
      quantity: 1,
      includeAssemblyJig: true,
      includeSpareQuickSwapPlate: true,
    },
  };
  const cutList = deriveCommunityCutList(
    plan,
    DEFAULT_NESTING_OPTIONS,
    deriveRobotWoodParts(fleet),
    'COMBINED'
  );
  const fab = deriveMultiProcessFabrication(
    plan,
    cutList,
    DEFAULT_MAKERSPACE_CONFIG,
    fleet,
    'COMBINED'
  );
  return { cutList, fab };
}

describe('Milestone 3: Toolpath Simulator, 5 Post-Processors & RBT-05 Rebar Cut/Bend Sequence', () => {
  const { cutList, fab } = makeTestCutListAndLaser();
  const woodSheet = cutList.sheets[0];
  const laserSheet = fab.laser.sheets[0];

  it('extracts wood toolpath segments strictly in WikiHouse 7-layer sequence with dog-bones & holding tabs', () => {
    const segments = extractWoodToolpathSegments(woodSheet, DEFAULT_NESTING_OPTIONS);
    expect(segments.length).toBeGreaterThan(20);

    // Stage order must be strictly non-decreasing (1_LABELS -> 2_SCREWMARKS -> 5_HALF_MILL_9MM -> 3_INSIDE -> 4_OUTSIDE_TABS)
    let prevOrder = 0;
    for (const seg of segments) {
      expect(seg.stageOrder).toBeGreaterThanOrEqual(prevOrder);
      prevOrder = seg.stageOrder;
      expect(Number.isFinite(seg.x1)).toBe(true);
      expect(Number.isFinite(seg.y1)).toBe(true);
      expect(Number.isFinite(seg.x2)).toBe(true);
      expect(Number.isFinite(seg.y2)).toBe(true);
    }

    const firstOutsideIdx = segments.findIndex((s) => s.layer === '4_OUTSIDE_TABS');
    const lastInsideIdx = segments.reduce(
      (acc, s, i) => (s.layer === '3_INSIDE' ? i : acc),
      -1
    );
    expect(firstOutsideIdx).toBeGreaterThan(lastInsideIdx);
    expect(segments[segments.length - 1].layer).toBe('4_OUTSIDE_TABS');

    const stats = computeToolpathStats(segments);
    expect(stats.cutLengthMm).toBeGreaterThan(1000);
    expect(stats.rapidLengthMm).toBeGreaterThan(0);
    expect(stats.estimatedDurationSec).toBeGreaterThan(10);
    expect(stats.holdingTabsCount).toBeGreaterThan(0);
    expect(stats.dogBonesCount).toBeGreaterThan(0);
    expect(stats.layerBreakdown.map((l) => l.stageOrder)).toEqual(
      [...stats.layerBreakdown.map((l) => l.stageOrder)].sort((a, b) => a - b)
    );
  });

  it('extracts laser toolpath segments with explicit lead-in approaches and ±kerf/2 offsets', () => {
    const kerfMm = 0.2;
    const leadInMm = 3.5;
    const segments = extractLaserToolpathSegments(laserSheet, kerfMm, leadInMm);
    expect(segments.length).toBeGreaterThan(10);

    const leadIns = segments.filter((s) => s.motionType === 'LEAD_IN');
    const innerCuts = segments.filter((s) => s.layer === 'LASER_KERF_INNER');
    const outerCuts = segments.filter((s) => s.layer === 'LASER_KERF_OUTER');

    expect(leadIns.length).toBeGreaterThanOrEqual(laserSheet.parts.length);
    expect(outerCuts.length).toBe(laserSheet.parts.length * 4);
    expect(outerCuts.every((s) => s.kerfOffsetMm === +(kerfMm / 2))).toBe(true);
    if (innerCuts.length > 0) {
      expect(innerCuts.every((s) => s.kerfOffsetMm === -(kerfMm / 2))).toBe(true);
    }

    // Verify outer perimeter lead-in length equals leadInMm (away from 0 edge)
    const outerLeadIns = leadIns.filter((s) => s.kerfOffsetMm === +(kerfMm / 2));
    expect(outerLeadIns.some((s) => Math.abs(s.lengthMm - leadInMm) < 0.05)).toBe(true);

    const stats = computeToolpathStats(segments);
    expect(stats.leadInCount).toBe(leadIns.length);
    expect(stats.cutLengthMm).toBeGreaterThan(500);
  });

  it('generates valid Wood CNC, Laser & DXF outputs across all 5 post-processors while preserving GRBL default', () => {
    expect(POST_PROCESSOR_LIST).toHaveLength(5);
    expect(POST_PROCESSORS.SHOPBOT.fileExtension).toBe('.sbp');
    expect(POST_PROCESSORS.GRBL_LINUXCNC.fileExtension).toBe('.nc');
    expect(POST_PROCESSORS.MACH3_4.fileExtension).toBe('.nc');
    expect(POST_PROCESSORS.CENTROID.fileExtension).toBe('.nc');
    expect(POST_PROCESSORS.LIGHTBURN.fileExtension).toBe('.nc');

    // Default GRBL_LINUXCNC byte-compatibility
    const woodDefault = generateWoodCncGcode(woodSheet, DEFAULT_NESTING_OPTIONS);
    const woodExplicit = generateWoodCncGcode(woodSheet, DEFAULT_NESTING_OPTIONS, 'GRBL_LINUXCNC');
    expect(woodExplicit).toBe(woodDefault);

    const dxfDefault = generateWikiHouseSheetDxf(woodSheet, 'Test Community', {
      bitDiameterMm: DEFAULT_NESTING_OPTIONS.bitDiameterMm,
    });
    const dxfPostDefault = generatePostProcessedDxf(
      woodSheet,
      'Test Community',
      { bitDiameterMm: DEFAULT_NESTING_OPTIONS.bitDiameterMm },
      'GRBL_LINUXCNC'
    );
    expect(dxfPostDefault).toBe(dxfDefault);

    const allPresets: PostProcessorId[] = [
      'GRBL_LINUXCNC',
      'MACH3_4',
      'SHOPBOT',
      'CENTROID',
      'LIGHTBURN',
    ];

    for (const id of allPresets) {
      const wood = generateWoodCncGcode(woodSheet, DEFAULT_NESTING_OPTIONS, id);
      expect(wood).not.toMatch(/\b(NaN|Infinity|undefined)\b/);
      if (id === 'SHOPBOT') {
        expect(wood).toContain('SO,1,1');
        expect(wood).toContain('J2,');
        expect(wood).toContain('M2,');
        expect(wood).toContain('END');
      } else {
        expect(wood).toContain('G21');
        expect(wood).toContain('M30');
        if (id === 'MACH3_4') expect(wood).toContain('MACH3/4');
        if (id === 'CENTROID') expect(wood).toContain('G43 H1');
        if (id === 'LIGHTBURN') expect(wood).toContain('M4 S');
      }

      const laser = generateLaserGcode(laserSheet, id);
      expect(laser).not.toMatch(/\b(NaN|Infinity|undefined)\b/);
      if (id === 'LIGHTBURN') {
        expect(laser).toContain('LIGHTBURN GRBL-M4 DYNAMIC LASER');
        expect(laser).toContain('M8 ; AIR ASSIST ON');
        expect(laser).toContain('M4 S');
        expect(laser).toContain('LEAD-IN');
      } else if (id === 'SHOPBOT') {
        expect(laser).toContain('SO,1,1');
        expect(laser).toContain('END');
      } else {
        expect(laser).toContain('M3 S');
        expect(laser).toContain('M30');
        if (id === 'MACH3_4') {
          expect(laser).toContain('(POST: MACH3/4 CNC MILL/ROUTER)');
          expect(laser).toContain('G40 G49 G80');
        }
        if (id === 'CENTROID') {
          expect(laser).toContain('; POST: CENTROID CNC12 / ACORN');
          expect(laser).toContain('G40 G80');
        }
      }

      const dxf = generatePostProcessedDxf(
        woodSheet,
        'Test Community',
        { bitDiameterMm: DEFAULT_NESTING_OPTIONS.bitDiameterMm },
        id
      );
      expect(dxf).toContain('AC1009');
      expect(dxf.trimEnd().endsWith('EOF')).toBe(true);
      for (const layer of WIKIHOUSE_DXF_LAYERS) {
        expect(dxf).toContain(layer.id);
      }
      if (id !== 'GRBL_LINUXCNC') {
        expect(dxf).toContain(`POST_PROCESSOR=${id}`);
      }
    }
  });

  it('derives printable RBT-05 #4 ASTM A706 rebar cut/bend schedule and balanced 1..8 tack sequence', () => {
    const seq = deriveRebarCutBendSequence('RBT_REBAR_H2_ARM');
    expect(seq.designCode).toBe('RBT-05');
    expect(seq.materialGrade).toContain('ASTM A706');
    expect(seq.rejectedGradeNote).toContain('ASTM A615');
    expect(seq.minBendRadiusMm).toBe(48);
    expect(seq.cuts.length).toBeGreaterThanOrEqual(5);
    expect(seq.totalLengthM).toBeGreaterThan(15);
    expect(seq.totalBars6m).toBeGreaterThanOrEqual(3);

    for (const cut of seq.cuts) {
      expect(cut.barLengthMm).toBeGreaterThan(200);
      expect(cut.qty).toBeGreaterThanOrEqual(1);
      expect(cut.bendRadiusMm).toBeGreaterThanOrEqual(48);
      expect(cut.stockBarIndex).toBeGreaterThanOrEqual(1);
    }

    expect(seq.tackSequence).toHaveLength(8);
    expect(seq.tackSequence.map((t) => t.step)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    // Verify alternating opposing corner start (LF -> RR -> RF -> LR)
    expect(seq.tackSequence[0].zone).toBe('LEFT_FRONT');
    expect(seq.tackSequence[1].zone).toBe('RIGHT_REAR');
    expect(seq.tackSequence[2].zone).toBe('RIGHT_FRONT');
    expect(seq.tackSequence[3].zone).toBe('LEFT_REAR');

    const md = renderRebarScheduleMarkdown(seq);
    expect(md).toContain('RBT-05');
    expect(md).toContain('ASTM A706');
    expect(md).toContain('Balanced Alternating Diagonal Tack-Weld Sequence');

    const svg = renderRebarScheduleSvg(seq);
    expect(svg).toContain('<svg');
    expect(svg).toContain('</svg>');
    expect(svg).not.toMatch(/\b(NaN|Infinity|undefined)\b/);
    // Ensure no unescaped '&' in SVG XML
    expect(svg.match(/&(?!amp;|lt;|gt;|quot;|apos;|#\d+;|#x[0-9a-fA-F]+;)/g)).toBeNull();
  });
});
