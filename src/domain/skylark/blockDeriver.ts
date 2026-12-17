import {
  SKYLARK_SERIES_SPECS,
  SPAN_CLEAR_MM,
  WIKIHOUSE_GRID_MM,
} from './catalog';
import type {
  BlockCategory,
  BlockScheduleEntry,
  BuildingBlockSchedule,
  BuildingConfig,
  FlatPartSpec,
  PartFeature,
  ValidationIssue,
} from './types';

const MAX_USABLE_LENGTH_MM = 2380;

export function validateBuildingConfig(config: BuildingConfig): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const spec = SKYLARK_SERIES_SPECS[config.series];

  if (config.storeys > spec.maxStoreys) {
    issues.push({
      severity: 'ERROR',
      buildingId: config.id,
      buildingCode: config.code,
      code: 'STOREY_LIMIT',
      message: `${spec.displayName} is certified for maximum ${spec.maxStoreys} storey(s). Switch to Skylark 250 for 2-storey buildings.`,
    });
  }

  if (!spec.allowedSpans.includes(config.spanCode)) {
    issues.push({
      severity: 'ERROR',
      buildingId: config.id,
      buildingCode: config.code,
      code: 'SPAN_UNSUPPORTED',
      message: `Span ${config.spanCode} (${SPAN_CLEAR_MM[config.spanCode]} mm) exceeds ${spec.displayName} structural span envelope (${spec.allowedSpans.join(', ')}).`,
    });
  }

  if (config.lengthBays < 6 || config.lengthBays > 16) {
    issues.push({
      severity: 'ERROR',
      buildingId: config.id,
      buildingCode: config.code,
      code: 'LENGTH_BAYS_RANGE',
      message: `Length bays (${config.lengthBays}) must be between 6 (3.6 m) and 16 (9.6 m) on the 600 mm grid.`,
    });
  }

  const widthBays = Math.round(SPAN_CLEAR_MM[config.spanCode] / WIKIHOUSE_GRID_MM);
  const perimeterBaysPerStorey = 2 * (config.lengthBays + widthBays);
  const cornerBays = 4; // 4 corner blocks occupy perimeter transitions
  const minShearWallBays = 8; // At least 2 solid wall bays bracing each corner
  const availableOpeningBaysPerStorey = Math.max(
    0,
    perimeterBaysPerStorey - cornerBays - minShearWallBays
  );

  const requestedOpeningBays =
    config.windows600 * 1 + config.windows1200 * 2 + config.doors1200 * 2;
  const maxOpeningBaysTotal = availableOpeningBaysPerStorey * config.storeys;

  if (requestedOpeningBays > maxOpeningBaysTotal) {
    issues.push({
      severity: 'ERROR',
      buildingId: config.id,
      buildingCode: config.code,
      code: 'SHEAR_WALL_DEFICIT',
      message: `Openings consume ${requestedOpeningBays} bays, exceeding safe shear-wall allowance (${maxOpeningBaysTotal} bays) needed to brace corners.`,
    });
  }

  if (config.doors1200 < 1) {
    issues.push({
      severity: 'WARNING',
      buildingId: config.id,
      buildingCode: config.code,
      code: 'NO_EGRESS_DOOR',
      message: `Building ${config.code} has 0 door cassettes configured; add at least one DOOR-1.2m block for access.`,
    });
  }

  return issues;
}

