import { WIKIHOUSE_DXF_LAYERS } from '../skylark/catalog';
import type { NestedSheet, NestingOptions, PartFeature, PlacedPart } from '../skylark/types';
import { getPostProcessorSpec, type PostProcessorId } from './postProcessors';

function dxfRectPolyline(layer: string, x: number, y: number, w: number, h: number): string[] {
  const x1 = x.toFixed(2);
  const y1 = y.toFixed(2);
  const x2 = (x + w).toFixed(2);
  const y2 = (y + h).toFixed(2);

  return [
    '0', 'POLYLINE',
    '8', layer,
    '66', '1',
    '70', '1',
    '0', 'VERTEX', '8', layer, '10', x1, '20', y1, '30', '0.0',
    '0', 'VERTEX', '8', layer, '10', x2, '20', y1, '30', '0.0',
    '0', 'VERTEX', '8', layer, '10', x2, '20', y2, '30', '0.0',
    '0', 'VERTEX', '8', layer, '10', x1, '20', y2, '30', '0.0',
    '0', 'SEQEND',
  ];
}

function dxfCircle(layer: string, cx: number, cy: number, radius: number): string[] {
  return [
    '0', 'CIRCLE',
    '8', layer,
    '10', cx.toFixed(2),
    '20', cy.toFixed(2),
    '30', '0.0',
    '40', radius.toFixed(2),
  ];
}

function dxfText(layer: string, x: number, y: number, height: number, text: string): string[] {
  return [
    '0', 'TEXT',
    '8', layer,
    '10', x.toFixed(2),
    '20', y.toFixed(2),
    '30', '0.0',
    '40', height.toFixed(2),
    '1', text,
  ];
}

function transformFeature(placed: PlacedPart, feat: PartFeature): {
  x: number;
  y: number;
  w: number;
  h: number;
} {
  if (!placed.rotated) {
    return {
      x: placed.xMm + feat.xMm,
      y: placed.yMm + feat.yMm,
      w: feat.widthMm,
      h: feat.heightMm,
    };
  }
  // 90 deg rotation maps local (x, y, w, h) -> (placedX + y, placedY + x, h, w)
  return {
    x: placed.xMm + feat.yMm,
    y: placed.yMm + feat.xMm,
    w: feat.heightMm,
    h: feat.widthMm,
  };
}

/**
 * Generates an R12-compatible ASCII DXF matching the official WikiHouse Skylark
 * 7-layer color & naming standard (DONOTCUT through 5_ANYTOOL_HALF_MILL_9MM_INSIDE),
 * including dog-bone corner reliefs for internal cutouts.
 */
