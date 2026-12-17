import { CheckCircle2, Home, RotateCcw, Ruler, ShieldCheck } from 'lucide-react';
import {
  evaluateHouseRaisingPlumb,
  HOUSE_RAISING_MAX_DIAGONAL_DIFF_MM,
  HOUSE_RAISING_STEPS,
  scoreHouseRaisingBay,
} from '../domain/skylark/raisingBay';
import { useAppStore } from '../state/useAppStore';
import {
  SignMasterFooterButton,
  VirtualInspectionToolBar,
} from './MakerspaceBayCertPanels';

export function HouseRaisingCertPanel() {
  const h = useAppStore((s) => s.houseRaisingCert);
  const auditLog = useAppStore((s) => s.auditLog);
  const raisingProbe = useAppStore((s) => s.inspectionReadings['HOUSE_RAISING']);
  const toggleStep = useAppStore((s) => s.toggleHouseRaisingStep);
  const setDiagonal = useAppStore((s) => s.setHouseRaisingDiagonal);
  const submitQa = useAppStore((s) => s.submitHouseRaisingQa);
  const resetBay = useAppStore((s) => s.resetHouseRaisingBay);
  const selectBomPart = useAppStore((s) => s.selectBomPart);
  const setActiveTab = useAppStore((s) => s.setActiveTab);

  const plumb = evaluateHouseRaisingPlumb(h.diagonalMeasuredDiffMm);
  const badge = scoreHouseRaisingBay(h, auditLog);

  return (
    <div className="space-y-3 text-xs">
      {/* Header & Score */}
      <div className="flex items-center justify-between rounded-lg border border-amber-500/40 bg-amber-950/20 px-2.5 py-2">
        <div>
          <div className="font-mono text-[10px] font-bold uppercase text-amber-400">
            Bay 9 · WikiHouse Skylark Cassette Raising
          </div>
          <div className="text-[11px] font-semibold text-slate-100">
            Sole-Plate, 200/250 Cassettes, Bowties &amp; Laser Plumb
          </div>
          <div className="font-mono text-[10px] text-slate-400">
            Score: {badge.score}% · Faults: {badge.criticalFaults} ·{' '}
            {badge.passed ? 'PASSED' : 'IN PROGRESS'}
          </div>
        </div>
        <button
          type="button"
          onClick={resetBay}
          title="Reset Bay 9"
          className="rounded border border-slate-700 bg-slate-900 p-1.5 text-slate-300 hover:text-white"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Raising Steps 1..6 */}
      <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-2.5 space-y-1.5">
        <div className="flex items-center gap-1.5 font-semibold text-slate-200">
          <Home className="h-3.5 w-3.5 text-amber-400" />
          1. Skylark Structural Raising Sequence (90 pts)
        </div>
        {HOUSE_RAISING_STEPS.map((st) => {
          const done = h[st.id];
          return (
            <button
              key={st.id}
              type="button"
              onClick={() => {
                selectBomPart(st.partId);
                toggleStep(st.id);
              }}
              className={`w-full rounded border px-2.5 py-1.5 text-left transition ${
                done
                  ? 'border-emerald-500/50 bg-emerald-950/30 text-emerald-100'
                  : 'border-slate-800 bg-slate-950 text-slate-300 hover:border-amber-500/40'
              }`}
            >
              <div className="flex items-center justify-between text-[11px] font-semibold">
                <span>
                  {st.stepNumber}. {st.title}
                </span>
                <span className="font-mono text-[10px]">{done ? '✓ DONE' : 'VERIFY'}</span>
              </div>
              <div className="mt-0.5 text-[10px] text-slate-400">{st.spec}</div>
            </button>
          );
        })}
      </div>

      {/* Diagonal Plumb Laser Check */}
      <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-2.5 space-y-2">
        <div className="flex items-center justify-between font-semibold text-slate-200">
          <span className="flex items-center gap-1.5">
            <Ruler className="h-3.5 w-3.5 text-cyan-400" />
            2. Diagonal Plumb Laser Diff
          </span>
          <span
            className={`font-mono text-[10px] font-bold ${
              plumb.inSpec ? 'text-emerald-400' : 'text-red-400'
            }`}
          >
            {plumb.measuredDiffMm.toFixed(1)} mm (≤ {HOUSE_RAISING_MAX_DIAGONAL_DIFF_MM.toFixed(1)} mm)
          </span>
        </div>

        <input
          type="range"
          min={0}
          max={10}
          step={0.1}
          value={h.diagonalMeasuredDiffMm}
          onChange={(e) => setDiagonal(Number(e.target.value))}
          className="w-full accent-cyan-400"
        />

        {!plumb.inSpec && (
          <div className="rounded border border-red-500/60 bg-red-950/60 p-2 text-[10px] text-red-200">
            <strong>Out-of-Plumb Trap:</strong> Portal diagonals exceed 3.0 mm tolerance. Re-square
            cassettes or submit FAIL QA below!
          </div>
        )}
      </div>

      {/* Virtual Probe & Final QA Sign-Off */}
      <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-2.5 space-y-2">
        <div className="flex items-center justify-between font-semibold text-slate-200">
          <span className="flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
            3. Skylark Raising QA Sign-Off (10 pts)
          </span>
          <span className="font-mono text-[10px] text-amber-300">
            {h.qaCorrect ? 'VERIFIED' : h.qaSubmittedVerdict ?? 'PENDING'}
          </span>
        </div>

        <VirtualInspectionToolBar
          bayId="HOUSE_RAISING"
          allowedTools={['VIRTUAL_CALIPER', 'TORQUE_WRENCH']}
        />

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            disabled={!raisingProbe}
            onClick={() => submitQa('PASS')}
            className="rounded border border-emerald-500/50 bg-emerald-500/10 py-1.5 font-bold text-emerald-300 disabled:opacity-40"
          >
            APPROVE RAISING
          </button>
          <button
            type="button"
            disabled={!raisingProbe}
            onClick={() => submitQa('FAIL')}
            className="rounded border border-amber-500/50 bg-amber-500/10 py-1.5 font-bold text-amber-300 disabled:opacity-40"
          >
            REJECT (Out of Plumb)
          </button>
        </div>

        <button
          type="button"
          onClick={() => setActiveTab('CERTIFICATE')}
          className="flex w-full items-center justify-center gap-1.5 rounded-md border border-cyan-500/40 bg-cyan-500/10 py-1.5 text-[11px] font-semibold text-cyan-200 hover:bg-cyan-500/20"
        >
          <CheckCircle2 className="h-3.5 w-3.5" />
          View House VC &amp; Structure Passport →
        </button>
      </div>

      <SignMasterFooterButton />
    </div>
  );
}