export function deriveBuildingBlockSchedule(
  config: BuildingConfig
): BuildingBlockSchedule {
  const spec = SKYLARK_SERIES_SPECS[config.series];
  const validationIssues = validateBuildingConfig(config);

  const internalWidthMm = SPAN_CLEAR_MM[config.spanCode];
  const internalLengthMm = config.lengthBays * WIKIHOUSE_GRID_MM;
  const externalWidthMm = internalWidthMm + 2 * spec.perimeterOffsetMm;
  const externalLengthMm = internalLengthMm + 2 * spec.perimeterOffsetMm;

  const widthBays = Math.round(internalWidthMm / WIKIHOUSE_GRID_MM);
  const perimeterBaysTotal = 2 * (config.lengthBays + widthBays) * config.storeys;
  const cornerCount = 4 * config.storeys;

  const openingBaysUsed =
    config.windows600 * 1 + config.windows1200 * 2 + config.doors1200 * 2;
  const solidWallCount = Math.max(
    4 * config.storeys,
    perimeterBaysTotal - cornerCount - openingBaysUsed
  );

  const seriesPrefix = config.series === 'SKYLARK_250' ? 'S250' : 'S200';
  const depthM = spec.structuralDepthMm / 1000;
  const wallH = config.wallHeightMm;
  const wallHM = wallH / 1000;

  // Floor cassettes: ground floor + upper floor if 2 storeys (each bay is 600 mm wide)
  const floorLevels = config.storeys; // ground chassis + first-floor deck if 2 storeys
  const standardFloorBlocks = Math.max(0, config.lengthBays - 2) * floorLevels;
  const endFloorBlocks = 2 * floorLevels;

  // Roof cassettes across length bays
  const roofBlocks = config.lengthBays;
  const gableBlocks = config.roofType === 'GABLE_42' ? 2 * widthBays : 0;

  const entries: BlockScheduleEntry[] = [
    {
      blockCode: `${seriesPrefix}-WALL-600x${wallH}`,
      category: 'WALL',
      label: `Wall Cassette 600 × ${wallH} mm`,
      series: config.series,
      widthMm: WIKIHOUSE_GRID_MM,
      depthMm: spec.structuralDepthMm,
      heightMm: wallH,
      quantity: solidWallCount,
      partsPerBlock: wallH > 2400 ? 8 : 6,
      bowtiesPerBlock: 4,
      insulationVolumeM3PerBlock: +(0.56 * depthM * (wallHM - 0.04)).toFixed(3),
    },
    {
      blockCode: `${seriesPrefix}-CORNER-${wallH}`,
      category: 'CORNER',
      label: `Structural Corner Block × ${wallH} mm`,
      series: config.series,
      widthMm: WIKIHOUSE_GRID_MM + spec.perimeterOffsetMm,
      depthMm: spec.structuralDepthMm,
      heightMm: wallH,
      quantity: cornerCount,
      partsPerBlock: wallH > 2400 ? 10 : 8,
      bowtiesPerBlock: 6,
      insulationVolumeM3PerBlock: +(0.72 * depthM * (wallHM - 0.04)).toFixed(3),
    },
  ];

  if (config.windows600 > 0) {
    entries.push({
      blockCode: `${seriesPrefix}-WIN-600`,
      category: 'OPENING',
      label: 'Window Cassette 600 mm (Lintel + Sill)',
      series: config.series,
      widthMm: 600,
      depthMm: spec.structuralDepthMm,
      heightMm: wallH,
      quantity: config.windows600,
      partsPerBlock: 6,
      bowtiesPerBlock: 4,
      insulationVolumeM3PerBlock: +(0.32 * depthM * 1.1).toFixed(3),
    });
  }

  if (config.windows1200 > 0) {
    entries.push({
      blockCode: `${seriesPrefix}-WIN-1200`,
      category: 'OPENING',
      label: 'Window Cassette 1200 mm (Wide Lintel + Sill)',
      series: config.series,
      widthMm: 1200,
      depthMm: spec.structuralDepthMm,
      heightMm: wallH,
      quantity: config.windows1200,
      partsPerBlock: 8,
      bowtiesPerBlock: 6,
      insulationVolumeM3PerBlock: +(0.55 * depthM * 1.1).toFixed(3),
    });
  }

  if (config.doors1200 > 0) {
    entries.push({
      blockCode: `${seriesPrefix}-DOOR-1200`,
      category: 'OPENING',
      label: 'Door Opening Cassette 1200 mm (Header + Jambs)',
      series: config.series,
      widthMm: 1200,
      depthMm: spec.structuralDepthMm,
      heightMm: wallH,
      quantity: config.doors1200,
      partsPerBlock: 6,
      bowtiesPerBlock: 6,
      insulationVolumeM3PerBlock: +(0.24 * depthM * 0.6).toFixed(3),
    });
  }

  entries.push(
    {
      blockCode: `${seriesPrefix}-FLOOR-${config.spanCode}`,
      category: 'FLOOR',
      label: `Floor Beam Cassette Span ${config.spanCode} (${internalWidthMm} mm)`,
      series: config.series,
      widthMm: WIKIHOUSE_GRID_MM,
      depthMm: internalWidthMm,
      heightMm: spec.floorBlockDepthMm,
      quantity: standardFloorBlocks,
      partsPerBlock: Math.ceil(internalWidthMm / MAX_USABLE_LENGTH_MM) * 4 + 2,
      bowtiesPerBlock: 6,
      insulationVolumeM3PerBlock: +(
        0.56 *
        (internalWidthMm / 1000) *
        (spec.floorBlockDepthMm / 1000 - 0.036)
      ).toFixed(3),
    },
    {
      blockCode: `${seriesPrefix}-ENDFLOOR-${config.spanCode}`,
      category: 'FLOOR',
      label: `End-Floor Closure Cassette Span ${config.spanCode}`,
      series: config.series,
      widthMm: WIKIHOUSE_GRID_MM,
      depthMm: internalWidthMm,
      heightMm: spec.floorBlockDepthMm,
      quantity: endFloorBlocks,
      partsPerBlock: Math.ceil(internalWidthMm / MAX_USABLE_LENGTH_MM) * 4 + 3,
      bowtiesPerBlock: 6,
      insulationVolumeM3PerBlock: +(
        0.56 *
        (internalWidthMm / 1000) *
        (spec.floorBlockDepthMm / 1000 - 0.036)
      ).toFixed(3),
    },
    {
      blockCode: `${seriesPrefix}-ROOF-${config.spanCode}-${config.roofType}`,
      category: 'ROOF',
      label: `Roof Cassette ${config.roofType.replace('_', ' ')} Span ${config.spanCode}`,
      series: config.series,
      widthMm: WIKIHOUSE_GRID_MM,
      depthMm: internalWidthMm,
      heightMm: spec.roofBlockDepthMm,
      quantity: roofBlocks,
      partsPerBlock: Math.ceil(internalWidthMm / MAX_USABLE_LENGTH_MM) * 4 + 2,
      bowtiesPerBlock: 6,
      insulationVolumeM3PerBlock: +(
        0.56 *
        (internalWidthMm / 1000) *
        (spec.roofBlockDepthMm / 1000 - 0.036)
      ).toFixed(3),
    }
  );

  if (gableBlocks > 0) {
    entries.push({
      blockCode: `${seriesPrefix}-GABLE-42`,
      category: 'GABLE',
      label: '42° Pitched Gable End & Ridge Block',
      series: config.series,
      widthMm: WIKIHOUSE_GRID_MM,
      depthMm: spec.structuralDepthMm,
      heightMm: Math.round((internalWidthMm / 2) * Math.tan((42 * Math.PI) / 180)),
      quantity: gableBlocks,
      partsPerBlock: 4,
      bowtiesPerBlock: 4,
      insulationVolumeM3PerBlock: +(0.45 * depthM * 1.1).toFixed(3),
    });
  }

  // Sum total bowties required across all structural cassettes (+10% spares)
  const totalBowties = Math.ceil(
    entries.reduce((sum, e) => sum + e.quantity * e.bowtiesPerBlock, 0) * 1.1
  );

  entries.push({
    blockCode: 'BOWTIE-STD-18',
    category: 'CONNECTOR',
    label: 'Interlocking Timber Bowtie Key (18 mm Ply)',
    series: config.series,
    widthMm: 180,
    depthMm: 18,
    heightMm: 76,
    quantity: totalBowties,
    partsPerBlock: 1,
    bowtiesPerBlock: 0,
    insulationVolumeM3PerBlock: 0,
  });

  const roofApexExtraMm =
    config.roofType === 'GABLE_42'
      ? Math.round((internalWidthMm / 2) * Math.tan((42 * Math.PI) / 180))
      : config.roofType === 'PITCHED_10'
        ? Math.round(internalWidthMm * Math.tan((10 * Math.PI) / 180))
        : 120;

  const totalHeightMm =
    spec.floorBlockDepthMm * config.storeys +
    config.wallHeightMm * config.storeys +
    spec.roofBlockDepthMm +
    roofApexExtraMm;

  const internalFloorAreaM2 = +(
    ((internalWidthMm * internalLengthMm) / 1_000_000) *
    config.storeys
  ).toFixed(1);

  const totalBlocks = entries
    .filter((e) => e.category !== 'CONNECTOR')
    .reduce((sum, e) => sum + e.quantity, 0);

  return {
    buildingId: config.id,
    buildingCode: config.code,
    buildingName: config.name,
    series: config.series,
    internalWidthMm,
    internalLengthMm,
    externalWidthMm,
    externalLengthMm,
    totalHeightMm,
    internalFloorAreaM2,
    totalBlocks,
    entries,
    validationIssues,
  };
}