export function generateWikiHouseSheetDxf(
  sheet: NestedSheet,
  communityName: string,
  options: Pick<NestingOptions, 'bitDiameterMm'>
): string {
  const lines: string[] = [];

  // HEADER
  lines.push(
    '0', 'SECTION',
    '2', 'HEADER',
    '9', '$ACADVER', '1', 'AC1009',
    '9', '$INSUNITS', '70', '4', // Millimeters
    '0', 'ENDSEC'
  );

  // TABLES -> LAYER
  lines.push(
    '0', 'SECTION',
    '2', 'TABLES',
    '0', 'TABLE',
    '2', 'LAYER',
    '70', String(WIKIHOUSE_DXF_LAYERS.length)
  );

  for (const layer of WIKIHOUSE_DXF_LAYERS) {
    lines.push(
      '0', 'LAYER',
      '2', layer.id,
      '70', '0',
      '62', String(layer.aciColor),
      '6', 'CONTINUOUS'
    );
  }

  lines.push('0', 'ENDTAB', '0', 'ENDSEC');

  // ENTITIES
  lines.push('0', 'SECTION', '2', 'ENTITIES');

  // DONOTCUT title block metadata above the physical sheet boundary
  lines.push(
    ...dxfText(
      'DONOTCUT',
      0,
      sheet.sheetHeightMm + 45,
      24,
      `WIKIHOUSE SKYLARK | ${communityName} | ${sheet.sheetCode} | ${sheet.material} | BIT ${options.bitDiameterMm}MM | TOL 0.25MM`
    )
  );

  // 0_SHEET_SPRUCEPLY_2440X1220X18 boundary
  lines.push(
    ...dxfRectPolyline(
      '0_SHEET_SPRUCEPLY_2440X1220X18',
      0,
      0,
      sheet.sheetWidthMm,
      sheet.sheetHeightMm
    )
  );

  const dogboneRadius = +(options.bitDiameterMm / 2).toFixed(2);

  for (const placed of sheet.parts) {
    // 4_ANYTOOL_CUTTHROUGH_OUTSIDE outer profile
    lines.push(
      ...dxfRectPolyline(
        '4_ANYTOOL_CUTTHROUGH_OUTSIDE',
        placed.xMm,
        placed.yMm,
        placed.placedWidthMm,
        placed.placedHeightMm
      )
    );

    // 1_ANYTOOL_1MMDEEP_LABELS engraved part UID
    const textHeight = Math.min(22, Math.max(10, Math.min(placed.placedWidthMm, placed.placedHeightMm) * 0.14));
    lines.push(
      ...dxfText(
        '1_ANYTOOL_1MMDEEP_LABELS',
        placed.xMm + 16,
        placed.yMm + placed.placedHeightMm * 0.5 - textHeight * 0.4,
        textHeight,
        placed.part.partUid
      )
    );

    // Part internal features across official WikiHouse CAM layers
    for (const feat of placed.part.features) {
      const t = transformFeature(placed, feat);
      if (feat.kind === 'DUCT_HOLE') {
        const r = (feat.diameterMm ?? 130) / 2;
        lines.push(...dxfCircle(feat.layer, t.x, t.y, r));
      } else if (feat.kind === 'SCREW_MARK') {
        lines.push(...dxfCircle(feat.layer, t.x, t.y, 3));
      } else if (feat.kind === 'HALF_MILL_POCKET') {
        lines.push(...dxfRectPolyline(feat.layer, t.x, t.y, t.w, t.h));
      } else if (feat.kind === 'SLOT') {
        lines.push(...dxfRectPolyline(feat.layer, t.x, t.y, t.w, t.h));
        // Add 4 dog-bone corner reliefs sized to CNC bit radius
        lines.push(
          ...dxfCircle(feat.layer, t.x, t.y, dogboneRadius),
          ...dxfCircle(feat.layer, t.x + t.w, t.y, dogboneRadius),
          ...dxfCircle(feat.layer, t.x + t.w, t.y + t.h, dogboneRadius),
          ...dxfCircle(feat.layer, t.x, t.y + t.h, dogboneRadius)
        );
      }
    }
  }

  lines.push('0', 'ENDSEC', '0', 'EOF');
  return lines.join('\n') + '\n';
}

/**
 * Generates an R12 ASCII DXF tailored for a specific controller post-processor
 * preset (`GRBL_LINUXCNC`, `MACH3_4`, `SHOPBOT`, `CENTROID`, `LIGHTBURN`),
 * preserving all 7 official WikiHouse layers while adding controller metadata
 * comments and optional kerf-offset boundary polylines.
 */
export function generatePostProcessedDxf(
  sheet: NestedSheet,
  communityName: string,
  options: Pick<NestingOptions, 'bitDiameterMm'>,
  postProcessorId: PostProcessorId = 'GRBL_LINUXCNC',
  kerfCompensationMm = 0
): string {
  const baseDxf = generateWikiHouseSheetDxf(sheet, communityName, options);
  if (postProcessorId === 'GRBL_LINUXCNC' && kerfCompensationMm === 0) {
    return baseDxf;
  }

  const spec = getPostProcessorSpec(postProcessorId);
  const effectiveKerf =
    kerfCompensationMm > 0
      ? kerfCompensationMm
      : postProcessorId === 'LIGHTBURN'
        ? 0.18
        : 0;

  const extraEntities: string[] = [
    ...dxfText(
      'DONOTCUT',
      0,
      sheet.sheetHeightMm + 82,
      18,
      `POST: ${spec.id} (${spec.shortLabel}) | ${spec.dxfNotes}${
        effectiveKerf > 0 ? ` | KERF ${effectiveKerf.toFixed(2)}MM` : ''
      }`
    ),
  ];

  if (effectiveKerf > 0) {
    const half = effectiveKerf / 2;
    for (const placed of sheet.parts) {
      extraEntities.push(
        ...dxfRectPolyline(
          '4_ANYTOOL_CUTTHROUGH_OUTSIDE',
          Math.max(0, placed.xMm - half),
          Math.max(0, placed.yMm - half),
          placed.placedWidthMm + half * 2,
          placed.placedHeightMm + half * 2
        )
      );
    }
  }

  const headerComment = [
    '999',
    `POST_PROCESSOR=${spec.id}; EXT=${spec.fileExtension}; KERF_MM=${effectiveKerf.toFixed(3)}`,
  ].join('\n');

  const endMarker = '\n0\nENDSEC\n0\nEOF\n';
  const withComments = `${headerComment}\n${baseDxf}`;
  if (withComments.endsWith(endMarker)) {
    return (
      withComments.slice(0, -endMarker.length) +
      '\n' +
      extraEntities.join('\n') +
      endMarker
    );
  }
  return withComments;
}
