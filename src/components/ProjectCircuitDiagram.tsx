import {
  Activity,
  ArrowRight,
  CheckCircle2,
  Cpu,
  Download,
  Eye,
  GitBranch,
  ShieldAlert,
  X,
} from 'lucide-react';
import {
  fsmEdgeColor,
  fsmNodeFill,
  fsmNodeStroke,
  renderCertificationStateDiagramSvg,
  type CertificationFsmNode,
  type CertificationStateMachineModel,
} from '../domain/workflow/certificationStateMachine';
import {
  computeCircuitLayout,
  renderProjectCircuitSvg,
  type CircuitNodeStatus,
  type CircuitTaskNode,
  type ProjectCircuitModel,
  type ProjectCircuitScope,
} from '../domain/workflow/projectCircuit';
import { triggerBrowserDownload } from '../domain/exporters/csvJsonExporter';
import { ROBOT_DESIGNS } from '../domain/robotics/robotCatalog';
import { WIKIHOUSE_DESIGNS } from '../domain/skylark/presets';
import { useAppStore } from '../state/useAppStore';

function nodeStroke(status: CircuitNodeStatus): string {
  if (status === 'COMPLETED') return '#10b981';
  if (status === 'ACTIVE') return '#f59e0b';
  if (status === 'BLOCKED') return '#ef4444';
  return '#475569';
}

function nodeFill(status: CircuitNodeStatus): string {
  if (status === 'COMPLETED') return '#052e16';
  if (status === 'ACTIVE') return '#451a03';
  if (status === 'BLOCKED') return '#450a0a';
  return '#0f172a';
}

function MiniRing({ pct, color }: { pct: number; color: string }) {
  const r = 7;
  const c = 2 * Math.PI * r;
  const offset = c * (1 - pct / 100);
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" className="shrink-0">
      <circle cx="9" cy="9" r={r} fill="none" stroke="#1e293b" strokeWidth="2.4" />
      <circle
        cx="9"
        cy="9"
        r={r}
        fill="none"
        stroke={color}
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={offset}
        transform="rotate(-90 9 9)"
      />
    </svg>
  );
}

/**
 * Compact dual-ring button embedded in the global top Pipeline Ribbon
 * showing live WikiHouse % and Robot % completion and toggling Circuit % / State FSM views.
 */
export function CircuitRibbonTrigger() {
  const getProjectCircuit = useAppStore((s) => s.getProjectCircuit);
  const showCircuitOverlay = useAppStore((s) => s.showCircuitOverlay);
  const circuitViewMode = useAppStore((s) => s.circuitViewMode);
  const setCircuitViewMode = useAppStore((s) => s.setCircuitViewMode);
  const setActiveCircuitScope = useAppStore((s) => s.setActiveCircuitScope);
  const setShowCircuitOverlay = useAppStore((s) => s.setShowCircuitOverlay);

  const whCircuit = getProjectCircuit('WIKIHOUSE');
  const rbtCircuit = getProjectCircuit('ROBOT');

  const openScope = (scope: ProjectCircuitScope, mode: 'CIRCUIT' | 'STATE_MACHINE' = 'CIRCUIT') => {
    setActiveCircuitScope(scope);
    setCircuitViewMode(mode);
    setShowCircuitOverlay(true);
  };

  return (
    <div className="flex items-center gap-1">
      <button
        type="button"
        onClick={() => openScope('WIKIHOUSE', 'CIRCUIT')}
        title={`WikiHouse Circuit: ${whCircuit.projectCode} — ${whCircuit.completionPct}% (${whCircuit.completedTasks}/${whCircuit.totalTasks} tasks)`}
        className="flex items-center gap-1 rounded-md border border-amber-500/40 bg-amber-950/35 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-200 transition hover:border-amber-400 hover:bg-amber-500/20"
      >
        <MiniRing pct={whCircuit.completionPct} color={whCircuit.completionPct >= 100 ? '#10b981' : '#f59e0b'} />
        <span>{whCircuit.projectCode} {whCircuit.completionPct}%</span>
      </button>

      <button
        type="button"
        onClick={() => openScope('ROBOT', 'CIRCUIT')}
        title={`Robot Circuit: ${rbtCircuit.projectCode} — ${rbtCircuit.completionPct}% (${rbtCircuit.completedTasks}/${rbtCircuit.totalTasks} tasks)`}
        className="flex items-center gap-1 rounded-md border border-cyan-500/40 bg-cyan-950/35 px-1.5 py-0.5 font-mono text-[10px] font-bold text-cyan-200 transition hover:border-cyan-400 hover:bg-cyan-500/20"
      >
        <MiniRing pct={rbtCircuit.completionPct} color={rbtCircuit.completionPct >= 100 ? '#10b981' : '#38bdf8'} />
        <span>{rbtCircuit.projectCode} {rbtCircuit.completionPct}%</span>
      </button>

      <button
        type="button"
        onClick={() => {
          if (showCircuitOverlay && circuitViewMode === 'CIRCUIT') {
            setShowCircuitOverlay(false);
          } else {
            setCircuitViewMode('CIRCUIT');
            setShowCircuitOverlay(true);
          }
        }}
        className={`flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-[10px] font-bold transition ${
          showCircuitOverlay && circuitViewMode === 'CIRCUIT'
            ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
            : 'border-slate-700 bg-slate-900 text-slate-200 hover:border-cyan-500/60 hover:text-cyan-200'
        }`}
      >
        <Activity className="h-3 w-3" />
        <span>Circuit</span>
      </button>

      <button
        type="button"
        onClick={() => {
          if (showCircuitOverlay && circuitViewMode === 'STATE_MACHINE') {
            setShowCircuitOverlay(false);
          } else {
            setCircuitViewMode('STATE_MACHINE');
            setShowCircuitOverlay(true);
          }
        }}
        title="Open Per-House & Per-Robot Certification State-Change Diagram (FSM)"
        className={`flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-[10px] font-bold transition ${
          showCircuitOverlay && circuitViewMode === 'STATE_MACHINE'
            ? 'border-amber-400 bg-amber-500/20 text-amber-200'
            : 'border-slate-700 bg-slate-900 text-slate-200 hover:border-amber-400/60 hover:text-amber-200'
        }`}
      >
        <GitBranch className="h-3 w-3" />
        <span>State FSM</span>
      </button>
    </div>
  );
}

