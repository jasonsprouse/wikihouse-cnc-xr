import {
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Flame,
  PackageCheck,
  ShieldCheck,
  Wind,
  Zap,
} from 'lucide-react';
import { convertEurToUsd, formatFromEur } from '../domain/bom/masterBom';
import { getFacilityInstructorGuidance } from '../domain/instructor/npcGuide';
import type { EquipmentTier } from '../domain/makerspace/types';
import { useAppStore } from '../state/useAppStore';
import { InstructorGuidanceBanner } from './InstructorGuidanceBanner';

export function MakerspaceSidebar() {
  const facilityConfig = useAppStore((s) => s.facilityConfig);
  const fabrication = useAppStore((s) => s.fabrication);
  const cutList = useAppStore((s) => s.cutList);
  const robotBom = useAppStore((s) => s.robotBom);
  const stockChecklist = useAppStore((s) => s.stockChecklist);
  const toggleStockCheck = useAppStore((s) => s.toggleStockCheck);
  const powertrainMode = useAppStore((s) => s.rebarH2ArmCert.powertrainMode);
  const bomCurrency = useAppStore((s) => s.bomCurrency);
  const showInstructorNpc = useAppStore((s) => s.showInstructorNpc);
  const toggleInstructorNpc = useAppStore((s) => s.toggleInstructorNpc);
  const updateFacilityConfig = useAppStore((s) => s.updateFacilityConfig);
  const updateBayPlacement = useAppStore((s) => s.updateBayPlacement);
  const openBayInXrLab = useAppStore((s) => s.openBayInXrLab);
  const setActiveTab = useAppStore((s) => s.setActiveTab);

  const bom = fabrication.facilityBom;
  const woodBay = facilityConfig.bays.find((b) => b.bayId === 'WOOD_CNC');
  const weldBay = facilityConfig.bays.find((b) => b.bayId === 'WELDING');
  const guidance = getFacilityInstructorGuidance({ facilityConfig, bom });

  return (
    <aside className="flex h-full w-[410px] shrink-0 flex-col border-r border-slate-800 bg-slate-950/95">
      <div className="border-b border-slate-800 p-3">
        <InstructorGuidanceBanner
          guidance={guidance}
          compact
          npcVisible={showInstructorNpc}
          onToggle3dNpc={toggleInstructorNpc}
        />
      </div>

      {/* Header */}
      <div className="border-b border-slate-800 p-4">
        <div className="mb-1 flex items-center justify-between">
          <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-orange-400">
            2. Multi-Discipline Makerspace Facility
          </span>
          <span
            className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold ${
              bom.facilityReadyForCertification
                ? 'bg-emerald-500/15 text-emerald-300'
                : 'bg-red-500/20 text-red-300'
            }`}
          >
            {bom.facilityReadyForCertification ? 'NFPA 51B READY' : 'SAFETY BLOCK'}
          </span>
        </div>

        <input
          type="text"
          aria-label="Makerspace Facility Name"
          value={facilityConfig.facilityName}
          onChange={(e) => updateFacilityConfig({ facilityName: e.target.value })}
          className="mb-3 w-full rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-sm font-semibold text-slate-100 focus:border-amber-500 focus:outline-none"
        />

        {/* Core Infrastructure KPIs */}
        <div className="grid grid-cols-3 gap-2 rounded-lg border border-slate-800 bg-slate-900/70 p-2.5 text-center font-mono">
          <div>
            <div className="flex items-center justify-center gap-1 text-[10px] text-slate-400">
              <Zap className="h-3 w-3 text-amber-400" /> 3Φ LOAD
            </div>
            <div
              className={`text-sm font-bold ${
                bom.powerHeadroomKva < 0 ? 'text-red-400' : 'text-amber-300'
              }`}
            >
              {bom.diversifiedLoadKva} kVA
            </div>
            <div className="text-[9px] text-slate-500">{bom.threePhaseAmps400V}A @ 400V</div>
          </div>
          <div>
            <div className="flex items-center justify-center gap-1 text-[10px] text-slate-400">
              <Wind className="h-3 w-3 text-cyan-400" /> EXTRACT
            </div>
            <div className="text-sm font-bold text-cyan-300">
              {(bom.woodDustExtractionCfm + bom.metalAndLaserFumeCfm).toLocaleString()}
            </div>
            <div className="text-[9px] text-slate-500">CFM + {bom.compressedAirCfm} Air</div>
          </div>
          <div>
            <div className="text-[10px] text-slate-400">CAPEX ({bomCurrency})</div>
            <div className="text-sm font-bold text-emerald-400">
              {bomCurrency === 'USD'
                ? `$${Math.round(convertEurToUsd(bom.totalEquipmentCostEur) / 1000)}k`
                : `€${Math.round(bom.totalEquipmentCostEur / 1000)}k`}
            </div>
            <div className="text-[9px] text-slate-500">{bom.floorAreaM2} m² floor</div>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => openBayInXrLab('ZONING_SAFETY')}
            className="flex items-center justify-center gap-1.5 rounded-lg bg-orange-500 px-2.5 py-2 text-xs font-bold text-slate-950 hover:bg-orange-400"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            XR Safety Zoning
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('CUTLIST')}
            className="flex items-center justify-center gap-1.5 rounded-lg border border-amber-500/50 bg-amber-500/15 px-2.5 py-2 text-xs font-bold text-amber-300 hover:bg-amber-500/25"
          >
            Multi-Shop Cut Lists
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Scrollable Configuration & Safety Audit */}
      <div className="flex-1 space-y-4 overflow-y-auto p-4 text-xs">
        {/* Stage 1: Raw Stock Loading Checklist */}
        <div className="rounded-lg border border-cyan-500/40 bg-cyan-950/20 p-3 space-y-2">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-cyan-300">
              <PackageCheck className="h-3.5 w-3.5" />
              Stage 1 · Raw Stock Loading Checklist
            </span>
            <span className="font-mono text-[10px] text-slate-300">
              {[
                stockChecklist.woodSheetsLoaded,
                stockChecklist.metalStockLoaded,
                stockChecklist.robotHardwareStaged,
              ].filter(Boolean).length}
              /3
            </span>
          </div>
          {[
            {
              key: 'woodSheetsLoaded' as const,
              label: `Load ${cutList.bom.totalSheetsToOrder} × 18 mm Wood Sheets (${cutList.bom.spruceSheetsNet} Spruce + ${cutList.bom.osb3SheetsNet} OSB3 + ${cutList.bom.spareSheets} spare)`,
              checked: stockChecklist.woodSheetsLoaded,
            },
            {
              key: 'metalStockLoaded' as const,
              label: `Stage ${fabrication.laser.steelSheetsCount} Steel + ${fabrication.laser.acrylicSheetsCount} Acrylic Sheets, ${fabrication.welding.totalBars6m}×6m & ${fabrication.machining.totalBars3m}×3m Bars`,
              checked: stockChecklist.metalStockLoaded,
            },
            {
              key: 'robotHardwareStaged' as const,
              label: `Stage ${robotBom.quantity}× ${robotBom.unitCode} Electronics & ${powertrainMode === 'H2_HYBRID' ? '1.5 kW H2 PEM + 300-bar Tank' : '48V 25Ah LiFePO4'}`,
              checked: stockChecklist.robotHardwareStaged,
            },
          ].map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => toggleStockCheck(item.key)}
              className={`flex w-full items-center justify-between gap-2 rounded border px-2.5 py-1.5 text-left text-[11px] font-medium transition ${
                item.checked
                  ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-200'
                  : 'border-slate-800 bg-slate-950/80 text-slate-300 hover:border-cyan-500/40'
              }`}
            >
              <span>
                {item.checked ? '✓ ' : '○ '}
                {item.label}
              </span>
              <span className="shrink-0 font-mono text-[10px] font-bold">
                {item.checked ? 'LOADED' : 'STAGE'}
              </span>
            </button>
          ))}
        </div>
        {/* Safety Issues Alert Panel */}
        {bom.safetyIssues.length > 0 ? (
          <div className="space-y-2">
            {bom.safetyIssues.map((issue) => (
              <div
                key={issue.id}
                className={`rounded-lg border p-2.5 text-[11px] ${
                  issue.severity === 'CRITICAL'
                    ? 'border-red-500/60 bg-red-950/60 text-red-100'
                    : 'border-amber-500/40 bg-amber-950/40 text-amber-100'
                }`}
              >
                <div className="mb-1 flex items-center gap-1.5 font-bold">
                  {issue.severity === 'CRITICAL' ? (
                    <AlertOctagon className="h-3.5 w-3.5 shrink-0 text-red-400" />
                  ) : (
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                  )}
                  {issue.title}
                </div>
                <p className="mb-1 opacity-90">{issue.message}</p>
                <p className="font-mono text-[10px] text-cyan-300">Fix: {issue.remediation}</p>
              </div>
            ))}
          </div>
        ) : (
          <div className="flex items-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-950/30 p-2.5 text-[11px] text-emerald-200">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
            All NFPA 51B hot-work, dust-explosion isolation, and 3-phase power checks pass!
          </div>
        )}

        {/* Equipment Tier & Electrical Supply */}
        <div className="grid grid-cols-2 gap-2.5">
          <label className="space-y-1">
            <span className="text-[11px] text-slate-400">Equipment Tier</span>
            <select
              value={facilityConfig.equipmentTier}
              onChange={(e) =>
                updateFacilityConfig({ equipmentTier: e.target.value as EquipmentTier })
              }
              className="w-full rounded-md border border-slate-700 bg-slate-900 px-2 py-1.5 text-slate-100"
            >
              <option value="STARTER">Starter Micro-Shop</option>
              <option value="COMMUNITY_PRO">Community Pro</option>
              <option value="INDUSTRIAL">Industrial Hub</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-[11px] text-slate-400">Main 400V 3Φ Supply</span>
            <select
              value={facilityConfig.mainSupplyKva}
              onChange={(e) =>
                updateFacilityConfig({ mainSupplyKva: Number(e.target.value) })
              }
              className="w-full rounded-md border border-slate-700 bg-slate-900 px-2 py-1.5 font-mono text-slate-100"
            >
              <option value={32}>32 kVA (Undersized)</option>
              <option value={63}>63 kVA (Standard)</option>
              <option value={100}>100 kVA (High Reserve)</option>
              <option value={125}>125 kVA (Industrial)</option>
            </select>
          </label>
        </div>

        {/* Hot-Work & Dust Isolation Engineering Controls */}
        <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-3 space-y-2">
          <div className="flex items-center justify-between font-mono text-[10px] font-semibold uppercase text-slate-400">
            <span className="flex items-center gap-1">
              <Flame className="h-3.5 w-3.5 text-orange-400" />
              Hot-Work &amp; Explosion Controls
            </span>
            <span className={bom.hotWorkCompliant ? 'text-emerald-400' : 'text-red-400'}>
              Wood↔Weld: {bom.woodToWeldSeparationM} m
            </span>
          </div>

          {[
            {
              key: 'fireRatedHotWorkWall' as const,
              label: '2-Hr Fire-Rated Hot-Work Partition Wall (NFPA 51B)',
              active: facilityConfig.fireRatedHotWorkWall,
            },
            {
              key: 'separateDustAndSparkDucts' as const,
              label: 'Isolated Wood Dust & Spark Fume Exhaust Ducts',
              active: facilityConfig.separateDustAndSparkDucts,
            },
            {
              key: 'fireSuppressionSystem' as const,
              label: `Fire Suppression & ${bom.fireExtinguishersRequired} CO₂/ABC Extinguishers`,
              active: facilityConfig.fireSuppressionSystem,
            },
            {
              key: 'eyewashAndFirstAid' as const,
              label: 'ANSI Z358.1 Eyewash & Burn First-Aid Station',
              active: facilityConfig.eyewashAndFirstAid,
            },
            {
              key: 'esdGroundedWorkbench' as const,
              label: 'ANSI/ESD S20.20 Grounded Robot Assembly Bench (1 MΩ)',
              active: facilityConfig.esdGroundedWorkbench !== false,
            },
            {
              key: 'robotTestCellInterlock' as const,
              label: 'ISO 3691-4 Robot Test Cell Light Curtain & Gate Interlock',
              active: facilityConfig.robotTestCellInterlock !== false,
            },
          ].map((ctrl) => (
            <button
              key={ctrl.key}
              type="button"
              onClick={() => updateFacilityConfig({ [ctrl.key]: !ctrl.active })}
              className={`flex w-full items-center justify-between rounded border px-2.5 py-1.5 text-left text-[11px] font-medium transition ${
                ctrl.active
                  ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-200'
                  : 'border-red-500/50 bg-red-950/40 text-red-200'
              }`}
            >
              <span>{ctrl.label}</span>
              <span className="font-mono text-[10px] font-bold">
                {ctrl.active ? 'ON' : 'OFF'}
              </span>
            </button>
          ))}

          {/* Interactive Bay Separation Sliders */}
          {woodBay && weldBay && (
            <div className="pt-2 space-y-1.5 border-t border-slate-800">
              <div className="flex justify-between font-mono text-[10px] text-slate-400">
                <span>Wood CNC X-Pos: {woodBay.xM.toFixed(1)} m</span>
                <span>Welding Bay X-Pos: {weldBay.xM.toFixed(1)} m</span>
              </div>
              <input
                type="range"
                min={2.0}
                max={7.5}
                step={0.4}
                value={weldBay.xM}
                onChange={(e) => updateBayPlacement('WELDING', { xM: Number(e.target.value) })}
                className="w-full accent-orange-500"
              />
            </div>
          )}
        </div>

        {/* In-House Community Fabrication ROI */}
        <div className="rounded-lg border border-emerald-500/30 bg-emerald-950/20 p-3 font-mono text-[11px]">
          <div className="mb-1 font-semibold text-emerald-300">
            In-House Fabrication Value (Active Community)
          </div>
          <div className="flex justify-between text-slate-300">
            <span>Metal + Acrylic Raw Stock:</span>
            <span>{formatFromEur(fabrication.totalMetalAndAcrylicCostEur, bomCurrency)}</span>
          </div>
          <div className="flex justify-between text-slate-300">
            <span>Est. Savings vs Bought Brackets/Skids:</span>
            <span className="font-bold text-emerald-400">
              +{formatFromEur(fabrication.estimatedInHouseHardwareSavingsEur, bomCurrency)}
            </span>
          </div>
          <div className="flex justify-between text-slate-400">
            <span>Total All-Shop Build Time:</span>
            <span>{fabrication.totalAllShopHours} hrs (8-bay microfactory)</span>
          </div>
        </div>

        {/* Equipment Procurement BOM */}
        <div className="rounded-lg border border-slate-800 bg-slate-900/50 p-3">
          <div className="mb-2 font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Makerspace Equipment &amp; Extraction BOM ({bom.equipment.length} systems)
          </div>
          <div className="space-y-1.5">
            {bom.equipment.map((eq) => (
              <div
                key={eq.id}
                className="rounded border border-slate-800/80 bg-slate-950/80 p-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="font-medium text-slate-200">{eq.name}</span>
                  <span className="shrink-0 font-mono font-bold text-amber-300">
                    {formatFromEur(eq.unitCostEur, bomCurrency)}
                  </span>
                </div>
                <div className="mt-0.5 font-mono text-[10px] text-slate-400">
                  {eq.powerKw} kW · {eq.extractionCfm > 0 ? `${eq.extractionCfm} CFM exhaust · ` : ''}
                  {eq.airCfm > 0 ? `${eq.airCfm} CFM air` : 'dedicated utility'}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </aside>
  );
}
