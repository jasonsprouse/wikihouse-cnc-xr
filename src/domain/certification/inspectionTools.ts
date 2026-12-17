import { evaluateSampleInRange } from './proctoredGating';
import type { CertificationBayId } from '../tracks/trackRegistry';
import type {
  AppState,
  InspectionReading,
  InspectionToolId,
} from '../../state/useAppStore';

export interface InspectionToolSpec {
  id: Exclude<InspectionToolId, 'NONE'>;
  label: string;
  shortLabel: string;
  color: string;
  description: string;
}

export const INSPECTION_TOOL_SPECS: ReadonlyArray<InspectionToolSpec> = [
  {
    id: 'VIRTUAL_CALIPER',
    label: 'Virtual Digital Caliper',
    shortLabel: 'Caliper',
    color: '#38bdf8',
    description: 'Measures CNC bowtie width, fillet weld throat, laser kerf, H7 bore, stop distance & plumb.',
  },
  {
    id: 'DIGITAL_MULTIMETER',
    label: 'Digital Multimeter / Megger',
    shortLabel: 'Multimeter',
    color: '#10b981',
    description: 'Probes 48V bus voltage, 60 Ω CAN-FD termination & chassis-to-48V MΩ insulation.',
  },
  {
    id: 'TORQUE_WRENCH',
    label: 'Digital Torque Wrench',
    shortLabel: 'Torque Wrench',
    color: '#f59e0b',
    description: 'Audits M10 axle hubs (28 ±2 N·m), 150 mm slew bolts (35 N·m) & M12 sole-plate anchors (45 N·m).',
  },
];

export interface ProbeTargetSpec {
  id: string;
  bayId: CertificationBayId;
  label: string;
  recommendedTool: Exclude<InspectionToolId, 'NONE'>;
  acceptedTools: Array<Exclude<InspectionToolId, 'NONE'>>;
  position: [number, number, number];
}

