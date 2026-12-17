import { useMemo } from 'react';
import {
  AlertTriangle,
  Download,
  Flame,
  Printer,
  X,
} from 'lucide-react';
import { triggerBrowserDownload } from '../domain/exporters/csvJsonExporter';
import {
  deriveRebarCutBendSequence,
  renderRebarScheduleMarkdown,
  renderRebarScheduleSvg,
} from '../domain/robotics/rebarSchedule';

export interface RebarScheduleModalProps {
  open: boolean;
  onClose: () => void;
  designId?: string;
}

export function RebarScheduleModal({
  open,
  onClose,
  designId = 'RBT_REBAR_H2_ARM',
}: RebarScheduleModalProps) {
  const schedule = useMemo(() => deriveRebarCutBendSequence(designId), [designId]);
  const svgMarkup = useMemo(() => renderRebarScheduleSvg(schedule), [schedule]);
  const svgDataUri = useMemo(
    () => `data:image/svg+xml;utf8,${encodeURIComponent(svgMarkup)}`,
    [svgMarkup]
  );

  if (!open) return null;

  const handleDownloadMd = () => {
    const md = renderRebarScheduleMarkdown(schedule);
    triggerBrowserDownload(
      `${schedule.designCode.toLowerCase()}-rebar-cut-bend-schedule.md`,
      md,
      'text/markdown'
    );
  };

  const handleDownloadSvg = () => {
    triggerBrowserDownload(
      `${schedule.designCode.toLowerCase()}-rebar-bend-diagram.svg`,
      svgMarkup,
      'image/svg+xml'
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="RBT-05 Rebar Cut, Bend and Tack-Weld Schedule"
    >
      <div className="flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-orange-500/40 bg-slate-950 shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-slate-900/90 px-5 py-3.5">
          <div>
            <div className="flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-wider text-orange-400">
              <Flame className="h-3.5 w-3.5" />
              {schedule.designCode} Shop-Floor Welding Traveler · {schedule.materialGrade}
            </div>
            <h2 className="text-base font-bold text-slate-100">
              Printable Rebar Cut / Bend &amp; Balanced Tack-Weld Sequence
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadMd}
              className="flex items-center gap-1.5 rounded-lg border border-orange-500/50 bg-orange-500/15 px-3 py-1.5 text-xs font-semibold text-orange-200 hover:bg-orange-500/25"
            >
              <Download className="h-3.5 w-3.5" />
              Download (.md)
            </button>
            <button
              type="button"
              onClick={handleDownloadSvg}
              className="flex items-center gap-1.5 rounded-lg border border-cyan-500/50 bg-cyan-500/15 px-3 py-1.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25"
            >
              <Download className="h-3.5 w-3.5" />
              Diagram (.svg)
            </button>
            <button
              type="button"
              onClick={() => {
                if (typeof window !== 'undefined' && typeof window.print === 'function') {
                  window.print();
                }
              }}
              className="flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400"
            >
              <Printer className="h-3.5 w-3.5" />
              Print Schedule
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Rebar Schedule Modal"
              className="rounded-lg border border-slate-700 bg-slate-900 p-1.5 text-slate-300 hover:border-slate-500 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {/* Safety Banner */}
          <div className="flex items-start gap-2.5 rounded-xl border border-red-500/40 bg-red-950/25 p-3 text-xs text-red-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
            <div>
              <span className="font-bold">{schedule.rejectedGradeNote}</span> · Total Stock:{' '}
              <span className="font-mono font-bold text-amber-300">
                {schedule.totalBars6m} × 6,000 mm bars ({schedule.totalLengthM} m /{' '}
                {schedule.totalMassKg} kg)
              </span>{' '}
              · Min 4d bend radius: <span className="font-mono font-bold">&gt;= {schedule.minBendRadiusMm} mm</span>.
            </div>
          </div>

          {/* SVG Bar Bend & Tack Order Schematic */}
          <div className="overflow-hidden rounded-xl border border-slate-800 bg-[#020617] p-2">
            <img
              src={svgDataUri}
              alt={`${schedule.designCode} Rebar Bend and Balanced Tack-Weld Diagram`}
              className="h-auto w-full rounded-lg"
            />
          </div>

          {/* Cut & Bend Table */}
          <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-900/60">
            <div className="border-b border-slate-800 px-4 py-2.5 font-mono text-xs font-bold uppercase text-amber-300">
              1. Cut &amp; Mandrel Bend Schedule (#4 / 12 mm ASTM A706)
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left font-mono text-[11px]">
                <thead className="border-b border-slate-800 bg-slate-950/80 text-[10px] uppercase text-slate-400">
                  <tr>
                    <th className="px-3 py-2">ID</th>
                    <th className="px-3 py-2">Structural Member</th>
                    <th className="px-3 py-2 text-right">Qty</th>
                    <th className="px-3 py-2 text-right">Length (mm)</th>
                    <th className="px-3 py-2 text-center">Miter L / R</th>
                    <th className="px-3 py-2 text-right">Bend</th>
                    <th className="px-3 py-2 text-right">Radius</th>
                    <th className="px-3 py-2 text-right">6m Bar</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {schedule.cuts.map((c) => (
                    <tr key={c.id} className="hover:bg-slate-800/30">
                      <td className="px-3 py-2 font-bold text-orange-300">{c.id}</td>
                      <td className="px-3 py-2 font-sans">
                        <div className="font-semibold text-slate-100">{c.memberName}</div>
                        <div className="text-[11px] text-slate-400">{c.notes}</div>
                      </td>
                      <td className="px-3 py-2 text-right font-bold text-amber-300">×{c.qty}</td>
                      <td className="px-3 py-2 text-right text-slate-100">{c.barLengthMm}</td>
                      <td className="px-3 py-2 text-center text-cyan-300">
                        {c.miterLeftDeg}° / {c.miterRightDeg}°
                      </td>
                      <td className="px-3 py-2 text-right text-slate-200">{c.bendAngleDeg}°</td>
                      <td className="px-3 py-2 text-right text-emerald-300">{c.bendRadiusMm} mm</td>
                      <td className="px-3 py-2 text-right text-slate-300">#{c.stockBarIndex}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Balanced Tack-Weld Sequence Table */}
          <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-900/60">
            <div className="border-b border-slate-800 px-4 py-2.5 font-mono text-xs font-bold uppercase text-cyan-300">
              2. Balanced Alternating Diagonal Tack-Weld Sequence (Steps 1–8)
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-800 bg-slate-950/80 font-mono text-[10px] uppercase text-slate-400">
                  <tr>
                    <th className="px-3 py-2">Step</th>
                    <th className="px-3 py-2">Node Pair &amp; Zone</th>
                    <th className="px-3 py-2">Weld Pass</th>
                    <th className="px-3 py-2">Squareness / Jig Check</th>
                    <th className="px-3 py-2">Pre-Heat &amp; Interpass</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {schedule.tackSequence.map((t) => (
                    <tr key={t.step} className="hover:bg-slate-800/30">
                      <td className="px-3 py-2 font-mono font-bold text-cyan-300">#{t.step}</td>
                      <td className="px-3 py-2">
                        <div className="font-semibold text-slate-100">{t.nodePair}</div>
                        <div className="font-mono text-[10px] text-orange-300">{t.zone}</div>
                      </td>
                      <td className="px-3 py-2 text-slate-200">{t.weldPass}</td>
                      <td className="px-3 py-2 text-slate-300">{t.diagonalCheckNote}</td>
                      <td className="px-3 py-2 text-emerald-200/90">{t.preHeatInterpassNote}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
