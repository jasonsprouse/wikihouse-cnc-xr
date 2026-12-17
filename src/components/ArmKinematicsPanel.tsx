import { Activity, AlertTriangle, Crosshair, ShieldCheck } from 'lucide-react';
import {
  ARM_KINEMATIC_PRESETS,
  BOOM_ACTUATOR_MAX_FORCE_N,
  evaluateArmKinematics,
  FOREARM_ACTUATOR_MAX_FORCE_N,
} from '../domain/robotics/armKinematics';
import { useAppStore } from '../state/useAppStore';

export function ArmKinematicsPanel() {
  const k = useAppStore((s) => s.armKinematics);
  const setArmKinematics = useAppStore((s) => s.setArmKinematics);
  const powertrainMode = useAppStore((s) => s.rebarH2ArmCert.powertrainMode);

  const res = evaluateArmKinematics({
    ...k,
    powertrainMode,
  });

  const statusStyle =
    res.stabilityStatus === 'STABLE'
      ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
      : res.stabilityStatus === 'CAUTION'
        ? 'border-amber-500/50 bg-amber-500/15 text-amber-300'
        : 'border-red-500 bg-red-950/70 text-red-200 animate-pulse';

  const barColor =
    res.stabilityStatus === 'STABLE'
      ? 'bg-emerald-400'
      : res.stabilityStatus === 'CAUTION'
        ? 'bg-amber-400'
        : 'bg-red-500';

  return (
    <div className="rounded-lg border border-cyan-500/35 bg-slate-900/75 p-2.5 space-y-2.5 text-xs">
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-1.5 font-semibold text-slate-100">
          <Crosshair className="h-3.5 w-3.5 text-cyan-400" />
          4-DOF Arm Kinematics &amp; CoG Envelope
        </span>
        <span className={`rounded border px-1.5 py-0.5 font-mono text-[9px] font-bold ${statusStyle}`}>
          {res.stabilityStatus} ({res.stabilityMarginPct}%)
        </span>
      </div>

      {/* Preset Poses */}
      <div className="grid grid-cols-3 gap-1">
        {ARM_KINEMATIC_PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            title={p.description}
            onClick={() => setArmKinematics(p.pose)}
            className="rounded border border-slate-700 bg-slate-950 px-1.5 py-1 text-[10px] font-semibold text-slate-200 hover:border-cyan-400/60 hover:text-cyan-200"
          >
            {p.label}
          </button>
        ))}
      </div>

      {/* Joint & Payload Sliders */}
      <div className="space-y-1.5">
        {(
          [
            { key: 'slewDeg' as const, label: '150 mm Slew Turret', min: -180, max: 180, step: 5, unit: '°' },
            { key: 'shoulderDeg' as const, label: 'Boom Shoulder', min: 0, max: 85, step: 1, unit: '°' },
            { key: 'elbowDeg' as const, label: 'Forearm Elbow', min: -135, max: 20, step: 1, unit: '°' },
            { key: 'wristDeg' as const, label: 'ISO 9409-1 Wrist', min: -90, max: 90, step: 5, unit: '°' },
            { key: 'payloadKg' as const, label: 'Gripper Payload', min: 0, max: 35, step: 1, unit: ' kg' },
          ]
        ).map((sl) => (
          <label key={sl.key} className="block">
            <div className="flex justify-between font-mono text-[10px]">
              <span className="text-slate-400">{sl.label}</span>
              <span className="font-bold text-cyan-300">
                {k[sl.key]}
                {sl.unit}
              </span>
            </div>
            <input
              type="range"
              min={sl.min}
              max={sl.max}
              step={sl.step}
              value={k[sl.key]}
              onChange={(e) => setArmKinematics({ [sl.key]: Number(e.target.value) })}
              className="w-full accent-cyan-400"
            />
          </label>
        ))}
      </div>

      {/* Stability Margin Meter */}
      <div className="space-y-1 rounded border border-slate-800 bg-slate-950/80 p-2">
        <div className="flex items-center justify-between font-mono text-[10px]">
          <span className="flex items-center gap-1 text-slate-300">
            {res.stabilityStatus === 'TIP_OVER_RISK' ? (
              <AlertTriangle className="h-3 w-3 text-red-400" />
            ) : (
              <ShieldCheck className="h-3 w-3 text-emerald-400" />
            )}
            CoG Stability Margin
          </span>
          <span className="text-slate-400">
            CoG ({res.cogOffsetM[0]} m, {res.cogOffsetM[1]} m)
          </span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
          <div className={`h-full transition-all ${barColor}`} style={{ width: `${res.stabilityMarginPct}%` }} />
        </div>
      </div>

      {/* Torque, Actuator Forces & End-Effector */}
      <div className="grid grid-cols-2 gap-1.5 font-mono text-[10px]">
        <div className="rounded border border-slate-800 bg-slate-950 p-1.5">
          <div className="text-[9px] text-slate-400">End-Effector / Reach</div>
          <div className="font-bold text-slate-100">
            [{res.endEffectorPosM.join(', ')}] m
          </div>
          <div className="text-[9px] text-cyan-300">Reach: {res.horizontalReachM} m</div>
        </div>
        <div className="rounded border border-slate-800 bg-slate-950 p-1.5">
          <div className="text-[9px] text-slate-400">Joint Torques</div>
          <div className="font-bold text-amber-300">Sh: {res.shoulderTorqueNm} N·m</div>
          <div className="text-[9px] text-amber-200">El: {res.elbowTorqueNm} N·m</div>
        </div>
        <div
          className={`rounded border p-1.5 ${
            res.boomActuatorForceN > BOOM_ACTUATOR_MAX_FORCE_N
              ? 'border-red-500 bg-red-950/60 text-red-200'
              : 'border-slate-800 bg-slate-950 text-slate-200'
          }`}
        >
          <div className="text-[9px] opacity-80">Boom Actuator (3000 N max)</div>
          <div className="font-bold">{res.boomActuatorForceN} N</div>
        </div>
        <div
          className={`rounded border p-1.5 ${
            res.forearmActuatorForceN > FOREARM_ACTUATOR_MAX_FORCE_N
              ? 'border-red-500 bg-red-950/60 text-red-200'
              : 'border-slate-800 bg-slate-950 text-slate-200'
          }`}
        >
          <div className="text-[9px] opacity-80">Forearm Actuator (1500 N max)</div>
          <div className="font-bold">{res.forearmActuatorForceN} N</div>
        </div>
      </div>

      {res.actuatorOverloaded && (
        <div className="flex items-center gap-1.5 rounded border border-red-500/70 bg-red-950/60 px-2 py-1 text-[10px] font-semibold text-red-200">
          <Activity className="h-3.5 w-3.5 shrink-0 text-red-400" />
          Actuator force limit exceeded — retract arm or reduce payload!
        </div>
      )}
    </div>
  );
}
