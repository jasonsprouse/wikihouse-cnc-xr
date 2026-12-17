import {
  BatteryCharging,
  Bot,
  Cpu,
  Flame,
  Layers,
  Network,
  PackageCheck,
  Sliders,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { getRobotConfiguratorInstructorGuidance } from '../domain/instructor/npcGuide';
import { getRebarH2BomSummary } from '../domain/robotics/rebarH2Engine';
import {
  CHASSIS_MATERIAL_LIST,
  ROBOT_BASE_LIST,
  ROBOT_DESIGNS,
  ROBOT_PAYLOAD_LIST,
} from '../domain/robotics/robotCatalog';
import { useAppStore } from '../state/useAppStore';
import { InstructorGuidanceBanner } from './InstructorGuidanceBanner';

export function RobotConfiguratorSidebar() {
  const activeRobotDesignId = useAppStore((s) => s.activeRobotDesignId);
  const selectRobotDesign = useAppStore((s) => s.selectRobotDesign);
  const powertrainMode = useAppStore((s) => s.rebarH2ArmCert.powertrainMode);
  const setRebarH2PowertrainMode = useAppStore((s) => s.setRebarH2PowertrainMode);
  const robotFleet = useAppStore((s) => s.robotFleet);
  const robotBom = useAppStore((s) => s.robotBom);
  const explodedFactor = useAppStore((s) => s.robotExplodedFactor);
  const cutListScope = useAppStore((s) => s.cutListScope);

  const rebarBom = getRebarH2BomSummary(powertrainMode);

  const setRobotBase = useAppStore((s) => s.setRobotBase);
  const setRobotPayload = useAppStore((s) => s.setRobotPayload);
  const setRobotChassisMaterial = useAppStore((s) => s.setRobotChassisMaterial);
  const setRobotQuantity = useAppStore((s) => s.setRobotQuantity);
  const toggleRobotOption = useAppStore((s) => s.toggleRobotOption);
  const setRobotExplodedFactor = useAppStore((s) => s.setRobotExplodedFactor);
  const setCutListScope = useAppStore((s) => s.setCutListScope);
  const setActiveTab = useAppStore((s) => s.setActiveTab);
  const openBayInXrLab = useAppStore((s) => s.openBayInXrLab);

  const unit = robotFleet.activeUnit;
  const guidance = getRobotConfiguratorInstructorGuidance({
    robotFleet,
    robotBom,
    explodedFactor,
    cutListScope,
  });

  return (
    <aside className="flex h-full w-[420px] shrink-0 flex-col overflow-y-auto border-r border-slate-800 bg-slate-950 p-4 text-slate-100">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Bot className="h-4 w-4 text-amber-400" />
          <h2 className="text-sm font-bold tracking-tight">Modular Robot Configurator</h2>
        </div>
        <span className="rounded bg-amber-500/15 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-300">
          GEN-1a OPEN DIY
        </span>
      </div>

      <InstructorGuidanceBanner guidance={guidance} className="mb-3" />

      {/* 0. Five Modular Robot Designs & Sizes Preset Selector */}
      <section className="mb-3 rounded-xl border border-orange-500/40 bg-orange-950/15 p-3">
        <div className="mb-2 flex items-center justify-between">
          <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-orange-400">
            0. Five Modular Robot Designs &amp; Sizes
          </span>
          <span className="font-mono text-[10px] text-slate-400">{activeRobotDesignId}</span>
        </div>
        <div className="space-y-1.5">
          {ROBOT_DESIGNS.map((d) => {
            const active = activeRobotDesignId === d.id;
            return (
              <button
                key={d.id}
                type="button"
                onClick={() => selectRobotDesign(d.id)}
                className={`w-full rounded-lg border p-2 text-left transition ${
                  active
                    ? 'border-orange-400 bg-orange-500/15 text-orange-100'
                    : 'border-slate-800 bg-slate-950/75 text-slate-300 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span>
                    <span className="font-mono text-[10px] text-cyan-300">{d.code}</span> · {d.name}
                  </span>
                  {d.supportsH2Hybrid && (
                    <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 font-mono text-[9px] text-emerald-300">
                      H2 / 4-DOF
                    </span>
                  )}
                </div>
                <div className="mt-0.5 font-mono text-[10px] text-slate-400">{d.sizeLabel}</div>
              </button>
            );
          })}
        </div>

        {/* Synced Powertrain Toggle: Battery-Only ($3,200) vs H2-Hybrid ($8,780) */}
        <div className="mt-2.5 rounded-lg border border-slate-800 bg-slate-950/80 p-2">
          <div className="mb-1.5 flex items-center justify-between font-mono text-[10px]">
            <span className="flex items-center gap-1 font-bold text-cyan-300">
              <BatteryCharging className="h-3.5 w-3.5" />
              Rebar/H2 Powertrain Mode
            </span>
            <span className="text-emerald-300">
              ${rebarBom.totalUsd.toLocaleString('en-US')} USD
            </span>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => setRebarH2PowertrainMode('BATTERY_ONLY')}
              className={`rounded border px-2 py-1 text-left text-[10px] font-semibold transition ${
                powertrainMode === 'BATTERY_ONLY'
                  ? 'border-amber-400 bg-amber-500/20 text-amber-100'
                  : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-200'
              }`}
            >
              Battery-Only (~${rebarBom.batteryOnlyUsd.toLocaleString('en-US')})
            </button>
            <button
              type="button"
              onClick={() => setRebarH2PowertrainMode('H2_HYBRID')}
              className={`rounded border px-2 py-1 text-left text-[10px] font-semibold transition ${
                powertrainMode === 'H2_HYBRID'
                  ? 'border-emerald-400 bg-emerald-500/20 text-emerald-100'
                  : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-200'
              }`}
            >
              H2-Hybrid (~${rebarBom.h2HybridUsd.toLocaleString('en-US')})
            </button>
          </div>
        </div>
      </section>

      {/* 1. Open-Source Material Build System (Wood DIY / Hybrid / 6061 Aluminum) */}
      <section className="mb-3 rounded-xl border border-slate-800 bg-slate-900/60 p-3">
        <div className="mb-2 flex items-center justify-between">
          <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-amber-400">
            1. Open-Source Build Material
          </span>
          <span className="font-mono text-[10px] text-slate-400">Wood · Steel · Alum</span>
        </div>
        <div className="space-y-1.5">
          {CHASSIS_MATERIAL_LIST.map((m) => {
            const active = unit.chassisMaterial === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setRobotChassisMaterial(m.id)}
                className={`w-full rounded-lg border p-2 text-left transition ${
                  active
                    ? 'border-amber-400 bg-amber-500/15 text-amber-100'
                    : 'border-slate-800 bg-slate-950/70 text-slate-300 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span>{m.shortLabel}</span>
                  <span
                    className="h-2.5 w-2.5 rounded-full border border-white/25"
                    style={{ backgroundColor: m.primaryColor }}
                  />
                </div>
                <div className="mt-0.5 text-[10px] text-slate-400">{m.tagline}</div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 2. Modular Base Platform */}
      <section className="mb-3 rounded-xl border border-slate-800 bg-slate-900/60 p-3">
        <div className="mb-2 font-mono text-[10px] font-bold uppercase tracking-wider text-cyan-400">
          2. Modular Chassis Platform
        </div>
        <div className="grid grid-cols-1 gap-1.5">
          {ROBOT_BASE_LIST.map((b) => {
            const active = unit.baseId === b.id;
            return (
              <button
                key={b.id}
                type="button"
                onClick={() => setRobotBase(b.id)}
                className={`rounded-lg border p-2 text-left transition ${
                  active
                    ? 'border-cyan-400 bg-cyan-500/15 text-cyan-100'
                    : 'border-slate-800 bg-slate-950/70 text-slate-300 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span>{b.name}</span>
                  <span className="font-mono text-[10px] text-slate-400">
                    {b.maxPayloadKg} kg · {b.batteryCapacityAh}Ah
                  </span>
                </div>
                <div className="mt-0.5 text-[10px] text-slate-400">{b.tagline}</div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 3. Hot-Swap Mission Payload */}
      <section className="mb-3 rounded-xl border border-slate-800 bg-slate-900/60 p-3">
        <div className="mb-2 font-mono text-[10px] font-bold uppercase tracking-wider text-emerald-400">
          3. Universal ISO Hot-Swap Payload
        </div>
        <div className="grid grid-cols-1 gap-1.5">
          {ROBOT_PAYLOAD_LIST.map((p) => {
            const active = unit.payloadId === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setRobotPayload(p.id)}
                className={`rounded-lg border p-2 text-left transition ${
                  active
                    ? 'border-emerald-400 bg-emerald-500/15 text-emerald-100'
                    : 'border-slate-800 bg-slate-950/70 text-slate-300 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span>{p.name}</span>
                  <span className="font-mono text-[10px] text-emerald-300">{p.roleTag}</span>
                </div>
                <div className="mt-0.5 text-[10px] text-slate-400">{p.tagline}</div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 4. Batch Quantity, Exploded Inspector & Cut-List Options */}
      <section className="mb-3 space-y-2.5 rounded-xl border border-slate-800 bg-slate-900/60 p-3">
        <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-purple-400">
          <Sliders className="h-3 w-3" />
          4. Production Batch &amp; 3D Inspector
        </div>

        <div>
          <div className="mb-1 flex justify-between text-xs">
            <span className="text-slate-300">Robot Production Batch</span>
            <span className="font-mono font-bold text-amber-300">{unit.quantity} robots</span>
          </div>
          <input
            type="range"
            min={1}
            max={25}
            step={1}
            value={unit.quantity}
            onChange={(e) => setRobotQuantity(Number(e.target.value))}
            className="w-full accent-amber-400"
          />
        </div>

        <div>
          <div className="mb-1 flex justify-between text-xs">
            <span className="text-slate-300">3D Exploded Subassembly View</span>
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
            onChange={(e) => setRobotExplodedFactor(Number(e.target.value))}
            className="w-full accent-cyan-400"
          />
        </div>

        <div className="grid grid-cols-2 gap-1.5 pt-1 text-[11px]">
          <button
            type="button"
            onClick={() => toggleRobotOption('includeAssemblyJig')}
            className={`rounded-md border px-2 py-1.5 font-medium transition ${
              unit.includeAssemblyJig
                ? 'border-amber-500/50 bg-amber-500/15 text-amber-200'
                : 'border-slate-800 bg-slate-950 text-slate-400'
            }`}
          >
            {unit.includeAssemblyJig ? '✓' : '+'} CNC Assembly Jig
          </button>
          <button
            type="button"
            onClick={() => toggleRobotOption('includeSpareQuickSwapPlate')}
            className={`rounded-md border px-2 py-1.5 font-medium transition ${
              unit.includeSpareQuickSwapPlate
                ? 'border-cyan-500/50 bg-cyan-500/15 text-cyan-200'
                : 'border-slate-800 bg-slate-950 text-slate-400'
            }`}
          >
            {unit.includeSpareQuickSwapPlate ? '✓' : '+'} Spare ISO Plate
          </button>
        </div>
      </section>

      {/* 5. Derived Per-Bay Parts & In-House Microfactory Savings */}
      <section className="mb-3 rounded-xl border border-emerald-500/30 bg-emerald-950/20 p-3">
        <div className="mb-2 flex items-center justify-between">
          <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-emerald-400">
            Microfactory Unit Economics
          </span>
          <span className="font-mono text-[10px] text-emerald-300">
            {robotBom.chassisMaterialLabel}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2 text-center">
          <div className="rounded-lg bg-slate-950/80 p-2">
            <div className="font-mono text-base font-bold text-emerald-300">
              €{robotBom.inHouseUnitCostEur.toLocaleString()}
            </div>
            <div className="text-[10px] text-slate-400">In-House Build / Robot</div>
          </div>
          <div className="rounded-lg bg-slate-950/80 p-2">
            <div className="font-mono text-base font-bold text-amber-300">
              €{robotBom.totalBatchSavingsEur.toLocaleString()}
            </div>
            <div className="text-[10px] text-slate-400">Batch Savings vs OEM</div>
          </div>
        </div>

        <div className="mt-2 grid grid-cols-4 gap-1 text-center font-mono text-[10px]">
          <div className="rounded bg-amber-500/10 py-1 text-amber-300">
            {robotBom.woodPartsCount} Wood
          </div>
          <div className="rounded bg-cyan-500/10 py-1 text-cyan-300">
            {robotBom.laserPartsCount} Laser
          </div>
          <div className="rounded bg-orange-500/10 py-1 text-orange-300">
            {robotBom.weldingPiecesCount} Weld
          </div>
          <div className="rounded bg-purple-500/10 py-1 text-purple-300">
            {robotBom.machinedPartsCount} Mach
          </div>
        </div>
      </section>

      {/* Direct Action Pipeline Buttons */}
      <div className="space-y-1.5">
        <button
          type="button"
          onClick={() => {
            setCutListScope('ROBOTS_ONLY');
            setActiveTab('CUTLIST');
          }}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-amber-500 px-3 py-2 text-xs font-bold text-slate-950 transition hover:bg-amber-400"
        >
          <Layers className="h-3.5 w-3.5" />
          Derive Robot Cut Lists &amp; COTS BOM →
        </button>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => openBayInXrLab('ROBOT_ASSEMBLY')}
            className="flex items-center justify-center gap-1.5 rounded-lg border border-emerald-500/50 bg-emerald-500/15 px-2.5 py-2 text-[11px] font-semibold text-emerald-200 transition hover:bg-emerald-500/25"
          >
            <Wrench className="h-3.5 w-3.5" />
            Bay 6: VR Assembly
          </button>
          <button
            type="button"
            onClick={() => openBayInXrLab('ROBOT_TESTING')}
            className="flex items-center justify-center gap-1.5 rounded-lg border border-cyan-500/50 bg-cyan-500/15 px-2.5 py-2 text-[11px] font-semibold text-cyan-200 transition hover:bg-cyan-500/25"
          >
            <Cpu className="h-3.5 w-3.5" />
            Bay 7: VR Test Cell
          </button>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => openBayInXrLab('REBAR_H2_ARM')}
            className="flex items-center justify-center gap-1.5 rounded-lg border border-orange-500/60 bg-orange-500/15 px-2.5 py-2 text-[11px] font-bold text-orange-200 transition hover:bg-orange-500/25"
          >
            <Flame className="h-3.5 w-3.5" />
            Open Rebar/H2 VR Bay
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('DIAGRAMS')}
            className="flex items-center justify-center gap-1.5 rounded-lg border border-purple-500/50 bg-purple-500/15 px-2.5 py-2 text-[11px] font-semibold text-purple-200 transition hover:bg-purple-500/25"
          >
            <Network className="h-3.5 w-3.5" />
            View Diagrams
          </button>
        </div>
        <div className="flex items-center justify-between pt-1 font-mono text-[10px] text-slate-500">
          <span className="flex items-center gap-1">
            <PackageCheck className="h-3 w-3 text-emerald-500" /> Cut-List Scope: {cutListScope}
          </span>
          <span className="flex items-center gap-1">
            <Sparkles className="h-3 w-3 text-amber-400" /> Pure WebXR 3D
          </span>
        </div>
      </div>
    </aside>
  );
}
