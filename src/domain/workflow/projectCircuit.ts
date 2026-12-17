import type { BayBadgeScore } from '../makerspace/makerspaceCertification';
import type { FabricationBayId } from '../makerspace/types';
import { CHASSIS_MATERIALS, ROBOT_BASES, ROBOT_DESIGNS } from '../robotics/robotCatalog';
import type {
  PowertrainMode,
  RebarH2ArmCertState,
  RobotDesignId,
  RobotFleetPlan,
} from '../robotics/types';
import { WIKIHOUSE_DESIGNS, type WikiHouseDesignId } from '../skylark/presets';
import type { CommunityCutListResult } from '../skylark/types';
import type { StockChecklistState, WorkspaceTab } from './unifiedPipeline';

export type ProjectCircuitScope = 'WIKIHOUSE' | 'ROBOT' | 'COMBINED';
export type CircuitNodeStatus = 'COMPLETED' | 'ACTIVE' | 'BLOCKED' | 'PENDING';

export interface CircuitTaskNode {
  id: string;
  step: number;
  shortLabel: string;
  title: string;
  detail: string;
  completionPct: number; // 0..100
  status: CircuitNodeStatus;
  targetTab: WorkspaceTab;
  targetBay?: FabricationBayId;
}

export interface ProjectCircuitModel {
  scope: ProjectCircuitScope;
  projectCode: string;
  projectTitle: string;
  subtitle: string;
  completionPct: number; // 0..100
  completedTasks: number;
  totalTasks: number;
  activeNodeId: string | null;
  nextActionLabel: string;
  nextTargetTab: WorkspaceTab;
  nextTargetBay?: FabricationBayId;
  nodes: CircuitTaskNode[];
}

export interface ProjectCircuitInput {
  activeWikihouseDesignId: WikiHouseDesignId;
  activeRobotDesignId: RobotDesignId;
  robotFleet: RobotFleetPlan;
  cutList: CommunityCutListResult;
  stockChecklist: StockChecklistState;
  badges: BayBadgeScore[];
  rebarH2ArmCert: RebarH2ArmCertState;
  hasExportedShopPacket: boolean;
  hasSignedWikihouseCert: boolean;
  hasSignedMasterCert: boolean;
  hasSignedRobotPassport: boolean;
}

