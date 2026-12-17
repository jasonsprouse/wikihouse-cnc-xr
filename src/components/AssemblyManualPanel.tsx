import { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Cpu,
  Layers,
  Lock,
  Pause,
  Play,
  Wrench,
  X,
} from 'lucide-react';
import {
  buildMasterProjectBom,
  formatFromUsd,
  type MasterBomLineItem,
} from '../domain/bom/masterBom';
import {
  ASSEMBLY_MANUAL_STEPS,
  getAssemblyStepSpec,
  WIRING_HARNESS_NODES,
} from '../domain/robotics/assemblyManual';
import { ROBOT_DESIGNS } from '../domain/robotics/robotCatalog';
import { WIKIHOUSE_DESIGNS } from '../domain/skylark/presets';
import { useAppStore } from '../state/useAppStore';

export function SelectedPartBomCard() {
  const selectedBomPartId = useAppStore((s) => s.selectedBomPartId);
  const selectBomPart = useAppStore((s) => s.selectBomPart);
  const bomCurrency = useAppStore((s) => s.bomCurrency);
  const bomSourcingTier = useAppStore((s) => s.bomSourcingTier);
  const activeWikihouseDesignId = useAppStore((s) => s.activeWikihouseDesignId);
  const activeRobotDesignId = useAppStore((s) => s.activeRobotDesignId);
  const community = useAppStore((s) => s.community);
  const cutList = useAppStore((s) => s.cutList);
  const robotFleet = useAppStore((s) => s.robotFleet);
  const robotBom = useAppStore((s) => s.robotBom);
  const fabrication = useAppStore((s) => s.fabrication);
  const facilityConfig = useAppStore((s) => s.facilityConfig);
  const powertrainMode = useAppStore((s) => s.rebarH2ArmCert.powertrainMode);
  const setActiveTab = useAppStore((s) => s.setActiveTab);

  const matchedItem = useMemo<MasterBomLineItem | null>(() => {
    if (!selectedBomPartId) return null;
    const whDesign = WIKIHOUSE_DESIGNS.find((d) => d.id === activeWikihouseDesignId);
    const rbtDesign = ROBOT_DESIGNS.find((d) => d.id === activeRobotDesignId);
    const master = buildMasterProjectBom({
      scope: 'COMBINED',
      wikihouseDesign: whDesign,
      community,
      communityCutList: cutList,
      robotDesign: rbtDesign,
      robotFleet,
      robotBom,
      fabrication,
      facilityConfig,
      powertrainMode,
      sourcingTier: bomSourcingTier,
      currency: bomCurrency,
    });
    return (
      master.items.find(
        (i) =>
          i.partId === selectedBomPartId ||
          i.linkedPartIds.includes(selectedBomPartId) ||
          i.id === selectedBomPartId
      ) ?? null
    );
  }, [
    selectedBomPartId,
    activeWikihouseDesignId,
    activeRobotDesignId,
    community,
    cutList,
    robotFleet,
    robotBom,
    fabrication,
    facilityConfig,
    powertrainMode,
    bomSourcingTier,
    bomCurrency,
  ]);

  if (!selectedBomPartId) return null;

  const alt = matchedItem
    ? bomSourcingTier === 'LOCAL_OPENSOURCE'
      ? matchedItem.localOpenSource
      : matchedItem.industrialOem
    : null;

  return (
    <div className="rounded-xl border border-cyan-400/50 bg-cyan-950/25 p-2.5 text-xs">
      <div className="mb-1 flex items-center justify-between">
        <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-cyan-300">
          Selected 3D / BOM Part
        </span>
        <button
          type="button"
          onClick={() => selectBomPart(null)}
          className="rounded p-0.5 text-slate-400 hover:text-white"
          title="Clear highlight"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
      {matchedItem && alt ? (
        <div className="space-y-1">
          <div className="font-semibold text-slate-100">{matchedItem.name}</div>
          <div className="text-[10px] text-slate-300">{matchedItem.spec}</div>
          <div className="flex items-center justify-between rounded bg-slate-950/80 px-2 py-1 font-mono text-[10px]">
            <span className="text-slate-400">
              {matchedItem.qty} {matchedItem.unit} · {alt.vendor}
            </span>
            <span className="font-bold text-emerald-300">
              {formatFromUsd(matchedItem.activeLineTotalUsd, bomCurrency)}
            </span>
          </div>
          <div className="flex items-center justify-between pt-0.5">
            <span className="font-mono text-[9px] text-cyan-300">SKU: {alt.sku}</span>
            <button
              type="button"
              onClick={() => setActiveTab('CUTLIST')}
              className="flex items-center gap-1 rounded border border-cyan-500/40 bg-cyan-500/10 px-2 py-0.5 text-[10px] font-semibold text-cyan-200 hover:bg-cyan-500/20"
            >
              <Layers className="h-3 w-3" />
              Open Cut Sheet &amp; BOM →
            </button>
          </div>
        </div>
      ) : (
        <div className="flex items-center justify-between text-[11px] text-slate-300">
          <span className="font-mono text-cyan-200">{selectedBomPartId}</span>
          <button
            type="button"
            onClick={() => setActiveTab('CUTLIST')}
            className="rounded border border-cyan-500/40 bg-cyan-500/10 px-2 py-0.5 text-[10px] font-semibold text-cyan-200"
          >
            Inspect in BOM →
          </button>
        </div>
      )}
    </div>
  );
}