interface InteractiveCircuitSvgProps {
  circuit: ProjectCircuitModel;
  onSelectNode: (node: CircuitTaskNode) => void;
}

function InteractiveCircuitSvg({ circuit, onSelectNode }: InteractiveCircuitSvgProps) {
  const cx = 460;
  const cy = 236;
  const rx = 328;
  const ry = 142;
  const points = computeCircuitLayout(circuit.nodes, cx, cy, rx, ry);

  const gaugeRadius = 62;
  const gaugeCirc = 2 * Math.PI * gaugeRadius;
  const dashOffset = gaugeCirc * (1 - circuit.completionPct / 100);
  const gaugeColor =
    circuit.completionPct >= 100
      ? '#10b981'
      : circuit.completionPct >= 50
        ? '#38bdf8'
        : '#f59e0b';

  return (
    <svg
      viewBox="0 0 920 440"
      className="h-auto w-full select-none rounded-xl border border-slate-800 bg-[#020617] shadow-2xl"
      role="img"
      aria-label={`${circuit.projectTitle} Circuit Task Diagram — ${circuit.completionPct}% complete`}
    >
      <defs>
        <pattern id="uiCircuitGrid" width="24" height="24" patternUnits="userSpaceOnUse">
          <path d="M 24 0 L 0 0 0 24" fill="none" stroke="#1e293b" strokeWidth="0.7" />
        </pattern>
      </defs>

      <rect width="920" height="440" rx="14" fill="#020617" />
      <rect x="10" y="10" width="900" height="420" rx="10" fill="#0b1220" stroke="#334155" strokeWidth="1.5" />
      <rect x="14" y="52" width="892" height="374" fill="url(#uiCircuitGrid)" opacity="0.55" />

      <rect x="10" y="10" width="900" height="42" rx="10" fill="#0f172a" />
      <text x="26" y="36" fill="#f8fafc" fontFamily="system-ui, sans-serif" fontSize="15" fontWeight="800">
        {circuit.projectCode} · {circuit.projectTitle}
      </text>
      <text x="894" y="36" textAnchor="end" fill="#38bdf8" fontFamily="monospace" fontSize="11" fontWeight="700">
        {circuit.completedTasks}/{circuit.totalTasks} TASKS · {circuit.completionPct}% COMPLETE
      </text>

      <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill="none" stroke="#1e293b" strokeWidth="2" strokeDasharray="10 6" />

      {points.map((pt, idx) => {
        const next = points[(idx + 1) % points.length];
        const energized = pt.node.status === 'COMPLETED';
        const active = pt.node.status === 'ACTIVE';
        const blocked = pt.node.status === 'BLOCKED';
        const stroke = blocked ? '#ef4444' : energized ? '#10b981' : active ? '#f59e0b' : '#334155';
        const midX = Math.round((pt.x + next.x) / 2);
        const midY = Math.round((pt.y + next.y) / 2);
        const ctrlX = Math.round((midX + cx) * 0.5);
        const ctrlY = Math.round((midY + cy) * 0.5);
        return (
          <g key={`trace-${pt.node.id}`}>
            <path
              d={`M ${pt.x} ${pt.y} Q ${ctrlX} ${ctrlY} ${next.x} ${next.y}`}
              fill="none"
              stroke={stroke}
              strokeWidth={energized ? 3.2 : active || blocked ? 2.6 : 1.8}
              strokeDasharray={energized ? undefined : '7 5'}
              opacity={energized ? 0.95 : 0.72}
            />
            <line
              x1={pt.x}
              y1={pt.y}
              x2={cx}
              y2={cy}
              stroke={stroke}
              strokeWidth="1.2"
              strokeDasharray="4 6"
              opacity="0.35"
            />
          </g>
        );
      })}

      <circle cx={cx} cy={cy} r="76" fill="#020617" stroke="#334155" strokeWidth="2" />
      <circle cx={cx} cy={cy} r={gaugeRadius} fill="none" stroke="#1e293b" strokeWidth="11" />
      <circle
        cx={cx}
        cy={cy}
        r={gaugeRadius}
        fill="none"
        stroke={gaugeColor}
        strokeWidth="11"
        strokeLinecap="round"
        strokeDasharray={gaugeCirc}
        strokeDashoffset={dashOffset}
        transform={`rotate(-90 ${cx} ${cy})`}
      />
      <text x={cx} y={cy - 4} textAnchor="middle" fill="#f8fafc" fontFamily="monospace" fontSize="30" fontWeight="900">
        {circuit.completionPct}%
      </text>
      <text x={cx} y={cy + 16} textAnchor="middle" fill={gaugeColor} fontFamily="monospace" fontSize="10.5" fontWeight="700">
        {circuit.completedTasks}/{circuit.totalTasks} COMPLETE
      </text>
      <text x={cx} y={cy + 32} textAnchor="middle" fill="#94a3b8" fontFamily="monospace" fontSize="9">
        {circuit.scope} CIRCUIT
      </text>

      {points.map(({ node, x, y }) => {
        const border = nodeStroke(node.status);
        const fill = nodeFill(node.status);
        const barW = Math.round((112 * node.completionPct) / 100);
        return (
          <g
            key={node.id}
            onClick={() => onSelectNode(node)}
            className="cursor-pointer transition-opacity hover:opacity-95"
          >
            <title>{`${node.title} (${node.completionPct}%) — ${node.detail}. Click to open station.`}</title>
            <rect
              x={x - 66}
              y={y - 30}
              width="132"
              height="60"
              rx="10"
              fill={fill}
              stroke={border}
              strokeWidth={node.status === 'ACTIVE' || node.status === 'BLOCKED' ? 2.8 : 2.1}
            />
            <circle cx={x - 52} cy={y - 16} r="5.5" fill={border} />
            <text x={x - 41} y={y - 12} fill="#e2e8f0" fontFamily="monospace" fontSize="11" fontWeight="800">
              {node.step}. {node.shortLabel}
            </text>
            <text x={x + 56} y={y - 12} textAnchor="end" fill={border} fontFamily="monospace" fontSize="11" fontWeight="800">
              {node.completionPct}%
            </text>
            <rect x={x - 56} y={y - 2} width="112" height="6" rx="3" fill="#1e293b" />
            <rect x={x - 56} y={y - 2} width={barW} height="6" rx="3" fill={border} />
            <text x={x} y={y + 18} textAnchor="middle" fill="#cbd5e1" fontFamily="system-ui, sans-serif" fontSize="9.5" fontWeight="600">
              {node.status === 'COMPLETED'
                ? '✓ VERIFIED'
                : node.status === 'BLOCKED'
                  ? '⚠ SAFETY TRAP'
                  : node.status === 'ACTIVE'
                    ? '▶ NEXT TASK'
                    : 'QUEUED'}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function InteractiveStateMachineSvg({
  fsm,
  onSelectState,
}: {
  fsm: CertificationStateMachineModel;
  onSelectState: (node: CertificationFsmNode) => void;
}) {
  const byId = new Map(fsm.nodes.map((n) => [n.id, n]));

  return (
    <svg
      viewBox="0 0 920 440"
      className="h-auto w-full select-none rounded-xl border border-slate-800 bg-[#020617] shadow-2xl"
      role="img"
      aria-label={`${fsm.projectTitle} Certification State-Change Diagram — Current State ${fsm.currentStateId}`}
    >
      <defs>
        <pattern id="uiFsmGrid" width="24" height="24" patternUnits="userSpaceOnUse">
          <path d="M 24 0 L 0 0 0 24" fill="none" stroke="#1e293b" strokeWidth="0.7" />
        </pattern>
        <marker id="uiFsmGreen" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
          <path d="M 0 1 L 10 5 L 0 9 z" fill="#10b981" />
        </marker>
        <marker id="uiFsmAmber" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
          <path d="M 0 1 L 10 5 L 0 9 z" fill="#f59e0b" />
        </marker>
        <marker id="uiFsmRed" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
          <path d="M 0 1 L 10 5 L 0 9 z" fill="#ef4444" />
        </marker>
        <marker id="uiFsmSlate" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
          <path d="M 0 1 L 10 5 L 0 9 z" fill="#475569" />
        </marker>
      </defs>

      <rect width="920" height="440" rx="14" fill="#020617" />
      <rect x="10" y="10" width="900" height="420" rx="10" fill="#0b1220" stroke="#334155" strokeWidth="1.5" />
      <rect x="14" y="52" width="892" height="374" fill="url(#uiFsmGrid)" opacity="0.55" />

      <rect x="10" y="10" width="900" height="42" rx="10" fill="#0f172a" />
      <text x="26" y="36" fill="#f8fafc" fontFamily="system-ui, sans-serif" fontSize="14.5" fontWeight="800">
        CERTIFICATION STATE MACHINE · {fsm.projectCode} ({fsm.projectTitle})
      </text>
      <text
        x="894"
        y="36"
        textAnchor="end"
        fill={fsm.activeFaultReason ? '#ef4444' : '#38bdf8'}
        fontFamily="monospace"
        fontSize="11"
        fontWeight="700"
      >
        STATE: {fsm.currentStateId} · {fsm.completionPct}%
      </text>

      {fsm.transitions.map((tr) => {
        const from = byId.get(tr.from);
        const to = byId.get(tr.to);
        if (!from || !to) return null;
        const color = fsmEdgeColor(tr.status, tr.isFaultEdge);
        const marker =
          tr.status === 'FAULT_TRIPPED'
            ? 'url(#uiFsmRed)'
            : tr.status === 'TRAVERSED'
              ? 'url(#uiFsmGreen)'
              : tr.status === 'ACTIVE_NEXT'
                ? 'url(#uiFsmAmber)'
                : 'url(#uiFsmSlate)';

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

        const isTopLinear = tr.id === 'T0_1' || tr.id === 'T1_2' || tr.id === 'T2_4';

        return (
          <g key={tr.id}>
            <path
              d={d}
              fill="none"
              stroke={color}
              strokeWidth={tr.status === 'TRAVERSED' || tr.status === 'FAULT_TRIPPED' ? 3 : 2.2}
              strokeDasharray={tr.status === 'TRAVERSED' ? undefined : '6 4'}
              markerEnd={marker}
            />
            {isTopLinear && (
              <line x1={lx} y1={ly + 10} x2={lx} y2={from.y - 4} stroke={color} strokeWidth="1" opacity="0.65" />
            )}
            <rect
              x={lx - 54}
              y={ly - 10}
              width="108"
              height="18"
              rx="4"
              fill="#020617"
              stroke={color}
              strokeWidth="0.9"
              opacity="0.96"
            />
            <text
              x={lx}
              y={ly + 2}
              textAnchor="middle"
              fill={color}
              fontFamily="monospace"
              fontSize="9"
              fontWeight="700"
            >
              {tr.guardLabel}
            </text>
          </g>
        );
      })}

      {fsm.nodes.map((n) => {
        const border = fsmNodeStroke(n.status);
        const fill = fsmNodeFill(n.status);
        const w = 160;
        const h = 68;
        return (
          <g
            key={n.id}
            onClick={() => onSelectState(n)}
            className="cursor-pointer transition-opacity hover:opacity-95"
          >
            <title>{`${n.code} ${n.label} (${n.completionPct}%) — ${n.detail}. Click to jump to station.`}</title>
            <rect
              x={n.x - w / 2}
              y={n.y - h / 2}
              width={w}
              height={h}
              rx="12"
              fill={fill}
              stroke={border}
              strokeWidth={n.status === 'CURRENT' || n.status === 'FAULT' ? 3 : 2}
            />
            <rect x={n.x - w / 2 + 10} y={n.y - h / 2 + 8} width="46" height="17" rx="4" fill={border} />
            <text
              x={n.x - w / 2 + 33}
              y={n.y - h / 2 + 20}
              textAnchor="middle"
              fill="#020617"
              fontFamily="monospace"
              fontSize="10"
              fontWeight="900"
            >
              {n.code}
            </text>
            <text
              x={n.x + w / 2 - 10}
              y={n.y - h / 2 + 20}
              textAnchor="end"
              fill={border}
              fontFamily="monospace"
              fontSize="10.5"
              fontWeight="800"
            >
              {n.completionPct}%
            </text>
            <text
              x={n.x}
              y={n.y + 5}
              textAnchor="middle"
              fill="#f8fafc"
              fontFamily="system-ui, sans-serif"
              fontSize="12"
              fontWeight="800"
            >
              {n.label}
            </text>
            <text
              x={n.x}
              y={n.y + 23}
              textAnchor="middle"
              fill="#94a3b8"
              fontFamily="monospace"
              fontSize="9"
            >
              {n.detail.length > 29 ? `${n.detail.slice(0, 28)}…` : n.detail}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

interface ProjectCircuitPanelProps {
  compact?: boolean;
  onClose?: () => void;
}

export function ProjectCircuitPanel({ compact = false, onClose }: ProjectCircuitPanelProps) {
  const activeCircuitScope = useAppStore((s) => s.activeCircuitScope);
  const setActiveCircuitScope = useAppStore((s) => s.setActiveCircuitScope);
  const circuitViewMode = useAppStore((s) => s.circuitViewMode);
  const setCircuitViewMode = useAppStore((s) => s.setCircuitViewMode);
  const showVrCircuitBoard = useAppStore((s) => s.showVrCircuitBoard);
  const toggleVrCircuitBoard = useAppStore((s) => s.toggleVrCircuitBoard);
  const getProjectCircuit = useAppStore((s) => s.getProjectCircuit);
  const getCertificationStateMachine = useAppStore((s) => s.getCertificationStateMachine);
  const openBayInXrLab = useAppStore((s) => s.openBayInXrLab);
  const setActiveTab = useAppStore((s) => s.setActiveTab);
  const activeWikihouseDesignId = useAppStore((s) => s.activeWikihouseDesignId);
  const selectWikihouseDesign = useAppStore((s) => s.selectWikihouseDesign);
  const activeRobotDesignId = useAppStore((s) => s.activeRobotDesignId);
  const selectRobotDesign = useAppStore((s) => s.selectRobotDesign);
  const rebarH2PowertrainMode = useAppStore((s) => s.rebarH2ArmCert.powertrainMode);
  const setRebarH2PowertrainMode = useAppStore((s) => s.setRebarH2PowertrainMode);

  // Reactive subscriptions so diagrams refresh live on every check, trap, or credential event
  useAppStore((s) => s.auditLog.length);
  useAppStore((s) => s.stockChecklist);
  useAppStore((s) => s.rebarH2ArmCert);
  useAppStore((s) => s.hasExportedShopPacket);
  useAppStore((s) => s.issuedCertificate);
  useAppStore((s) => s.issuedMasterCredential);
  useAppStore((s) => s.issuedRobotPassport);

  const whCircuit = getProjectCircuit('WIKIHOUSE');
  const rbtCircuit = getProjectCircuit('ROBOT');
  const combinedCircuit = getProjectCircuit('COMBINED');
  const circuit =
    activeCircuitScope === 'WIKIHOUSE'
      ? whCircuit
      : activeCircuitScope === 'ROBOT'
        ? rbtCircuit
        : combinedCircuit;
  const fsm = getCertificationStateMachine(activeCircuitScope);

  const jumpToTarget = (targetTab: CircuitTaskNode['targetTab'], targetBay?: CircuitTaskNode['targetBay']) => {
    if (targetBay) {
      openBayInXrLab(targetBay);
    } else {
      setActiveTab(targetTab);
    }
    onClose?.();
  };

  const scopeTabs: Array<{ id: ProjectCircuitScope; label: string; pct: number; code: string }> = [
    { id: 'WIKIHOUSE', label: 'WikiHouse Build', pct: whCircuit.completionPct, code: whCircuit.projectCode },
    { id: 'ROBOT', label: 'Modular Robot Build', pct: rbtCircuit.completionPct, code: rbtCircuit.projectCode },
    { id: 'COMBINED', label: 'Combined Microfactory', pct: combinedCircuit.completionPct, code: 'ALL 8 BAYS' },
  ];

  const handleExportSvg = () => {
    const slug = circuit.projectCode.replace(/[^a-z0-9]+/gi, '-').toLowerCase();
    if (circuitViewMode === 'STATE_MACHINE') {
      triggerBrowserDownload(
        `cert-state-machine-${circuit.scope.toLowerCase()}-${slug}.svg`,
        renderCertificationStateDiagramSvg(fsm),
        'image/svg+xml'
      );
    } else {
      triggerBrowserDownload(
        `project-circuit-${circuit.scope.toLowerCase()}-${slug}.svg`,
        renderProjectCircuitSvg(circuit),
        'image/svg+xml'
      );
    }
  };

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-slate-700/80 bg-slate-950/95 p-4 shadow-2xl">
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
        <div>
          <div className="flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-wider text-cyan-400">
            <Cpu className="h-3.5 w-3.5" />
            <span>
              {circuitViewMode === 'STATE_MACHINE'
                ? 'Certification State-Change Machine (Desktop + WebXR)'
                : 'Project Circuit Task & Completion Telemetry (Desktop + WebXR)'}
            </span>
          </div>
          <div className="mt-0.5 text-sm font-bold text-slate-100">
            {circuit.projectCode} — {circuit.projectTitle}
          </div>
          <div className="font-mono text-[11px] text-slate-400">
            {circuitViewMode === 'STATE_MACHINE'
              ? `Current State: ${fsm.currentStateId} · Credential: ${fsm.credentialSchema}`
              : circuit.subtitle}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {/* Diagram Mode Switcher: Circuit % vs Certification State-Change FSM */}
          <div className="inline-flex rounded-lg border border-slate-800 bg-slate-900 p-0.5 font-mono text-[11px]">
            <button
              type="button"
              onClick={() => setCircuitViewMode('CIRCUIT')}
              className={`flex items-center gap-1 rounded-md px-2.5 py-1 font-bold transition ${
                circuitViewMode === 'CIRCUIT'
                  ? 'bg-cyan-400 text-slate-950'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <Activity className="h-3.5 w-3.5" />
              Circuit %
            </button>
            <button
              type="button"
              onClick={() => setCircuitViewMode('STATE_MACHINE')}
              className={`flex items-center gap-1 rounded-md px-2.5 py-1 font-bold transition ${
                circuitViewMode === 'STATE_MACHINE'
                  ? 'bg-amber-400 text-slate-950'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <GitBranch className="h-3.5 w-3.5" />
              State Diagram
            </button>
          </div>

          <button
            type="button"
            onClick={toggleVrCircuitBoard}
            className={`flex items-center gap-1 rounded-lg border px-2.5 py-1.5 font-mono text-[11px] font-semibold transition ${
              showVrCircuitBoard
                ? 'border-cyan-500/60 bg-cyan-500/15 text-cyan-200'
                : 'border-slate-700 bg-slate-900 text-slate-400 hover:text-slate-200'
            }`}
          >
            <Eye className="h-3.5 w-3.5" />
            VR 3D Board: {showVrCircuitBoard ? 'ON' : 'OFF'}
          </button>

          <button
            type="button"
            onClick={handleExportSvg}
            className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-[11px] font-semibold text-slate-200 hover:border-cyan-500/60 hover:text-cyan-200"
          >
            <Download className="h-3.5 w-3.5" />
            Export SVG
          </button>

          <button
            type="button"
            onClick={() => jumpToTarget(circuit.nextTargetTab, circuit.nextTargetBay)}
            className="flex items-center gap-1 rounded-lg bg-amber-500 px-3 py-1.5 font-mono text-[11px] font-bold text-slate-950 hover:bg-amber-400"
          >
            <span>Next: {circuit.nextActionLabel}</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close project circuit diagram"
              className="rounded-lg border border-slate-700 bg-slate-900 p-1.5 text-slate-300 hover:border-slate-500 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Project Scope Selector Tabs */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        {scopeTabs.map((tab) => {
          const active = activeCircuitScope === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveCircuitScope(tab.id)}
              className={`flex items-center justify-between rounded-xl border px-3 py-2 text-left transition ${
                active
                  ? 'border-cyan-400 bg-cyan-500/15 text-cyan-100'
                  : 'border-slate-800 bg-slate-900/70 text-slate-300 hover:border-slate-700'
              }`}
            >
              <div>
                <div className="font-mono text-[10px] font-bold uppercase text-slate-400">{tab.code}</div>
                <div className="text-xs font-bold">{tab.label}</div>
              </div>
              <div className="flex items-center gap-1.5 font-mono text-sm font-black">
                <MiniRing pct={tab.pct} color={tab.pct >= 100 ? '#10b981' : active ? '#38bdf8' : '#f59e0b'} />
                <span>{tab.pct}%</span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Inline Per-House & Per-Robot Build Selector (Live Desktop + VR Sync) */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/60 px-3 py-2 text-[11px]">
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-1.5 font-mono text-[10px] text-amber-300">
            <span>HOUSE:</span>
            <select
              aria-label="Select WikiHouse Design"
              value={activeWikihouseDesignId}
              onChange={(e) => selectWikihouseDesign(e.target.value as typeof activeWikihouseDesignId)}
              className="rounded border border-slate-700 bg-slate-950 px-2 py-1 text-[11px] text-slate-100 focus:border-amber-400 focus:outline-none"
            >
              {WIKIHOUSE_DESIGNS.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.code} — {d.name}
                </option>
              ))}
            </select>
          </label>

          <label className="flex items-center gap-1.5 font-mono text-[10px] text-cyan-300">
            <span>ROBOT:</span>
            <select
              aria-label="Select Modular Robot Design"
              value={activeRobotDesignId}
              onChange={(e) => selectRobotDesign(e.target.value as typeof activeRobotDesignId)}
              className="rounded border border-slate-700 bg-slate-950 px-2 py-1 text-[11px] text-slate-100 focus:border-cyan-400 focus:outline-none"
            >
              {ROBOT_DESIGNS.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.code} — {r.name}
                </option>
              ))}
            </select>
          </label>

          {activeRobotDesignId === 'RBT_REBAR_H2_ARM' && (
            <div className="inline-flex rounded border border-slate-700 bg-slate-950 p-0.5 font-mono text-[10px]">
              <button
                type="button"
                onClick={() => setRebarH2PowertrainMode('BATTERY_ONLY')}
                className={`rounded px-2 py-0.5 font-bold ${
                  rebarH2PowertrainMode === 'BATTERY_ONLY'
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Battery ($3,200)
              </button>
              <button
                type="button"
                onClick={() => setRebarH2PowertrainMode('H2_HYBRID')}
                className={`rounded px-2 py-0.5 font-bold ${
                  rebarH2PowertrainMode === 'H2_HYBRID'
                    ? 'bg-emerald-500 text-slate-950'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                H2-Hybrid ($8,780)
              </button>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5 font-mono text-[10px] text-slate-400">
          <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-emerald-500" /> Verified</span>
          <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-amber-500" /> Active/Next</span>
          <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-red-500" /> Safety Trap</span>
          <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-slate-500" /> Queued</span>
        </div>
      </div>

      {/* Fault Lockout Alert Banner when in S3_SAFETY_LOCKOUT */}
      {fsm.activeFaultReason && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-red-500/60 bg-red-950/40 px-3.5 py-2 text-xs text-red-100">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 shrink-0 text-red-400" />
            <span>
              <strong className="font-mono uppercase text-red-300">S3_SAFETY_LOCKOUT ACTIVE:</strong>{' '}
              {fsm.activeFaultReason}
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              const faultNode = fsm.nodes.find((n) => n.id === 'S3_SAFETY_LOCKOUT');
              if (faultNode) jumpToTarget(faultNode.targetTab, faultNode.targetBay);
            }}
            className="shrink-0 rounded-md bg-red-500 px-2.5 py-1 font-mono text-[10px] font-bold text-slate-950 hover:bg-red-400"
          >
            Remediate Now →
          </button>
        </div>
      )}

      {/* Interactive SVG: Circuit Task % OR Certification State-Change Machine */}
      {circuitViewMode === 'STATE_MACHINE' ? (
        <InteractiveStateMachineSvg
          fsm={fsm}
          onSelectState={(n) => jumpToTarget(n.targetTab, n.targetBay)}
        />
      ) : (
        <InteractiveCircuitSvg
          circuit={circuit}
          onSelectNode={(n) => jumpToTarget(n.targetTab, n.targetBay)}
        />
      )}

      {/* Granular Node / Transition Breakdown Strip */}
      {!compact && circuitViewMode === 'CIRCUIT' && (
        <div className="grid grid-cols-1 gap-1.5 md:grid-cols-2 lg:grid-cols-4">
          {circuit.nodes.map((node) => {
            const borderCls =
              node.status === 'COMPLETED'
                ? 'border-emerald-500/40 bg-emerald-950/20'
                : node.status === 'BLOCKED'
                  ? 'border-red-500/50 bg-red-950/25'
                  : node.status === 'ACTIVE'
                    ? 'border-amber-500/50 bg-amber-950/20'
                    : 'border-slate-800 bg-slate-900/60';
            return (
              <button
                key={node.id}
                type="button"
                onClick={() => jumpToTarget(node.targetTab, node.targetBay)}
                className={`flex flex-col gap-1 rounded-xl border p-2.5 text-left transition hover:brightness-110 ${borderCls}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1 font-mono text-[10px] font-bold text-slate-200">
                    {node.status === 'COMPLETED' ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                    ) : node.status === 'BLOCKED' ? (
                      <ShieldAlert className="h-3.5 w-3.5 text-red-400" />
                    ) : (
                      <span className="text-amber-400">{node.step}.</span>
                    )}
                    {node.shortLabel}
                  </span>
                  <span className="font-mono text-[11px] font-black text-slate-100">
                    {node.completionPct}%
                  </span>
                </div>
                <div className="text-[11px] font-semibold text-slate-200">{node.title}</div>
                <div className="text-[10px] text-slate-400">{node.detail}</div>
                <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${node.completionPct}%`,
                      backgroundColor: nodeStroke(node.status),
                    }}
                  />
                </div>
              </button>
            );
          })}
        </div>
      )}

      {!compact && circuitViewMode === 'STATE_MACHINE' && (
        <div className="grid grid-cols-1 gap-1.5 md:grid-cols-2 lg:grid-cols-4">
          {fsm.nodes.map((n) => {
            const borderCls =
              n.status === 'PASSED'
                ? 'border-emerald-500/40 bg-emerald-950/20'
                : n.status === 'FAULT'
                  ? 'border-red-500/60 bg-red-950/30'
                  : n.status === 'CURRENT'
                    ? 'border-amber-500/60 bg-amber-950/25'
                    : 'border-slate-800 bg-slate-900/60';
            return (
              <button
                key={n.id}
                type="button"
                onClick={() => jumpToTarget(n.targetTab, n.targetBay)}
                className={`flex flex-col gap-1 rounded-xl border p-2.5 text-left transition hover:brightness-110 ${borderCls}`}
              >
                <div className="flex items-center justify-between gap-2 font-mono text-[10px] font-bold">
                  <span style={{ color: fsmNodeStroke(n.status) }}>{n.code} · {n.status}</span>
                  <span className="text-slate-100">{n.completionPct}%</span>
                </div>
                <div className="text-[11px] font-bold text-slate-100">{n.label}</div>
                <div className="text-[10px] text-slate-400">{n.detail}</div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

/**
 * Global Desktop Modal/Drawer overlay toggled from the Pipeline Ribbon on ANY tab.
 */
export function ProjectCircuitOverlayDrawer() {
  const showCircuitOverlay = useAppStore((s) => s.showCircuitOverlay);
  const setShowCircuitOverlay = useAppStore((s) => s.setShowCircuitOverlay);

  if (!showCircuitOverlay) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
      onClick={() => setShowCircuitOverlay(false)}
    >
      <div
        className="max-h-[92vh] w-full max-w-5xl overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <ProjectCircuitPanel onClose={() => setShowCircuitOverlay(false)} />
      </div>
    </div>
  );
}