export const BAY_PROBE_TARGETS: Record<CertificationBayId, ProbeTargetSpec[]> = {
  ZONING_SAFETY: [
    {
      id: 'probe-zoning-dist',
      bayId: 'ZONING_SAFETY',
      label: 'Hot-Work Zone Tape Separation',
      recommendedTool: 'VIRTUAL_CALIPER',
      acceptedTools: ['VIRTUAL_CALIPER', 'DIGITAL_MULTIMETER'],
      position: [0.2, 1.35, -0.4],
    },
  ],
  WOOD_CNC: [
    {
      id: 'probe-wood-bowtie',
      bayId: 'WOOD_CNC',
      label: 'Skylark Bowtie Slot (18.25 ±0.25 mm)',
      recommendedTool: 'VIRTUAL_CALIPER',
      acceptedTools: ['VIRTUAL_CALIPER'],
      position: [0.25, 0.89, 0.15],
    },
  ],
  WELDING: [
    {
      id: 'probe-weld-fillet',
      bayId: 'WELDING',
      label: 'Bracket Fillet Throat (6.0 ±0.5 mm)',
      recommendedTool: 'VIRTUAL_CALIPER',
      acceptedTools: ['VIRTUAL_CALIPER'],
      position: [0.0, 0.92, 0.0],
    },
  ],
  LASER: [
    {
      id: 'probe-laser-kerf',
      bayId: 'LASER',
      label: 'Laser Optical Kerf (0.18 ±0.05 mm)',
      recommendedTool: 'VIRTUAL_CALIPER',
      acceptedTools: ['VIRTUAL_CALIPER'],
      position: [0.1, 0.95, 0.0],
    },
  ],
  MACHINING: [
    {
      id: 'probe-mach-bore',
      bayId: 'MACHINING',
      label: 'H7 Hub Bore (20.00 ±0.05 mm)',
      recommendedTool: 'VIRTUAL_CALIPER',
      acceptedTools: ['VIRTUAL_CALIPER'],
      position: [0.15, 1.02, 0.0],
    },
  ],
  ROBOT_ASSEMBLY: [
    {
      id: 'probe-asm-hub',
      bayId: 'ROBOT_ASSEMBLY',
      label: 'M10 Hub Fastener (28 ±2 N·m)',
      recommendedTool: 'TORQUE_WRENCH',
      acceptedTools: ['TORQUE_WRENCH'],
      position: [0.35, 1.05, 0.25],
    },
    {
      id: 'probe-asm-harness',
      bayId: 'ROBOT_ASSEMBLY',
      label: '48V-to-Chassis Insulation (>= 10 MΩ)',
      recommendedTool: 'DIGITAL_MULTIMETER',
      acceptedTools: ['DIGITAL_MULTIMETER'],
      position: [0.0, 1.02, 0.28],
    },
  ],
  ROBOT_TESTING: [
    {
      id: 'probe-test-stop',
      bayId: 'ROBOT_TESTING',
      label: 'IEC 60204-1 Stop Line (<= 0.50 m)',
      recommendedTool: 'VIRTUAL_CALIPER',
      acceptedTools: ['VIRTUAL_CALIPER', 'DIGITAL_MULTIMETER'],
      position: [0.0, 0.12, 1.2],
    },
  ],
  REBAR_H2_ARM: [
    {
      id: 'probe-rebar-bus',
      bayId: 'REBAR_H2_ARM',
      label: '48V Bus & STM32 Loop Continuity',
      recommendedTool: 'DIGITAL_MULTIMETER',
      acceptedTools: ['DIGITAL_MULTIMETER', 'TORQUE_WRENCH', 'VIRTUAL_CALIPER'],
      position: [0.0, 0.95, 0.18],
    },
  ],
  HOUSE_RAISING: [
    {
      id: 'probe-raising-diag',
      bayId: 'HOUSE_RAISING',
      label: 'Portal Diagonal Plumb (<= 3.0 mm)',
      recommendedTool: 'VIRTUAL_CALIPER',
      acceptedTools: ['VIRTUAL_CALIPER', 'TORQUE_WRENCH'],
      position: [0.0, 0.2, 0.0],
    },
  ],
};

export type InspectionStoreSnapshot = Pick<
  AppState,
  | 'caliperSampleMm'
  | 'fabrication'
  | 'weldingCert'
  | 'laserCert'
  | 'machiningCert'
  | 'robotAssemblyCert'
  | 'robotTestingCert'
  | 'rebarH2ArmCert'
  | 'houseRaisingCert'
>;