function makePart(params: {
  buildingId: string;
  buildingCode: string;
  blockCode: string;
  blockCategory: BlockCategory;
  partUid: string;
  partRole: string;
  label: string;
  widthMm: number;
  heightMm: number;
  grainLocked: boolean;
  material: BuildingConfig['sheetMaterial'];
  features: PartFeature[];
}): FlatPartSpec {
  // Enforce safe nesting bounds within 2400 x 1180 mm usable sheet envelope
  const w = Math.min(MAX_USABLE_LENGTH_MM, Math.max(60, Math.round(params.widthMm)));
  const h = Math.min(1160, Math.max(60, Math.round(params.heightMm)));

  const perimeterCutMm = 2 * (w + h);
  const insideCutMm = params.features
    .filter((f) => f.layer === '3_ANYTOOL_CUTTHROUGH_INSIDE')
    .reduce((acc, f) => {
      if (f.kind === 'DUCT_HOLE' && f.diameterMm) {
        return acc + Math.PI * f.diameterMm;
      }
      return acc + 2 * (f.widthMm + f.heightMm);
    }, 0);

  const pocketAreaMm2 = params.features
    .filter((f) => f.layer === '5_ANYTOOL_HALF_MILL_9MM_INSIDE')
    .reduce((acc, f) => acc + f.widthMm * f.heightMm, 0);

  const screwMarksCount = params.features.filter(
    (f) => f.layer === '2_ANYTOOL_1MMDEEP_SCREWMARKS'
  ).length;

  return {
    partUid: params.partUid,
    buildingId: params.buildingId,
    buildingCode: params.buildingCode,
    blockCode: params.blockCode,
    blockCategory: params.blockCategory,
    partRole: params.partRole,
    label: params.label,
    widthMm: w,
    heightMm: h,
    thicknessMm: 18,
    grainLocked: params.grainLocked,
    material: params.material,
    features: params.features,
    perimeterCutMm: Math.round(perimeterCutMm),
    insideCutMm: Math.round(insideCutMm),
    pocketAreaMm2: Math.round(pocketAreaMm2),
    engraveChars: params.partUid.length,
    screwMarksCount,
  };
}