export function AssemblyManualPanel() {
  const stepNum = useAppStore((s) => s.assemblyManualStep);
  const setAssemblyManualStep = useAppStore((s) => s.setAssemblyManualStep);
  const explodedFactor = useAppStore((s) => s.robotExplodedFactor);
  const setRobotExplodedFactor = useAppStore((s) => s.setRobotExplodedFactor);
  const selectedBomPartId = useAppStore((s) => s.selectedBomPartId);
  const selectBomPart = useAppStore((s) => s.selectBomPart);

  const [playing, setPlaying] = useState(false);

  const activeStep = stepNum === 0 ? 1 : stepNum;
  const spec = getAssemblyStepSpec(activeStep);

  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => {
      const curr = useAppStore.getState().assemblyManualStep;
      const next = curr >= ASSEMBLY_MANUAL_STEPS.length ? 1 : curr + 1;
      setAssemblyManualStep(next);
      const nextSpec = getAssemblyStepSpec(next);
      selectBomPart(nextSpec.partIds[0] ?? null, nextSpec.partIds);
    }, 2200);
    return () => window.clearInterval(timer);
  }, [playing, setAssemblyManualStep, selectBomPart]);

  const handleSelectStep = (n: number) => {
    setPlaying(false);
    setAssemblyManualStep(n);
    const s = getAssemblyStepSpec(n);
    selectBomPart(s.partIds[0] ?? null, s.partIds);
  };

  return (
    <div className="space-y-2.5">
      {/* Header & Play/Pause */}
      <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-cyan-400">
          3D Sub-Assembly Manual (Steps 1–6)
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              if (!playing && stepNum === 0) {
                setAssemblyManualStep(1);
              }
              setPlaying((p) => !p);
            }}
            className={`flex items-center gap-1 rounded border px-2 py-0.5 text-[10px] font-bold transition ${
              playing
                ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                : 'border-cyan-500/50 bg-cyan-500/15 text-cyan-200 hover:bg-cyan-500/25'
            }`}
          >
            {playing ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
            {playing ? 'Pause' : 'Play Sequence'}
          </button>
        </div>
      </div>

      {/* Numbered Step Pills 1..6 */}
      <div className="grid grid-cols-6 gap-1">
        {ASSEMBLY_MANUAL_STEPS.map((st) => {
          const isCurrent = activeStep === st.stepNumber;
          return (
            <button
              key={st.id}
              type="button"
              onClick={() => handleSelectStep(st.stepNumber)}
              className={`rounded border py-1 font-mono text-[11px] font-bold transition ${
                isCurrent
                  ? 'border-cyan-400 bg-cyan-500 text-slate-950'
                  : st.stepNumber < activeStep
                    ? 'border-emerald-500/40 bg-emerald-950/30 text-emerald-300'
                    : 'border-slate-800 bg-slate-950 text-slate-400 hover:text-slate-200'
              }`}
            >
              {st.stepNumber}
            </button>
          );
        })}
      </div>

      {/* Current IKEA/LEGO Step Card */}
      <div className="rounded-lg border border-slate-800 bg-slate-950/85 p-2.5 space-y-2">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="font-mono text-[10px] font-bold text-amber-300">
              STEP {spec.stepNumber} OF {ASSEMBLY_MANUAL_STEPS.length}
            </div>
            <div className="text-xs font-bold text-slate-100">{spec.title}</div>
          </div>
          <span className="shrink-0 rounded border border-cyan-500/40 bg-cyan-500/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-cyan-200">
            {spec.torqueLabel}
          </span>
        </div>

        <p className="text-[11px] leading-relaxed text-slate-300">{spec.summary}</p>

        {/* Threadlocker & Torque Callout */}
        <div className="flex items-start gap-1.5 rounded border border-blue-500/35 bg-blue-950/25 px-2 py-1.5 text-[10px] text-blue-200">
          <Lock className="mt-0.5 h-3 w-3 shrink-0 text-blue-400" />
          <span>{spec.threadlockerNote}</span>
        </div>

        {/* Highlighted BOM Parts for Step */}
        <div className="flex flex-wrap gap-1">
          {spec.partIds.map((pid) => {
            const selected = selectedBomPartId === pid;
            return (
              <button
                key={pid}
                type="button"
                onClick={() => selectBomPart(pid, spec.partIds)}
                className={`rounded border px-1.5 py-0.5 font-mono text-[9px] transition ${
                  selected
                    ? 'border-cyan-400 bg-cyan-500/25 text-cyan-100'
                    : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-cyan-500/50'
                }`}
              >
                {pid}
              </button>
            );
          })}
        </div>

        {/* Wiring Harness Routing Diagram (Step 5) */}
        {spec.stepNumber === 5 && (
          <div className="rounded-lg border border-emerald-500/35 bg-emerald-950/20 p-2 space-y-1.5">
            <div className="flex items-center gap-1 font-mono text-[10px] font-bold text-emerald-300">
              <Cpu className="h-3 w-3" />
              Wiring Harness Routing Trace
            </div>
            <div className="space-y-1">
              {WIRING_HARNESS_NODES.map((node, idx) => (
                <button
                  key={node.id}
                  type="button"
                  onClick={() => selectBomPart(node.partId, spec.partIds)}
                  className="flex w-full items-center justify-between rounded border border-slate-800 bg-slate-950/90 px-2 py-1 text-left text-[10px] hover:border-cyan-400/50"
                >
                  <div>
                    <span className="font-mono font-bold text-cyan-300">{idx + 1}. </span>
                    <span className="font-semibold text-slate-100">{node.label}</span>
                    <div className="text-[9px] text-slate-400">{node.spec}</div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Prev / Next Navigation */}
        <div className="flex items-center justify-between pt-0.5">
          <button
            type="button"
            disabled={activeStep <= 1}
            onClick={() => handleSelectStep(activeStep - 1)}
            className="flex items-center gap-1 rounded border border-slate-700 bg-slate-900 px-2 py-1 text-[10px] font-semibold text-slate-300 disabled:opacity-40"
          >
            <ChevronLeft className="h-3 w-3" />
            Prev
          </button>
          <button
            type="button"
            onClick={() => {
              setPlaying(false);
              setAssemblyManualStep(0);
            }}
            className="flex items-center gap-1 rounded border border-slate-800 bg-slate-900 px-2 py-1 font-mono text-[10px] text-slate-400 hover:text-white"
          >
            <Wrench className="h-3 w-3" />
            Snap Assembled (0%)
          </button>
          <button
            type="button"
            disabled={activeStep >= ASSEMBLY_MANUAL_STEPS.length}
            onClick={() => handleSelectStep(activeStep + 1)}
            className="flex items-center gap-1 rounded border border-cyan-500/50 bg-cyan-500/15 px-2 py-1 text-[10px] font-semibold text-cyan-200 disabled:opacity-40"
          >
            Next
            <ChevronRight className="h-3 w-3" />
          </button>
        </div>
      </div>

      {/* Exploded Scrub Slider */}
      <div>
        <div className="mb-1 flex justify-between text-[11px]">
          <span className="text-slate-300">Exploded Subassembly Offset</span>
          <span className="font-mono font-bold text-cyan-300">
            {Math.round(explodedFactor * 100)}%
          </span>
        </div>
        <input
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={explodedFactor}
          onChange={(e) => {
            setPlaying(false);
            setRobotExplodedFactor(Number(e.target.value));
          }}
          className="w-full accent-cyan-400"
        />
      </div>
    </div>
  );
}
