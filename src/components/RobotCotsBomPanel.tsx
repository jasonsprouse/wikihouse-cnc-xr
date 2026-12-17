import { BatteryCharging, Bot, Cpu, Download, Flame, Wrench } from 'lucide-react';
import { formatFromEur, formatFromUsd } from '../domain/bom/masterBom';
import { triggerBrowserDownload } from '../domain/exporters/csvJsonExporter';
import { getRebarH2BomSummary } from '../domain/robotics/rebarH2Engine';
import { useAppStore } from '../state/useAppStore';

export function RobotCotsBomPanel() {
  const robotBom = useAppStore((s) => s.robotBom);
  const activeUnit = useAppStore((s) => s.robotFleet.activeUnit);
  const powertrainMode = useAppStore((s) => s.rebarH2ArmCert.powertrainMode);
  const setPowertrainMode = useAppStore((s) => s.setRebarH2PowertrainMode);
  const openBayInXrLab = useAppStore((s) => s.openBayInXrLab);
  const bomCurrency = useAppStore((s) => s.bomCurrency);
  const setBomCurrency = useAppStore((s) => s.setBomCurrency);
  const selectedBomPartId = useAppStore((s) => s.selectedBomPartId);
  const highlightedPartIds = useAppStore((s) => s.highlightedPartIds);
  const selectBomPart = useAppStore((s) => s.selectBomPart);

  const isRebarH2Active =
    activeUnit.baseId === 'REBAR_H2_QUADRUPED_ARM' ||
    activeUnit.payloadId === 'REBAR_4DOF_ARM' ||
    activeUnit.chassisMaterial === 'ASTM_A706_REBAR_TRUSS';

  const rebarUsdBom = getRebarH2BomSummary(powertrainMode);

  const handleExportBomCsv = () => {
    const rows = [
      'SKU,Category,Component_Name,Spec,Qty_Per_Robot,Batch_Qty,Unit_Cost_EUR,Line_Total_EUR',
      ...robotBom.cotsItems.map(
        (i) =>
          `${i.sku},${i.category},"${i.name}","${i.spec}",${i.qtyPerRobot},${i.totalQty},${i.unitCostEur},${i.lineTotalEur}`
      ),
    ];
    triggerBrowserDownload(
      `${robotBom.unitCode}-robot-cots-bom.csv`,
      rows.join('\n') + '\n',
      'text/csv'
    );
  };

  const handleExportRebarH2UsdCsv = () => {
    const rows = [
      'SKU,Subsystem,Component,Spec,Qty,Unit_USD,Line_Total_USD,Mode',
      ...rebarUsdBom.items.map(
        (i) =>
          `${i.sku},${i.subsystem},"${i.name}","${i.spec}",${i.qty},${i.unitCostUsd},${i.lineTotalUsd},${rebarUsdBom.mode}`
      ),
    ];
    triggerBrowserDownload(
      `rebar-h2-4dof-${rebarUsdBom.mode.toLowerCase()}-bom.csv`,
      rows.join('\n') + '\n',
      'text/csv'
    );
  };

  return (
    <div className="flex-1 overflow-y-auto p-5">
      <div className="mx-auto max-w-6xl space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-emerald-400">
              Modular Robot Mechatronics, 48V Power &amp; Safety Procurement BOM
            </div>
            <h3 className="text-xl font-bold text-slate-100">
              {robotBom.quantity}× {robotBom.robotLabel} ({robotBom.chassisMaterialLabel})
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg border border-slate-800 bg-slate-950 p-0.5 font-mono text-[10px]">
              {(['USD', 'EUR'] as const).map((cur) => (
                <button
                  key={cur}
                  type="button"
                  onClick={() => setBomCurrency(cur)}
                  className={`rounded px-2 py-1 font-bold transition ${
                    bomCurrency === cur
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {cur}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={handleExportBomCsv}
              className="flex items-center gap-1.5 rounded-lg border border-emerald-500/50 bg-emerald-500/15 px-3 py-2 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25"
            >
              <Download className="h-3.5 w-3.5" />
              Export Robot COTS BOM (.csv)
            </button>
            <button
              type="button"
              onClick={() => openBayInXrLab('ROBOT_ASSEMBLY')}
              className="flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400"
            >
              <Wrench className="h-3.5 w-3.5" />
              Open Bay 6 ESD Assembly
            </button>
            <button
              type="button"
              onClick={() => openBayInXrLab('ROBOT_TESTING')}
              className="flex items-center gap-1.5 rounded-lg border border-cyan-500/50 bg-cyan-500/15 px-3 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25"
            >
              <Cpu className="h-3.5 w-3.5" />
              Open Bay 7 Test Cell
            </button>
            <button
              type="button"
              onClick={() => openBayInXrLab('REBAR_H2_ARM')}
              className="flex items-center gap-1.5 rounded-lg border border-orange-500/50 bg-orange-500/15 px-3 py-2 text-xs font-bold text-orange-200 hover:bg-orange-500/25"
            >
              <Flame className="h-3.5 w-3.5" />
              Open Bay 8 Rebar/H2
            </button>
          </div>
        </div>

        {/* Unit Economics & Fabrication Savings Strip */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3.5">
            <div className="font-mono text-[10px] uppercase text-slate-400">In-House Unit Build Cost</div>
            <div className="mt-1 font-mono text-xl font-bold text-emerald-400">
              {formatFromEur(robotBom.inHouseUnitCostEur, bomCurrency)}
            </div>
            <div className="text-[11px] text-slate-400">
              {formatFromEur(robotBom.cotsCostPerRobotEur, bomCurrency)} COTS +{' '}
              {formatFromEur(robotBom.rawFabricationCostPerRobotEur, bomCurrency)} stock
            </div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3.5">
            <div className="font-mono text-[10px] uppercase text-slate-400">Commercial OEM Equivalent</div>
            <div className="mt-1 font-mono text-xl font-bold text-slate-200">
              {formatFromEur(robotBom.oemReferenceUnitCostEur, bomCurrency)}
            </div>
            <div className="text-[11px] text-slate-400">Base + proprietary module pricing</div>
          </div>
          <div className="rounded-xl border border-amber-500/40 bg-amber-950/20 p-3.5">
            <div className="font-mono text-[10px] uppercase text-amber-400">Microfactory Savings / Unit</div>
            <div className="mt-1 font-mono text-xl font-bold text-amber-300">
              {formatFromEur(robotBom.savingsPerRobotEur, bomCurrency)}
            </div>
            <div className="text-[11px] text-amber-200/80">
              {Math.round((robotBom.savingsPerRobotEur / Math.max(1, robotBom.oemReferenceUnitCostEur)) * 100)}% CapEx reduction
            </div>
          </div>
          <div className="rounded-xl border border-cyan-500/40 bg-cyan-950/20 p-3.5">
            <div className="font-mono text-[10px] uppercase text-cyan-400">
              Batch Savings ({robotBom.quantity} Robots)
            </div>
            <div className="mt-1 font-mono text-xl font-bold text-cyan-300">
              {formatFromEur(robotBom.totalBatchSavingsEur, bomCurrency)}
            </div>
            <div className="text-[11px] text-cyan-200/80">
              Total batch build: {formatFromEur(robotBom.totalBatchInHouseCostEur, bomCurrency)}
            </div>
          </div>
        </div>

        {/* Itemized COTS Mechatronics Table */}
        <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-900/60">
          <div className="flex items-center justify-between border-b border-slate-800 px-4 py-2.5">
            <span className="flex items-center gap-2 text-xs font-bold text-slate-200">
              <Bot className="h-4 w-4 text-emerald-400" />
              COTS Electronics, Battery, Actuation &amp; Safety Line Items (Click row to highlight 3D)
            </span>
            <span className="font-mono text-[11px] text-slate-400">
              Fabricated Parts Paired: {robotBom.woodPartsCount} Wood · {robotBom.laserPartsCount} Laser ·{' '}
              {robotBom.weldingPiecesCount} Weld · {robotBom.machinedPartsCount} Machined
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800 bg-slate-950/70 font-mono text-[10px] uppercase text-slate-400">
                <tr>
                  <th className="px-4 py-2.5">SKU</th>
                  <th className="px-4 py-2.5">Component &amp; Spec</th>
                  <th className="px-4 py-2.5 text-right">Per Robot</th>
                  <th className="px-4 py-2.5 text-right">Batch Qty</th>
                  <th className="px-4 py-2.5 text-right">Unit ({bomCurrency})</th>
                  <th className="px-4 py-2.5 text-right">Line Total ({bomCurrency})</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {robotBom.cotsItems.map((item) => {
                  const mappedPartId =
                    item.category === 'POWER_BMS'
                      ? 'RBT_48V_BATTERY'
                      : item.category === 'ACTUATION'
                        ? 'RBT_BLDC_DRIVE'
                        : item.category === 'SAFETY_PLC'
                          ? 'RBT_STM32_SAFETY'
                          : item.category === 'SENSORS' || item.category === 'COMPUTE'
                            ? 'RBT_ROS2_LIDAR'
                            : 'RBT_PAYLOAD_BAY';
                  const active =
                    selectedBomPartId === mappedPartId ||
                    highlightedPartIds.includes(mappedPartId) ||
                    highlightedPartIds.includes(item.sku);
                  return (
                    <tr
                      key={item.sku}
                      onClick={() =>
                        selectBomPart(
                          active ? null : mappedPartId,
                          active ? [] : [item.sku, mappedPartId]
                        )
                      }
                      className={`cursor-pointer transition ${
                        active
                          ? 'bg-cyan-500/15 ring-1 ring-inset ring-cyan-400/70'
                          : 'hover:bg-slate-800/30'
                      }`}
                    >
                      <td className="px-4 py-2.5 font-mono text-[11px] text-cyan-300">{item.sku}</td>
                      <td className="px-4 py-2.5">
                        <div className="font-semibold text-slate-100">{item.name}</div>
                        <div className="text-[11px] text-slate-400">{item.spec}</div>
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono text-slate-300">{item.qtyPerRobot}</td>
                      <td className="px-4 py-2.5 text-right font-mono font-bold text-amber-300">{item.totalQty}</td>
                      <td className="px-4 py-2.5 text-right font-mono text-slate-300">
                        {formatFromEur(item.unitCostEur, bomCurrency)}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono font-bold text-emerald-300">
                        {formatFromEur(item.lineTotalEur, bomCurrency)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Synchronized Rebar Space-Frame + H2-Hybrid + 4-DOF Arm BOM */}
        <div
          className={`overflow-hidden rounded-xl border ${
            isRebarH2Active
              ? 'border-orange-500/60 bg-orange-950/15'
              : 'border-slate-800 bg-slate-900/50'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 px-4 py-3">
            <div>
              <div className="flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-wider text-orange-400">
                <BatteryCharging className="h-3.5 w-3.5" />
                {isRebarH2Active
                  ? 'Active Rebar Space-Frame + 4-DOF Arm + H2 Powertrain BOM'
                  : 'Rebar Space-Frame + 4-DOF Arm + H2 Drop-In Reference BOM'}
              </div>
              <div className="mt-0.5 text-sm font-bold text-slate-100">
                {powertrainMode === 'H2_HYBRID'
                  ? `H2-Electric Hybrid Build — ${formatFromUsd(rebarUsdBom.h2HybridUsd, bomCurrency)}`
                  : `Battery-Only Test Build — ${formatFromUsd(rebarUsdBom.batteryOnlyUsd, bomCurrency)}`}{' '}
                <span className="font-mono text-xs font-normal text-slate-400">
                  (H2 Drop-In Delta: +{formatFromUsd(rebarUsdBom.h2DropInDeltaUsd, bomCurrency)})
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-lg border border-slate-800 bg-slate-950 p-0.5 font-mono text-[11px]">
                <button
                  type="button"
                  onClick={() => setPowertrainMode('BATTERY_ONLY')}
                  className={`rounded-md px-2.5 py-1 font-semibold transition ${
                    powertrainMode === 'BATTERY_ONLY'
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Battery-Only ({formatFromUsd(rebarUsdBom.batteryOnlyUsd, bomCurrency)})
                </button>
                <button
                  type="button"
                  onClick={() => setPowertrainMode('H2_HYBRID')}
                  className={`rounded-md px-2.5 py-1 font-semibold transition ${
                    powertrainMode === 'H2_HYBRID'
                      ? 'bg-emerald-500 text-slate-950'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  H2-Hybrid ({formatFromUsd(rebarUsdBom.h2HybridUsd, bomCurrency)})
                </button>
              </div>
              <button
                type="button"
                onClick={handleExportRebarH2UsdCsv}
                className="flex items-center gap-1.5 rounded-md border border-orange-500/50 bg-orange-500/15 px-3 py-1.5 text-xs font-semibold text-orange-200 hover:bg-orange-500/25"
              >
                <Download className="h-3.5 w-3.5" />
                Export USD BOM (.csv)
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800 bg-slate-950/70 font-mono text-[10px] uppercase text-slate-400">
                <tr>
                  <th className="px-4 py-2">SKU</th>
                  <th className="px-4 py-2">Subsystem</th>
                  <th className="px-4 py-2">Component &amp; Spec</th>
                  <th className="px-4 py-2 text-right">Qty</th>
                  <th className="px-4 py-2 text-right">Line Total ({bomCurrency})</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {rebarUsdBom.items.map((item) => {
                  const mappedPartId =
                    item.subsystem === 'FRAME_REBAR'
                      ? 'REBAR_A706_TRUSS'
                      : item.subsystem === 'MANIPULATOR_4DOF'
                        ? 'RBT_4DOF_ARM'
                        : item.subsystem === 'DRIVETRAIN_VESC'
                          ? 'RBT_BLDC_DRIVE'
                          : item.subsystem === 'COMPUTE_ROS2'
                            ? 'RBT_ROS2_LIDAR'
                            : item.subsystem === 'SAFETY_LOOP'
                              ? 'RBT_STM32_SAFETY'
                              : item.subsystem === 'BATTERY_BUFFER'
                                ? 'RBT_48V_BATTERY'
                                : 'RBT_H2_PEM_BAY';
                  const active =
                    selectedBomPartId === mappedPartId ||
                    highlightedPartIds.includes(mappedPartId) ||
                    highlightedPartIds.includes(item.sku);
                  return (
                    <tr
                      key={item.sku}
                      onClick={() =>
                        selectBomPart(
                          active ? null : mappedPartId,
                          active ? [] : [item.sku, mappedPartId]
                        )
                      }
                      className={`cursor-pointer transition ${
                        active
                          ? 'bg-cyan-500/15 ring-1 ring-inset ring-cyan-400/70'
                          : 'hover:bg-slate-800/30'
                      }`}
                    >
                      <td className="px-4 py-2 font-mono text-[11px] text-orange-300">{item.sku}</td>
                      <td className="px-4 py-2 font-mono text-[10px] text-slate-400">
                        {item.subsystem}
                      </td>
                      <td className="px-4 py-2">
                        <div className="font-semibold text-slate-100">{item.name}</div>
                        <div className="text-[11px] text-slate-400">{item.spec}</div>
                      </td>
                      <td className="px-4 py-2 text-right font-mono text-slate-300">{item.qty}</td>
                      <td className="px-4 py-2 text-right font-mono font-bold text-emerald-300">
                        {formatFromUsd(item.lineTotalUsd, bomCurrency)}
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
