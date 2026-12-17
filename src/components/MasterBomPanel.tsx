import { useMemo, useState } from 'react';
import {
  Clock,
  Crosshair,
  Download,
  Filter,
  Layers,
  Package,
  Sparkles,
} from 'lucide-react';
import {
  buildMasterProjectBom,
  formatFromUsd,
  type MasterBomCategory,
  type MasterBomLineItem,
  type MasterBomScope,
} from '../domain/bom/masterBom';
import { triggerBrowserDownload } from '../domain/exporters/csvJsonExporter';
import { ROBOT_DESIGNS } from '../domain/robotics/robotCatalog';
import { WIKIHOUSE_DESIGNS } from '../domain/skylark/presets';
import { useAppStore } from '../state/useAppStore';

const CATEGORY_LABELS: Record<'ALL' | MasterBomCategory, string> = {
  ALL: 'All Categories',
  RAW_STOCK: 'Raw Stock',
  COTS_ELECTRONICS: 'COTS Electronics',
  FASTENERS_HARDWARE: 'Fasteners & Wire',
  CONSUMABLES: 'Consumables',
  H2_DROPIN: 'H₂ Drop-In',
};

const CATEGORY_BADGE_CLASSES: Record<MasterBomCategory, string> = {
  RAW_STOCK: 'border-amber-500/40 bg-amber-500/15 text-amber-300',
  COTS_ELECTRONICS: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
  FASTENERS_HARDWARE: 'border-cyan-500/40 bg-cyan-500/15 text-cyan-300',
  CONSUMABLES: 'border-purple-500/40 bg-purple-500/15 text-purple-300',
  H2_DROPIN: 'border-orange-500/40 bg-orange-500/15 text-orange-300',
};

export interface MasterBomPanelProps {
  onLocateIn3d?: (partId: string, linkedPartIds: string[]) => void;
}

