import {
  AlertOctagon,
  Award,
  CheckCircle2,
  Flame,
  Gauge,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Timer,
  Wrench,
} from 'lucide-react';
import {
  INSPECTION_TOOL_SPECS,
  sampleInspectionProbe,
} from '../domain/certification/inspectionTools';
import {
  evaluateTimedDrillOutcome,
  formatDrillCountdown,
  getRecommendedDrillFaultForBay,
} from '../domain/certification/timedDrills';
import {
  evaluateMachiningPhysics,
  evaluateWeldPhysics,
  type LaserMaterialCandidate,
} from '../domain/makerspace/makerspaceCertification';
import type { CertificationBayId } from '../domain/tracks/trackRegistry';
import {
  useAppStore,
  type InspectionToolId,
  type TimedDrillFaultKind,
} from '../state/useAppStore';

export function VirtualInspectionToolBar({
  bayId,
  allowedTools = ['VIRTUAL_CALIPER', 'DIGITAL_MULTIMETER', 'TORQUE_WRENCH'],
}: {
  bayId: CertificationBayId;
  allowedTools?: Array<Exclude<InspectionToolId, 'NONE'>>;
}) {
  const activeTool = useAppStore((s) => s.activeInspectionTool);
  const setActiveTool = useAppStore((s) => s.setActiveInspectionTool);
  const reading = useAppStore((s) => s.inspectionReadings[bayId]);
  const recordProbe = useAppStore((s) => s.recordInspectionProbe);

  const effectiveTool: Exclude<InspectionToolId, 'NONE'> =
    activeTool !== 'NONE' && allowedTools.includes(activeTool)
      ? activeTool
      : allowedTools[0] ?? 'VIRTUAL_CALIPER';

  const handleProbe = (toolId: Exclude<InspectionToolId, 'NONE'>) => {
    setActiveTool(toolId);
    const sample = sampleInspectionProbe(bayId, toolId, useAppStore.getState());
    recordProbe(bayId, sample);
  };

  return (
    <div className="rounded-lg border border-cyan-500/30 bg-slate-950/80 p-2 space-y-1.5">
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-1 font-mono text-[10px] font-bold uppercase text-cyan-300">
          <Gauge className="h-3 w-3" />
          3D Inspection Tool Probe
        </span>
        {reading ? (
          <span
            className={`rounded px-1.5 py-0.5 font-mono text-[9px] font-bold ${
              reading.inSpec
                ? 'bg-emerald-500/20 text-emerald-300'
                : 'bg-amber-500/20 text-amber-300'
            }`}
          >
            {reading.measuredValue} {reading.unit} · {reading.inSpec ? 'IN SPEC' : 'OUT OF SPEC'}
          </span>
        ) : (
          <span className="font-mono text-[9px] text-amber-300">Probe required before QA</span>
        )}
      </div>

      <div className="flex flex-wrap gap-1">
        {INSPECTION_TOOL_SPECS.filter((t) => allowedTools.includes(t.id)).map((tool) => {
          const isSelected = activeTool === tool.id;
          return (
            <button
              key={tool.id}
              type="button"
              onClick={() => handleProbe(tool.id)}
              className={`flex-1 rounded border px-2 py-1 text-[10px] font-semibold transition ${
                isSelected
                  ? 'border-cyan-400 bg-cyan-500/20 text-cyan-100'
                  : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-cyan-500/50'
              }`}
            >
              Probe w/ {tool.shortLabel}
            </button>
          );
        })}
      </div>

      {reading && (
        <div className="flex items-center justify-between font-mono text-[9px] text-slate-400">
          <span>Spec: {reading.specLabel}</span>
          <button
            type="button"
            onClick={() => handleProbe(effectiveTool)}
            className="text-cyan-300 underline hover:text-cyan-200"
          >
            Re-probe
          </button>
        </div>
      )}
    </div>
  );
}