export function sampleInspectionProbe(
  bayId: CertificationBayId,
  toolId: InspectionToolId,
  storeState: InspectionStoreSnapshot
): InspectionReading {
  const effectiveTool: Exclude<InspectionToolId, 'NONE'> =
    toolId === 'NONE' ? BAY_PROBE_TARGETS[bayId][0]?.recommendedTool ?? 'VIRTUAL_CALIPER' : toolId;
  const probedAtIso = new Date().toISOString();

  switch (bayId) {
    case 'ZONING_SAFETY': {
      const sep = storeState.fabrication.facilityBom.woodToWeldSeparationM;
      const inSpec = storeState.fabrication.facilityBom.hotWorkCompliant;
      return {
        toolId: effectiveTool,
        measuredValue: +sep.toFixed(1),
        unit: 'm',
        specLabel: '>= 11.0 m or 2-hr wall',
        inSpec,
        probedAtIso,
      };
    }

    case 'WOOD_CNC': {
      const val = storeState.caliperSampleMm;
      return {
        toolId: effectiveTool,
        measuredValue: +val.toFixed(2),
        unit: 'mm',
        specLabel: '18.25 ±0.25 mm',
        inSpec: evaluateSampleInRange(val, 18.0, 18.5),
        probedAtIso,
      };
    }

    case 'WELDING': {
      const val = storeState.weldingCert.filletGaugeMm;
      return {
        toolId: effectiveTool,
        measuredValue: +val.toFixed(1),
        unit: 'mm',
        specLabel: '6.0 ±0.5 mm',
        inSpec: evaluateSampleInRange(val, 5.5, 6.5),
        probedAtIso,
      };
    }

    case 'LASER': {
      const val = storeState.laserCert.kerfMeasuredMm;
      return {
        toolId: effectiveTool,
        measuredValue: +val.toFixed(2),
        unit: 'mm',
        specLabel: '0.18 ±0.05 mm',
        inSpec: evaluateSampleInRange(val, 0.13, 0.23),
        probedAtIso,
      };
    }

    case 'MACHINING': {
      const val = storeState.machiningCert.micrometerMm;
      return {
        toolId: effectiveTool,
        measuredValue: +val.toFixed(2),
        unit: 'mm',
        specLabel: '20.00 ±0.05 mm',
        inSpec: evaluateSampleInRange(val, 19.95, 20.05),
        probedAtIso,
      };
    }

    case 'ROBOT_ASSEMBLY': {
      if (effectiveTool === 'TORQUE_WRENCH') {
        const nm = storeState.robotAssemblyCert.hubTorqueNm;
        return {
          toolId: 'TORQUE_WRENCH',
          measuredValue: +nm.toFixed(1),
          unit: 'N·m',
          specLabel: '28 ±2 N·m',
          inSpec: evaluateSampleInRange(nm, 26, 30),
          probedAtIso,
        };
      }
      const mOhm = storeState.robotAssemblyCert.insulationResistanceMOhm;
      return {
        toolId: 'DIGITAL_MULTIMETER',
        measuredValue: +mOhm.toFixed(1),
        unit: 'MΩ',
        specLabel: '>= 10.0 MΩ',
        inSpec: mOhm >= 10.0 - 1e-6,
        probedAtIso,
      };
    }

    case 'ROBOT_TESTING': {
      const stopM = storeState.robotTestingCert.measuredStopDistanceM;
      return {
        toolId: effectiveTool,
        measuredValue: +stopM.toFixed(2),
        unit: 'm',
        specLabel: '<= 0.50 m',
        inSpec: stopM <= 0.50 + 1e-6,
        probedAtIso,
      };
    }

    case 'REBAR_H2_ARM': {
      if (effectiveTool === 'TORQUE_WRENCH') {
        const torque = storeState.rebarH2ArmCert.slewingRingAnd4DofArmMounted ? 35 : 0;
        return {
          toolId: 'TORQUE_WRENCH',
          measuredValue: torque,
          unit: 'N·m',
          specLabel: '35 N·m (150 mm Slew)',
          inSpec: torque >= 33 && torque <= 37,
          probedAtIso,
        };
      }
      const busV = storeState.rebarH2ArmCert.eStopFaultInjected ? 0.0 : 48.6;
      return {
        toolId: 'DIGITAL_MULTIMETER',
        measuredValue: busV,
        unit: 'V',
        specLabel: '48.6 V nom (0 V on E-Stop)',
        inSpec: storeState.rebarH2ArmCert.eStopFaultInjected ? busV === 0 : busV >= 46 && busV <= 54,
        probedAtIso,
      };
    }

    case 'HOUSE_RAISING': {
      if (effectiveTool === 'TORQUE_WRENCH') {
        const anchorNm = storeState.houseRaisingCert.solePlateAnchorBoltsTorqued ? 45 : 0;
        return {
          toolId: 'TORQUE_WRENCH',
          measuredValue: anchorNm,
          unit: 'N·m',
          specLabel: '45 N·m (M12 Sole-Plate)',
          inSpec: anchorNm >= 42,
          probedAtIso,
        };
      }
      const diffMm = storeState.houseRaisingCert.diagonalMeasuredDiffMm;
      return {
        toolId: effectiveTool,
        measuredValue: +diffMm.toFixed(1),
        unit: 'mm',
        specLabel: '<= 3.0 mm diagonal diff',
        inSpec: diffMm <= 3.0 + 1e-6,
        probedAtIso,
      };
    }
  }
}