function wallSkinFeatures(wMm: number, hMm: number): PartFeature[] {
  return [
    {
      kind: 'HALF_MILL_POCKET',
      layer: '5_ANYTOOL_HALF_MILL_9MM_INSIDE',
      xMm: 42,
      yMm: Math.round(hMm * 0.25),
      widthMm: 92,
      heightMm: 46,
      depthMm: 9,
    },
    {
      kind: 'HALF_MILL_POCKET',
      layer: '5_ANYTOOL_HALF_MILL_9MM_INSIDE',
      xMm: Math.max(42, wMm - 134),
      yMm: Math.round(hMm * 0.25),
      widthMm: 92,
      heightMm: 46,
      depthMm: 9,
    },
    {
      kind: 'SLOT',
      layer: '3_ANYTOOL_CUTTHROUGH_INSIDE',
      xMm: Math.round(wMm * 0.25),
      yMm: 36,
      widthMm: 110,
      heightMm: 18.25,
      depthMm: 18.3,
    },
    {
      kind: 'SLOT',
      layer: '3_ANYTOOL_CUTTHROUGH_INSIDE',
      xMm: Math.round(wMm * 0.65),
      yMm: Math.max(36, hMm - 54),
      widthMm: 110,
      heightMm: 18.25,
      depthMm: 18.3,
    },
    {
      kind: 'SCREW_MARK',
      layer: '2_ANYTOOL_1MMDEEP_SCREWMARKS',
      xMm: 30,
      yMm: 30,
      widthMm: 6,
      heightMm: 6,
      depthMm: 1,
    },
    {
      kind: 'SCREW_MARK',
      layer: '2_ANYTOOL_1MMDEEP_SCREWMARKS',
      xMm: Math.max(30, wMm - 30),
      yMm: Math.max(30, hMm - 30),
      widthMm: 6,
      heightMm: 6,
      depthMm: 1,
    },
  ];
}