export function TimedEStopDrillBar({
  bayId,
  faultKind,
}: {
  bayId: CertificationBayId;
  faultKind?: TimedDrillFaultKind;
}) {
  const drill = useAppStore((s) => s.timedFaultDrills);
  const startDrill = useAppStore((s) => s.startTimedFaultDrill);
  const resolveByEStop = useAppStore((s) => s.resolveTimedDrillByEStop);
  const resetDrill = useAppStore((s) => s.resetTimedDrill);

  const targetFault = faultKind ?? getRecommendedDrillFaultForBay(bayId);
  const countdown = formatDrillCountdown(drill);
  const outcome = evaluateTimedDrillOutcome(drill);
  const isThisBay = drill.bayId === bayId || drill.bayId === null;

  return (
    <div className="rounded-lg border border-red-500/40 bg-slate-950/85 p-2.5 space-y-2">
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase text-red-300">
          <Timer className="h-3.5 w-3.5 text-red-400" />
          4-Second E-Stop Response Drill
        </span>
        <span
          className={`rounded px-1.5 py-0.5 font-mono text-[9px] font-bold ${
            outcome.passed
              ? 'bg-emerald-500/20 text-emerald-300'
              : outcome.timedOut
                ? 'bg-red-600 text-white'
                : countdown.active
                  ? 'bg-amber-500/25 text-amber-200 animate-pulse'
                  : 'bg-slate-800 text-slate-400'
          }`}
        >
          {countdown.active
            ? `${countdown.remainingSecText} LEFT`
            : isThisBay
              ? outcome.outcome
              : 'IDLE'}
        </span>
      </div>

      {countdown.active && (
        <div className="space-y-1">
          <div className="flex justify-between font-mono text-[10px] text-amber-200">
            <span>{countdown.faultLabel}</span>
            <span>{countdown.remainingSecText}</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className={`h-full transition-all ${
                countdown.urgent ? 'bg-red-500' : 'bg-amber-400'
              }`}
              style={{ width: `${countdown.progressPct}%` }}
            />
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 gap-1.5">
        {!countdown.active ? (
          <button
            type="button"
            onClick={() => startDrill(bayId, targetFault, 4000)}
            className="col-span-2 flex items-center justify-center gap-1 rounded border border-amber-500/60 bg-amber-500/15 py-1.5 text-[11px] font-bold text-amber-200 hover:bg-amber-500/25"
          >
            <AlertOctagon className="h-3.5 w-3.5" />
            {outcome.outcome === 'IDLE'
              ? `Start 4s Timed ${targetFault === 'H2_LEAK' ? 'H₂ Leak' : targetFault === 'PEDESTRIAN_LIDAR' ? 'LiDAR Intrusion' : 'Fault'} Drill`
              : 'Re-Run 4s E-Stop Drill'}
          </button>
        ) : (
          <>
            <button
              type="button"
              onClick={resolveByEStop}
              className="col-span-2 flex items-center justify-center gap-1 rounded bg-red-600 py-1.5 text-xs font-bold text-white shadow-lg animate-pulse hover:bg-red-500"
            >
              <AlertOctagon className="h-4 w-4" />
              HIT E-STOP NOW ({countdown.remainingSecText})
            </button>
          </>
        )}
      </div>

      {outcome.outcome !== 'IDLE' && isThisBay && (
        <div className="flex items-center justify-between text-[10px] text-slate-300">
          <span className="flex items-center gap-1">
            {outcome.passed && <CheckCircle2 className="h-3 w-3 text-emerald-400" />}
            {outcome.summary}
          </span>
          {!countdown.active && (
            <button
              type="button"
              onClick={resetDrill}
              className="ml-2 shrink-0 text-[9px] text-slate-400 underline hover:text-white"
            >
              Clear
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export function ZoningCertPanel() {
  const z = useAppStore((s) => s.zoningCert);
  const bom = useAppStore((s) => s.fabrication.facilityBom);
  const toggleZoningCheck = useAppStore((s) => s.toggleZoningCheck);
  const setActiveTab = useAppStore((s) => s.setActiveTab);

  const checks: Array<{
    key: keyof typeof z;
    label: string;
    pts: number;
    okInFacility: boolean;
    detail: string;
  }> = [
    {
      key: 'checkedHotWorkWall',
      label: 'NFPA 51B Hot-Work Separation (Wood ↔ Weld)',
      pts: 25,
      okInFacility: bom.hotWorkCompliant,
      detail: `Measured ${bom.woodToWeldSeparationM} m separation / 2-hr firewall ${bom.hotWorkCompliant ? 'COMPLIANT' : 'VIOLATION'}`,
    },
    {
      key: 'checkedDustSparkIsolation',
      label: 'Isolated Wood Dust vs. Metal Spark Ducting',
      pts: 25,
      okInFacility: !bom.safetyIssues.some((i) => i.code === 'COMBUSTIBLE_DUST_EXPLOSION'),
      detail: 'Dedicated timber cyclone isolated from welding/grinding spark arrestor',
    },
    {
      key: 'checkedPowerHeadroom',
      label: '400V 3-Phase Load & Main Breaker Headroom',
      pts: 20,
      okInFacility: bom.powerHeadroomKva >= 0,
      detail: `${bom.diversifiedLoadKva} kVA demand (${bom.threePhaseAmps400V}A) · Reserve: ${bom.powerHeadroomKva} kVA`,
    },
    {
      key: 'checkedFireAndEyewash',
      label: 'CO₂ / Class ABC Fire Stations & ANSI Eyewash',
      pts: 15,
      okInFacility: !bom.safetyIssues.some((i) => i.code === 'NO_FIRE_SUPPRESSION'),
      detail: `${bom.fireExtinguishersRequired} extinguisher stations + 10-second eyewash reach`,
    },
    {
      key: 'checkedMainLoto',
      label: 'Main 3-Phase Isolator Lockout/Tagout (LOTO)',
      pts: 15,
      okInFacility: true,
      detail: 'Verified padlock & personal danger-tag lockout protocol before service',
    },
  ];

  return (
    <div className="space-y-3">
      <div className="rounded-lg border border-orange-500/30 bg-orange-950/25 p-2.5 text-[11px] text-orange-100">
        Audit the live 8-bay Makerspace certification layout in 3D/XR. All critical facility hazards must be
        resolved in the Makerspace Facility Planner before signing off.
      </div>

      {!bom.facilityReadyForCertification && (
        <button
          type="button"
          onClick={() => setActiveTab('MAKERSPACE')}
          className="w-full rounded-md border border-red-500 bg-red-950/70 py-2 text-xs font-bold text-red-200 hover:bg-red-900"
        >
          Resolve Critical Facility Issues in Makerspace Planner →
        </button>
      )}

      <div className="space-y-1.5">
        {checks.map((c) => {
          const checked = z[c.key];
          return (
            <button
              key={c.key}
              type="button"
              onClick={() => toggleZoningCheck(c.key)}
              className={`w-full rounded-lg border p-2.5 text-left transition ${
                checked && c.okInFacility
                  ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-100'
                  : !c.okInFacility
                    ? 'border-red-500/50 bg-red-950/40 text-red-200'
                    : 'border-slate-800 bg-slate-900 text-slate-200 hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between font-semibold">
                <span className="flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                  {c.label}
                </span>
                <span className="font-mono text-[10px]">{c.pts} pts</span>
              </div>
              <div className="mt-0.5 font-mono text-[10px] opacity-80">{c.detail}</div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function WeldingCertPanel() {
  const w = useAppStore((s) => s.weldingCert);
  const weldProbe = useAppStore((s) => s.inspectionReadings['WELDING']);
  const toggleFlag = useAppStore((s) => s.toggleWeldingFlag);
  const setParams = useAppStore((s) => s.setWeldingParams);
  const startWeld = useAppStore((s) => s.startOrResumeWeld);
  const haltWeld = useAppStore((s) => s.haltWeld);
  const restoreGas = useAppStore((s) => s.restoreWeldingGas);
  const submitQa = useAppStore((s) => s.submitWeldQa);
  const resetWeldingBay = useAppStore((s) => s.resetWeldingBay);

  const phys = evaluateWeldPhysics({
    voltageV: w.voltageV,
    wireFeedMMin: w.wireFeedMMin,
    gasFlowLMin: w.gasFlowLMin,
    gasLeakActive: w.gasLeakFaultActive,
  });

  return (
    <div className="space-y-3">
      {w.gasLeakFaultActive && (
        <div className="animate-pulse rounded-lg border border-red-500 bg-red-950/80 p-2.5 text-[11px] text-red-100">
          <div className="mb-1 flex items-center gap-1 font-mono font-bold text-red-300">
            <AlertOctagon className="h-4 w-4" />
            ALARM: SHIELDING GAS DROPPED TO 3 L/min!
          </div>
          <p className="mb-2">
            {w.arcRunning
              ? 'Release MIG trigger (Halt Arc) IMMEDIATELY to prevent brittle weld porosity!'
              : 'Arc halted safely. Tighten Argon/CO₂ regulator to restore 16 L/min flow.'}
          </p>
          {!w.arcRunning && (
            <button
              type="button"
              onClick={restoreGas}
              className="w-full rounded bg-emerald-500 py-1.5 text-xs font-bold text-slate-950"
            >
              Restore Argon/CO₂ Gas Flow (16 L/min)
            </button>
          )}
        </div>
      )}

      {w.burnThroughFaultActive && (
        <div className="rounded-lg border border-amber-500 bg-amber-950/70 p-2.5 text-[11px] text-amber-100">
          <div className="mb-1 flex items-center gap-1 font-mono font-bold text-amber-300">
            <ShieldAlert className="h-4 w-4" />
            ALARM: ARC VOLTAGE SPIKE ({w.voltageV}V — BURN-THROUGH RISK!)
          </div>
          <p>Dial MIG Voltage slider down into 19.0–21.5 V optimal window.</p>
        </div>
      )}

      {/* FR Welding PPE & Hot-Work Isolation */}
      <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-2.5">
        <div className="mb-2 flex items-center justify-between font-semibold text-slate-200">
          <span className="flex items-center gap-1.5">
            <Flame className="h-3.5 w-3.5 text-orange-400" />
            1. FR PPE, Hot-Work &amp; Gas Setup
          </span>
          <div className="flex items-center gap-1.5">
            <span className="font-mono text-[10px] text-slate-400">50 pts</span>
            <button
              type="button"
              onClick={resetWeldingBay}
              title="Reset Welding Bay"
              className="rounded border border-slate-700 bg-slate-900 p-1 text-slate-400 hover:text-white"
            >
              <RotateCcw className="h-3 w-3" />
            </button>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {[
            { k: 'ppeHelmet' as const, label: 'Auto-Dark Helmet (Sh 11)', v: w.ppeHelmet },
            { k: 'ppeLeatherJacket' as const, label: 'FR Leather Jacket', v: w.ppeLeatherJacket },
            { k: 'ppeWeldingGloves' as const, label: 'Heavy MIG Gloves (Req)', v: w.ppeWeldingGloves },
            { k: 'curtainClosed' as const, label: 'Close Red Spark Curtain', v: w.curtainClosed },
            { k: 'woodDustClearChecked' as const, label: 'Verify Wood-Dust Clear', v: w.woodDustClearChecked },
            { k: 'groundClampAttached' as const, label: 'Attach Ground Clamp', v: w.groundClampAttached },
            { k: 'gasCylinderOpen' as const, label: 'Open Ar/CO₂ Cylinder', v: w.gasCylinderOpen },
          ].map((item) => (
            <button
              key={item.k}
              type="button"
              onClick={() => toggleFlag(item.k)}
              className={`rounded border px-2 py-1.5 text-left text-[10px] font-medium ${
                item.v
                  ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-300'
                  : 'border-slate-700 bg-slate-950 text-slate-300'
              }`}
            >
              {item.v ? '✓ ' : '○ '}
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Live MIG Arc Controls & Voltage Slider */}
      <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-2.5 space-y-2">
        <div className="flex justify-between font-mono text-[11px]">
          <span className="text-slate-300">Weld Bead: {Math.round(w.progress * 100)}%</span>
          <span className={phys.status === 'OPTIMAL' ? 'text-emerald-400 font-bold' : 'text-amber-400 font-bold'}>
            {phys.status} ({phys.heatInputKjMm} kJ/mm)
          </span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
          <div
            className="h-full bg-gradient-to-r from-orange-500 to-sky-400"
            style={{ width: `${Math.round(w.progress * 100)}%` }}
          />
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            disabled={w.arcRunning || w.weldCompleted}
            onClick={startWeld}
            className="flex items-center justify-center gap-1 rounded bg-orange-500 py-1.5 text-xs font-bold text-slate-950 disabled:opacity-40"
          >
            <Play className="h-3.5 w-3.5" />
            {w.progress > 0 ? 'Resume Arc' : 'Strike MIG Arc'}
          </button>
          <button
            type="button"
            disabled={!w.arcRunning}
            onClick={haltWeld}
            className="flex items-center justify-center gap-1 rounded border border-red-500 bg-red-950/60 py-1.5 text-xs font-bold text-red-200 disabled:opacity-40"
          >
            <Pause className="h-3.5 w-3.5" />
            Halt Arc
          </button>
        </div>

        <label className="block space-y-0.5">
          <div className="flex justify-between font-mono text-[10px]">
            <span className="text-slate-400">Arc Voltage (Optimal 19–22V)</span>
            <span className="font-bold text-orange-300">{w.voltageV.toFixed(1)} V</span>
          </div>
          <input
            type="range"
            min={16}
            max={26}
            step={0.5}
            value={w.voltageV}
            onChange={(e) => setParams({ voltageV: Number(e.target.value) })}
            className="w-full accent-orange-500"
          />
        </label>
      </div>

      {/* Fillet Weld Gauge QA */}
      <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-2.5 space-y-2">
        <div className="flex justify-between font-semibold text-slate-200">
          <span>Fillet Weld Gauge QA</span>
          <span className="font-mono text-[10px] text-orange-300">Spec: 6.0 ±0.5 mm</span>
        </div>
        <VirtualInspectionToolBar bayId="WELDING" allowedTools={['VIRTUAL_CALIPER']} />
        <div className="rounded bg-slate-950 py-1.5 text-center font-mono text-lg font-bold text-orange-300">
          {w.weldCompleted && weldProbe ? `${w.filletGaugeMm.toFixed(1)} mm` : '— . — mm'}
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            disabled={!w.weldCompleted || !weldProbe}
            onClick={() => submitQa('PASS')}
            className="rounded border border-emerald-500/50 bg-emerald-500/10 py-1.5 font-bold text-emerald-300 disabled:opacity-40"
          >
            APPROVE WELD
          </button>
          <button
            type="button"
            disabled={!w.weldCompleted || !weldProbe}
            onClick={() => submitQa('FAIL')}
            className="rounded border border-amber-500/50 bg-amber-500/10 py-1.5 font-bold text-amber-300 disabled:opacity-40"
          >
            REJECT (Undersized)
          </button>
        </div>
      </div>
    </div>
  );
}

export function LaserCertPanel() {
  const l = useAppStore((s) => s.laserCert);
  const laserProbe = useAppStore((s) => s.inspectionReadings['LASER']);
  const toggleFlag = useAppStore((s) => s.toggleLaserFlag);
  const selectMat = useAppStore((s) => s.selectLaserMaterial);
  const toggleEStop = useAppStore((s) => s.toggleLaserEStop);
  const startLaser = useAppStore((s) => s.startOrResumeLaser);
  const clearFlare = useAppStore((s) => s.clearLaserFlareFault);
  const submitQa = useAppStore((s) => s.submitLaserQa);
  const resetLaserBay = useAppStore((s) => s.resetLaserBay);

  return (
    <div className="space-y-3">
      {l.flareFaultActive && (
        <div className="animate-pulse rounded-lg border border-red-500 bg-red-950/80 p-2.5 text-[11px] text-red-100">
          <div className="mb-1 flex items-center gap-1 font-mono font-bold text-red-300">
            <AlertOctagon className="h-4 w-4" />
            ALARM: SUSTAINED MATERIAL FLARE-UP!
          </div>
          <p className="mb-2">
            {l.laserRunning
              ? 'Hit Laser E-STOP IMMEDIATELY to close beam shutter!'
              : 'Shutter locked safely. Confirm CO₂ readiness and clear flare alarm.'}
          </p>
          {!l.laserRunning && (
            <button
              type="button"
              onClick={clearFlare}
              className="w-full rounded bg-emerald-500 py-1.5 text-xs font-bold text-slate-950"
            >
              Clear Flare-Up &amp; Boost Assist Gas
            </button>
          )}
        </div>
      )}

      {/* Critical Material Toxicity Gate */}
      <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-2.5">
        <div className="mb-2 flex items-center justify-between font-semibold text-slate-200">
          <span className="flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5 text-cyan-400" />
            1. Material Toxicity Gate (Reject PVC!)
          </span>
          <div className="flex items-center gap-1.5">
            <span className="font-mono text-[10px] text-slate-400">20 pts</span>
            <button
              type="button"
              onClick={resetLaserBay}
              title="Reset Laser Bay"
              className="rounded border border-slate-700 bg-slate-900 p-1 text-slate-400 hover:text-white"
            >
              <RotateCcw className="h-3 w-3" />
            </button>
          </div>
        </div>
        <div className="space-y-1">
          {(
            [
              { id: 'PVC_VINYL_TRAP', label: '3 mm PVC / Vinyl Sheet (TOXIC HCl TRAP!)', bad: true },
              { id: 'MILD_STEEL_4MM', label: '4 mm S275 Mild Steel (3 kW Fiber · O₂)', bad: false },
              { id: 'CAST_ACRYLIC_6MM', label: '6 mm Cast Acrylic (150 W CO₂ · Air)', bad: false },
            ] as Array<{ id: LaserMaterialCandidate; label: string; bad: boolean }>
          ).map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => selectMat(m.id)}
              className={`w-full rounded border px-2 py-1.5 text-left text-[10px] font-semibold ${
                l.materialSelected === m.id
                  ? m.bad
                    ? 'border-red-500 bg-red-950/70 text-red-200'
                    : 'border-cyan-400 bg-cyan-500/15 text-cyan-200'
                  : 'border-slate-800 bg-slate-950 text-slate-300'
              }`}
            >
              {l.materialSelected === m.id ? '● ' : '○ '}
              {m.label}
            </button>
          ))}
        </div>
      </div>

      {/* Laser Safety & Optics Setup */}
      <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-2.5">
        <div className="mb-2 font-semibold text-slate-200">2. Laser Optics, Exhaust &amp; Interlock</div>
        <div className="grid grid-cols-2 gap-1.5">
          {[
            { k: 'ppeLaserGoggles' as const, label: 'OD6+ Laser Goggles', v: l.ppeLaserGoggles },
            { k: 'fumeExtractorOn' as const, label: 'HEPA/Carbon Exhaust', v: l.fumeExtractorOn },
            { k: 'assistGasOn' as const, label: 'O₂ / N₂ / Air Assist', v: l.assistGasOn },
            { k: 'focusCalibrated' as const, label: 'Calibrate Z Focus 1mm', v: l.focusCalibrated },
            { k: 'lidClosed' as const, label: 'Close Interlock Lid', v: l.lidClosed },
          ].map((item) => (
            <button
              key={item.k}
              type="button"
              onClick={() => toggleFlag(item.k)}
              className={`rounded border px-2 py-1.5 text-left text-[10px] font-medium ${
                item.v
                  ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-300'
                  : 'border-slate-700 bg-slate-950 text-slate-300'
              }`}
            >
              {item.v ? '✓ ' : '○ '}
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Laser Execution & E-STOP */}
      <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-2.5 space-y-2">
        <div className="flex justify-between font-mono text-[11px]">
          <span>Laser Cut Progress</span>
          <span className="font-bold text-cyan-300">{Math.round(l.progress * 100)}%</span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
          <div className="h-full bg-cyan-400" style={{ width: `${Math.round(l.progress * 100)}%` }} />
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            disabled={l.laserRunning || l.cutCompleted}
            onClick={startLaser}
            className="flex items-center justify-center gap-1 rounded bg-cyan-500 py-1.5 text-xs font-bold text-slate-950 disabled:opacity-40"
          >
            <Play className="h-3.5 w-3.5" />
            {l.progress > 0 ? 'Resume Cut' : 'Fire Laser Job'}
          </button>
          <button
            type="button"
            onClick={toggleEStop}
            className={`rounded py-1.5 text-xs font-bold ${
              l.eStopLatched
                ? 'bg-red-500 text-white'
                : 'border border-red-500 bg-red-950/60 text-red-200'
            }`}
          >
            {l.eStopLatched ? 'Release E-STOP' : 'Laser E-STOP'}
          </button>
        </div>
      </div>

      {/* Kerf QA */}
      <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-2.5 space-y-2">
        <div className="flex justify-between font-semibold text-slate-200">
          <span>Optical Kerf Width QA</span>
          <span className="font-mono text-[10px] text-cyan-300">Spec: 0.18 ±0.05 mm</span>
        </div>
        <VirtualInspectionToolBar bayId="LASER" allowedTools={['VIRTUAL_CALIPER']} />
        <div className="rounded bg-slate-950 py-1.5 text-center font-mono text-lg font-bold text-cyan-300">
          {l.cutCompleted && laserProbe ? `${l.kerfMeasuredMm.toFixed(2)} mm` : '— . — mm'}
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            disabled={!l.cutCompleted || !laserProbe}
            onClick={() => submitQa('PASS')}
            className="rounded border border-emerald-500/50 bg-emerald-500/10 py-1.5 font-bold text-emerald-300 disabled:opacity-40"
          >
            APPROVE KERF
          </button>
          <button
            type="button"
            disabled={!l.cutCompleted || !laserProbe}
            onClick={() => submitQa('FAIL')}
            className="rounded border border-amber-500/50 bg-amber-500/10 py-1.5 font-bold text-amber-300 disabled:opacity-40"
          >
            REJECT KERF
          </button>
        </div>
      </div>
    </div>
  );
}

export function MachiningCertPanel() {
  const m = useAppStore((s) => s.machiningCert);
  const machProbe = useAppStore((s) => s.inspectionReadings['MACHINING']);
  const toggleFlag = useAppStore((s) => s.toggleMachiningFlag);
  const setRpm = useAppStore((s) => s.setMachiningRpm);
  const startMach = useAppStore((s) => s.startOrResumeMachining);
  const haltMach = useAppStore((s) => s.haltMachining);
  const submitQa = useAppStore((s) => s.submitMachiningQa);
  const resetMachiningBay = useAppStore((s) => s.resetMachiningBay);

  const phys = evaluateMachiningPhysics({
    spindleRpm: m.spindleRpm,
    diameterMm: 40,
    coolantOn: m.coolantOn,
    overloadFaultActive: m.overloadFaultActive,
  });

  return (
    <div className="space-y-3">
      {m.overloadFaultActive && (
        <div className="animate-pulse rounded-lg border border-red-500 bg-red-950/80 p-2.5 text-[11px] text-red-100">
          <div className="mb-1 flex items-center gap-1 font-mono font-bold text-red-300">
            <AlertOctagon className="h-4 w-4" />
            ALARM: COOLANT STARVATION &amp; SPINDLE OVERLOAD!
          </div>
          <p>Re-enable Flood Coolant AND dial Spindle RPM down to 550–650 RPM to stabilize Vc!</p>
        </div>
      )}

      {/* Chuck-Key, PPE & Workholding */}
      <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-2.5">
        <div className="mb-2 flex items-center justify-between font-semibold text-slate-200">
          <span className="flex items-center gap-1.5">
            <Wrench className="h-3.5 w-3.5 text-purple-400" />
            1. Chuck-Key, PPE &amp; Mill/Lathe Setup
          </span>
          <div className="flex items-center gap-1.5">
            <span className="font-mono text-[10px] text-slate-400">55 pts</span>
            <button
              type="button"
              onClick={resetMachiningBay}
              title="Reset Machining Bay"
              className="rounded border border-slate-700 bg-slate-900 p-1 text-slate-400 hover:text-white"
            >
              <RotateCcw className="h-3 w-3" />
            </button>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {[
            { k: 'ppeSafetyGlasses' as const, label: 'Safety Glasses', v: m.ppeSafetyGlasses, hazard: false },
            { k: 'ppeLooseGlovesTrap' as const, label: 'Loose Gloves (TRAP)', v: m.ppeLooseGlovesTrap, hazard: true },
            { k: 'chuckKeyRemoved' as const, label: 'Remove Chuck Key!', v: m.chuckKeyRemoved, hazard: false },
            { k: 'workholdingClamped' as const, label: 'Tighten 3-Jaw Chuck', v: m.workholdingClamped, hazard: false },
            { k: 'coolantOn' as const, label: 'Flood Coolant ON', v: m.coolantOn, hazard: false },
            { k: 'edgeFinderZeroed' as const, label: 'Zero Tool / Edge-Finder', v: m.edgeFinderZeroed, hazard: false },
            { k: 'guardDoorClosed' as const, label: 'Close Guard Door', v: m.guardDoorClosed, hazard: false },
          ].map((item) => (
            <button
              key={item.k}
              type="button"
              onClick={() => toggleFlag(item.k)}
              className={`rounded border px-2 py-1.5 text-left text-[10px] font-medium ${
                item.v
                  ? item.hazard
                    ? 'border-red-500 bg-red-950/70 text-red-200'
                    : 'border-emerald-500/60 bg-emerald-500/15 text-emerald-300'
                  : 'border-slate-700 bg-slate-950 text-slate-300'
              }`}
            >
              {item.v ? (item.hazard ? '⚠ ' : '✓ ') : '○ '}
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Spindle RPM & Cutting Speed */}
      <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-2.5 space-y-2">
        <div className="flex justify-between font-mono text-[11px]">
          <span>Cycle: {Math.round(m.progress * 100)}%</span>
          <span className={phys.status === 'OPTIMAL' ? 'text-emerald-400 font-bold' : 'text-amber-400 font-bold'}>
            Vc {phys.surfaceSpeedMMin} m/min ({phys.status})
          </span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
          <div className="h-full bg-purple-400" style={{ width: `${Math.round(m.progress * 100)}%` }} />
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            disabled={m.spindleRunning || m.cutCompleted}
            onClick={startMach}
            className="flex items-center justify-center gap-1 rounded bg-purple-500 py-1.5 text-xs font-bold text-slate-950 disabled:opacity-40"
          >
            <Play className="h-3.5 w-3.5" />
            {m.progress > 0 ? 'Resume Spindle' : 'Spindle Start'}
          </button>
          <button
            type="button"
            disabled={!m.spindleRunning}
            onClick={haltMach}
            className="flex items-center justify-center gap-1 rounded border border-red-500 bg-red-950/60 py-1.5 text-xs font-bold text-red-200 disabled:opacity-40"
          >
            <Pause className="h-3.5 w-3.5" />
            Feed Hold
          </button>
        </div>

        <label className="block space-y-0.5">
          <div className="flex justify-between font-mono text-[10px]">
            <span className="text-slate-400">Spindle Speed (Ø40 4140 Steel)</span>
            <span className="font-bold text-purple-300">{m.spindleRpm} RPM</span>
          </div>
          <input
            type="range"
            min={350}
            max={1800}
            step={50}
            value={m.spindleRpm}
            onChange={(e) => setRpm(Number(e.target.value))}
            className="w-full accent-purple-500"
          />
        </label>
      </div>

      {/* Digital Micrometer QA */}
      <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-2.5 space-y-2">
        <div className="flex justify-between font-semibold text-slate-200">
          <span>Digital Micrometer Bore QA</span>
          <span className="font-mono text-[10px] text-purple-300">Spec: 20.00 ±0.05 mm</span>
        </div>
        <VirtualInspectionToolBar bayId="MACHINING" allowedTools={['VIRTUAL_CALIPER']} />
        <div className="rounded bg-slate-950 py-1.5 text-center font-mono text-lg font-bold text-purple-300">
          {m.cutCompleted && machProbe ? `${m.micrometerMm.toFixed(2)} mm` : '— . — mm'}
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            disabled={!m.cutCompleted || !machProbe}
            onClick={() => submitQa('PASS')}
            className="rounded border border-emerald-500/50 bg-emerald-500/10 py-1.5 font-bold text-emerald-300 disabled:opacity-40"
          >
            APPROVE BORE
          </button>
          <button
            type="button"
            disabled={!m.cutCompleted || !machProbe}
            onClick={() => submitQa('FAIL')}
            className="rounded border border-amber-500/50 bg-amber-500/10 py-1.5 font-bold text-amber-300 disabled:opacity-40"
          >
            REJECT (Oversize)
          </button>
        </div>
      </div>

      <SignMasterFooterButton />
    </div>
  );
}

export function SignMasterFooterButton() {
  const completeExamAndIssueCertificate = useAppStore(
    (s) => s.completeExamAndIssueCertificate
  );
  const getAllBayBadges = useAppStore((s) => s.getAllBayBadges);
  const auditLogLength = useAppStore((s) => s.auditLog.length);
  void auditLogLength;

  const badges = getAllBayBadges();
  const certifiedCount = badges.filter((b) => b.passed).length;
  const missing = badges.filter((b) => !b.passed).map((b) => b.title.split(' ')[0]);
  const allCertified = certifiedCount === badges.length;

  return (
    <div className="space-y-1.5">
      <div className="rounded border border-slate-800 bg-slate-950/70 px-2.5 py-1.5 font-mono text-[10px] text-slate-300">
        <div className="flex justify-between">
          <span>Master Gate Progress:</span>
          <span className={allCertified ? 'font-bold text-emerald-400' : 'font-bold text-amber-300'}>
            {certifiedCount}/{badges.length} Bays Certified
          </span>
        </div>
        {!allCertified && (
          <div className="mt-0.5 truncate text-[9px] text-slate-400">
            Remaining: {missing.join(', ')}
          </div>
        )}
      </div>
      <button
        type="button"
        onClick={completeExamAndIssueCertificate}
        className="flex w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-amber-500 via-orange-400 to-cyan-400 py-2 text-xs font-bold text-slate-950 shadow-lg hover:brightness-110"
      >
        <Award className="h-4 w-4" />
        {allCertified
          ? `Sign ${badges.length}/${badges.length} Master Credential & Passport (SHA-256)`
          : `Issue Snapshot (${certifiedCount}/${badges.length} Certified)`}
      </button>
    </div>
  );
}
