import {
  AlertOctagon,
  BatteryCharging,
  CheckCircle2,
  Cpu,
  Gauge,
  Play,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Wrench,
  Zap,
} from 'lucide-react';
import {
  evaluateAssemblyElectricalSafety,
  evaluateRobotTestTelemetry,
} from '../domain/robotics/robotCertification';
import { useAppStore } from '../state/useAppStore';
import {
  SignMasterFooterButton,
  TimedEStopDrillBar,
  VirtualInspectionToolBar,
} from './MakerspaceBayCertPanels';

export function RobotAssemblyCertPanel() {
  const a = useAppStore((s) => s.robotAssemblyCert);
  const robotBom = useAppStore((s) => s.robotBom);
  const asmProbe = useAppStore((s) => s.inspectionReadings['ROBOT_ASSEMBLY']);
  const toggleFlag = useAppStore((s) => s.toggleRobotAsmFlag);
  const runTorque = useAppStore((s) => s.runHubTorqueAudit);
  const installCan = useAppStore((s) => s.installCanBusTerminator);
  const runSmoke = useAppStore((s) => s.runRobotSmokeTest);
  const submitQa = useAppStore((s) => s.submitRobotAsmQa);
  const resetAsm = useAppStore((s) => s.resetRobotAssembly);
  const setActiveCertBay = useAppStore((s) => s.setActiveCertBay);

  const elec = evaluateAssemblyElectricalSafety(a);

  return (
    <div className="space-y-3 text-xs">
      <div className="flex items-center justify-between rounded-lg border border-emerald-500/30 bg-emerald-950/20 px-2.5 py-2">
        <div>
          <div className="font-mono text-[10px] font-bold uppercase text-emerald-400">
            Bay 6 · ESD Modular Robot Assembly
          </div>
          <div className="text-[11px] font-semibold text-slate-200">{robotBom.robotLabel}</div>
          <div className="font-mono text-[10px] text-slate-400">
            Build Material: {robotBom.chassisMaterialLabel}
          </div>
        </div>
        <button
          type="button"
          onClick={resetAsm}
          title="Reset Bay 6"
          className="rounded border border-slate-700 bg-slate-900 p-1.5 text-slate-400 hover:text-white"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Step 1: ESD & 48V Arc-Flash Trap */}
      <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-2.5 space-y-1.5">
        <div className="font-semibold text-slate-200">1. ANSI/ESD S20.20 &amp; 48V Arc-Flash Safety</div>
        <div className="grid grid-cols-2 gap-1.5">
          {(
            [
              ['ppeSafetyGlasses', 'Safety Glasses'],
              ['ppeEsdWristStrap', 'ESD Wrist Strap (1 MΩ)'],
              ['esdMatGrounded', 'Grounded ESD Mat'],
            ] as const
          ).map(([field, lbl]) => (
            <button
              key={field}
              type="button"
              onClick={() => toggleFlag(field)}
              className={`rounded border px-2 py-1.5 text-left text-[11px] transition ${
                a[field]
                  ? 'border-emerald-500/50 bg-emerald-950/30 text-emerald-200'
                  : 'border-slate-800 bg-slate-950 text-slate-400 hover:text-slate-200'
              }`}
            >
              {a[field] ? '✓ ' : '○ '}
              {lbl}
            </button>
          ))}
          <button
            type="button"
            onClick={() => toggleFlag('metalJewelryTrapActive')}
            className={`rounded border px-2 py-1.5 text-left text-[11px] font-semibold transition ${
              a.metalJewelryTrapActive
                ? 'border-red-500 bg-red-950/60 text-red-200 animate-pulse'
                : 'border-emerald-500/50 bg-emerald-950/30 text-emerald-200'
            }`}
          >
            {a.metalJewelryTrapActive ? '⚠ Remove Watch/Metal!' : '✓ Metal Jewelry Removed'}
          </button>
        </div>
      </div>

      {/* Step 2: Progressive Mechanical Build + Torque Trap */}
      <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-2.5 space-y-1.5">
        <div className="flex items-center justify-between font-semibold text-slate-200">
          <span className="flex items-center gap-1">
            <Wrench className="h-3.5 w-3.5 text-amber-400" />
            2. Multi-Shop Mechanical Build
          </span>
          <span className="font-mono text-[10px] text-amber-300">Hub: {a.hubTorqueNm} N·m</span>
        </div>

        {(
          [
            ['frameSeatedOnJig', 'Seat Chassis Frame on CNC Jig (Weld / Wood DIY)'],
            ['cncDeckMounted', 'Bolt 18 mm Birch CNC Structural Battery Deck'],
            ['machinedHubsInstalled', 'Fit Machined 4140 Drive Axles & H7 Wheel Hubs'],
            ['laserBracketsAndPlateMounted', 'Mount Laser Gussets, ISO Plate & LiDAR Dome'],
            ['payloadModuleLocked', 'Lock Hot-Swap Mission Payload onto ISO Plate'],
          ] as const
        ).map(([field, lbl]) => (
          <button
            key={field}
            type="button"
            onClick={() => toggleFlag(field)}
            className={`flex w-full items-center justify-between rounded border px-2 py-1.5 text-left text-[11px] transition ${
              a[field]
                ? 'border-emerald-500/50 bg-emerald-950/30 text-emerald-200'
                : 'border-slate-800 bg-slate-950 text-slate-300 hover:border-slate-700'
            }`}
          >
            <span>{lbl}</span>
            <span className="font-mono text-[10px]">{a[field] ? 'SEATED' : 'MOUNT'}</span>
          </button>
        ))}

        <button
          type="button"
          onClick={runTorque}
          className={`flex w-full items-center justify-between rounded border px-2.5 py-1.5 text-[11px] font-bold transition ${
            a.torqueAuditPassed
              ? 'border-emerald-500/50 bg-emerald-950/40 text-emerald-300'
              : 'border-amber-500/60 bg-amber-950/40 text-amber-200 hover:bg-amber-900/50'
          }`}
        >
          <span>Digital Torque Wrench Audit (Spec 28 ±2 N·m)</span>
          <span className="font-mono">
            {a.torqueAuditPassed ? '28 N·m OK' : `${a.hubTorqueNm} N·m — TORQUE!`}
          </span>
        </button>
      </div>

      {/* Step 3: 48V Pre-Charge, Polarity, CAN-FD 60 Ohm, Hardwired E-Stop & Smoke Test */}
      <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-2.5 space-y-1.5">
        <div className="flex items-center justify-between font-semibold text-slate-200">
          <span className="flex items-center gap-1">
            <BatteryCharging className="h-3.5 w-3.5 text-cyan-400" />
            3. 48V Power Bus, CAN-FD &amp; E-Stop
          </span>
          <span className="font-mono text-[10px] text-cyan-300">{elec.canResistanceOhms.toFixed(0)} Ω</span>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => toggleFlag('polarityVerified')}
            className={`rounded border px-2 py-1.5 text-left text-[11px] ${
              a.polarityVerified
                ? 'border-emerald-500/50 bg-emerald-950/30 text-emerald-200'
                : 'border-slate-800 bg-slate-950 text-slate-300'
            }`}
          >
            {a.polarityVerified ? '✓ ' : '○ '}48V Polarity (+48.6V)
          </button>
          <button
            type="button"
            onClick={() => toggleFlag('preChargeResistorVerified')}
            className={`rounded border px-2 py-1.5 text-left text-[11px] ${
              a.preChargeResistorVerified
                ? 'border-emerald-500/50 bg-emerald-950/30 text-emerald-200'
                : 'border-amber-500/50 bg-amber-950/25 text-amber-200'
            }`}
          >
            {a.preChargeResistorVerified ? '✓ ' : '⚡ '}50 Ω Pre-Charge
          </button>
          <button
            type="button"
            onClick={installCan}
            className={`rounded border px-2 py-1.5 text-left text-[11px] ${
              a.canBusVerified
                ? 'border-emerald-500/50 bg-emerald-950/30 text-emerald-200'
                : 'border-amber-500/50 bg-amber-950/25 text-amber-200'
            }`}
          >
            {a.canBusVerified ? '✓ CAN-FD 60.0 Ω' : `⚠ CAN ${a.canTerminationOhms} Ω → Fix`}
          </button>
          <button
            type="button"
            onClick={() => toggleFlag('hardwiredEStopContinuityVerified')}
            className={`rounded border px-2 py-1.5 text-left text-[11px] ${
              a.hardwiredEStopContinuityVerified
                ? 'border-emerald-500/50 bg-emerald-950/30 text-emerald-200'
                : 'border-slate-800 bg-slate-950 text-slate-300'
            }`}
          >
            {a.hardwiredEStopContinuityVerified ? '✓ ' : '○ '}Hardwired E-Stop
          </button>
        </div>

        <button
          type="button"
          onClick={runSmoke}
          className={`flex w-full items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-bold transition ${
            a.smokeTestPassed
              ? 'border border-emerald-500/50 bg-emerald-950/50 text-emerald-300'
              : 'bg-cyan-500 text-slate-950 hover:bg-cyan-400'
          }`}
        >
          <Zap className="h-3.5 w-3.5" />
          {a.smokeTestPassed ? '5A Bench Smoke Test PASSED (48.6V / 0.85A)' : 'Run 5A Current-Limited Smoke Test'}
        </button>
      </div>

      {/* Step 4: Megohmmeter Insulation QA */}
      <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-2.5 space-y-2">
        <div className="flex justify-between font-semibold text-slate-200">
          <span>4. Megohmmeter Insulation QA</span>
          <span className="font-mono text-[10px] text-emerald-300">Spec: ≥ 10.0 MΩ</span>
        </div>
        <VirtualInspectionToolBar
          bayId="ROBOT_ASSEMBLY"
          allowedTools={['DIGITAL_MULTIMETER', 'TORQUE_WRENCH']}
        />
        <div className="rounded bg-slate-950 py-1.5 text-center font-mono text-base font-bold text-amber-300">
          {a.smokeTestPassed && asmProbe ? `${a.insulationResistanceMOhm.toFixed(1)} MΩ (Chassis-to-48V)` : '— . — MΩ'}
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            disabled={!a.smokeTestPassed || !asmProbe}
            onClick={() => submitQa('PASS')}
            className="rounded border border-emerald-500/50 bg-emerald-500/10 py-1.5 font-bold text-emerald-300 disabled:opacity-40"
          >
            APPROVE HARNESS
          </button>
          <button
            type="button"
            disabled={!a.smokeTestPassed || !asmProbe}
            onClick={() => submitQa('FAIL')}
            className="rounded border border-amber-500/50 bg-amber-500/10 py-1.5 font-bold text-amber-300 disabled:opacity-40"
          >
            REJECT (Pinch Fault)
          </button>
        </div>
        {a.qaCorrect && (
          <button
            type="button"
            onClick={() => setActiveCertBay('ROBOT_TESTING')}
            className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-md bg-emerald-500 py-1.5 text-xs font-bold text-slate-950 hover:bg-emerald-400"
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            Advance Robot to Bay 7 Safety Test Cell →
          </button>
        )}
      </div>

      <SignMasterFooterButton />
    </div>
  );
}