export function MasterBomPanel({ onLocateIn3d }: MasterBomPanelProps) {
  const activeWikihouseDesignId = useAppStore((s) => s.activeWikihouseDesignId);
  const community = useAppStore((s) => s.community);
  const cutList = useAppStore((s) => s.cutList);
  const activeRobotDesignId = useAppStore((s) => s.activeRobotDesignId);
  const robotFleet = useAppStore((s) => s.robotFleet);
  const robotBom = useAppStore((s) => s.robotBom);
  const fabrication = useAppStore((s) => s.fabrication);
  const facilityConfig = useAppStore((s) => s.facilityConfig);
  const powertrainMode = useAppStore((s) => s.rebarH2ArmCert.powertrainMode);
  const setPowertrainMode = useAppStore((s) => s.setRebarH2PowertrainMode);

  const bomCurrency = useAppStore((s) => s.bomCurrency);
  const setBomCurrency = useAppStore((s) => s.setBomCurrency);
  const bomSourcingTier = useAppStore((s) => s.bomSourcingTier);
  const setBomSourcingTier = useAppStore((s) => s.setBomSourcingTier);
  const selectedBomPartId = useAppStore((s) => s.selectedBomPartId);
  const highlightedPartIds = useAppStore((s) => s.highlightedPartIds);
  const selectBomPart = useAppStore((s) => s.selectBomPart);

  const [scope, setScope] = useState<MasterBomScope>('COMBINED');
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | MasterBomCategory>('ALL');

  const wikihouseDesign = useMemo(
    () => WIKIHOUSE_DESIGNS.find((d) => d.id === activeWikihouseDesignId) ?? WIKIHOUSE_DESIGNS[3],
    [activeWikihouseDesignId]
  );
  const robotDesign = useMemo(
    () => ROBOT_DESIGNS.find((d) => d.id === activeRobotDesignId) ?? ROBOT_DESIGNS[4],
    [activeRobotDesignId]
  );

  const bom = useMemo(
    () =>
      buildMasterProjectBom({
        scope,
        wikihouseDesign,
        community,
        communityCutList: cutList,
        robotDesign,
        robotFleet,
        robotBom,
        fabrication,
        facilityConfig,
        powertrainMode,
        sourcingTier: bomSourcingTier,
        currency: bomCurrency,
      }),
    [
      scope,
      wikihouseDesign,
      community,
      cutList,
      robotDesign,
      robotFleet,
      robotBom,
      fabrication,
      facilityConfig,
      powertrainMode,
      bomSourcingTier,
      bomCurrency,
    ]
  );

  const visibleItems = useMemo(() => {
    if (categoryFilter === 'ALL') return bom.items;
    return bom.items.filter((i) => i.category === categoryFilter);
  }, [bom.items, categoryFilter]);

  const handleRowClick = (row: MasterBomLineItem) => {
    if (selectedBomPartId === row.partId) {
      selectBomPart(null);
    } else {
      selectBomPart(row.partId, row.linkedPartIds);
    }
  };

  const handleExportMasterCsv = () => {
    const header =
      'Part_ID,Category,Item_Name,Qty,Unit,Vendor,SKU,Lead_Time_Days,Unit_Cost_USD,Line_Total_USD,Est_Build_Hours,Sourcing_Tier,Display_Currency';
    const rows = bom.items.map((item) => {
      const alt =
        bomSourcingTier === 'LOCAL_OPENSOURCE' ? item.localOpenSource : item.industrialOem;
      return `${item.partId},${item.category},"${item.name.replace(/"/g, '""')}",${item.qty},"${item.unit}","${alt.vendor}",${alt.sku},${alt.leadTimeDays},${item.activeUnitCostUsd},${item.activeLineTotalUsd},${item.estimatedHours},${bomSourcingTier},${bomCurrency}`;
    });
    triggerBrowserDownload(
      `${community.id}-master-project-bom-${bomSourcingTier.toLowerCase()}.csv`,
      [header, ...rows].join('\n') + '\n',
      'text/csv'
    );
  };

  return (
    <div className="flex flex-1 flex-col overflow-y-auto p-5">
      <div className="mx-auto w-full max-w-7xl space-y-4">
        {/* Top Controls Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/70 p-4">
          <div>
            <div className="flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-wider text-cyan-300">
              <Package className="h-3.5 w-3.5" />
              Unified Master Project BOM · Stock, Electronics, Fasteners, Consumables &amp; Labor
            </div>
            <h3 className="mt-0.5 text-base font-bold text-slate-100">
              {bom.wikihouseLabel} · {bom.robotLabel}
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Scope Toggle */}
            <div className="inline-flex rounded-lg border border-slate-800 bg-slate-950 p-0.5 font-mono text-[10px]">
              {(['COMBINED', 'HOUSE', 'ROBOT'] as MasterBomScope[]).map((sc) => (
                <button
                  key={sc}
                  type="button"
                  onClick={() => setScope(sc)}
                  className={`rounded px-2.5 py-1 font-semibold transition ${
                    scope === sc
                      ? 'bg-cyan-500 text-slate-950'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {sc === 'COMBINED' ? 'Combined' : sc === 'HOUSE' ? 'House Only' : 'Robot Only'}
                </button>
              ))}
            </div>

            {/* Currency Toggle USD / EUR */}
            <div className="inline-flex rounded-lg border border-slate-800 bg-slate-950 p-0.5 font-mono text-[10px]">
              {(['USD', 'EUR'] as const).map((cur) => (
                <button
                  key={cur}
                  type="button"
                  onClick={() => setBomCurrency(cur)}
                  className={`rounded px-2.5 py-1 font-bold transition ${
                    bomCurrency === cur
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {cur === 'USD' ? '$ USD' : '€ EUR'}
                </button>
              ))}
            </div>

            {/* Vendor Alternate Toggle */}
            <div className="inline-flex rounded-lg border border-slate-800 bg-slate-950 p-0.5 font-mono text-[10px]">
              <button
                type="button"
                onClick={() => setBomSourcingTier('LOCAL_OPENSOURCE')}
                className={`rounded px-2.5 py-1 font-semibold transition ${
                  bomSourcingTier === 'LOCAL_OPENSOURCE'
                    ? 'bg-emerald-500 text-slate-950'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Local / Open-Source
              </button>
              <button
                type="button"
                onClick={() => setBomSourcingTier('INDUSTRIAL_OEM')}
                className={`rounded px-2.5 py-1 font-semibold transition ${
                  bomSourcingTier === 'INDUSTRIAL_OEM'
                    ? 'bg-purple-500 text-slate-950'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Industrial OEM
              </button>
            </div>

            {/* Powertrain Quick Toggle */}
            <button
              type="button"
              onClick={() =>
                setPowertrainMode(powertrainMode === 'H2_HYBRID' ? 'BATTERY_ONLY' : 'H2_HYBRID')
              }
              className={`rounded-lg border px-2.5 py-1.5 font-mono text-[10px] font-bold transition ${
                powertrainMode === 'H2_HYBRID'
                  ? 'border-orange-500/50 bg-orange-500/15 text-orange-200'
                  : 'border-slate-700 bg-slate-950 text-slate-300'
              }`}
            >
              {powertrainMode === 'H2_HYBRID' ? 'H₂ Hybrid Drop-In ON' : 'Battery-Only'}
            </button>

            <button
              type="button"
              onClick={handleExportMasterCsv}
              className="flex items-center gap-1.5 rounded-lg border border-emerald-500/50 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25"
            >
              <Download className="h-3.5 w-3.5" />
              Master BOM (.csv)
            </button>
          </div>
        </div>

        {/* KPI Roll-Up Strip */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3.5">
            <div className="font-mono text-[10px] uppercase text-slate-400">
              Active Roll-Up Total ({bomCurrency})
            </div>
            <div className="mt-1 font-mono text-2xl font-bold text-emerald-400">
              {bom.formattedActiveTotal}
            </div>
            <div className="text-[11px] text-slate-400">
              {bomSourcingTier === 'LOCAL_OPENSOURCE'
                ? 'Local Hardware / Open-Source Tier'
                : 'Industrial Certified OEM Tier'}
            </div>
          </div>

          <div className="rounded-xl border border-amber-500/40 bg-amber-950/15 p-3.5">
            <div className="flex items-center gap-1 font-mono text-[10px] uppercase text-amber-300">
              <Sparkles className="h-3 w-3" />
              Local vs Industrial OEM Delta
            </div>
            <div className="mt-1 font-mono text-2xl font-bold text-amber-300">
              {formatFromUsd(bom.savingsVsOemUsd, bomCurrency)}
            </div>
            <div className="text-[11px] text-amber-200/80">
              Local {bom.formattedLocalTotal} vs OEM {bom.formattedIndustrialTotal}
            </div>
          </div>

          <div className="rounded-xl border border-cyan-500/40 bg-cyan-950/15 p-3.5">
            <div className="flex items-center gap-1 font-mono text-[10px] uppercase text-cyan-300">
              <Clock className="h-3 w-3" />
              Estimated Build Hours
            </div>
            <div className="mt-1 font-mono text-2xl font-bold text-cyan-300">
              {bom.estimatedBuildHours} hrs
            </div>
            <div className="mt-0.5 flex flex-wrap gap-1.5 font-mono text-[9px] text-slate-300">
              <span>CNC {bom.hoursByDiscipline.woodCnc}h</span>
              <span>· Weld {bom.hoursByDiscipline.welding}h</span>
              <span>· Asm {bom.hoursByDiscipline.assembly}h</span>
              <span>· Raise {bom.hoursByDiscipline.raising}h</span>
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3.5">
            <div className="flex items-center gap-1 font-mono text-[10px] uppercase text-slate-400">
              <Layers className="h-3 w-3" />
              3D ↔ BOM Link Status
            </div>
            <div className="mt-1 font-mono text-sm font-bold text-slate-100">
              {selectedBomPartId ? (
                <span className="text-cyan-300">{selectedBomPartId}</span>
              ) : (
                <span className="text-slate-400">Click any row to highlight 3D</span>
              )}
            </div>
            <div className="mt-1 text-[11px] text-slate-400">
              {highlightedPartIds.length > 0
                ? `${highlightedPartIds.length} linked 3D component ID(s) highlighted in cyan`
                : 'Bidirectional sync with 3D Sheet & Robot meshes'}
            </div>
          </div>
        </div>

        {/* Category Filter Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 flex items-center gap-1 font-mono text-[10px] uppercase text-slate-400">
              <Filter className="h-3 w-3" /> Category:
            </span>
            {(['ALL', 'RAW_STOCK', 'COTS_ELECTRONICS', 'FASTENERS_HARDWARE', 'CONSUMABLES', 'H2_DROPIN'] as const).map(
              (cat) => {
                const count =
                  cat === 'ALL'
                    ? bom.items.length
                    : bom.items.filter((i) => i.category === cat).length;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoryFilter(cat)}
                    className={`rounded-md border px-2.5 py-1 font-mono text-[11px] font-semibold transition ${
                      categoryFilter === cat
                        ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                        : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {CATEGORY_LABELS[cat]} ({count})
                  </button>
                );
              }
            )}
          </div>
        </div>

        {/* Master BOM Table */}
        <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-900/60">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800 bg-slate-950/80 font-mono text-[10px] uppercase text-slate-400">
                <tr>
                  <th className="px-3.5 py-2.5">Category</th>
                  <th className="px-3.5 py-2.5">Part / Line Item</th>
                  <th className="px-3.5 py-2.5">Active Vendor &amp; SKU</th>
                  <th className="px-3.5 py-2.5 text-right">Qty</th>
                  <th className="px-3.5 py-2.5 text-right">Unit ({bomCurrency})</th>
                  <th className="px-3.5 py-2.5 text-right">Line Total</th>
                  <th className="px-3.5 py-2.5 text-right">3D Sync</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {visibleItems.map((row) => {
                  const isActive =
                    selectedBomPartId === row.partId ||
                    highlightedPartIds.includes(row.partId) ||
                    row.linkedPartIds.some((id) => highlightedPartIds.includes(id));
                  const alt =
                    bomSourcingTier === 'LOCAL_OPENSOURCE'
                      ? row.localOpenSource
                      : row.industrialOem;
                  const otherAlt =
                    bomSourcingTier === 'LOCAL_OPENSOURCE'
                      ? row.industrialOem
                      : row.localOpenSource;

                  return (
                    <tr
                      key={row.id}
                      onClick={() => handleRowClick(row)}
                      className={`cursor-pointer transition ${
                        isActive
                          ? 'bg-cyan-500/15 ring-1 ring-inset ring-cyan-400/70'
                          : 'hover:bg-slate-800/40'
                      }`}
                    >
                      <td className="px-3.5 py-2.5 align-top">
                        <span
                          className={`inline-block rounded border px-1.5 py-0.5 font-mono text-[9px] font-bold ${CATEGORY_BADGE_CLASSES[row.category]}`}
                        >
                          {CATEGORY_LABELS[row.category]}
                        </span>
                        <div className="mt-1 font-mono text-[9px] text-slate-500">
                          {row.partId}
                        </div>
                      </td>
                      <td className="px-3.5 py-2.5 align-top">
                        <div className="font-semibold text-slate-100">{row.name}</div>
                        <div className="text-[11px] text-slate-400">{row.spec}</div>
                      </td>
                      <td className="px-3.5 py-2.5 align-top">
                        <div className="font-medium text-slate-200">{alt.vendor}</div>
                        <div className="font-mono text-[10px] text-cyan-300">
                          {alt.sku} · {alt.leadTimeDays}d lead
                        </div>
                        <div className="text-[10px] text-slate-500">
                          Alt: {otherAlt.vendor} ({formatFromUsd(otherAlt.unitCostUsd, bomCurrency)})
                        </div>
                      </td>
                      <td className="px-3.5 py-2.5 text-right align-top font-mono text-slate-200">
                        <span className="font-bold text-amber-300">{row.qty}</span>{' '}
                        <span className="text-[10px] text-slate-400">{row.unit}</span>
                      </td>
                      <td className="px-3.5 py-2.5 text-right align-top font-mono text-slate-300">
                        {row.formattedUnitCost}
                      </td>
                      <td className="px-3.5 py-2.5 text-right align-top font-mono font-bold text-emerald-300">
                        {row.formattedLineTotal}
                      </td>
                      <td className="px-3.5 py-2.5 text-right align-top">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            selectBomPart(row.partId, row.linkedPartIds);
                            onLocateIn3d?.(row.partId, row.linkedPartIds);
                          }}
                          className={`inline-flex items-center gap-1 rounded border px-2 py-1 font-mono text-[10px] font-semibold transition ${
                            isActive
                              ? 'border-cyan-400 bg-cyan-500 text-slate-950'
                              : 'border-slate-700 bg-slate-950 text-cyan-300 hover:border-cyan-500/60'
                          }`}
                        >
                          <Crosshair className="h-3 w-3" />
                          Locate in 3D
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
