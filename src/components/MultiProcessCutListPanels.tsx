import {
  ChevronLeft,
  ChevronRight,
  Cpu,
  FileCode2,
  Flame,
  Image,
  Sparkles,
  Wrench,
} from 'lucide-react';
import {
  generateLabeledCutSheetSvg,
  generateLaserGcode,
} from '../domain/exporters/gcodeExporter';
import { getPostProcessorSpec } from '../domain/exporters/postProcessors';
import { generateLaserSheetDxf } from '../domain/makerspace/multiProcessDeriver';
import { triggerBrowserDownload } from '../domain/exporters/csvJsonExporter';
import { useAppStore } from '../state/useAppStore';

export function LaserCutListPanel() {
  const laser = useAppStore((s) => s.fabrication.laser);
  const communityName = useAppStore((s) => s.community.name);
  const activeIdx = useAppStore((s) => s.activeLaserSheetIndex);
  const setActiveIdx = useAppStore((s) => s.setActiveLaserSheetIndex);
  const openBayInXrLab = useAppStore((s) => s.openBayInXrLab);
  const markShopPacketExported = useAppStore((s) => s.markShopPacketExported);
  const postProcessorId = useAppStore((s) => s.postProcessorId);
  const postSpec = getPostProcessorSpec(postProcessorId);

  const sheet = laser.sheets[activeIdx];

  const handleDownloadLaserDxf = () => {
    if (!sheet) return;
    const dxf = generateLaserSheetDxf(sheet, communityName);
    triggerBrowserDownload(`${sheet.sheetCode}.dxf`, dxf, 'application/dxf');
  };

  const handleDownloadLaserGcode = () => {
    if (!sheet) return;
    const gcode = generateLaserGcode(sheet, postProcessorId);
    triggerBrowserDownload(
      `${sheet.sheetCode}-laser${postSpec.fileExtension}`,
      gcode,
      'text/plain'
    );
    markShopPacketExported();
  };

  const handleDownloadLaserCutSheetSvg = () => {
    if (!sheet) return;
    const svg = generateLabeledCutSheetSvg({
      title: `Laser / Plasma Cut Sheet — ${sheet.sheetCode}`,
      laserSheet: sheet,
    });
    triggerBrowserDownload(`${sheet.sheetCode}-cut-sheet.svg`, svg, 'image/svg+xml');
    markShopPacketExported();
  };

  return (
    <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-12">
      {/* Left: 2D Laser Sheet Nest SVG */}
      <div className="flex flex-col border-r border-slate-800 p-4 lg:col-span-7">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveIdx(activeIdx - 1)}
              disabled={activeIdx === 0}
              className="rounded border border-slate-700 bg-slate-900 p-1.5 text-slate-200 disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <select
              aria-label="Select Laser Sheet"
              value={activeIdx}
              onChange={(e) => setActiveIdx(Number(e.target.value))}
              className="rounded border border-slate-700 bg-slate-900 px-3 py-1.5 font-mono text-xs text-slate-100"
            >
              {laser.sheets.map((s) => (
                <option key={s.sheetCode} value={s.sheetIndex}>
                  {s.sheetCode} · {s.material} ({s.sheetWidthMm}×{s.sheetHeightMm}×{s.thicknessMm}mm ·{' '}
                  {s.utilizationPct}% · {s.parts.length} parts)
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setActiveIdx(activeIdx + 1)}
              disabled={activeIdx >= laser.sheets.length - 1}
              className="rounded border border-slate-700 bg-slate-900 p-1.5 text-slate-200 disabled:opacity-40"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadLaserGcode}
              className="flex items-center gap-1.5 rounded-md border border-emerald-500/50 bg-emerald-500/15 px-2.5 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/25"
            >
              <FileCode2 className="h-3.5 w-3.5" />
              {postSpec.shortLabel} ({postSpec.fileExtension})
            </button>
            <button
              type="button"
              onClick={handleDownloadLaserCutSheetSvg}
              className="flex items-center gap-1.5 rounded-md border border-amber-500/50 bg-amber-500/15 px-2.5 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/25"
            >
              <Image className="h-3.5 w-3.5" />
              Cut Sheet (.svg)
            </button>
            <button
              type="button"
              onClick={handleDownloadLaserDxf}
              className="flex items-center gap-1.5 rounded-md border border-cyan-500/50 bg-cyan-500/15 px-2.5 py-1.5 text-xs font-semibold text-cyan-300 hover:bg-cyan-500/25"
            >
              <FileCode2 className="h-3.5 w-3.5" />
              Laser DXF
            </button>
            <button
              type="button"
              onClick={() => openBayInXrLab('LASER')}
              className="flex items-center gap-1.5 rounded-md bg-cyan-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-cyan-400"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Load in XR Laser Bay
            </button>
          </div>
        </div>

        <div className="relative flex flex-1 items-center justify-center overflow-hidden rounded-xl border border-slate-800 bg-[#060c14] p-4">
          {sheet && (
            <svg
              viewBox={`-25 -55 ${sheet.sheetWidthMm + 50} ${sheet.sheetHeightMm + 90}`}
              className="max-h-full w-full"
            >
              <text
                x={0}
                y={-18}
                fill="#38bdf8"
                fontSize={26}
                fontFamily="JetBrains Mono, monospace"
                fontWeight={700}
              >
                {sheet.sheetCode} · {sheet.material} ({sheet.sheetWidthMm}×{sheet.sheetHeightMm}×
                {sheet.thicknessMm} mm) · Cut {sheet.cutLengthM} m · {sheet.pierceCount} pierces
              </text>
              <rect
                x={0}
                y={0}
                width={sheet.sheetWidthMm}
                height={sheet.sheetHeightMm}
                fill={sheet.material.startsWith('MILD_STEEL') ? '#334155' : '#0c4a6e'}
                fillOpacity={0.35}
                stroke="#ef4444"
                strokeWidth={5}
              />
              {sheet.parts.map((placed) => {
                const svgY = sheet.sheetHeightMm - placed.yMm - placed.placedHeightMm;
                return (
                  <g key={placed.part.partUid}>
                    <rect
                      x={placed.xMm}
                      y={svgY}
                      width={placed.placedWidthMm}
                      height={placed.placedHeightMm}
                      fill={
                        sheet.material.startsWith('MILD_STEEL')
                          ? 'rgba(148, 163, 184, 0.25)'
                          : 'rgba(56, 189, 248, 0.24)'
                      }
                      stroke="#06b6d4"
                      strokeWidth={3}
                    />
                    <text
                      x={placed.xMm + 10}
                      y={svgY + Math.min(placed.placedHeightMm - 8, 28)}
                      fill="#facc15"
                      fontSize={Math.max(14, Math.min(24, placed.placedHeightMm * 0.24))}
                      fontFamily="JetBrains Mono, monospace"
                      fontWeight={700}
                    >
                      {placed.part.partUid}
                    </text>
                  </g>
                );
              })}
            </svg>
          )}
        </div>
      </div>

      {/* Right: Laser Part Schedule & KPIs */}
      <div className="flex min-h-0 flex-col p-4 lg:col-span-5">
        <div className="mb-3 grid grid-cols-3 gap-2 rounded-lg border border-slate-800 bg-slate-900/60 p-3 text-center font-mono text-xs">
          <div>
            <div className="text-[10px] text-slate-400">STEEL SHEETS (4mm / 6.35mm)</div>
            <div className="text-base font-bold text-slate-100">{laser.steelSheetsCount}</div>
          </div>
          <div>
            <div className="text-[10px] text-slate-400">6mm ACRYLIC</div>
            <div className="text-base font-bold text-cyan-300">{laser.acrylicSheetsCount}</div>
          </div>
          <div>
            <div className="text-[10px] text-slate-400">LASER TIME</div>
            <div className="text-base font-bold text-amber-300">{laser.totalLaserHours} hrs</div>
          </div>
        </div>

        <div className="flex-1 overflow-auto rounded-lg border border-slate-800">
          <table className="w-full text-left font-mono text-[11px]">
            <thead className="sticky top-0 bg-slate-900 text-[10px] uppercase text-slate-400">
              <tr>
                <th className="px-2.5 py-2">Part UID</th>
                <th className="px-2 py-2">Component</th>
                <th className="px-2 py-2">Size (mm)</th>
                <th className="px-2 py-2">Gas</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {(sheet?.parts ?? []).map((p) => (
                <tr key={p.part.partUid} className="hover:bg-slate-900/80">
                  <td className="px-2.5 py-1.5 font-bold text-cyan-300">{p.part.partUid}</td>
                  <td className="px-2 py-1.5 text-slate-200">{p.part.name}</td>
                  <td className="px-2 py-1.5 text-slate-300">
                    {p.placedWidthMm}×{p.placedHeightMm}
                  </td>
                  <td className="px-2 py-1.5 text-amber-300">{p.part.assistGas}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function WeldingCutListPanel() {
  const welding = useAppStore((s) => s.fabrication.welding);
  const openBayInXrLab = useAppStore((s) => s.openBayInXrLab);
  const markShopPacketExported = useAppStore((s) => s.markShopPacketExported);

  const handleDownloadWeldingSvg = () => {
    const svg = generateLabeledCutSheetSvg({
      title: '1D Structural Welding & ASTM A706 Rebar Stock Cut Sheet (6,000 mm Bars)',
      stockBars: welding.stockBars,
    });
    triggerBrowserDownload('welding-1d-stock-cut-sheet.svg', svg, 'image/svg+xml');
    markShopPacketExported();
  };

  return (
    <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-12">
      {/* Left: 1D 6000 mm Steel Stock Bar Nesting Diagram */}
      <div className="flex flex-col border-r border-slate-800 p-4 lg:col-span-7">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-sm font-bold text-slate-100">
              1D Steel Cutting-Stock Nesting (6,000 mm Mill Lengths · 3 mm Cold-Saw Kerf)
            </h3>
            <p className="font-mono text-[11px] text-slate-400">
              {welding.totalBars6m} stock lengths · {welding.totalSteelWeightKg.toLocaleString()} kg
              steel · {welding.avgBarUtilizationPct}% avg bar yield
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadWeldingSvg}
              className="flex items-center gap-1.5 rounded-md border border-orange-500/50 bg-orange-500/15 px-3 py-1.5 text-xs font-semibold text-orange-200 hover:bg-orange-500/25"
            >
              <Image className="h-3.5 w-3.5" />
              Cut Sheet (.svg)
            </button>
            <button
              type="button"
              onClick={() => openBayInXrLab('WELDING')}
              className="flex items-center gap-1.5 rounded-md bg-orange-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-orange-400"
            >
              <Flame className="h-3.5 w-3.5" />
              Launch XR Welding Bay
            </button>
          </div>
        </div>

        <div className="flex-1 space-y-2.5 overflow-y-auto pr-1">
          {welding.stockBars.slice(0, 28).map((bar) => (
            <div
              key={bar.barCode}
              className="rounded-lg border border-slate-800 bg-slate-900/60 p-2.5"
            >
              <div className="mb-1.5 flex items-center justify-between font-mono text-[11px]">
                <span className="font-bold text-orange-300">
                  {bar.barCode} · {bar.profile} ({bar.materialGrade})
                </span>
                <span className="text-slate-400">
                  {bar.utilizationPct}% used · {bar.offcutMm} mm offcut
                </span>
              </div>
              {/* Visual 6000 mm Linear Stock Bar */}
              <div className="relative h-7 w-full overflow-hidden rounded border border-slate-700 bg-slate-950">
                {bar.cuts.map((c, idx) => {
                  const leftPct = (c.startMm / bar.stockLengthMm) * 100;
                  const widthPct = ((c.endMm - c.startMm) / bar.stockLengthMm) * 100;
                  return (
                    <div
                      key={c.piece.pieceUid}
                      style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                      title={`${c.piece.pieceUid}: ${c.piece.lengthMm} mm (${c.piece.assemblyName})`}
                      className={`absolute top-0 bottom-0 flex items-center justify-center overflow-hidden border-r border-slate-950 px-1 font-mono text-[9px] font-bold text-slate-950 ${
                        idx % 2 === 0 ? 'bg-orange-400' : 'bg-amber-300'
                      }`}
                    >
                      {widthPct > 8 ? `${c.piece.lengthMm}` : ''}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
          {welding.stockBars.length > 28 && (
            <div className="text-center font-mono text-xs text-slate-500">
              Showing first 28 of {welding.stockBars.length} bars — export Full Shop CSV for all
              cuts.
            </div>
          )}
        </div>
      </div>

      {/* Right: Weldment Assemblies & Consumables BOM */}
      <div className="flex min-h-0 flex-col space-y-3 overflow-y-auto p-4 lg:col-span-5">
        <div className="grid grid-cols-2 gap-2 rounded-lg border border-slate-800 bg-slate-900/60 p-3 font-mono text-xs">
          <div>
            <div className="text-[10px] text-slate-400">TOTAL WELD SEAM</div>
            <div className="text-base font-bold text-orange-400">{welding.totalWeldSeamM} m</div>
          </div>
          <div>
            <div className="text-[10px] text-slate-400">ER70S-6 MIG WIRE</div>
            <div className="text-base font-bold text-amber-300">{welding.migWireKg} kg</div>
          </div>
          <div>
            <div className="text-[10px] text-slate-400">Ar/CO₂ 82/18 GAS</div>
            <div className="text-base font-bold text-emerald-400">
              {welding.shieldingGasCylinders50L} × 50L cyl
            </div>
          </div>
          <div>
            <div className="text-[10px] text-slate-400">WELD + FIT-UP HRS</div>
            <div className="text-base font-bold text-cyan-300">{welding.totalWeldingHours} hrs</div>
          </div>
        </div>

        <div className="space-y-2">
          <div className="font-mono text-[10px] font-semibold uppercase text-slate-400">
            Structural Weldment Traveler Schedule
          </div>
          {welding.weldments.map((w) => (
            <div
              key={w.weldmentCode}
              className="rounded-lg border border-slate-800 bg-slate-900/60 p-3 font-mono text-xs"
            >
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-100">{w.name}</span>
                <span className="rounded bg-orange-500/20 px-2 py-0.5 font-bold text-orange-300">
                  ×{w.quantity}
                </span>
              </div>
              <div className="mt-1 text-[11px] text-slate-400">
                {w.steelProfile} · {w.process} · {w.filletSizeMm} mm fillet ·{' '}
                {(w.quantity * w.weldLengthMPerUnit).toFixed(1)} m total seam
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function MachiningCutListPanel() {
  const machining = useAppStore((s) => s.fabrication.machining);
  const openBayInXrLab = useAppStore((s) => s.openBayInXrLab);
  const markShopPacketExported = useAppStore((s) => s.markShopPacketExported);

  const handleDownloadMachiningSvg = () => {
    const svg = generateLabeledCutSheetSvg({
      title: '1D Machine Shop 4140 / 6061 Stock Cut Sheet (3,000 mm Precision Bars)',
      stockBars: machining.stockBars,
    });
    triggerBrowserDownload('machining-1d-stock-cut-sheet.svg', svg, 'image/svg+xml');
    markShopPacketExported();
  };

  return (
    <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-12">
      {/* Left: 1D 3000 mm Round/Billet Bar Nesting */}
      <div className="flex flex-col border-r border-slate-800 p-4 lg:col-span-7">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-sm font-bold text-slate-100">
              Machine Shop 1D Bar &amp; Billet Cut List (3,000 mm Precision Stock)
            </h3>
            <p className="font-mono text-[11px] text-slate-400">
              {machining.totalBars3m} stock bars · {machining.pieces.length} precision hardware pcs
              · {machining.avgBarUtilizationPct}% bar yield · {machining.totalMachiningHours} hrs
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadMachiningSvg}
              className="flex items-center gap-1.5 rounded-md border border-purple-500/50 bg-purple-500/15 px-3 py-1.5 text-xs font-semibold text-purple-200 hover:bg-purple-500/25"
            >
              <Image className="h-3.5 w-3.5" />
              Cut Sheet (.svg)
            </button>
            <button
              type="button"
              onClick={() => openBayInXrLab('MACHINING')}
              className="flex items-center gap-1.5 rounded-md bg-purple-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-purple-400"
            >
              <Wrench className="h-3.5 w-3.5" />
              Launch XR Machine Shop
            </button>
          </div>
        </div>

        <div className="flex-1 space-y-2.5 overflow-y-auto pr-1">
          {machining.stockBars.map((bar) => (
            <div
              key={bar.barCode}
              className="rounded-lg border border-slate-800 bg-slate-900/60 p-2.5"
            >
              <div className="mb-1.5 flex items-center justify-between font-mono text-[11px]">
                <span className="font-bold text-purple-300">
                  {bar.barCode} · {bar.profile} ({bar.materialGrade})
                </span>
                <span className="text-slate-400">
                  {bar.cuts.length} blanks · {bar.utilizationPct}% yield · {bar.offcutMm} mm drop
                </span>
              </div>
              <div className="relative h-6 w-full overflow-hidden rounded border border-slate-700 bg-slate-950">
                {bar.cuts.map((c, idx) => {
                  const leftPct = (c.startMm / bar.stockLengthMm) * 100;
                  const widthPct = ((c.endMm - c.startMm) / bar.stockLengthMm) * 100;
                  return (
                    <div
                      key={c.piece.pieceUid}
                      style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                      title={`${c.piece.pieceUid}: ${c.piece.lengthMm} mm`}
                      className={`absolute top-0 bottom-0 border-r border-slate-950 ${
                        idx % 2 === 0 ? 'bg-purple-400' : 'bg-fuchsia-300'
                      }`}
                    />
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Right: Mill & Lathe Speeds/Feeds Traveler */}
      <div className="flex min-h-0 flex-col space-y-2.5 overflow-y-auto p-4 lg:col-span-5">
        <div className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase text-slate-400">
          <Cpu className="h-3.5 w-3.5 text-purple-400" />
          VMC Mill &amp; Engine Lathe Speed/Feed Traveler
        </div>
        {machining.operations.map((op) => (
          <div
            key={op.partCode}
            className="rounded-lg border border-slate-800 bg-slate-900/60 p-3 font-mono text-xs"
          >
            <div className="mb-1 flex items-center justify-between">
              <span className="font-bold text-slate-100">{op.name}</span>
              <span className="rounded bg-purple-500/20 px-2 py-0.5 font-bold text-purple-300">
                ×{op.quantity}
              </span>
            </div>
            <div className="text-[11px] text-slate-400">
              {op.machine} · {op.stockProfile} ({op.materialGrade}) · Cut {op.cutLengthMm} mm
            </div>
            <div className="mt-1.5 flex flex-wrap gap-2 text-[10px]">
              <span className="rounded bg-slate-950 px-2 py-0.5 text-cyan-300">
                Vc {op.cuttingSpeedMMin} m/min → {op.recommendedRpm} RPM
              </span>
              <span className="rounded bg-slate-950 px-2 py-0.5 text-emerald-300">
                Tol: {op.toleranceSpec}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