export function RobotTestingCertPanel() {
  const t = useAppStore((s) => s.robotTestingCert);
  const robotBom = useAppStore((s) => s.robotBom);
  const testProbe = useAppStore((s) => s.inspectionReadings['ROBOT_TESTING']);
  const toggleFlag = useAppStore((s) => s.toggleRobotTestFlag);
  const toggleEStop = useAppStore((s) => s.toggleRobotTestEStop);
  const setSpeed = useAppStore((s) => s.setRobotTestSpeed);
  const startTest = useAppStore((s) => s.startOrResumeRobotTest);
  const clearFault = useAppStore((s) => s.clearRobotTestFault);
  const submitQa = useAppStore((s) => s.submitRobotTestQa);
  const resetTest = useAppStore((s) => s.resetRobotTest);
  const setActiveCertBay = useAppStore((s) => s.setActiveCertBay);
  const setActiveTab = useAppStore((s) => s.setActiveTab);

  const tel = evaluateRobotTestTelemetry(t);
  const hasActiveFault = t.obstacleFaultActive || t.overCurrentFaultActive || t.watchdogFaultActive;

  return (
    <div className="space-y-3 text-xs">
      <div className="flex items-center justify-between rounded-lg border border-cyan-500/30 bg-cyan-950/20 px-2.5 py-2">
        <div>
          <div className="font-mono text-[10px] font-bold uppercase text-cyan-400">
            Bay 7 · ISO 3691-4 / 15066 Test Cell
          </div>
          <div className="text-[11px] font-semibold text-slate-200">{robotBom.robotLabel}</div>
          <div className="font-mono text-[10px] text-slate-400">
            Progress: {Math.round(t.progress * 100)}% · BMS ΔV: {t.bmsCellDeltaMv} mV
          </div>
        </div>
        <button
          type="button"
          onClick={resetTest}
          title="Reset Bay 7"
          className="rounded border border-slate-700 bg-slate-900 p-1.5 text-slate-400 hover:text-white"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Step 1: Test Cell Perimeter & Dead-Man Pendant */}
      <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-2.5 space-y-1.5">
        <div className="flex items-center gap-1 font-semibold text-slate-200">
          <ShieldCheck className="h-3.5 w-3.5 text-cyan-400" />
          1. Safety Perimeter &amp; Dead-Man Pendant
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {(
            [
              ['interlockGateClosed', 'Interlock Gate Closed'],
              ['lightCurtainArmed', 'Light Curtain Armed'],
              ['wirelessEStopPaired', 'Wireless E-Stop Paired'],
              ['deadManSwitchEngaged', 'Dead-Man Center Detent'],
            ] as const
          ).map(([field, lbl]) => (
            <button
              key={field}
              type="button"
              onClick={() => toggleFlag(field)}
              className={`rounded border px-2 py-1.5 text-left text-[11px] ${
                t[field]
                  ? 'border-emerald-500/50 bg-emerald-950/30 text-emerald-200'
                  : 'border-slate-800 bg-slate-950 text-slate-400 hover:text-slate-200'
              }`}
            >
              {t[field] ? '✓ ' : '○ '}
              {lbl}
            </button>
          ))}
        </div>
      </div>

      {/* Step 2: Static Sensor & BMS Calibration */}
      <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-2.5 space-y-1.5">
        <div className="flex items-center gap-1 font-semibold text-slate-200">
          <Cpu className="h-3.5 w-3.5 text-amber-400" />
          2. Static Sensor &amp; BMS Calibration
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {(
            [
              ['imuZeroed', 'IMU Horizon Zeroed'],
              ['encodersVerified', 'Wheel Encoders Parity'],
              ['lidarSafetyZonesVerified', 'LiDAR 1.8m/0.6m Cones'],
              ['bmsBalanceVerified', `BMS Balance (${t.bmsCellDeltaMv} mV)`],
            ] as const
          ).map(([field, lbl]) => (
            <button
              key={field}
              type="button"
              onClick={() => toggleFlag(field)}
              className={`rounded border px-2 py-1.5 text-left text-[11px] ${
                t[field]
                  ? 'border-emerald-500/50 bg-emerald-950/30 text-emerald-200'
                  : 'border-slate-800 bg-slate-950 text-slate-400 hover:text-slate-200'
              }`}
            >
              {t[field] ? '✓ ' : '○ '}
              {lbl}
            </button>
          ))}
        </div>
      </div>

      {/* Step 3: Live Dynamic Commissioning + Fault Drills */}
      <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-2.5 space-y-2">
        <div className="flex items-center justify-between font-semibold text-slate-200">
          <span className="flex items-center gap-1">
            <Gauge className="h-3.5 w-3.5 text-emerald-400" />
            3. Dynamic Commissioning &amp; Drills
          </span>
          <span className="font-mono text-[10px] text-cyan-300">
            {tel.motorCurrentA}A · {tel.motorTempC}°C
          </span>
        </div>

        {/* Live Fault Alert Box */}
        {hasActiveFault && (
          <div className="rounded-md border border-red-500 bg-red-950/60 p-2 text-[11px] text-red-100 space-y-1.5">
            <div className="flex items-center gap-1.5 font-bold text-red-300">
              <ShieldAlert className="h-4 w-4 shrink-0" />
              {t.obstacleFaultActive
                ? 'DRILL 1: ISO 3691-4 OBSTACLE INSIDE 0.6 m!'
                : t.overCurrentFaultActive
                  ? `DRILL 2: ISO 15066 STALL (${tel.motorCurrentA} A / ${tel.contactForceN} N)!`
                  : 'DRILL 3: CAN-FD HEARTBEAT LOST (BRAKES LOCKED)'}
            </div>
            <button
              type="button"
              onClick={clearFault}
              className="w-full rounded bg-amber-400 py-1 font-bold text-slate-950 hover:bg-amber-300"
            >
              {t.watchdogFaultActive
                ? 'Verify Brake Lock & Restore Heartbeat'
                : 'Clear Fault & Reset Safety Interlock (Requires E-Stop)'}
            </button>
          </div>
        )}

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={startTest}
            className="flex items-center justify-center gap-1 rounded bg-emerald-500 py-1.5 text-xs font-bold text-slate-950 hover:bg-emerald-400"
          >
            <Play className="h-3.5 w-3.5" />
            {t.progress > 0 && !t.testCompleted ? 'Resume Run' : 'Start Run'}
          </button>
          <button
            type="button"
            onClick={toggleEStop}
            className={`flex items-center justify-center gap-1 rounded border py-1.5 text-xs font-bold ${
              t.eStopLatched
                ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                : 'border-red-500 bg-red-600 text-white hover:bg-red-500'
            }`}
          >
            <AlertOctagon className="h-3.5 w-3.5" />
            {t.eStopLatched ? 'Reset E-Stop' : 'E-STOP / STO'}
          </button>
        </div>

        <label className="block space-y-0.5">
          <div className="flex justify-between font-mono text-[10px]">
            <span className="text-slate-400">Collaborative Test Speed (≤ 1.2 m/s)</span>
            <span className="font-bold text-cyan-300">{t.robotSpeedMs.toFixed(1)} m/s</span>
          </div>
          <input
            type="range"
            min={0.4}
            max={1.4}
            step={0.1}
            value={t.robotSpeedMs}
            onChange={(e) => setSpeed(Number(e.target.value))}
            className="w-full accent-cyan-400"
          />
        </label>

        <div className="grid grid-cols-3 gap-1 text-center font-mono text-[9px]">
          <div className={`rounded py-1 ${t.obstacleFaultHandled ? 'bg-emerald-500/20 text-emerald-300' : 'bg-slate-950 text-slate-500'}`}>
            {t.obstacleFaultHandled ? '✓' : '○'} LiDAR Stop
          </div>
          <div className={`rounded py-1 ${t.overCurrentFaultHandled ? 'bg-emerald-500/20 text-emerald-300' : 'bg-slate-950 text-slate-500'}`}>
            {t.overCurrentFaultHandled ? '✓' : '○'} STO Force
          </div>
          <div className={`rounded py-1 ${t.watchdogFaultHandled ? 'bg-emerald-500/20 text-emerald-300' : 'bg-slate-950 text-slate-500'}`}>
            {t.watchdogFaultHandled ? '✓' : '○'} Watchdog
          </div>
        </div>

        <TimedEStopDrillBar bayId="ROBOT_TESTING" faultKind="PEDESTRIAN_LIDAR" />
      </div>

      {/* Step 4: Stopping Distance QA */}
      <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-2.5 space-y-2">
        <div className="flex justify-between font-semibold text-slate-200">
          <span>4. IEC 60204-1 Stopping Distance QA</span>
          <span className="font-mono text-[10px] text-cyan-300">Spec: ≤ 0.50 m</span>
        </div>
        <VirtualInspectionToolBar
          bayId="ROBOT_TESTING"
          allowedTools={['VIRTUAL_CALIPER']}
        />
        <div className="rounded bg-slate-950 py-1.5 text-center font-mono text-base font-bold text-emerald-300">
          {t.testCompleted && testProbe ? `${t.measuredStopDistanceM.toFixed(2)} m (from 1.2 m/s)` : '— . — m'}
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            disabled={!t.testCompleted || !testProbe}
            onClick={() => submitQa('PASS')}
            className="rounded border border-emerald-500/50 bg-emerald-500/10 py-1.5 font-bold text-emerald-300 disabled:opacity-40"
          >
            PASS &amp; COMMISSION
          </button>
          <button
            type="button"
            disabled={!t.testCompleted || !testProbe}
            onClick={() => submitQa('FAIL')}
            className="rounded border border-amber-500/50 bg-amber-500/10 py-1.5 font-bold text-amber-300 disabled:opacity-40"
          >
            FAIL (Brake Slip)
          </button>
        </div>

        <div className="mt-2 grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => setActiveCertBay('REBAR_H2_ARM')}
            className="flex items-center justify-center gap-1 rounded-md border border-orange-500/60 bg-orange-500/15 py-1.5 text-[11px] font-bold text-orange-200 hover:bg-orange-500/25"
          >
            Advance to Bay 8: Rebar H2 →
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('CERTIFICATE')}
            className="flex items-center justify-center gap-1 rounded-md border border-cyan-500/50 bg-cyan-500/15 py-1.5 text-[11px] font-semibold text-cyan-200 hover:bg-cyan-500/25"
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            Credentials &amp; Passport
          </button>
        </div>
      </div>

      <SignMasterFooterButton />
    </div>
  );
}
