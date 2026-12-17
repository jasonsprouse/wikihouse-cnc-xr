import {
  AlertTriangle,
  ArrowRight,
  Bot,
  Building2,
  Eye,
  Layers,
  Network,
  Plus,
  Trash2,
} from 'lucide-react';
import { formatFromEur } from '../domain/bom/masterBom';
import { getCommunityInstructorGuidance } from '../domain/instructor/npcGuide';
import {
  SKYLARK_SERIES_SPECS,
  SPAN_CLEAR_MM,
  WIKIHOUSE_GRID_MM,
} from '../domain/skylark/catalog';
import { COMMUNITY_PRESETS, WIKIHOUSE_DESIGNS, type WikiHouseDesignId } from '../domain/skylark/presets';
import type { RoofType, SheetMaterial, SkylarkSeries, SpanCode } from '../domain/skylark/types';
import { useAppStore } from '../state/useAppStore';
import { InstructorGuidanceBanner } from './InstructorGuidanceBanner';

export function CommunitySidebar() {
  const community = useAppStore((s) => s.community);
  const activeWikihouseDesignId = useAppStore((s) => s.activeWikihouseDesignId);
  const selectWikihouseDesign = useAppStore((s) => s.selectWikihouseDesign);
  const cutList = useAppStore((s) => s.cutList);
  const selectedBuildingId = useAppStore((s) => s.selectedBuildingId);
  const xrayStructuralMode = useAppStore((s) => s.xrayStructuralMode);
  const bomCurrency = useAppStore((s) => s.bomCurrency);
  const showInstructorNpc = useAppStore((s) => s.showInstructorNpc);
  const toggleInstructorNpc = useAppStore((s) => s.toggleInstructorNpc);

  const selectPreset = useAppStore((s) => s.selectPreset);
  const selectBuilding = useAppStore((s) => s.selectBuilding);
  const toggleXrayMode = useAppStore((s) => s.toggleXrayMode);
  const addBuilding = useAppStore((s) => s.addBuilding);
  const updateBuilding = useAppStore((s) => s.updateBuilding);
  const removeBuilding = useAppStore((s) => s.removeBuilding);
  const setActiveTab = useAppStore((s) => s.setActiveTab);

  const exactSelectedBuilding = community.buildings.find(
    (b) => b.id === selectedBuildingId
  );
  const selectedBuilding = exactSelectedBuilding ?? community.buildings[0];
  const selectedSchedule = cutList.schedules.find(
    (sc) => sc.buildingId === selectedBuilding?.id
  );

  const errorCount = cutList.allValidationIssues.filter((i) => i.severity === 'ERROR').length;
  const guidance = getCommunityInstructorGuidance({
    community,
    selectedBuilding: exactSelectedBuilding,
    cutList,
    xrayStructuralMode,
  });

  return (
    <aside className="flex h-full w-[380px] shrink-0 flex-col border-r border-slate-800 bg-slate-950/95">
      <div className="border-b border-slate-800 p-3">
        <InstructorGuidanceBanner
          guidance={guidance}
          compact
          npcVisible={showInstructorNpc}
          onToggle3dNpc={toggleInstructorNpc}
        />
      </div>

      {/* Community Preset & Summary Header */}
      <div className="border-b border-slate-800 p-4">
        <div className="mb-2 flex items-center justify-between">
          <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-amber-400">
            1. Community Site Plan
          </span>
          <button
            type="button"
            onClick={toggleXrayMode}
            className={`flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs font-medium transition ${
              xrayStructuralMode
                ? 'border-sky-500/60 bg-sky-500/15 text-sky-300'
                : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-600'
            }`}
          >
            <Eye className="h-3.5 w-3.5" />
            {xrayStructuralMode ? 'X-Ray Chassis ON' : 'X-Ray Chassis'}
          </button>
        </div>

        <div className="mb-2">
          <div className="mb-1 flex items-center justify-between font-mono text-[10px] text-cyan-300">
            <span>5 WIKIHOUSE DESIGNS &amp; SIZES</span>
            <span>{activeWikihouseDesignId}</span>
          </div>
          <div className="grid grid-cols-5 gap-1">
            {WIKIHOUSE_DESIGNS.map((d) => {
              const active =
                activeWikihouseDesignId === d.id &&
                community.id === `wh-design-${d.id.toLowerCase()}`;
              return (
                <button
                  key={d.id}
                  type="button"
                  title={`${d.name} (${d.sizeLabel})`}
                  onClick={() => selectWikihouseDesign(d.id as WikiHouseDesignId)}
                  className={`rounded border px-1 py-1.5 text-center font-mono text-[10px] font-bold transition ${
                    active
                      ? 'border-cyan-400 bg-cyan-500/20 text-cyan-100'
                      : 'border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-700'
                  }`}
                >
                  <div>{d.building.spanCode}</div>
                  <div className="text-[8px] font-normal text-slate-400">
                    {d.building.series === 'SKYLARK_250' ? 'S250' : 'S200'}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <select
          aria-label="Community Preset"
          value={community.id}
          onChange={(e) => selectPreset(e.target.value)}
          className="mb-2 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm font-medium text-slate-100 outline-none focus:border-amber-500"
        >
          {!COMMUNITY_PRESETS.some((p) => p.id === community.id) && (
            <option value={community.id}>{community.name}</option>
          )}
          {COMMUNITY_PRESETS.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>

        <p className="mb-3 text-xs leading-relaxed text-slate-400">{community.description}</p>

        {/* Live Community Derivation KPI Strip */}
        <div className="grid grid-cols-4 gap-1.5 rounded-lg border border-slate-800 bg-slate-900/70 p-2 text-center font-mono">
          <div>
            <div className="text-[9px] text-slate-400">BLOCKS</div>
            <div className="text-sm font-bold text-slate-100">{cutList.totalBlockCount}</div>
          </div>
          <div>
            <div className="text-[9px] text-slate-400">SHEETS</div>
            <div className="text-sm font-bold text-amber-400">{cutList.totalSheets}</div>
          </div>
          <div>
            <div className="text-[9px] text-slate-400">CNC HRS</div>
            <div className="text-sm font-bold text-cyan-400">{cutList.bom.totalCncHours}h</div>
          </div>
          <div>
            <div className="text-[9px] text-slate-400">SHEETS EST</div>
            <div className="text-xs font-bold text-emerald-400">
              {formatFromEur(cutList.bom.estimatedSheetCostEur, bomCurrency)}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setActiveTab('CUTLIST')}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg bg-amber-500 px-3 py-2 text-xs font-bold text-slate-950 transition hover:bg-amber-400"
        >
          <Layers className="h-4 w-4" />
          Derive Material Cut List ({cutList.totalPartCount} Parts)
          <ArrowRight className="h-3.5 w-3.5" />
        </button>

        <div className="mt-2 grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => setActiveTab('DIAGRAMS')}
            className="flex items-center justify-center gap-1 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-2 py-1.5 text-[11px] font-semibold text-cyan-200 hover:bg-cyan-500/20"
          >
            <Network className="h-3.5 w-3.5" />
            View WikiHouse Diagram
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('ROBOT_DESIGN')}
            className="flex items-center justify-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2 py-1.5 text-[11px] font-semibold text-emerald-200 hover:bg-emerald-500/20"
          >
            <Bot className="h-3.5 w-3.5" />
            Next: Modular Robots →
          </button>
        </div>
      </div>

      {/* Building Plot Selector Strip */}
      <div className="border-b border-slate-800 px-4 py-3">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-300">
            Community Plots ({community.buildings.length})
          </span>
          <button
            type="button"
            onClick={addBuilding}
            className="flex items-center gap-1 rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs font-medium text-emerald-400 hover:border-emerald-500/50"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Plot
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {community.buildings.map((b) => {
            const active = b.id === selectedBuilding?.id;
            const bErr = cutList.allValidationIssues.some(
              (i) => i.buildingId === b.id && i.severity === 'ERROR'
            );
            return (
              <button
                key={b.id}
                type="button"
                onClick={() => selectBuilding(b.id)}
                className={`flex items-center gap-1.5 rounded-md border px-2.5 py-1 font-mono text-xs transition ${
                  bErr
                    ? 'border-red-500 bg-red-950/60 text-red-200'
                    : active
                      ? 'border-amber-400 bg-amber-500/15 text-amber-200'
                      : 'border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-700'
                }`}
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: b.accentColor }}
                />
                {b.code}
                <span className="text-[10px] opacity-70">
                  {b.series === 'SKYLARK_250' ? '250' : '200'}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Scrollable Selected Building Parametric Editor */}
      {selectedBuilding && (
        <div className="flex-1 space-y-4 overflow-y-auto p-4 text-xs">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Building2 className="h-4 w-4 text-amber-400" />
              <input
                type="text"
                aria-label="Building Name"
                value={selectedBuilding.name}
                onChange={(e) => updateBuilding(selectedBuilding.id, { name: e.target.value })}
                className="w-48 rounded border border-slate-800 bg-slate-900 px-2 py-1 text-sm font-semibold text-slate-100 focus:border-amber-500 focus:outline-none"
              />
            </div>
            {community.buildings.length > 1 && (
              <button
                type="button"
                onClick={() => removeBuilding(selectedBuilding.id)}
                className="rounded p-1.5 text-slate-400 hover:bg-red-950/60 hover:text-red-400"
                title="Remove building plot"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Validation Alerts */}
          {selectedSchedule && selectedSchedule.validationIssues.length > 0 && (
            <div className="space-y-1.5">
              {selectedSchedule.validationIssues.map((issue, idx) => (
                <div
                  key={idx}
                  className={`flex items-start gap-2 rounded-lg border p-2.5 text-[11px] ${
                    issue.severity === 'ERROR'
                      ? 'border-red-500/50 bg-red-950/50 text-red-200'
                      : 'border-amber-500/40 bg-amber-950/40 text-amber-200'
                  }`}
                >
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>{issue.message}</span>
                </div>
              ))}
            </div>
          )}

          {/* Skylark Series & Storeys */}
          <div className="grid grid-cols-2 gap-2.5">
            <label className="space-y-1">
              <span className="text-[11px] font-medium text-slate-400">Skylark Series</span>
              <select
                value={selectedBuilding.series}
                onChange={(e) => {
                  const series = e.target.value as SkylarkSeries;
                  const spec = SKYLARK_SERIES_SPECS[series];
                  updateBuilding(selectedBuilding.id, {
                    series,
                    storeys: Math.min(selectedBuilding.storeys, spec.maxStoreys) as 1 | 2,
                    spanCode: spec.allowedSpans.includes(selectedBuilding.spanCode)
                      ? selectedBuilding.spanCode
                      : spec.allowedSpans[0],
                  });
                }}
                className="w-full rounded-md border border-slate-700 bg-slate-900 px-2 py-1.5 text-slate-100"
              >
                <option value="SKYLARK_250">Skylark 250 (250 mm)</option>
                <option value="SKYLARK_200">Skylark 200 (200 mm)</option>
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-[11px] font-medium text-slate-400">Storeys</span>
              <select
                value={selectedBuilding.storeys}
                onChange={(e) =>
                  updateBuilding(selectedBuilding.id, {
                    storeys: Number(e.target.value) as 1 | 2,
                  })
                }
                className="w-full rounded-md border border-slate-700 bg-slate-900 px-2 py-1.5 text-slate-100"
              >
                <option value={1}>1 Storey</option>
                <option value={2}>2 Storeys (S250)</option>
              </select>
            </label>
          </div>

          {/* Span & Wall Height */}
          <div className="grid grid-cols-2 gap-2.5">
            <label className="space-y-1">
              <span className="text-[11px] font-medium text-slate-400">Clear Span</span>
              <select
                value={selectedBuilding.spanCode}
                onChange={(e) =>
                  updateBuilding(selectedBuilding.id, {
                    spanCode: e.target.value as SpanCode,
                  })
                }
                className="w-full rounded-md border border-slate-700 bg-slate-900 px-2 py-1.5 text-slate-100"
              >
                {(['XXXS', 'XS', 'S', 'M', 'L'] as SpanCode[]).map((code) => (
                  <option key={code} value={code}>
                    {code} — {(SPAN_CLEAR_MM[code] / 1000).toFixed(1)} m
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-[11px] font-medium text-slate-400">Wall Height</span>
              <select
                value={selectedBuilding.wallHeightMm}
                onChange={(e) =>
                  updateBuilding(selectedBuilding.id, {
                    wallHeightMm: Number(e.target.value) as 2100 | 2400 | 2700 | 3000,
                  })
                }
                className="w-full rounded-md border border-slate-700 bg-slate-900 px-2 py-1.5 text-slate-100"
              >
                <option value={2100}>2100 mm</option>
                <option value={2400}>2400 mm (Std)</option>
                <option value={2700}>2700 mm</option>
                <option value={3000}>3000 mm</option>
              </select>
            </label>
          </div>

          {/* Modular 600 mm Length Bays Slider */}
          <div className="space-y-1">
            <div className="flex justify-between">
              <span className="text-[11px] font-medium text-slate-400">
                Length Bays (600 mm grid)
              </span>
              <span className="font-mono font-semibold text-amber-300">
                {selectedBuilding.lengthBays} bays (
                {((selectedBuilding.lengthBays * WIKIHOUSE_GRID_MM) / 1000).toFixed(1)} m)
              </span>
            </div>
            <input
              type="range"
              min={6}
              max={16}
              step={1}
              value={selectedBuilding.lengthBays}
              onChange={(e) =>
                updateBuilding(selectedBuilding.id, { lengthBays: Number(e.target.value) })
              }
              className="w-full accent-amber-500"
            />
          </div>

          {/* Roof Type & Sheet Material */}
          <div className="grid grid-cols-2 gap-2.5">
            <label className="space-y-1">
              <span className="text-[11px] font-medium text-slate-400">Roof Geometry</span>
              <select
                value={selectedBuilding.roofType}
                onChange={(e) =>
                  updateBuilding(selectedBuilding.id, {
                    roofType: e.target.value as RoofType,
                  })
                }
                className="w-full rounded-md border border-slate-700 bg-slate-900 px-2 py-1.5 text-slate-100"
              >
                <option value="FLAT_1_80">Flat 1:80 Fall</option>
                <option value="PITCHED_10">Pitched 10° Mono</option>
                <option value="GABLE_42">Gable 42° Apex</option>
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-[11px] font-medium text-slate-400">18 mm Sheet Spec</span>
              <select
                value={selectedBuilding.sheetMaterial}
                onChange={(e) =>
                  updateBuilding(selectedBuilding.id, {
                    sheetMaterial: e.target.value as SheetMaterial,
                  })
                }
                className="w-full rounded-md border border-slate-700 bg-slate-900 px-2 py-1.5 text-slate-100"
              >
                <option value="SPRUCE_PLY_18">Spruce Plywood 18 mm</option>
                <option value="OSB3_18">Structural OSB3 18 mm</option>
              </select>
            </label>
          </div>

          {/* Modular Openings */}
          <div className="rounded-lg border border-slate-800 bg-slate-900/50 p-3">
            <div className="mb-2 font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Modular Openings (600 / 1200 mm Cassettes)
            </div>
            <div className="grid grid-cols-3 gap-2">
              <label className="space-y-1">
                <span className="text-[10px] text-slate-400">Win 600</span>
                <input
                  type="number"
                  min={0}
                  max={10}
                  value={selectedBuilding.windows600}
                  onChange={(e) =>
                    updateBuilding(selectedBuilding.id, {
                      windows600: Math.max(0, Number(e.target.value)),
                    })
                  }
                  className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-slate-100"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[10px] text-slate-400">Win 1200</span>
                <input
                  type="number"
                  min={0}
                  max={10}
                  value={selectedBuilding.windows1200}
                  onChange={(e) =>
                    updateBuilding(selectedBuilding.id, {
                      windows1200: Math.max(0, Number(e.target.value)),
                    })
                  }
                  className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-slate-100"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[10px] text-slate-400">Door 1200</span>
                <input
                  type="number"
                  min={0}
                  max={6}
                  value={selectedBuilding.doors1200}
                  onChange={(e) =>
                    updateBuilding(selectedBuilding.id, {
                      doors1200: Math.max(0, Number(e.target.value)),
                    })
                  }
                  className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-slate-100"
                />
              </label>
            </div>
          </div>

          {/* Site Coordinates & Rotation */}
          <div className="rounded-lg border border-slate-800 bg-slate-900/50 p-3">
            <div className="mb-2 font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Plot Placement on Site
            </div>
            <div className="grid grid-cols-3 gap-2">
              <label className="space-y-1">
                <span className="text-[10px] text-slate-400">X (m)</span>
                <input
                  type="number"
                  step={0.6}
                  value={selectedBuilding.plotPositionM[0]}
                  onChange={(e) =>
                    updateBuilding(selectedBuilding.id, {
                      plotPositionM: [Number(e.target.value), selectedBuilding.plotPositionM[1]],
                    })
                  }
                  className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-slate-100"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[10px] text-slate-400">Z (m)</span>
                <input
                  type="number"
                  step={0.6}
                  value={selectedBuilding.plotPositionM[1]}
                  onChange={(e) =>
                    updateBuilding(selectedBuilding.id, {
                      plotPositionM: [selectedBuilding.plotPositionM[0], Number(e.target.value)],
                    })
                  }
                  className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-slate-100"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[10px] text-slate-400">Rot (°)</span>
                <select
                  value={selectedBuilding.rotationDeg}
                  onChange={(e) =>
                    updateBuilding(selectedBuilding.id, {
                      rotationDeg: Number(e.target.value) as 0 | 90 | 180 | 270,
                    })
                  }
                  className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-slate-100"
                >
                  <option value={0}>0°</option>
                  <option value={90}>90°</option>
                  <option value={180}>180°</option>
                  <option value={270}>270°</option>
                </select>
              </label>
            </div>
          </div>

          {/* Derived Structural Summary for Selected Plot */}
          {selectedSchedule && (
            <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-3 font-mono text-[11px]">
              <div className="mb-1.5 flex justify-between text-slate-400">
                <span>External Footprint:</span>
                <span className="text-slate-200">
                  {(selectedSchedule.externalWidthMm / 1000).toFixed(2)} ×{' '}
                  {(selectedSchedule.externalLengthMm / 1000).toFixed(2)} m
                </span>
              </div>
              <div className="mb-1.5 flex justify-between text-slate-400">
                <span>Internal Floor Area:</span>
                <span className="text-emerald-400">{selectedSchedule.internalFloorAreaM2} m²</span>
              </div>
              <div className="mb-1.5 flex justify-between text-slate-400">
                <span>Structural Blocks:</span>
                <span className="text-amber-300">{selectedSchedule.totalBlocks} cassettes</span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Thermal U-Value:</span>
                <span className="text-cyan-300">
                  {SKYLARK_SERIES_SPECS[selectedBuilding.series].uValueWm2K} W/m²K
                </span>
              </div>
            </div>
          )}

          {errorCount > 0 && (
            <div className="rounded-lg border border-red-500/40 bg-red-950/30 p-2.5 text-[11px] text-red-300">
              {errorCount} structural error(s) detected across the community. Resolve before issuing final CNC sheets.
            </div>
          )}
        </div>
      )}
    </aside>
  );
}