function floorWebFeatures(wMm: number, hMm: number, includeDuct: boolean): PartFeature[] {
  const feats: PartFeature[] = [
    {
      kind: 'SLOT',
      layer: '3_ANYTOOL_CUTTHROUGH_INSIDE',
      xMm: 120,
      yMm: Math.round(hMm * 0.35),
      widthMm: 90,
      heightMm: 18.25,
      depthMm: 18.3,
    },
    {
      kind: 'SLOT',
      layer: '3_ANYTOOL_CUTTHROUGH_INSIDE',
      xMm: Math.max(240, wMm - 210),
      yMm: Math.round(hMm * 0.35),
      widthMm: 90,
      heightMm: 18.25,
      depthMm: 18.3,
    },
    {
      kind: 'HALF_MILL_POCKET',
      layer: '5_ANYTOOL_HALF_MILL_9MM_INSIDE',
      xMm: Math.round(wMm / 2) - 45,
      yMm: 18,
      widthMm: 90,
      heightMm: 42,
      depthMm: 9,
    },
  ];

  if (includeDuct && hMm >= 220) {
    feats.push({
      kind: 'DUCT_HOLE',
      layer: '3_ANYTOOL_CUTTHROUGH_INSIDE',
      xMm: Math.round(wMm * 0.5),
      yMm: Math.round(hMm * 0.52),
      widthMm: 130,
      heightMm: 130,
      diameterMm: 130,
      depthMm: 18.3,
    });
  }

  return feats;
}

/**
 * Expands every structural Skylark block in a building schedule into exact
 * flat-pack 18 mm plywood/OSB3 parts guaranteed to fit within 2440 x 1220 mm sheets.
 */
