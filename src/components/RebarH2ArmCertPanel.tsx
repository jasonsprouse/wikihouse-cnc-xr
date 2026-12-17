import {
  AlertOctagon,
  BatteryCharging,
  CheckCircle2,
  Cpu,
  Flame,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Wrench,
  Zap,
} from 'lucide-react';
import { formatFromUsd } from '../domain/bom/masterBom';
import {
  evaluateRebarH2SafetyLoop,
  getRebarH2BomSummary,
  scoreRebarH2ArmBay,
} from '../domain/robotics/rebarH2Engine';
import { useAppStore } from '../state/useAppStore';
import { ArmKinematicsPanel } from './ArmKinematicsPanel';
import {
  SignMasterFooterButton,
  TimedEStopDrillBar,
  VirtualInspectionToolBar,
} from './MakerspaceBayCertPanels';

export function RebarH2ArmCertPanel() {
  const r = useAppStore((s) => s.rebarH2ArmCert);
  const auditLog = useAppStore((s) => s.auditLog);
  const bomCurrency = useAppStore((s) => s.bomCurrency);
  const rebarProbe = useAppStore((s) => s.inspectionReadings['REBAR_H2_ARM']);
  const setPowertrain = useAppStore((s) => s.setRebarH2PowertrainMode);
  const selectRebarGrade = useAppStore((s) => s.selectRebarGrade);
  const selectVent = useAppStore((s) => s.selectFuelCellBayVentilation);
  const toggleFlag = useAppStore((s) => s.toggleRebarH2Flag);
  const injectFault = useAppStore((s) => s.injectRebarH2Fault);
  const clearFault = useAppStore((s) => s.clearRebarH2Fault);
  const submitQa = useAppStore((s) => s.submitRebarH2Qa);
  const resetBay = useAppStore((s) => s.resetRebarH2Bay);
  const setActiveTab = useAppStore((s) => s.setActiveTab);

  const bom = getRebarH2BomSummary(r.powertrainMode);
  const telemetry = evaluateRebarH2SafetyLoop(r);
  const badge = scoreRebarH2ArmBay(r, auditLog);

  return (
    <div className="space-y-3 text-xs">
      {/* Header & Reset */}
      <div className="flex items-center justify-between rounded-lg border border-orange-500/40 bg-orange-950/25 px-2.5 py-2">
        <div>
          <div className="font-mono text-[10px] font-bold uppercase text-orange-400">
            Bay 8 · ASTM A706 Rebar, 4-DOF Arm &amp; H2 Hybrid
          </div>
          <div className="text-[11px] font-semibold text-slate-100">
            #4 Rebar Truss · 150 mm Slew · STM32/ESP32 Loop
          </div>
          <div className="font-mono text-[10px] text-slate-400">
            Score: {badge.score}% · Faults: {badge.criticalFaults} ·{' '}
            {r.powertrainMode === 'H2_HYBRID'
              ? `H2 Hybrid (${formatFromUsd(bom.h2HybridUsd, bomCurrency)})`
              : `Battery-Only (${formatFromUsd(bom.batteryOnlyUsd, bomCurrency)})`}
          </div>
        </div>
        <button
          type="button"
          onClick={resetBay}
          title="Reset Bay 8"
          className="rounded border border-slate-700 bg-slate-900 p-1.5 text-slate-300 hover:text-white"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Synced Powertrain Mode Toggle */}
      <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-2.5 space-y-2">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 font-semibold text-slate-200">
            <BatteryCharging className="h-3.5 w-3.5 text-cyan-400" />
            Powertrain Configuration (Synced)
          </span>
          <span className="font-mono text-[10px] text-emerald-300">
            +{formatFromUsd(bom.h2DropInDeltaUsd, bomCurrency)} H2 drop-in
          </span>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => setPowertrain('BATTERY_ONLY')}
            className={`rounded-md border px-2 py-1.5 text-left transition ${
              r.powertrainMode === 'BATTERY_ONLY'
                ? 'border-amber-400 bg-amber-500/20 text-amber-100'
                : 'border-slate-800 bg-slate-950 text-slate-400 hover:text-slate-200'
            }`}
          >
            <div className="text-[11px] font-bold">Battery-Only Test</div>
            <div className="font-mono text-[10px]">
              {formatFromUsd(bom.batteryOnlyUsd, bomCurrency)} {bomCurrency} · 48V 25Ah
            </div>
          </button>
          <button
            type="button"
            onClick={() => setPowertrain('H2_HYBRID')}
            className={`rounded-md border px-2 py-1.5 text-left transition ${
              r.powertrainMode === 'H2_HYBRID'
                ? 'border-emerald-400 bg-emerald-500/20 text-emerald-100'
                : 'border-slate-800 bg-slate-950 text-slate-400 hover:text-slate-200'
            }`}
          >
            <div className="text-[11px] font-bold">H2-Electric Hybrid</div>
            <div className="font-mono text-[10px]">
              {formatFromUsd(bom.h2HybridUsd, bomCurrency)} {bomCurrency} · 1.5 kW PEM
            </div>
          </button>
        </div>
      </div>

      {/* Trap 1: ASTM A615 vs ASTM A706 Rebar Weldability */}
      <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-2.5 space-y-1.5">
        <div className="flex items-center justify-between font-semibold text-slate-200">
          <span className="flex items-center gap-1.5">
            <Flame className="h-3.5 w-3.5 text-orange-400" />
            1. Rebar Metallurgy Gate (15 pts)
          </span>
          <span
            className={`font-mono text-[10px] font-bold ${
              r.rebarGradeSelected === 'ASTM_A706_WELDABLE'
                ? 'text-emerald-400'
                : 'text-red-400'
            }`}
          >
            {r.rebarGradeSelected === 'ASTM_A706_WELDABLE' ? 'A706 OK' : 'A615 TRAP'}
          </span>
        </div>
        {r.rebarGradeSelected === 'ASTM_A615_TRAP' && (
          <div className="rounded border border-red-500/60 bg-red-950/60 p-2 text-[10px] text-red-200">
            <strong>Metallurgical Warning:</strong> Standard ASTM A615 rebar has uncontrolled carbon
            equivalent and cracks brittlely in weld HAZ under 4-DOF arm &amp; leg loads!
          </div>
        )}
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => selectRebarGrade('ASTM_A615_TRAP')}
            className={`rounded border px-2 py-1.5 text-left text-[10px] font-semibold ${
              r.rebarGradeSelected === 'ASTM_A615_TRAP'
                ? 'border-red-500 bg-red-950/70 text-red-200'
                : 'border-slate-800 bg-slate-950 text-slate-400'
            }`}
          >
            ● ASTM A615 (Brittle Trap)
          </button>
          <button
            type="button"
            onClick={() => selectRebarGrade('ASTM_A706_WELDABLE')}
            className={`rounded border px-2 py-1.5 text-left text-[10px] font-semibold ${
              r.rebarGradeSelected === 'ASTM_A706_WELDABLE'
                ? 'border-emerald-500 bg-emerald-500/15 text-emerald-200'
                : 'border-slate-800 bg-slate-950 text-slate-300 hover:border-emerald-500/40'
            }`}
          >
            ✓ #4 ASTM A706 Weldable
          </button>
        </div>
      </div>

      {/* Trap 2: Fuel-Cell Bay Ventilation */}
      <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-2.5 space-y-1.5">
        <div className="flex items-center justify-between font-semibold text-slate-200">
          <span className="flex items-center gap-1.5">
            <ShieldAlert className="h-3.5 w-3.5 text-cyan-400" />
            2. H2 Bay Ventilation Gate (15 pts)
          </span>
          <span
            className={`font-mono text-[10px] font-bold ${
              r.fuelCellBayVentilation === 'OPEN_TOP_VENTILATED'
                ? 'text-emerald-400'
                : 'text-red-400'
            }`}
          >
            {r.fuelCellBayVentilation === 'OPEN_TOP_VENTILATED' ? 'OPEN-TOP OK' : 'ENCLOSED TRAP'}
          </span>
        </div>
        {r.fuelCellBayVentilation === 'SOLID_ROOF_TRAP' && (
          <div className="rounded border border-red-500/60 bg-red-950/60 p-2 text-[10px] text-red-200">
            <strong>H2 Accumulation Warning:</strong> Solid roof traps rising hydrogen gas (1.2 m/s
            buoyancy). Remove solid canopy and enforce open-top dorsal venting!
          </div>
        )}
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => selectVent('SOLID_ROOF_TRAP')}
            className={`rounded border px-2 py-1.5 text-left text-[10px] font-semibold ${
              r.fuelCellBayVentilation === 'SOLID_ROOF_TRAP'
                ? 'border-red-500 bg-red-950/70 text-red-200'
                : 'border-slate-800 bg-slate-950 text-slate-400'
            }`}
          >
            ● Solid Enclosed Roof
          </button>
          <button
            type="button"
            onClick={() => selectVent('OPEN_TOP_VENTILATED')}
            className={`rounded border px-2 py-1.5 text-left text-[10px] font-semibold ${
              r.fuelCellBayVentilation === 'OPEN_TOP_VENTILATED'
                ? 'border-emerald-500 bg-emerald-500/15 text-emerald-200'
                : 'border-slate-800 bg-slate-950 text-slate-300 hover:border-emerald-500/40'
            }`}
          >
            ✓ Open-Top Ventilated Bay
          </button>
        </div>
      </div>

      {/* Step 3 & 4: Frame, 4-DOF Arm, ROS 2 & H2 Fuel Delivery */}
      <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-2.5 space-y-1.5">
        <div className="flex items-center justify-between font-semibold text-slate-200">
          <span className="flex items-center gap-1.5">
            <Wrench className="h-3.5 w-3.5 text-amber-400" />
            3. Space-Frame, 4-DOF Arm &amp; H2 Delivery (40 pts)
          </span>
        </div>
        {(
          [
            ['rebarTrussWelded', 'Weld ~60 ft #4 A706 Truss + 1/4" Steel Gussets'],
            [
              'slewingRingAnd4DofArmMounted',
              'Mount 150 mm Slewing Ring, Worm Slew & 2× Linear Actuators',
            ],
            [
              'iso9409PlateAndDriveVerified',
              'Verify ISO 9409-1 Wrist + 4× 48V 1000W BLDC + VESC',
            ],
            [
              'ros2ComputeAndCanVerified',
              'Verify RPi 5 / Jetson Orin Nano ROS 2 MoveIt 2 & CAN-FD',
            ],
            [
              'h2LeakSensorHighestPointMounted',
              'Mount Highest-Point Catalytic/MEMS H2 Leak Sensor',
            ],
            [
              'h2RegulatorAndNcSolenoidVerified',
              'Verify 300-bar Tank, ~0.5 bar Reg, NC Solenoid & 48V DC-DC',
            ],
          ] as const
        ).map(([field, label]) => (
          <button
            key={field}
            type="button"
            onClick={() => toggleFlag(field)}
            className={`flex w-full items-center justify-between rounded border px-2 py-1.5 text-left text-[10px] transition ${
              r[field]
                ? 'border-emerald-500/50 bg-emerald-950/30 text-emerald-200'
                : 'border-slate-800 bg-slate-950 text-slate-300 hover:border-slate-700'
            }`}
          >
            <span>{label}</span>
            <span className="ml-2 shrink-0 font-mono text-[10px]">
              {r[field] ? '✓ OK' : 'CHECK'}
            </span>
          </button>
        ))}
      </div>

      {/* Interactive 4-DOF Arm Kinematics & Tip-Over Envelope */}
      <ArmKinematicsPanel />

      {/* Step 5: STM32/ESP32 Independent Hardware Safety Loop */}
      <div className="rounded-lg border border-red-500/35 bg-slate-900/70 p-2.5 space-y-2">
        <div className="flex items-center justify-between font-semibold text-slate-100">
          <span className="flex items-center gap-1.5">
            <Cpu className="h-3.5 w-3.5 text-red-400" />
            4. STM32/ESP32 OS-Bypass Safety Loop (20 pts)
          </span>
          <span
            className={`rounded px-1.5 py-0.5 font-mono text-[9px] font-bold ${
              telemetry.safetyLoopLatched
                ? 'bg-red-500/25 text-red-200'
                : 'bg-emerald-500/20 text-emerald-300'
            }`}
          >
            {telemetry.status}
          </span>
        </div>

        {/* Live Hardware Output Status */}
        <div className="grid grid-cols-3 gap-1.5 font-mono text-[10px] text-center">
          <div
            className={`rounded border px-1.5 py-1 ${
              telemetry.ncSolenoidEnergized
                ? 'border-emerald-500/40 bg-emerald-950/30 text-emerald-300'
                : 'border-red-500/50 bg-red-950/50 text-red-200'
            }`}
          >
            NC Solenoid: {telemetry.ncSolenoidEnergized ? 'OPEN' : 'CUT/CLOSED'}
          </div>
          <div
            className={`rounded border px-1.5 py-1 ${
              telemetry.contactor48V100AClosed
                ? 'border-emerald-500/40 bg-emerald-950/30 text-emerald-300'
                : 'border-red-500/50 bg-red-950/50 text-red-200'
            }`}
          >
            48V 100A: {telemetry.contactor48V100AClosed ? 'CLOSED' : 'OPEN/CUT'}
          </div>
          <div
            className={`rounded border px-1.5 py-1 ${
              telemetry.osBypassVerified
                ? 'border-cyan-500/40 bg-cyan-950/30 text-cyan-300'
                : 'border-slate-700 bg-slate-950 text-slate-400'
            }`}
          >
            OS Bypass: {telemetry.osBypassVerified ? 'PROVEN' : 'PENDING'}
          </div>
        </div>

        {/* Fault Injection & Clear Controls */}
        <div className="space-y-1.5">
          {/* H2 Leak Test */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                r.h2LeakFaultInjected ? clearFault('H2_LEAK') : injectFault('H2_LEAK')
              }
              className={`flex-1 rounded border px-2 py-1.5 text-left text-[10px] font-bold transition ${
                r.h2LeakFaultInjected
                  ? 'border-red-400 bg-red-600 text-white animate-pulse'
                  : r.h2LeakCutoffVerified
                    ? 'border-emerald-500/50 bg-emerald-950/30 text-emerald-200'
                    : 'border-slate-700 bg-slate-950 text-slate-200 hover:border-amber-500/50'
              }`}
            >
              {r.h2LeakFaultInjected
                ? 'H2 LEAK ACTIVE — Click to Clear & Verify Cutoff'
                : r.h2LeakCutoffVerified
                  ? '✓ H2 Leak Cutoff Proven (NC Solenoid + 48V 100A)'
                  : 'Test 1: Inject Highest-Point H2 Leak'}
            </button>
          </div>

          {/* Stack Over-Temp Test */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                r.stackOverTempFaultInjected
                  ? clearFault('STACK_OVERTEMP')
                  : injectFault('STACK_OVERTEMP')
              }
              className={`flex-1 rounded border px-2 py-1.5 text-left text-[10px] font-bold transition ${
                r.stackOverTempFaultInjected
                  ? 'border-red-400 bg-red-600 text-white animate-pulse'
                  : r.stackOverTempCutoffVerified
                    ? 'border-emerald-500/50 bg-emerald-950/30 text-emerald-200'
                    : 'border-slate-700 bg-slate-950 text-slate-200 hover:border-amber-500/50'
              }`}
            >
              {r.stackOverTempFaultInjected
                ? 'STACK >72°C ACTIVE — Click to Clear & Verify Cutoff'
                : r.stackOverTempCutoffVerified
                  ? '✓ Stack Over-Temp Cutoff Proven'
                  : 'Test 2: Inject PEM Stack Over-Temp (>72 °C)'}
            </button>
          </div>

          {/* Dual-Channel E-Stop Test */}
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => injectFault('ESTOP')}
              className={`flex items-center justify-center gap-1 rounded border px-2 py-1.5 text-[10px] font-bold transition ${
                r.eStopFaultInjected
                  ? 'border-red-400 bg-red-600 text-white animate-pulse'
                  : 'border-red-500/70 bg-red-950/70 text-red-200 hover:bg-red-600 hover:text-white'
              }`}
            >
              <AlertOctagon className="h-3 w-3" />
              {r.eStopFaultInjected ? 'E-STOP LATCHED' : 'Test 3: Trip E-Stop'}
            </button>
            <button
              type="button"
              disabled={!r.eStopFaultInjected}
              onClick={() => clearFault('ESTOP')}
              className={`flex items-center justify-center gap-1 rounded border px-2 py-1.5 text-[10px] font-bold transition disabled:cursor-not-allowed disabled:opacity-40 ${
                r.dualChannelEStopTested && !r.eStopFaultInjected
                  ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-300'
                  : r.eStopFaultInjected
                    ? 'border-amber-400 bg-amber-500/20 text-amber-100 hover:bg-amber-500/30'
                    : 'border-slate-700 bg-slate-950 text-slate-300'
              }`}
            >
              <Zap className="h-3 w-3" />
              {r.dualChannelEStopTested && !r.eStopFaultInjected
                ? '✓ E-Stop Reset'
                : 'Reset & Verify E-Stop'}
            </button>
          </div>
        </div>

        <TimedEStopDrillBar bayId="REBAR_H2_ARM" faultKind="H2_LEAK" />
      </div>

      {/* Step 6: Final QA Verdict */}
      <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-2.5 space-y-2">
        <div className="flex items-center justify-between font-semibold text-slate-200">
          <span className="flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
            5. Rebar / H2 Arm Final QA Sign-Off (10 pts)
          </span>
          <span className="font-mono text-[10px] text-amber-300">
            {r.qaCorrect ? 'VERIFIED' : r.qaSubmittedVerdict ?? 'PENDING'}
          </span>
        </div>

        <VirtualInspectionToolBar
          bayId="REBAR_H2_ARM"
          allowedTools={['DIGITAL_MULTIMETER', 'TORQUE_WRENCH']}
        />

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            disabled={!rebarProbe}
            onClick={() => submitQa('PASS')}
            className="rounded border border-emerald-500/50 bg-emerald-500/10 py-1.5 font-bold text-emerald-300 disabled:opacity-40"
          >
            PASS &amp; CERTIFY
          </button>
          <button
            type="button"
            disabled={!rebarProbe}
            onClick={() => submitQa('FAIL')}
            className="rounded border border-amber-500/50 bg-amber-500/10 py-1.5 font-bold text-amber-300 disabled:opacity-40"
          >
            FAIL (Incomplete/Trap)
          </button>
        </div>

        <button
          type="button"
          onClick={() => setActiveTab('CERTIFICATE')}
          className="flex w-full items-center justify-center gap-1.5 rounded-md border border-cyan-500/40 bg-cyan-500/10 py-1.5 text-[11px] font-semibold text-cyan-200 hover:bg-cyan-500/20"
        >
          <CheckCircle2 className="h-3.5 w-3.5" />
          View Credentials &amp; Build Passport →
        </button>
      </div>

      <SignMasterFooterButton />
    </div>
  );
}
