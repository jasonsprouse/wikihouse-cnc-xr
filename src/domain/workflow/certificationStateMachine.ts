import type { FabricationBayId } from '../makerspace/types';
import { CHASSIS_MATERIALS, ROBOT_DESIGNS } from '../robotics/robotCatalog';
import { WIKIHOUSE_DESIGNS } from '../skylark/presets';
import type { WorkspaceTab } from './unifiedPipeline';
import {
  evaluateProjectCircuit,
  type ProjectCircuitInput,
  type ProjectCircuitScope,
} from './projectCircuit';

export type CertificationFsmStateId =
  | 'S0_DESIGN_LOCKED'
  | 'S1_STOCK_STAGED'
  | 'S2_SHOP_FABRICATION'
  | 'S3_SAFETY_LOCKOUT'
  | 'S4_ASSEMBLY_TEST_QA'
  | 'S5_READY_TO_SIGN'
  | 'S6_CREDENTIAL_VERIFIED';

export type FsmNodeVisualStatus = 'PASSED' | 'CURRENT' | 'FAULT' | 'UPCOMING';
export type FsmEdgeVisualStatus = 'TRAVERSED' | 'ACTIVE_NEXT' | 'FAULT_TRIPPED' | 'PENDING';

export interface CertificationFsmNode {
  id: CertificationFsmStateId;
  code: string;
  label: string;
  detail: string;
  status: FsmNodeVisualStatus;
  completionPct: number;
  x: number; // Logical position on 920 x 440 schematic canvas
  y: number;
  targetTab: WorkspaceTab;
  targetBay?: FabricationBayId;
}

export interface CertificationFsmTransition {
  id: string;
  from: CertificationFsmStateId;
  to: CertificationFsmStateId;
  guardLabel: string;
  status: FsmEdgeVisualStatus;
  isFaultEdge?: boolean;
  isRecoveryEdge?: boolean;
}

export interface CertificationStateMachineModel {
  scope: ProjectCircuitScope;
  projectCode: string;
  projectTitle: string;
  subtitle: string;
  currentStateId: CertificationFsmStateId;
  completionPct: number;
  activeFaultReason: string | null;
  credentialSchema: string;
  nodes: CertificationFsmNode[];
  transitions: CertificationFsmTransition[];
}