export function expandBuildingToFlatParts(
  schedule: BuildingBlockSchedule,
  config: BuildingConfig
): FlatPartSpec[] {
  const spec = SKYLARK_SERIES_SPECS[config.series];
  const parts: FlatPartSpec[] = [];
  const mat = config.sheetMaterial;

  for (const entry of schedule.entries) {
    if (entry.category === 'WALL') {
      const mainH = Math.min(2380, config.wallHeightMm);
      const upperExtH = config.wallHeightMm > 2380 ? config.wallHeightMm - 2380 : 0;

      for (let i = 1; i <= entry.quantity; i++) {
        const tag = `${config.code}-W${String(i).padStart(2, '0')}`;
        // Exterior & interior 600 mm skins (oriented length=mainH along 2440 mm grain axis)
        for (const side of ['EXT', 'INT'] as const) {
          parts.push(
            makePart({
              buildingId: config.id,
              buildingCode: config.code,
              blockCode: entry.blockCode,
              blockCategory: 'WALL',
              partUid: `${tag}-SKIN-${side}`,
              partRole: `${side}_SKIN`,
              label: `Wall ${side} Skin`,
              widthMm: mainH,
              heightMm: 582,
              grainLocked: true,
              material: mat,
              features: wallSkinFeatures(mainH, 582),
            })
          );
          if (upperExtH >= 120) {
            parts.push(
              makePart({
                buildingId: config.id,
                buildingCode: config.code,
                blockCode: entry.blockCode,
                blockCategory: 'WALL',
                partUid: `${tag}-TRANS-${side}`,
                partRole: `TRANSOM_${side}`,
                label: `Wall Upper Transom ${side}`,
                widthMm: 582,
                heightMm: upperExtH,
                grainLocked: false,
                material: mat,
                features: wallSkinFeatures(582, upperExtH),
              })
            );
          }
        }
        // Two structural side webs (length = mainH, width = structuralDepth)
        for (const s of ['L', 'R'] as const) {
          parts.push(
            makePart({
              buildingId: config.id,
              buildingCode: config.code,
              blockCode: entry.blockCode,
              blockCategory: 'WALL',
              partUid: `${tag}-WEB-${s}`,
              partRole: `SIDE_WEB_${s}`,
              label: `Wall Side Web ${s}`,
              widthMm: mainH,
              heightMm: spec.structuralDepthMm,
              grainLocked: true,
              material: mat,
              features: floorWebFeatures(mainH, spec.structuralDepthMm, false),
            })
          );
        }
        // Top & bottom cap plates
        for (const cap of ['TOP', 'BOT'] as const) {
          parts.push(
            makePart({
              buildingId: config.id,
              buildingCode: config.code,
              blockCode: entry.blockCode,
              blockCategory: 'WALL',
              partUid: `${tag}-CAP-${cap}`,
              partRole: `CAP_${cap}`,
              label: `Wall ${cap} Plate`,
              widthMm: 582,
              heightMm: spec.structuralDepthMm,
              grainLocked: false,
              material: mat,
              features: [
                {
                  kind: 'SCREW_MARK',
                  layer: '2_ANYTOOL_1MMDEEP_SCREWMARKS',
                  xMm: 100,
                  yMm: Math.round(spec.structuralDepthMm / 2),
                  widthMm: 6,
                  heightMm: 6,
                  depthMm: 1,
                },
                {
                  kind: 'SCREW_MARK',
                  layer: '2_ANYTOOL_1MMDEEP_SCREWMARKS',
                  xMm: 496,
                  yMm: Math.round(spec.structuralDepthMm / 2),
                  widthMm: 6,
                  heightMm: 6,
                  depthMm: 1,
                },
              ],
            })
          );
        }
      }
    } else if (entry.category === 'CORNER') {
      const mainH = Math.min(2380, config.wallHeightMm);
      const outerW = Math.min(920, WIKIHOUSE_GRID_MM + spec.perimeterOffsetMm);
      for (let i = 1; i <= entry.quantity; i++) {
        const tag = `${config.code}-C${String(i).padStart(2, '0')}`;
        parts.push(
          makePart({
            buildingId: config.id,
            buildingCode: config.code,
            blockCode: entry.blockCode,
            blockCategory: 'CORNER',
            partUid: `${tag}-EXT-A`,
            partRole: 'CORNER_EXT_A',
            label: 'Corner Outer Skin A',
            widthMm: mainH,
            heightMm: outerW,
            grainLocked: true,
            material: mat,
            features: wallSkinFeatures(mainH, outerW),
          }),
          makePart({
            buildingId: config.id,
            buildingCode: config.code,
            blockCode: entry.blockCode,
            blockCategory: 'CORNER',
            partUid: `${tag}-EXT-B`,
            partRole: 'CORNER_EXT_B',
            label: 'Corner Outer Skin B',
            widthMm: mainH,
            heightMm: 582,
            grainLocked: true,
            material: mat,
            features: wallSkinFeatures(mainH, 582),
          }),
          makePart({
            buildingId: config.id,
            buildingCode: config.code,
            blockCode: entry.blockCode,
            blockCategory: 'CORNER',
            partUid: `${tag}-INT-A`,
            partRole: 'CORNER_INT_A',
            label: 'Corner Inner Skin',
            widthMm: mainH,
            heightMm: 582,
            grainLocked: true,
            material: mat,
            features: wallSkinFeatures(mainH, 582),
          }),
          makePart({
            buildingId: config.id,
            buildingCode: config.code,
            blockCode: entry.blockCode,
            blockCategory: 'CORNER',
            partUid: `${tag}-WEB-1`,
            partRole: 'CORNER_WEB',
            label: 'Corner Structural Web',
            widthMm: mainH,
            heightMm: spec.structuralDepthMm,
            grainLocked: true,
            material: mat,
            features: floorWebFeatures(mainH, spec.structuralDepthMm, false),
          }),
          makePart({
            buildingId: config.id,
            buildingCode: config.code,
            blockCode: entry.blockCode,
            blockCategory: 'CORNER',
            partUid: `${tag}-CAP-TOP`,
            partRole: 'CORNER_CAP_TOP',
            label: 'Corner Top Plate',
            widthMm: outerW,
            heightMm: spec.structuralDepthMm,
            grainLocked: false,
            material: mat,
            features: [],
          }),
          makePart({
            buildingId: config.id,
            buildingCode: config.code,
            blockCode: entry.blockCode,
            blockCategory: 'CORNER',
            partUid: `${tag}-CAP-BOT`,
            partRole: 'CORNER_CAP_BOT',
            label: 'Corner Sole Cap',
            widthMm: outerW,
            heightMm: spec.structuralDepthMm,
            grainLocked: false,
            material: mat,
            features: [],
          })
        );
      }
    } else if (entry.category === 'OPENING') {
      const isDoor = entry.blockCode.includes('DOOR');
      const wOpen = entry.widthMm;
      for (let i = 1; i <= entry.quantity; i++) {
        const tag = `${config.code}-${isDoor ? 'D' : 'WIN'}${String(i).padStart(2, '0')}`;
        // Lintel skins (2)
        for (const s of ['EXT', 'INT'] as const) {
          parts.push(
            makePart({
              buildingId: config.id,
              buildingCode: config.code,
              blockCode: entry.blockCode,
              blockCategory: 'OPENING',
              partUid: `${tag}-LINT-${s}`,
              partRole: `LINTEL_${s}`,
              label: `${isDoor ? 'Door' : 'Window'} Lintel ${s}`,
              widthMm: wOpen,
              heightMm: 420,
              grainLocked: true,
              material: mat,
              features: wallSkinFeatures(wOpen, 420),
            })
          );
        }
        // Sill skins (2) for windows only
        if (!isDoor) {
          for (const s of ['EXT', 'INT'] as const) {
            parts.push(
              makePart({
                buildingId: config.id,
                buildingCode: config.code,
                blockCode: entry.blockCode,
                blockCategory: 'OPENING',
                partUid: `${tag}-SILL-${s}`,
                partRole: `SILL_${s}`,
                label: `Window Sill ${s}`,
                widthMm: wOpen,
                heightMm: 820,
                grainLocked: true,
                material: mat,
                features: wallSkinFeatures(wOpen, 820),
              })
            );
          }
        }
        // Left & right structural jamb webs
        const jambH = Math.min(2380, config.wallHeightMm);
        for (const j of ['L', 'R'] as const) {
          parts.push(
            makePart({
              buildingId: config.id,
              buildingCode: config.code,
              blockCode: entry.blockCode,
              blockCategory: 'OPENING',
              partUid: `${tag}-JAMB-${j}`,
              partRole: `JAMB_${j}`,
              label: `Opening Jamb ${j}`,
              widthMm: jambH,
              heightMm: spec.structuralDepthMm,
              grainLocked: true,
              material: mat,
              features: floorWebFeatures(jambH, spec.structuralDepthMm, false),
            })
          );
        }
      }
    } else if (entry.category === 'FLOOR' || entry.category === 'ROOF') {
      const spanMm = entry.depthMm;
      const webDepthMm = entry.heightMm;
      const segCount = Math.ceil(spanMm / MAX_USABLE_LENGTH_MM);
      const segLenMm = Math.round(spanMm / segCount);
      const isFloor = entry.category === 'FLOOR';
      const prefix = isFloor ? 'FL' : 'RF';

      for (let i = 1; i <= entry.quantity; i++) {
        const tag = `${config.code}-${prefix}${String(i).padStart(2, '0')}`;
        for (let seg = 1; seg <= segCount; seg++) {
          // 2 longitudinal structural beam webs per cassette segment
          for (const side of ['A', 'B'] as const) {
            parts.push(
              makePart({
                buildingId: config.id,
                buildingCode: config.code,
                blockCode: entry.blockCode,
                blockCategory: entry.category,
                partUid: `${tag}-S${seg}-WEB${side}`,
                partRole: `${prefix}_WEB`,
                label: `${isFloor ? 'Floor' : 'Roof'} Beam Web S${seg}-${side}`,
                widthMm: segLenMm,
                heightMm: webDepthMm,
                grainLocked: true,
                material: mat,
                features: floorWebFeatures(
                  segLenMm,
                  webDepthMm,
                  isFloor && config.series === 'SKYLARK_250'
                ),
              })
            );
          }
          // Top deck & bottom soffit skins per segment (582 mm wide)
          for (const face of ['TOP', 'BOT'] as const) {
            parts.push(
              makePart({
                buildingId: config.id,
                buildingCode: config.code,
                blockCode: entry.blockCode,
                blockCategory: entry.category,
                partUid: `${tag}-S${seg}-${face}`,
                partRole: `${prefix}_${face}_DECK`,
                label: `${isFloor ? 'Floor' : 'Roof'} ${face} Deck S${seg}`,
                widthMm: segLenMm,
                heightMm: 582,
                grainLocked: true,
                material: mat,
                features: [
                  {
                    kind: 'HALF_MILL_POCKET',
                    layer: '5_ANYTOOL_HALF_MILL_9MM_INSIDE',
                    xMm: 60,
                    yMm: 220,
                    widthMm: 100,
                    heightMm: 52,
                    depthMm: 9,
                  },
                  {
                    kind: 'SCREW_MARK',
                    layer: '2_ANYTOOL_1MMDEEP_SCREWMARKS',
                    xMm: 40,
                    yMm: 40,
                    widthMm: 6,
                    heightMm: 6,
                    depthMm: 1,
                  },
                ],
              })
            );
          }
        }
        // End closure ribs (2)
        for (const end of ['1', '2'] as const) {
          parts.push(
            makePart({
              buildingId: config.id,
              buildingCode: config.code,
              blockCode: entry.blockCode,
              blockCategory: entry.category,
              partUid: `${tag}-RIB-${end}`,
              partRole: `${prefix}_END_RIB`,
              label: `${isFloor ? 'Floor' : 'Roof'} End Rib`,
              widthMm: 582,
              heightMm: webDepthMm,
              grainLocked: false,
              material: mat,
              features: [],
            })
          );
        }
      }
    } else if (entry.category === 'GABLE') {
      const hGable = Math.min(1140, Math.max(420, Math.round(entry.heightMm * 0.65)));
      for (let i = 1; i <= entry.quantity; i++) {
        const tag = `${config.code}-GB${String(i).padStart(2, '0')}`;
        for (const s of ['EXT', 'INT'] as const) {
          parts.push(
            makePart({
              buildingId: config.id,
              buildingCode: config.code,
              blockCode: entry.blockCode,
              blockCategory: 'GABLE',
              partUid: `${tag}-SKIN-${s}`,
              partRole: `GABLE_${s}`,
              label: `Gable End Skin ${s}`,
              widthMm: hGable,
              heightMm: 582,
              grainLocked: false,
              material: mat,
              features: wallSkinFeatures(hGable, 582),
            })
          );
        }
      }
    } else if (entry.category === 'CONNECTOR') {
      // Interlocking bowtie keys (180 x 76 mm, grain locked along tension axis)
      for (let i = 1; i <= entry.quantity; i++) {
        parts.push(
          makePart({
            buildingId: config.id,
            buildingCode: config.code,
            blockCode: entry.blockCode,
            blockCategory: 'CONNECTOR',
            partUid: `${config.code}-BT${String(i).padStart(3, '0')}`,
            partRole: 'BOWTIE_KEY',
            label: 'Bowtie Connector Key',
            widthMm: 180,
            heightMm: 76,
            grainLocked: true,
            material: mat,
            features: [
              {
                kind: 'HALF_MILL_POCKET',
                layer: '5_ANYTOOL_HALF_MILL_9MM_INSIDE',
                xMm: 74,
                yMm: 22,
                widthMm: 32,
                heightMm: 32,
                depthMm: 9,
              },
            ],
          })
        );
      }
    }
  }

  return parts;
}