function clampPct(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

function getBayProgress(badges: BayBadgeScore[], bayId: FabricationBayId): { pct: number; passed: boolean } {
  const found = badges.find((b) => b.bayId === bayId);
  if (!found) return { pct: 0, passed: false };
  return {
    pct: found.passed ? 100 : clampPct(found.score),
    passed: found.passed,
  };
}

function assignCircuitStatuses(
  rawNodes: Array<Omit<CircuitTaskNode, 'status'> & { blocked?: boolean }>
): CircuitTaskNode[] {
  let assignedActive = false;
  return rawNodes.map((node) => {
    let status: CircuitNodeStatus;
    if (node.blocked) {
      status = 'BLOCKED';
    } else if (node.completionPct >= 100) {
      status = 'COMPLETED';
    } else if (!assignedActive) {
      status = 'ACTIVE';
      assignedActive = true;
    } else {
      status = 'PENDING';
    }
    const { blocked: _ignored, ...clean } = node;
    void _ignored;
    return { ...clean, status };
  });
}

function finalizeCircuit(
  scope: ProjectCircuitScope,
  projectCode: string,
  projectTitle: string,
  subtitle: string,
  nodes: CircuitTaskNode[]
): ProjectCircuitModel {
  const totalTasks = nodes.length;
  const completedTasks = nodes.filter((n) => n.status === 'COMPLETED').length;
  const completionPct =
    totalTasks === 0
      ? 0
      : clampPct(nodes.reduce((sum, n) => sum + n.completionPct, 0) / totalTasks);

  const blockedNode = nodes.find((n) => n.status === 'BLOCKED');
  const activeNode = blockedNode ?? nodes.find((n) => n.status === 'ACTIVE') ?? nodes.find((n) => n.status !== 'COMPLETED');

  return {
    scope,
    projectCode,
    projectTitle,
    subtitle,
    completionPct,
    completedTasks,
    totalTasks,
    activeNodeId: activeNode?.id ?? null,
    nextActionLabel: activeNode
      ? `${activeNode.shortLabel} (${activeNode.completionPct}%)`
      : 'Project 100% Complete — Download Packets',
    nextTargetTab: activeNode?.targetTab ?? 'CERTIFICATE',
    nextTargetBay: activeNode?.targetBay,
    nodes,
  };
}

export function evaluateWikihouseCircuit(input: ProjectCircuitInput): ProjectCircuitModel {
  const whDesign =
    WIKIHOUSE_DESIGNS.find((d) => d.id === input.activeWikihouseDesignId) ?? WIKIHOUSE_DESIGNS[3];

  const structuralErrors = input.cutList.allValidationIssues.filter(
    (i) => i.severity === 'ERROR'
  ).length;
  const designPct = structuralErrors === 0 ? 100 : 40;

  const whStockChecks = [
    input.stockChecklist.woodSheetsLoaded,
    input.stockChecklist.metalStockLoaded,
  ];
  const whStockCount = whStockChecks.filter(Boolean).length;
  const whStockPct = clampPct((whStockCount / whStockChecks.length) * 100);

  const bay1 = getBayProgress(input.badges, 'ZONING_SAFETY');
  const bay2 = getBayProgress(input.badges, 'WOOD_CNC');
  const bay3 = getBayProgress(input.badges, 'WELDING');
  const bay4 = getBayProgress(input.badges, 'LASER');
  const metalPct = bay3.passed && bay4.passed ? 100 : clampPct((bay3.pct + bay4.pct) / 2);
  const metalNextBay: FabricationBayId = !bay4.passed ? 'LASER' : 'WELDING';

  const packetsPct = input.hasExportedShopPacket ? 100 : input.cutList.totalSheets > 0 ? 35 : 0;
  const certPct = input.hasSignedWikihouseCert || input.hasSignedMasterCert ? 100 : 0;

  const nodes = assignCircuitStatuses([
    {
      id: 'WH_DESIGN',
      step: 1,
      shortLabel: 'DESIGN',
      title: 'Skylark Layout & Structural Check',
      detail: `${whDesign.sizeLabel} · ${input.cutList.totalSheets} sheets · ${structuralErrors} errors`,
      completionPct: designPct,
      blocked: structuralErrors > 0,
      targetTab: 'COMMUNITY',
    },
    {
      id: 'WH_STOCK',
      step: 2,
      shortLabel: 'STOCK',
      title: '18 mm Ply/OSB & Steel Staging',
      detail: `${whStockCount}/2 structural stock lots staged in Makerspace`,
      completionPct: whStockPct,
      targetTab: 'MAKERSPACE',
    },
    {
      id: 'WH_ZONING',
      step: 3,
      shortLabel: 'BAY 1 ZONE',
      title: 'NFPA 51B Hot-Work Zoning Cert',
      detail: bay1.passed ? '11 m wood-to-weld separation certified' : `Bay 1 progress: ${bay1.pct}%`,
      completionPct: bay1.pct,
      targetTab: 'XR_CNC_LAB',
      targetBay: 'ZONING_SAFETY',
    },
    {
      id: 'WH_WOOD_CNC',
      step: 4,
      shortLabel: 'BAY 2 CNC',
      title: '2.5D Wood CNC Routing & Caliper QA',
      detail: bay2.passed ? '7-layer Skylark CAM & ±0.25 mm QA passed' : `Bay 2 progress: ${bay2.pct}%`,
      completionPct: bay2.pct,
      targetTab: 'XR_CNC_LAB',
      targetBay: 'WOOD_CNC',
    },
    {
      id: 'WH_METAL',
      step: 5,
      shortLabel: 'BAY 3/4',
      title: 'Steel Hold-Downs & Bracket Fab',
      detail: `Bay 4 Laser ${bay4.pct}% · Bay 3 Welding ${bay3.pct}%`,
      completionPct: metalPct,
      targetTab: 'XR_CNC_LAB',
      targetBay: metalNextBay,
    },
    {
      id: 'WH_PACKETS',
      step: 6,
      shortLabel: 'PACKETS',
      title: 'G-Code Toolpaths & Cut-Sheet SVG',
      detail: input.hasExportedShopPacket
        ? 'Shop-floor packet & toolpaths exported'
        : `${input.cutList.totalSheets} nested sheets ready for export`,
      completionPct: packetsPct,
      targetTab: 'CUTLIST',
    },
    {
      id: 'WH_CERT',
      step: 7,
      shortLabel: 'CERT VC',
      title: 'SHA-256 House Builder Credential',
      detail:
        certPct === 100
          ? 'Verifiable SHA-256 certificate signed'
          : 'Complete bays & sign verifiable credential',
      completionPct: certPct,
      targetTab: 'CERTIFICATE',
    },
  ]);

  return finalizeCircuit(
    'WIKIHOUSE',
    whDesign.code,
    whDesign.name,
    `${whDesign.sizeLabel} · ${whDesign.building.series} · ${input.cutList.totalSheets} sheets`,
    nodes
  );
}

export function evaluateRobotCircuit(input: ProjectCircuitInput): ProjectCircuitModel {
  const rbtDesign =
    ROBOT_DESIGNS.find((d) => d.id === input.activeRobotDesignId) ?? ROBOT_DESIGNS[2];
  const unit = input.robotFleet.activeUnit;
  const base = ROBOT_BASES[unit.baseId];
  const mat = CHASSIS_MATERIALS[unit.chassisMaterial];
  const powertrain: PowertrainMode = input.rebarH2ArmCert.powertrainMode;
  const isRebarH2 =
    input.activeRobotDesignId === 'RBT_REBAR_H2_ARM' ||
    unit.chassisMaterial === 'ASTM_A706_REBAR_TRUSS';

  // Material-specific stock checklist items
  const stockChecks: boolean[] = [input.stockChecklist.robotHardwareStaged];
  if (unit.chassisMaterial === 'BIRCH_PLY_DIY') {
    stockChecks.push(
      input.stockChecklist.woodSheetsLoaded,
      input.stockChecklist.metalStockLoaded
    );
  } else if (unit.chassisMaterial === 'ASTM_A706_REBAR_TRUSS') {
    stockChecks.push(input.stockChecklist.metalStockLoaded);
  } else {
    stockChecks.push(
      input.stockChecklist.woodSheetsLoaded,
      input.stockChecklist.metalStockLoaded
    );
  }
  const stockDone = stockChecks.filter(Boolean).length;
  const stockPct = clampPct((stockDone / stockChecks.length) * 100);

  // Material-specific chassis fabrication bays
  const requiredFabBays: FabricationBayId[] =
    unit.chassisMaterial === 'BIRCH_PLY_DIY'
      ? ['WOOD_CNC', 'LASER', 'MACHINING']
      : unit.chassisMaterial === 'ASTM_A706_REBAR_TRUSS'
        ? ['WELDING', 'LASER', 'MACHINING']
        : ['WOOD_CNC', 'WELDING', 'LASER', 'MACHINING'];

  const fabScores = requiredFabBays.map((bayId) => ({
    bayId,
    ...getBayProgress(input.badges, bayId),
  }));
  const fabAllPassed = fabScores.every((b) => b.passed);
  const fabPct = fabAllPassed
    ? 100
    : clampPct(fabScores.reduce((sum, b) => sum + b.pct, 0) / fabScores.length);
  const nextFabBay = fabScores.find((b) => !b.passed)?.bayId ?? requiredFabBays[0];

  const bay1 = getBayProgress(input.badges, 'ZONING_SAFETY');
  const bay6 = getBayProgress(input.badges, 'ROBOT_ASSEMBLY');
  const bay7 = getBayProgress(input.badges, 'ROBOT_TESTING');
  const bay8 = getBayProgress(input.badges, 'REBAR_H2_ARM');

  const rebarTrapBlocked =
    isRebarH2 &&
    (input.rebarH2ArmCert.rebarGradeSelected === 'ASTM_A615_TRAP' ||
      input.rebarH2ArmCert.fuelCellBayVentilation === 'SOLID_ROOF_TRAP' ||
      input.rebarH2ArmCert.h2LeakFaultInjected ||
      input.rebarH2ArmCert.stackOverTempFaultInjected ||
      input.rebarH2ArmCert.eStopFaultInjected);

  const passportPct = input.hasSignedRobotPassport ? 100 : 0;

  const batteryKwh = ((base.batteryPackV * base.batteryCapacityAh) / 1000).toFixed(1);
  const powertrainTag =
    isRebarH2
      ? powertrain === 'H2_HYBRID'
        ? 'H2-Hybrid ($8,780)'
        : 'Battery-Only ($3,200)'
      : `${batteryKwh} kWh LiFePO4`;

  const nodes = assignCircuitStatuses([
    {
      id: 'RBT_CONFIG',
      step: 1,
      shortLabel: 'SPEC/BOM',
      title: 'Robot Chassis, Drive & Powertrain',
      detail: `${rbtDesign.code} · ${mat.shortLabel} · ${powertrainTag}`,
      completionPct: 100,
      targetTab: 'ROBOT_DESIGN',
    },
    {
      id: 'RBT_STOCK',
      step: 2,
      shortLabel: 'STOCK',
      title: 'Frame Stock & COTS/H2 Kit Staging',
      detail: `${stockDone}/${stockChecks.length} robot stock & electronics lots staged`,
      completionPct: stockPct,
      targetTab: 'MAKERSPACE',
    },
    {
      id: 'RBT_FAB',
      step: 3,
      shortLabel: 'FAB BAYS',
      title: isRebarH2
        ? 'A706 Rebar Weld, 1/4" Laser & Slew Mach'
        : 'Frame CNC / Laser / Turning Ops',
      detail: fabAllPassed
        ? `${requiredFabBays.length}/${requiredFabBays.length} chassis fab bays certified`
        : `Next bay: ${nextFabBay.replace('_', ' ')} (${fabPct}%)`,
      completionPct: fabPct,
      targetTab: 'XR_CNC_LAB',
      targetBay: nextFabBay,
    },
    {
      id: 'RBT_ESD_ASM',
      step: 4,
      shortLabel: 'BAY 6 ESD',
      title: 'ESD Bench, 28 N·m Torque & Pre-Charge',
      detail: bay6.passed ? 'ESD, 50 Ω pre-charge & CAN-FD passed' : `Bay 6 progress: ${bay6.pct}%`,
      completionPct: bay6.pct,
      targetTab: 'XR_CNC_LAB',
      targetBay: 'ROBOT_ASSEMBLY',
    },
    {
      id: 'RBT_TEST_CELL',
      step: 5,
      shortLabel: 'BAY 7 TEST',
      title: 'ISO 3691-4 / 15066 Test Cell Cert',
      detail: bay7.passed ? 'LiDAR stop, speed cap & E-stop passed' : `Bay 7 progress: ${bay7.pct}%`,
      completionPct: bay7.pct,
      targetTab: 'XR_CNC_LAB',
      targetBay: 'ROBOT_TESTING',
    },
    isRebarH2
      ? {
          id: 'RBT_REBAR_H2',
          step: 6,
          shortLabel: 'BAY 8 H2',
          title: 'ASTM A706 + Open Vent + STM32 Cutoff',
          detail: rebarTrapBlocked
            ? 'Safety trap active: check A706, Open-Top Vent & STM32 faults'
            : bay8.passed
              ? 'A706, Open-Top Vent & OS-bypass cutoff certified'
              : `Bay 8 progress: ${bay8.pct}%`,
          completionPct: bay8.pct,
          blocked: rebarTrapBlocked,
          targetTab: 'XR_CNC_LAB',
          targetBay: 'REBAR_H2_ARM',
        }
      : {
          id: 'RBT_ZONING',
          step: 6,
          shortLabel: 'BAY 1 ZONE',
          title: 'Microfactory ESD & Hot-Work Zoning',
          detail: bay1.passed ? 'Facility safety zoning certified' : `Bay 1 progress: ${bay1.pct}%`,
          completionPct: bay1.pct,
          targetTab: 'XR_CNC_LAB',
          targetBay: 'ZONING_SAFETY',
        },
    {
      id: 'RBT_PASSPORT',
      step: 7,
      shortLabel: 'PASSPORT',
      title: 'SHA-256 Robot Build Passport VC',
      detail:
        passportPct === 100
          ? 'Verifiable Robot Build Passport issued'
          : 'Complete robot bays & issue SHA-256 passport',
      completionPct: passportPct,
      targetTab: 'CERTIFICATE',
    },
  ]);

  return finalizeCircuit(
    'ROBOT',
    rbtDesign.code,
    rbtDesign.name,
    `${rbtDesign.sizeLabel} · ${powertrainTag}`,
    nodes
  );
}

export function evaluateCombinedCircuit(input: ProjectCircuitInput): ProjectCircuitModel {
  const whDesign =
    WIKIHOUSE_DESIGNS.find((d) => d.id === input.activeWikihouseDesignId) ?? WIKIHOUSE_DESIGNS[3];
  const rbtDesign =
    ROBOT_DESIGNS.find((d) => d.id === input.activeRobotDesignId) ?? ROBOT_DESIGNS[2];

  const allStockChecks = Object.values(input.stockChecklist);
  const stockDone = allStockChecks.filter(Boolean).length;
  const stockPct = clampPct((stockDone / allStockChecks.length) * 100);

  const b1 = getBayProgress(input.badges, 'ZONING_SAFETY');
  const b2 = getBayProgress(input.badges, 'WOOD_CNC');
  const b3 = getBayProgress(input.badges, 'WELDING');
  const b4 = getBayProgress(input.badges, 'LASER');
  const b5 = getBayProgress(input.badges, 'MACHINING');
  const b6 = getBayProgress(input.badges, 'ROBOT_ASSEMBLY');
  const b7 = getBayProgress(input.badges, 'ROBOT_TESTING');
  const b8 = getBayProgress(input.badges, 'REBAR_H2_ARM');

  const cutPct = b1.passed && b2.passed && b4.passed ? 100 : clampPct((b1.pct + b2.pct + b4.pct) / 3);
  const nextCutBay: FabricationBayId = !b1.passed ? 'ZONING_SAFETY' : !b2.passed ? 'WOOD_CNC' : 'LASER';

  const weldMachPct = b3.passed && b5.passed ? 100 : clampPct((b3.pct + b5.pct) / 2);
  const nextWeldMachBay: FabricationBayId = !b3.passed ? 'WELDING' : 'MACHINING';

  const testPct = b7.passed && b8.passed ? 100 : clampPct((b7.pct + b8.pct) / 2);
  const nextTestBay: FabricationBayId = !b7.passed ? 'ROBOT_TESTING' : 'REBAR_H2_ARM';

  const certCount =
    (input.hasSignedMasterCert || input.hasSignedWikihouseCert ? 1 : 0) +
    (input.hasSignedRobotPassport ? 1 : 0);
  const certPct = clampPct((certCount / 2) * 100);
  const packetsPct = input.hasExportedShopPacket ? 100 : 0;

  const nodes = assignCircuitStatuses([
    {
      id: 'ALL_STOCK',
      step: 1,
      shortLabel: 'STOCK',
      title: '1. All-Shop Stock Loading',
      detail: `${stockDone}/3 material & H2 electronics lots staged`,
      completionPct: stockPct,
      targetTab: 'MAKERSPACE',
    },
    {
      id: 'ALL_CUT',
      step: 2,
      shortLabel: 'CUTTING',
      title: '2. Zoning, Wood CNC & Laser',
      detail: `Bay 1 ${b1.pct}% · Bay 2 ${b2.pct}% · Bay 4 ${b4.pct}%`,
      completionPct: cutPct,
      targetTab: 'XR_CNC_LAB',
      targetBay: nextCutBay,
    },
    {
      id: 'ALL_WELD_MACH',
      step: 3,
      shortLabel: 'WELD/MACH',
      title: '3. MIG/TIG Welding & Turning',
      detail: `Bay 3 ${b3.pct}% · Bay 5 ${b5.pct}%`,
      completionPct: weldMachPct,
      targetTab: 'XR_CNC_LAB',
      targetBay: nextWeldMachBay,
    },
    {
      id: 'ALL_VR_ASM',
      step: 4,
      shortLabel: 'VR ASM',
      title: '4. Bay 6 ESD Robot Assembly',
      detail: b6.passed ? 'Bay 6 ESD assembly certified' : `Bay 6 progress: ${b6.pct}%`,
      completionPct: b6.pct,
      targetTab: 'XR_CNC_LAB',
      targetBay: 'ROBOT_ASSEMBLY',
    },
    {
      id: 'ALL_TEST',
      step: 5,
      shortLabel: 'TEST/H2',
      title: '5. Bay 7 Test Cell & Bay 8 Rebar/H2',
      detail: `Bay 7 ${b7.pct}% · Bay 8 ${b8.pct}%`,
      completionPct: testPct,
      targetTab: 'XR_CNC_LAB',
      targetBay: nextTestBay,
    },
    {
      id: 'ALL_CERT',
      step: 6,
      shortLabel: 'CERT VCs',
      title: '6. Master Cert & Robot Passport',
      detail: `${certCount}/2 verifiable SHA-256 credentials issued`,
      completionPct: certPct,
      targetTab: 'CERTIFICATE',
    },
    {
      id: 'ALL_PACKETS',
      step: 7,
      shortLabel: 'PACKETS',
      title: '7. Shop-Floor Packets & G-Code',
      detail: input.hasExportedShopPacket
        ? 'All shop packets & toolpaths exported'
        : 'Download cut sheets, G-code & BOM packet',
      completionPct: packetsPct,
      targetTab: 'CUTLIST',
    },
  ]);

  return finalizeCircuit(
    'COMBINED',
    `${whDesign.code} + ${rbtDesign.code}`,
    'Combined Microfactory Circuit',
    `${whDesign.name} + ${rbtDesign.name} · 8-Bay WebXR Track`,
    nodes
  );
}

export function evaluateProjectCircuit(
  input: ProjectCircuitInput,
  scope: ProjectCircuitScope
): ProjectCircuitModel {
  if (scope === 'WIKIHOUSE') return evaluateWikihouseCircuit(input);
  if (scope === 'ROBOT') return evaluateRobotCircuit(input);
  return evaluateCombinedCircuit(input);
}

export interface CircuitNodeLayoutPoint {
  node: CircuitTaskNode;
  x: number;
  y: number;
  angleRad: number;
}

/**
 * Deterministic circular-PCB node layout on a 920 x 440 schematic canvas,
 * shared by both Desktop interactive SVG, exported SVG files, and VR 3D CanvasTexture.
 */
export function computeCircuitLayout(
  nodes: CircuitTaskNode[],
  cx = 460,
  cy = 232,
  rx = 328,
  ry = 148
): CircuitNodeLayoutPoint[] {
  const count = Math.max(1, nodes.length);
  return nodes.map((node, idx) => {
    const angleRad = -Math.PI / 2 + (idx / count) * Math.PI * 2;
    return {
      node,
      x: Math.round(cx + Math.cos(angleRad) * rx),
      y: Math.round(cy + Math.sin(angleRad) * ry),
      angleRad,
    };
  });
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function statusStrokeColor(status: CircuitNodeStatus): string {
  if (status === 'COMPLETED') return '#10b981';
  if (status === 'ACTIVE') return '#f59e0b';
  if (status === 'BLOCKED') return '#ef4444';
  return '#475569';
}

function statusFillColor(status: CircuitNodeStatus): string {
  if (status === 'COMPLETED') return '#052e16';
  if (status === 'ACTIVE') return '#451a03';
  if (status === 'BLOCKED') return '#450a0a';
  return '#0f172a';
}

export function renderProjectCircuitSvg(circuit: ProjectCircuitModel): string {
  const cx = 460;
  const cy = 236;
  const rx = 328;
  const ry = 142;
  const points = computeCircuitLayout(circuit.nodes, cx, cy, rx, ry);

  const gaugeRadius = 62;
  const gaugeCirc = 2 * Math.PI * gaugeRadius;
  const dashOffset = gaugeCirc * (1 - circuit.completionPct / 100);

  // PCB bus traces connecting sequential nodes + radial telemetry spoke to center gauge
  const tracePaths = points
    .map((pt, i) => {
      const next = points[(i + 1) % points.length];
      const energized = pt.node.status === 'COMPLETED';
      const active = pt.node.status === 'ACTIVE';
      const stroke = energized ? '#10b981' : active ? '#f59e0b' : '#334155';
      const strokeWidth = energized ? 3.2 : active ? 2.6 : 1.8;
      const dash = energized ? '' : 'stroke-dasharray="7 5"';
      const midX = Math.round((pt.x + next.x) / 2);
      const midY = Math.round((pt.y + next.y) / 2);
      return `
        <path d="M ${pt.x} ${pt.y} Q ${Math.round((midX + cx) * 0.5)} ${Math.round((midY + cy) * 0.5)} ${next.x} ${next.y}"
          fill="none" stroke="${stroke}" stroke-width="${strokeWidth}" ${dash} opacity="${energized ? 0.95 : 0.72}"/>
        <line x1="${pt.x}" y1="${pt.y}" x2="${cx}" y2="${cy}"
          stroke="${stroke}" stroke-width="1.2" stroke-dasharray="4 6" opacity="0.35"/>`;
    })
    .join('\n');

  const nodeMarkup = points
    .map(({ node, x, y }) => {
      const border = statusStrokeColor(node.status);
      const fill = statusFillColor(node.status);
      const barW = Math.round((112 * node.completionPct) / 100);
      return `
        <g>
          <rect x="${x - 66}" y="${y - 30}" width="132" height="60" rx="10" fill="${fill}" stroke="${border}" stroke-width="2.2"/>
          <circle cx="${x - 52}" cy="${y - 16}" r="5.5" fill="${border}"/>
          <text x="${x - 40}" y="${y - 12}" fill="#e2e8f0" font-family="monospace" font-size="11" font-weight="800">${escapeXml(`${node.step}. ${node.shortLabel}`)}</text>
          <text x="${x + 56}" y="${y - 12}" text-anchor="end" fill="${border}" font-family="monospace" font-size="11" font-weight="800">${node.completionPct}%</text>
          <rect x="${x - 56}" y="${y - 2}" width="112" height="6" rx="3" fill="#1e293b"/>
          <rect x="${x - 56}" y="${y - 2}" width="${barW}" height="6" rx="3" fill="${border}"/>
          <text x="${x}" y="${y + 18}" text-anchor="middle" fill="#94a3b8" font-family="system-ui, sans-serif" font-size="9.5">${escapeXml(node.status)}</text>
        </g>`;
    })
    .join('\n');

  const gaugeColor =
    circuit.completionPct >= 100
      ? '#10b981'
      : circuit.completionPct >= 50
        ? '#38bdf8'
        : '#f59e0b';

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 920 440" width="920" height="440">
  <defs>
    <pattern id="circuitGrid" width="24" height="24" patternUnits="userSpaceOnUse">
      <path d="M 24 0 L 0 0 0 24" fill="none" stroke="#1e293b" stroke-width="0.7"/>
    </pattern>
  </defs>
  <rect width="920" height="440" rx="14" fill="#020617"/>
  <rect x="10" y="10" width="900" height="420" rx="10" fill="#0b1220" stroke="#334155" stroke-width="1.5"/>
  <rect x="14" y="52" width="892" height="374" fill="url(#circuitGrid)" opacity="0.55"/>
  <rect x="10" y="10" width="900" height="42" rx="10" fill="#0f172a"/>
  <text x="26" y="36" fill="#f8fafc" font-family="system-ui, sans-serif" font-size="15" font-weight="800">${escapeXml(`${circuit.projectCode} · ${circuit.projectTitle}`)}</text>
  <text x="894" y="36" text-anchor="end" fill="#38bdf8" font-family="monospace" font-size="11" font-weight="700">${escapeXml(`${circuit.completedTasks}/${circuit.totalTasks} TASKS · ${circuit.completionPct}% COMPLETE`)}</text>
  <ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="none" stroke="#1e293b" stroke-width="2" stroke-dasharray="10 6"/>
  ${tracePaths}
  <circle cx="${cx}" cy="${cy}" r="74" fill="#020617" stroke="#334155" stroke-width="2"/>
  <circle cx="${cx}" cy="${cy}" r="${gaugeRadius}" fill="none" stroke="#1e293b" stroke-width="11"/>
  <circle cx="${cx}" cy="${cy}" r="${gaugeRadius}" fill="none" stroke="${gaugeColor}" stroke-width="11" stroke-linecap="round"
    stroke-dasharray="${gaugeCirc.toFixed(1)}" stroke-dashoffset="${dashOffset.toFixed(1)}" transform="rotate(-90 ${cx} ${cy})"/>
  <text x="${cx}" y="${cy - 4}" text-anchor="middle" fill="#f8fafc" font-family="monospace" font-size="30" font-weight="900">${circuit.completionPct}%</text>
  <text x="${cx}" y="${cy + 16}" text-anchor="middle" fill="${gaugeColor}" font-family="monospace" font-size="10.5" font-weight="700">${circuit.completedTasks}/${circuit.totalTasks} COMPLETE</text>
  <text x="${cx}" y="${cy + 32}" text-anchor="middle" fill="#94a3b8" font-family="monospace" font-size="9">${escapeXml(circuit.scope)}</text>
  ${nodeMarkup}
</svg>`;
}