export function evaluateCertificationStateMachine(
  input: ProjectCircuitInput,
  scope: ProjectCircuitScope
): CertificationStateMachineModel {
  const circuit = evaluateProjectCircuit(input, scope);
  const whDesign =
    WIKIHOUSE_DESIGNS.find((d) => d.id === input.activeWikihouseDesignId) ?? WIKIHOUSE_DESIGNS[3];
  const rbtDesign =
    ROBOT_DESIGNS.find((d) => d.id === input.activeRobotDesignId) ?? ROBOT_DESIGNS[2];
  const unit = input.robotFleet.activeUnit;
  const mat = CHASSIS_MATERIALS[unit.chassisMaterial];
  const isRebarH2 =
    input.activeRobotDesignId === 'RBT_REBAR_H2_ARM' ||
    unit.chassisMaterial === 'ASTM_A706_REBAR_TRUSS';

  const structuralErrors = input.cutList.allValidationIssues.filter(
    (i) => i.severity === 'ERROR'
  ).length;

  const rebarTrapReasons: string[] = [];
  if (isRebarH2 && input.rebarH2ArmCert.rebarGradeSelected === 'ASTM_A615_TRAP') {
    rebarTrapReasons.push('ASTM A615 brittle rebar trap');
  }
  if (isRebarH2 && input.rebarH2ArmCert.fuelCellBayVentilation === 'SOLID_ROOF_TRAP') {
    rebarTrapReasons.push('Solid H2 roof enclosure trap');
  }
  if (isRebarH2 && input.rebarH2ArmCert.h2LeakFaultInjected) {
    rebarTrapReasons.push('STM32 H2 leak solenoid cutoff');
  }
  if (isRebarH2 && input.rebarH2ArmCert.stackOverTempFaultInjected) {
    rebarTrapReasons.push('PEM stack over-temp cutoff');
  }
  if (isRebarH2 && input.rebarH2ArmCert.eStopFaultInjected) {
    rebarTrapReasons.push('Dual-channel E-Stop latched');
  }

  const criticalBayFaults = input.badges.reduce((acc, b) => acc + b.criticalFaults, 0);

  let activeFaultReason: string | null = null;
  if (scope === 'WIKIHOUSE') {
    if (structuralErrors > 0) {
      activeFaultReason = `${structuralErrors} Skylark structural span error(s)`;
    } else if (
      input.badges
        .filter((b) => ['ZONING_SAFETY', 'WOOD_CNC', 'WELDING', 'LASER'].includes(b.bayId))
        .some((b) => b.criticalFaults > 0)
    ) {
      activeFaultReason = 'Critical shop safety fault in WikiHouse bay';
    }
  } else if (scope === 'ROBOT') {
    if (rebarTrapReasons.length > 0) {
      activeFaultReason = rebarTrapReasons.join(' + ');
    } else if (criticalBayFaults > 0) {
      activeFaultReason = `${criticalBayFaults} critical safety fault(s) in robotics bay`;
    }
  } else {
    if (structuralErrors > 0) {
      activeFaultReason = `${structuralErrors} Skylark structural error(s)`;
    } else if (rebarTrapReasons.length > 0) {
      activeFaultReason = rebarTrapReasons.join(' + ');
    } else if (criticalBayFaults > 0) {
      activeFaultReason = `${criticalBayFaults} critical bay safety fault(s)`;
    }
  }

  // Derive stage completion percentages cleanly from the project's circuit nodes
  const getNodePct = (id: string) => circuit.nodes.find((n) => n.id === id)?.completionPct ?? 0;

  let designPct = 100;
  let stockPct = 0;
  let fabPct = 0;
  let qaPct = 0;
  let credSigned = false;
  let fabTargetBay: FabricationBayId = 'WOOD_CNC';
  let qaTargetBay: FabricationBayId | undefined;
  let qaTargetTab: WorkspaceTab = 'CUTLIST';
  let faultTargetTab: WorkspaceTab = 'XR_CNC_LAB';
  let faultTargetBay: FabricationBayId | undefined = 'WOOD_CNC';
  let credentialSchema = 'wikihouse-makerspace-master/1.0';

  if (scope === 'WIKIHOUSE') {
    designPct = getNodePct('WH_DESIGN');
    stockPct = getNodePct('WH_STOCK');
    fabPct = Math.round(
      (getNodePct('WH_ZONING') + getNodePct('WH_WOOD_CNC') + getNodePct('WH_METAL')) / 3
    );
    qaPct = getNodePct('WH_PACKETS');
    credSigned = input.hasSignedWikihouseCert || input.hasSignedMasterCert;
    fabTargetBay =
      getNodePct('WH_ZONING') < 100
        ? 'ZONING_SAFETY'
        : getNodePct('WH_WOOD_CNC') < 100
          ? 'WOOD_CNC'
          : 'LASER';
    qaTargetTab = 'CUTLIST';
    faultTargetTab = structuralErrors > 0 ? 'COMMUNITY' : 'XR_CNC_LAB';
    faultTargetBay = structuralErrors > 0 ? undefined : fabTargetBay;
    credentialSchema = 'wikihouse-cnc-cert/1.0';
  } else if (scope === 'ROBOT') {
    designPct = getNodePct('RBT_CONFIG');
    stockPct = getNodePct('RBT_STOCK');
    fabPct = getNodePct('RBT_FAB');
    const qaNodeId = isRebarH2 ? 'RBT_REBAR_H2' : 'RBT_ZONING';
    qaPct = Math.round(
      (getNodePct('RBT_ESD_ASM') + getNodePct('RBT_TEST_CELL') + getNodePct(qaNodeId)) / 3
    );
    credSigned = input.hasSignedRobotPassport;
    fabTargetBay = circuit.nodes.find((n) => n.id === 'RBT_FAB')?.targetBay ?? 'WELDING';
    qaTargetTab = 'XR_CNC_LAB';
    qaTargetBay =
      getNodePct('RBT_ESD_ASM') < 100
        ? 'ROBOT_ASSEMBLY'
        : getNodePct('RBT_TEST_CELL') < 100
          ? 'ROBOT_TESTING'
          : isRebarH2
            ? 'REBAR_H2_ARM'
            : 'ZONING_SAFETY';
    faultTargetTab = 'XR_CNC_LAB';
    faultTargetBay = rebarTrapReasons.length > 0 ? 'REBAR_H2_ARM' : qaTargetBay;
    credentialSchema = 'wikihouse-modular-robot-passport/1.0';
  } else {
    designPct = structuralErrors === 0 ? 100 : 40;
    stockPct = getNodePct('ALL_STOCK');
    fabPct = Math.round((getNodePct('ALL_CUT') + getNodePct('ALL_WELD_MACH')) / 2);
    qaPct = Math.round((getNodePct('ALL_VR_ASM') + getNodePct('ALL_TEST')) / 2);
    credSigned =
      (input.hasSignedMasterCert || input.hasSignedWikihouseCert) && input.hasSignedRobotPassport;
    fabTargetBay = circuit.nodes.find((n) => n.id === 'ALL_CUT')?.targetBay ?? 'ZONING_SAFETY';
    qaTargetTab = 'XR_CNC_LAB';
    qaTargetBay =
      getNodePct('ALL_VR_ASM') < 100
        ? 'ROBOT_ASSEMBLY'
        : circuit.nodes.find((n) => n.id === 'ALL_TEST')?.targetBay ?? 'REBAR_H2_ARM';
    faultTargetTab = structuralErrors > 0 ? 'COMMUNITY' : 'XR_CNC_LAB';
    faultTargetBay =
      structuralErrors > 0
        ? undefined
        : rebarTrapReasons.length > 0
          ? 'REBAR_H2_ARM'
          : fabTargetBay;
    credentialSchema = 'wikihouse-makerspace-master/1.0 + robot-passport/1.0';
  }

  const readyToSign =
    !activeFaultReason && designPct >= 100 && stockPct >= 100 && fabPct >= 100 && qaPct >= 100;

  let currentStateId: CertificationFsmStateId;
  if (activeFaultReason) {
    currentStateId = 'S3_SAFETY_LOCKOUT';
  } else if (credSigned && readyToSign) {
    currentStateId = 'S6_CREDENTIAL_VERIFIED';
  } else if (readyToSign) {
    currentStateId = 'S5_READY_TO_SIGN';
  } else if (designPct < 100) {
    currentStateId = 'S0_DESIGN_LOCKED';
  } else if (stockPct < 100) {
    currentStateId = 'S1_STOCK_STAGED';
  } else if (fabPct < 100) {
    currentStateId = 'S2_SHOP_FABRICATION';
  } else {
    currentStateId = 'S4_ASSEMBLY_TEST_QA';
  }

  const stateOrder: CertificationFsmStateId[] = [
    'S0_DESIGN_LOCKED',
    'S1_STOCK_STAGED',
    'S2_SHOP_FABRICATION',
    'S4_ASSEMBLY_TEST_QA',
    'S5_READY_TO_SIGN',
    'S6_CREDENTIAL_VERIFIED',
  ];
  const currentLinearIdx = stateOrder.indexOf(currentStateId);

  const statusForLinear = (
    id: CertificationFsmStateId,
    pct: number
  ): FsmNodeVisualStatus => {
    if (currentStateId === id) return 'CURRENT';
    const idx = stateOrder.indexOf(id);
    if (pct >= 100 && (currentLinearIdx === -1 || idx < currentLinearIdx)) return 'PASSED';
    if (id === 'S6_CREDENTIAL_VERIFIED' && credSigned) return 'PASSED';
    return 'UPCOMING';
  };

  const s0Detail =
    scope === 'WIKIHOUSE'
      ? `${whDesign.code} · ${whDesign.sizeLabel}`
      : scope === 'ROBOT'
        ? `${rbtDesign.code} · ${mat.shortLabel}`
        : `${whDesign.code} + ${rbtDesign.code}`;

  const s2Detail =
    scope === 'WIKIHOUSE'
      ? 'Bays 1, 2 (CNC), 3/4 (Steel)'
      : scope === 'ROBOT'
        ? isRebarH2
          ? 'Bay 3 A706 Weld · Bay 4 1/4" Laser · Bay 5 Slew'
          : 'Chassis CNC / Laser / Turning Bays'
        : 'Bays 1–5 Cut, Weld & Machining';

  const s4Detail =
    scope === 'WIKIHOUSE'
      ? 'Caliper ±0.25 mm + G-Code Packets'
      : scope === 'ROBOT'
        ? isRebarH2
          ? 'Bay 6 ESD · Bay 7 ISO · Bay 8 H2 Loop'
          : 'Bay 6 ESD Bench · Bay 7 ISO Test Cell'
        : 'Bay 6 ESD · Bay 7 Test · Bay 8 H2 Loop';

  const nodes: CertificationFsmNode[] = [
    {
      id: 'S0_DESIGN_LOCKED',
      code: 'S0',
      label: 'Design Locked',
      detail: s0Detail,
      status: statusForLinear('S0_DESIGN_LOCKED', designPct),
      completionPct: designPct,
      x: 110,
      y: 132,
      targetTab: scope === 'ROBOT' ? 'ROBOT_DESIGN' : 'COMMUNITY',
    },
    {
      id: 'S1_STOCK_STAGED',
      code: 'S1',
      label: 'Stock Staged',
      detail: `Makerspace staging (${stockPct}%)`,
      status: statusForLinear('S1_STOCK_STAGED', stockPct),
      completionPct: stockPct,
      x: 342,
      y: 132,
      targetTab: 'MAKERSPACE',
    },
    {
      id: 'S2_SHOP_FABRICATION',
      code: 'S2',
      label: 'VR Fabrication',
      detail: s2Detail,
      status: statusForLinear('S2_SHOP_FABRICATION', fabPct),
      completionPct: fabPct,
      x: 574,
      y: 132,
      targetTab: 'XR_CNC_LAB',
      targetBay: fabTargetBay,
    },
    {
      id: 'S4_ASSEMBLY_TEST_QA',
      code: 'S4',
      label: scope === 'WIKIHOUSE' ? 'QA & Packets' : 'VR Assy & Test',
      detail: s4Detail,
      status: statusForLinear('S4_ASSEMBLY_TEST_QA', qaPct),
      completionPct: qaPct,
      x: 806,
      y: 132,
      targetTab: qaTargetTab,
      targetBay: qaTargetBay,
    },
    {
      id: 'S3_SAFETY_LOCKOUT',
      code: 'FAULT',
      label: 'Safety Lockout',
      detail: activeFaultReason ?? 'Armed: A615 / Solid Roof / PVC / E-Stop / Leak',
      status: activeFaultReason ? 'FAULT' : 'UPCOMING',
      completionPct: activeFaultReason ? 0 : 100,
      x: 460,
      y: 258,
      targetTab: faultTargetTab,
      targetBay: faultTargetBay,
    },
    {
      id: 'S5_READY_TO_SIGN',
      code: 'S5',
      label: 'Gate Pass >=85%',
      detail: readyToSign ? '0 critical faults · ready to sign' : 'Requires >=85% & 0 faults',
      status: statusForLinear('S5_READY_TO_SIGN', readyToSign ? 100 : 0),
      completionPct: readyToSign ? 100 : Math.min(95, circuit.completionPct),
      x: 740,
      y: 374,
      targetTab: 'CERTIFICATE',
    },
    {
      id: 'S6_CREDENTIAL_VERIFIED',
      code: 'CERT',
      label: 'Verified VC',
      detail: credSigned ? `Signed · ${credentialSchema}` : 'SHA-256 / W3C VC Target',
      status: credSigned ? 'PASSED' : currentStateId === 'S6_CREDENTIAL_VERIFIED' ? 'CURRENT' : 'UPCOMING',
      completionPct: credSigned ? 100 : 0,
      x: 200,
      y: 374,
      targetTab: 'CERTIFICATE',
    },
  ];

  const edgeStatus = (
    fromDone: boolean,
    isNextTarget: boolean
  ): FsmEdgeVisualStatus => {
    if (fromDone) return 'TRAVERSED';
    if (isNextTarget) return 'ACTIVE_NEXT';
    return 'PENDING';
  };

  const transitions: CertificationFsmTransition[] = [
    {
      id: 'T0_1',
      from: 'S0_DESIGN_LOCKED',
      to: 'S1_STOCK_STAGED',
      guardLabel: '0 spec errors',
      status: edgeStatus(designPct >= 100 && stockPct > 0, currentStateId === 'S0_DESIGN_LOCKED'),
    },
    {
      id: 'T1_2',
      from: 'S1_STOCK_STAGED',
      to: 'S2_SHOP_FABRICATION',
      guardLabel: 'stock 100%',
      status: edgeStatus(stockPct >= 100 && fabPct > 0, currentStateId === 'S1_STOCK_STAGED'),
    },
    {
      id: 'T2_4',
      from: 'S2_SHOP_FABRICATION',
      to: 'S4_ASSEMBLY_TEST_QA',
      guardLabel: 'fab >= 85%',
      status: edgeStatus(fabPct >= 100 && qaPct > 0, currentStateId === 'S2_SHOP_FABRICATION'),
    },
    {
      id: 'T4_5',
      from: 'S4_ASSEMBLY_TEST_QA',
      to: 'S5_READY_TO_SIGN',
      guardLabel: 'QA & test pass',
      status: edgeStatus(readyToSign, currentStateId === 'S4_ASSEMBLY_TEST_QA'),
    },
    {
      id: 'T5_6',
      from: 'S5_READY_TO_SIGN',
      to: 'S6_CREDENTIAL_VERIFIED',
      guardLabel: 'sign SHA-256',
      status: edgeStatus(credSigned, currentStateId === 'S5_READY_TO_SIGN'),
    },
    {
      id: 'T2_FAULT',
      from: 'S2_SHOP_FABRICATION',
      to: 'S3_SAFETY_LOCKOUT',
      guardLabel: 'trap / fault',
      status: activeFaultReason ? 'FAULT_TRIPPED' : 'PENDING',
      isFaultEdge: true,
    },
    {
      id: 'T4_FAULT',
      from: 'S4_ASSEMBLY_TEST_QA',
      to: 'S3_SAFETY_LOCKOUT',
      guardLabel: 'A615 / H2 / E-stop',
      status: activeFaultReason && rebarTrapReasons.length > 0 ? 'FAULT_TRIPPED' : 'PENDING',
      isFaultEdge: true,
    },
    {
      id: 'T_FAULT_RECOVER',
      from: 'S3_SAFETY_LOCKOUT',
      to: 'S2_SHOP_FABRICATION',
      guardLabel: 'remediate & reset',
      status: activeFaultReason ? 'ACTIVE_NEXT' : 'PENDING',
      isRecoveryEdge: true,
    },
  ];

  return {
    scope,
    projectCode: circuit.projectCode,
    projectTitle: circuit.projectTitle,
    subtitle: `${circuit.subtitle} · State: ${currentStateId}`,
    currentStateId,
    completionPct: circuit.completionPct,
    activeFaultReason,
    credentialSchema,
    nodes,
    transitions,
  };
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function fsmNodeStroke(status: FsmNodeVisualStatus): string {
  if (status === 'PASSED') return '#10b981';
  if (status === 'CURRENT') return '#f59e0b';
  if (status === 'FAULT') return '#ef4444';
  return '#475569';
}

export function fsmNodeFill(status: FsmNodeVisualStatus): string {
  if (status === 'PASSED') return '#052e16';
  if (status === 'CURRENT') return '#451a03';
  if (status === 'FAULT') return '#450a0a';
  return '#0f172a';
}

export function fsmEdgeColor(status: FsmEdgeVisualStatus, isFault?: boolean): string {
  if (status === 'FAULT_TRIPPED') return '#ef4444';
  if (status === 'TRAVERSED') return '#10b981';
  if (status === 'ACTIVE_NEXT') return '#f59e0b';
  return isFault ? '#7f1d1d' : '#334155';
}

export function renderCertificationStateDiagramSvg(
  fsm: CertificationStateMachineModel
): string {
  const byId = new Map(fsm.nodes.map((n) => [n.id, n]));

  const edgesMarkup = fsm.transitions
    .map((tr) => {
      const from = byId.get(tr.from);
      const to = byId.get(tr.to);
      if (!from || !to) return '';
      const color = fsmEdgeColor(tr.status, tr.isFaultEdge);
      const marker =
        tr.status === 'FAULT_TRIPPED'
          ? 'url(#fsmArrowRed)'
          : tr.status === 'TRAVERSED'
            ? 'url(#fsmArrowGreen)'
            : tr.status === 'ACTIVE_NEXT'
              ? 'url(#fsmArrowAmber)'
              : 'url(#fsmArrowSlate)';

      let d = '';
      let lx = (from.x + to.x) / 2;
      let ly = (from.y + to.y) / 2 - 12;

      if (tr.id === 'T4_5') {
        d = `M ${from.x + 16} ${from.y + 36} Q 848 256 ${to.x + 48} ${to.y - 38}`;
        lx = 816;
        ly = 258;
      } else if (tr.id === 'T5_6') {
        d = `M ${from.x - 82} ${from.y} L ${to.x + 86} ${to.y}`;
        lx = 470;
        ly = 374;
      } else if (tr.id === 'T2_FAULT') {
        d = `M ${from.x - 8} ${from.y + 36} Q 545 198 ${to.x + 44} ${to.y - 36}`;
        lx = 556;
        ly = 198;
      } else if (tr.id === 'T4_FAULT') {
        d = `M ${from.x - 46} ${from.y + 36} Q 668 212 ${to.x + 84} ${to.y - 12}`;
        lx = 668;
        ly = 212;
      } else if (tr.id === 'T_FAULT_RECOVER') {
        d = `M ${from.x - 24} ${from.y - 36} Q 430 194 ${to.x - 58} ${to.y + 38}`;
        lx = 420;
        ly = 194;
      } else {
        d = `M ${from.x + 82} ${from.y} L ${to.x - 86} ${to.y}`;
        lx = (from.x + to.x) / 2;
        ly = 80;
      }

      const dashed = tr.status === 'TRAVERSED' ? '' : 'stroke-dasharray="6 4"';
      const topTick =
        tr.id === 'T0_1' || tr.id === 'T1_2' || tr.id === 'T2_4'
          ? `<line x1="${lx}" y1="${ly + 10}" x2="${lx}" y2="${from.y - 4}" stroke="${color}" stroke-width="1" opacity="0.65"/>`
          : '';
      return `
        <path d="${d}" fill="none" stroke="${color}" stroke-width="${tr.status === 'TRAVERSED' || tr.status === 'FAULT_TRIPPED' ? 3 : 2.2}" ${dashed} marker-end="${marker}"/>
        ${topTick}
        <rect x="${lx - 52}" y="${ly - 10}" width="104" height="18" rx="4" fill="#020617" stroke="${color}" stroke-width="0.9" opacity="0.95"/>
        <text x="${lx}" y="${ly + 2}" text-anchor="middle" fill="${color}" font-family="monospace" font-size="9" font-weight="700">${escapeXml(tr.guardLabel)}</text>`;
    })
    .join('\n');

  const nodesMarkup = fsm.nodes
    .map((n) => {
      const border = fsmNodeStroke(n.status);
      const fill = fsmNodeFill(n.status);
      const w = 160;
      const h = 68;
      return `
        <g>
          <rect x="${n.x - w / 2}" y="${n.y - h / 2}" width="${w}" height="${h}" rx="12" fill="${fill}" stroke="${border}" stroke-width="${n.status === 'CURRENT' || n.status === 'FAULT' ? 3 : 2}"/>
          <rect x="${n.x - w / 2 + 10}" y="${n.y - h / 2 + 8}" width="44" height="17" rx="4" fill="${border}"/>
          <text x="${n.x - w / 2 + 32}" y="${n.y - h / 2 + 20}" text-anchor="middle" fill="#020617" font-family="monospace" font-size="10" font-weight="900">${escapeXml(n.code)}</text>
          <text x="${n.x + w / 2 - 10}" y="${n.y - h / 2 + 20}" text-anchor="end" fill="${border}" font-family="monospace" font-size="10.5" font-weight="800">${n.completionPct}%</text>
          <text x="${n.x}" y="${n.y + 5}" text-anchor="middle" fill="#f8fafc" font-family="system-ui, sans-serif" font-size="12" font-weight="800">${escapeXml(n.label)}</text>
          <text x="${n.x}" y="${n.y + 23}" text-anchor="middle" fill="#94a3b8" font-family="monospace" font-size="9">${escapeXml(n.detail.slice(0, 28))}</text>
        </g>`;
    })
    .join('\n');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 920 440" width="920" height="440">
  <defs>
    <pattern id="fsmGrid" width="24" height="24" patternUnits="userSpaceOnUse">
      <path d="M 24 0 L 0 0 0 24" fill="none" stroke="#1e293b" stroke-width="0.7"/>
    </pattern>
    <marker id="fsmArrowGreen" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="#10b981"/>
    </marker>
    <marker id="fsmArrowAmber" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="#f59e0b"/>
    </marker>
    <marker id="fsmArrowRed" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="#ef4444"/>
    </marker>
    <marker id="fsmArrowSlate" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="#475569"/>
    </marker>
  </defs>
  <rect width="920" height="440" rx="14" fill="#020617"/>
  <rect x="10" y="10" width="900" height="420" rx="10" fill="#0b1220" stroke="#334155" stroke-width="1.5"/>
  <rect x="14" y="52" width="892" height="374" fill="url(#fsmGrid)" opacity="0.55"/>
  <rect x="10" y="10" width="900" height="42" rx="10" fill="#0f172a"/>
  <text x="26" y="36" fill="#f8fafc" font-family="system-ui, sans-serif" font-size="14.5" font-weight="800">${escapeXml(`CERTIFICATION STATE MACHINE · ${fsm.projectCode} (${fsm.projectTitle})`)}</text>
  <text x="894" y="36" text-anchor="end" fill="${fsm.activeFaultReason ? '#ef4444' : '#38bdf8'}" font-family="monospace" font-size="11" font-weight="700">${escapeXml(`STATE: ${fsm.currentStateId} · ${fsm.completionPct}%`)}</text>
  ${edgesMarkup}
  ${nodesMarkup}
</svg>`;
}
