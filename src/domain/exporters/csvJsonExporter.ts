import type { CommunityCutListResult } from '../skylark/types';

function escapeCsvCell(value: string | number | boolean): string {
  const str = String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportCutListCsv(result: CommunityCutListResult): string {
  const headers = [
    'Sheet_Code',
    'Sheet_Index',
    'Material',
    'Building_Code',
    'Block_Code',
    'Part_UID',
    'Part_Role',
    'Width_mm',
    'Height_mm',
    'Thickness_mm',
    'X_mm',
    'Y_mm',
    'Rotated_90',
    'Grain_Locked',
    'Perimeter_Cut_mm',
    'Inside_Cut_mm',
    'HalfMill_9mm_Area_mm2',
    'Screw_Marks',
  ];

  const rows: string[] = [headers.join(',')];

  for (const sheet of result.sheets) {
    for (const placed of sheet.parts) {
      const p = placed.part;
      rows.push(
        [
          sheet.sheetCode,
          sheet.sheetIndex + 1,
          sheet.material,
          p.buildingCode,
          p.blockCode,
          p.partUid,
          p.partRole,
          placed.placedWidthMm,
          placed.placedHeightMm,
          p.thicknessMm,
          Math.round(placed.xMm),
          Math.round(placed.yMm),
          placed.rotated,
          p.grainLocked,
          p.perimeterCutMm,
          p.insideCutMm,
          p.pocketAreaMm2,
          p.screwMarksCount,
        ]
          .map(escapeCsvCell)
          .join(',')
      );
    }
  }

  return rows.join('\n') + '\n';
}

export function exportBomCsv(result: CommunityCutListResult): string {
  const b = result.bom;
  const rows: Array<[string, string | number, string, string]> = [
    ['Item', 'Quantity', 'Unit', 'Specification'],
    ['18 mm Spruce Plywood (Net)', b.spruceSheetsNet, 'sheets', '2440 x 1220 x 18 mm EN 636-2 S'],
    ['18 mm Structural OSB3 (Net)', b.osb3SheetsNet, 'sheets', '2440 x 1220 x 18 mm EN 300 OSB/3'],
    ['Contingency Spare Sheets', b.spareSheets, 'sheets', 'Factory breakage & QA reserve'],
    ['Total 18 mm Sheets to Order', b.totalSheetsToOrder, 'sheets', `Total weight ~${b.totalSheetWeightKg} kg`],
    ['Cavity Insulation Volume', b.insulationVolumeM3, 'm3', 'Soft-fill mineral wool / wood-fiber batts'],
    ['Insulation Rolls', b.insulationRollsCount, 'rolls', 'Standard 0.72 m3/roll pre-fitted off-site'],
    ['Timber Sole Plates', b.solePlateLinearM, 'linear m', 'Treated structural C24 perimeter sole plates'],
    ['Hold-Down Angle Brackets', b.holdDownBrackets, 'pcs', 'Heavy-duty chassis-to-sole-plate anchors'],
    ['Structural Anchor Screws', b.structuralScrewsCount, 'pcs', 'Sole plate, bracket & ridge fixings'],
    ['Interlocking Bowtie Keys', b.bowtieCount, 'pcs', 'CNC-cut 18 mm ply mechanical connectors (included in sheets)'],
    ['Airtightness Tape', b.airtightTapeLinearM, 'linear m', 'Internal cassette seam sealing'],
    ['Breather / Vapor Membrane', b.membraneAreaM2, 'm2', 'External breather + internal VCL wrap'],
    ['Estimated CNC Machine Time', b.totalCncHours, 'hours', `${b.microfactoryShifts8h} microfactory 8h shifts`],
    ['Timber CO2 Sequestered', b.embodiedCarbonSequesteredKg, 'kg CO2e', `Manufacturing footprint ~${b.manufacturingCarbonKg} kg CO2e`],
  ];

  return rows.map((r) => r.map(escapeCsvCell).join(',')).join('\n') + '\n';
}

export function exportManifestJson(result: CommunityCutListResult): string {
  return JSON.stringify(
    {
      schemaVersion: 'wikihouse-cnc-xr/1.0.0',
      standard: 'WikiHouse Skylark Metric (2440x1220x18mm)',
      communityId: result.communityId,
      communityName: result.communityName,
      derivedAtIso: result.derivedAtIso,
      summary: {
        buildings: result.schedules.length,
        totalBlocks: result.totalBlockCount,
        totalParts: result.totalPartCount,
        totalSheets: result.totalSheets,
        averageUtilizationPct: result.averageUtilizationPct,
        totalWasteAreaM2: result.totalWasteAreaM2,
        batchComparison: result.batchComparison,
      },
      bom: result.bom,
      schedules: result.schedules,
      sheets: result.sheets,
    },
    null,
    2
  );
}

export function triggerBrowserDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
