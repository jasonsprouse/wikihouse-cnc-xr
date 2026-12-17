import { describe, expect, it } from 'vitest';
import { DEFAULT_NESTING_OPTIONS, WIKIHOUSE_DXF_LAYERS } from '../skylark/catalog';
import { COMMUNITY_PRESETS } from '../skylark/presets';
import { deriveCommunityCutList } from '../nesting/cutListPipeline';
import { generateWikiHouseSheetDxf } from '../exporters/dxfExporter';
import { exportBomCsv, exportCutListCsv, exportManifestJson } from '../exporters/csvJsonExporter';

describe('WikiHouse 7-Layer DXF & CSV/JSON Exporters', () => {
  const result = deriveCommunityCutList(COMMUNITY_PRESETS[2], DEFAULT_NESTING_OPTIONS);
  const firstSheet = result.sheets[0];

  it('generates valid R12 ASCII DXF declaring all 7 official WikiHouse layers', () => {
    const dxf = generateWikiHouseSheetDxf(firstSheet, result.communityName, {
      bitDiameterMm: 12,
    });

    expect(dxf).toContain('HEADER');
    expect(dxf).toContain('AC1009');
    expect(dxf).toContain('TABLES');
    expect(dxf).toContain('ENTITIES');
    expect(dxf.trimEnd().endsWith('EOF')).toBe(true);

    for (const layer of WIKIHOUSE_DXF_LAYERS) {
      expect(dxf).toContain(layer.id);
    }

    // Contains 2440 x 1220 sheet boundary vertices
    expect(dxf).toContain('2440.00');
    expect(dxf).toContain('1220.00');
    // Contains at least one part UID engraved on label layer
    expect(dxf).toContain(firstSheet.parts[0].part.partUid);
  });

  it('exports valid Cut List CSV, BOM CSV, and JSON Manifest', () => {
    const cutCsv = exportCutListCsv(result);
    const cutLines = cutCsv.trim().split('\n');
    expect(cutLines.length).toBe(result.totalPartCount + 1);
    expect(cutLines[0]).toContain('Sheet_Code,Sheet_Index,Material');

    const bomCsv = exportBomCsv(result);
    expect(bomCsv).toContain('Total 18 mm Sheets to Order');
    expect(bomCsv).toContain('Interlocking Bowtie Keys');

    const manifest = JSON.parse(exportManifestJson(result));
    expect(manifest.summary.totalSheets).toBe(result.totalSheets);
    expect(manifest.sheets.length).toBe(result.sheets.length);
  });
});
