import { useEffect } from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  Bot,
  Building2,
  CheckCircle2,
  Cpu,
  Factory,
  Layers,
  Network,
} from 'lucide-react';
import { CommunitySidebar } from './components/CommunitySidebar';
import { RobotConfiguratorSidebar } from './components/RobotConfiguratorSidebar';
import { MakerspaceSidebar } from './components/MakerspaceSidebar';
import { CutListWorkspace } from './components/CutListWorkspace';
import { ComponentDiagramsView } from './components/ComponentDiagramsView';
import { CertificationHUD } from './components/CertificationHUD';
import { CertificateView } from './components/CertificateView';
import { DocumentationView } from './components/DocumentationView';
import {
  CircuitRibbonTrigger,
  ProjectCircuitOverlayDrawer,
} from './components/ProjectCircuitDiagram';
import { CommunityPlannerScene } from './scenes/CommunityPlannerScene';
import { RobotConfiguratorScene } from './scenes/RobotConfiguratorScene';
import { MakerspaceFacilityScene } from './scenes/MakerspaceFacilityScene';
import { CncWorkshopScene } from './scenes/CncWorkshopScene';
import { useAppStore, type WorkspaceTab } from './state/useAppStore';
import { applyDeepLinkFromSearch } from './utils/deepLink';

export function App() {
  useEffect(() => {
    if (typeof window !== 'undefined' && window.location.search) {
      applyDeepLinkFromSearch(window.location.search);
    }
  }, []);
  const activeTab = useAppStore((s) => s.activeTab);
  const setActiveTab = useAppStore((s) => s.setActiveTab);
  const openBayInXrLab = useAppStore((s) => s.openBayInXrLab);
  const cutList = useAppStore((s) => s.cutList);
  const fabrication = useAppStore((s) => s.fabrication);
  const robotBom = useAppStore((s) => s.robotBom);
  const auditLogLength = useAppStore((s) => s.auditLog.length);
  const stockChecklist = useAppStore((s) => s.stockChecklist);
  const rebarH2PowertrainMode = useAppStore((s) => s.rebarH2ArmCert.powertrainMode);
  const hasExportedShopPacket = useAppStore((s) => s.hasExportedShopPacket);
  const getAllBayBadges = useAppStore((s) => s.getAllBayBadges);
  const getUnifiedWorkflow = useAppStore((s) => s.getUnifiedWorkflow);
  void auditLogLength;
  void stockChecklist;
  void rebarH2PowertrainMode;
  void hasExportedShopPacket;

  const badges = getAllBayBadges();
  const certifiedCount = badges.filter((b) => b.passed).length;
  const workflow = getUnifiedWorkflow();

  const navItems: Array<{
    id: WorkspaceTab;
    step: string;
    label: string;
    badge: string;
    icon: typeof Building2;
  }> = [
    {
      id: 'COMMUNITY',
      step: '01',
      label: 'Community Plan',
      badge: `${cutList.schedules.length} Plots`,
      icon: Building2,
    },
    {
      id: 'ROBOT_DESIGN',
      step: '02',
      label: 'Modular Robots',
      badge: `${robotBom.quantity}× ${robotBom.unitCode}`,
      icon: Bot,
    },
    {
      id: 'MAKERSPACE',
      step: '03',
      label: 'Makerspace & Stock',
      badge: fabrication.facilityBom.facilityReadyForCertification ? '6 Bays' : 'ALERT',
      icon: Factory,
    },
    {
      id: 'CUTLIST',
      step: '04',
      label: 'Cut Lists & Packets',
      badge: `${cutList.totalSheets}sh+${fabrication.laser.sheets.length}L`,
      icon: Layers,
    },
    {
      id: 'DIAGRAMS',
      step: '05',
      label: 'Component Diagrams',
      badge: '7 CAD',
      icon: Network,
    },
    {
      id: 'XR_CNC_LAB',
      step: '06',
      label: 'WebXR Build & Cert',
      badge: `${certifiedCount}/${badges.length}`,
      icon: Cpu,
    },
    {
      id: 'CERTIFICATE',
      step: '07',
      label: 'Credentials',
      badge: certifiedCount === badges.length ? 'MASTER' : 'SIGN',
      icon: Award,
    },
    {
      id: 'DOCS',
      step: '08',
      label: 'Docs & Manual',
      badge: 'GUIDE',
      icon: BookOpen,
    },
  ];

  const handleJumpToStage = (targetTab: WorkspaceTab, targetBay?: (typeof workflow.nextAction)['targetBay']) => {
    if (targetBay) {
      openBayInXrLab(targetBay);
    } else {
      setActiveTab(targetTab);
    }
  };

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-slate-950 text-slate-100">
      {/* Global Industrial Header Bar */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-slate-800 bg-slate-950 px-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-amber-500 via-orange-500 to-cyan-500 font-display text-sm font-black text-slate-950 shadow-lg shadow-amber-500/20">
            WH
          </div>
          <div className="min-w-0">
            <h1 className="truncate font-display text-xs font-bold tracking-tight text-slate-100 xl:text-sm">
              WikiHouse Modular Robot Microfactory XR
            </h1>
            <div className="truncate font-mono text-[10px] text-slate-400">
              5 WikiHouse · 5 Robots · Rebar/H2 4-DOF Arm · 8-Bay WebXR
            </div>
          </div>
        </div>

        {/* 8-Tab Pipeline Navigation */}
        <nav className="flex items-center gap-1 overflow-x-auto">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex shrink-0 items-center gap-1 rounded-lg border px-2 py-1.5 text-[11px] font-medium transition ${
                  active
                    ? 'border-amber-400/70 bg-amber-500/15 text-amber-200 shadow-sm'
                    : 'border-slate-800 bg-slate-900/70 text-slate-300 hover:border-slate-700 hover:text-white'
                }`}
              >
                <span className="font-mono text-[9px] text-slate-500">{item.step}</span>
                <Icon className="h-3.5 w-3.5" />
                <span className="whitespace-nowrap">{item.label}</span>
                <span
                  className={`rounded px-1 py-0.5 font-mono text-[9px] font-bold ${
                    active ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  {item.badge}
                </span>
              </button>
            );
          })}
        </nav>
      </header>

      {/* Unified 7-Stage Pipeline Ribbon */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-slate-900/70 px-4 py-1.5 text-[11px]">
        <div className="flex items-center gap-2 font-mono text-[10px]">
          <span className="rounded bg-amber-500/15 px-1.5 py-0.5 font-bold text-amber-300">
            {workflow.activeWikihouseLabel}
          </span>
          <span className="text-slate-500">+</span>
          <span className="rounded bg-cyan-500/15 px-1.5 py-0.5 font-bold text-cyan-300">
            {workflow.activeRobotLabel}
          </span>
          <span className="rounded border border-emerald-500/40 bg-emerald-950/40 px-1.5 py-0.5 font-bold text-emerald-300">
            {workflow.powertrainMode === 'H2_HYBRID' ? 'H2-HYBRID ($8,780)' : 'BATTERY-ONLY ($3,200)'}
          </span>
        </div>

        {/* 7 Stages */}
        <div className="flex flex-wrap items-center gap-1">
          {workflow.stages.map((st, idx) => {
            const isCurrent = workflow.currentStageId === st.id && !st.completed;
            return (
              <div key={st.id} className="flex items-center gap-1">
                <button
                  type="button"
                  title={`${st.summary} — ${st.nextActionLabel}`}
                  onClick={() => handleJumpToStage(st.targetTab, st.targetBay)}
                  className={`flex items-center gap-1 rounded border px-1.5 py-0.5 font-mono text-[10px] transition ${
                    st.completed
                      ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                      : isCurrent
                        ? 'border-amber-400 bg-amber-500/20 font-bold text-amber-200'
                        : 'border-slate-800 bg-slate-950/70 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                  }`}
                >
                  {st.completed ? (
                    <CheckCircle2 className="h-3 w-3 text-emerald-400" />
                  ) : (
                    <span>{st.step}.</span>
                  )}
                  <span>{st.label}</span>
                </button>
                {idx < workflow.stages.length - 1 && (
                  <span className="text-slate-600">→</span>
                )}
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <CircuitRibbonTrigger />
          <button
            type="button"
            onClick={() =>
              handleJumpToStage(workflow.nextAction.targetTab, workflow.nextAction.targetBay)
            }
            className="flex items-center gap-1 rounded-md bg-amber-500 px-2.5 py-1 font-mono text-[10px] font-bold text-slate-950 transition hover:bg-amber-400"
          >
            <span>Next: {workflow.nextAction.label}</span>
            <ArrowRight className="h-3 w-3" />
          </button>
        </div>
      </div>

      {/* Main Content Stage */}
      <main className="min-h-0 flex-1 overflow-hidden">
        {activeTab === 'COMMUNITY' && (
          <div className="flex h-full w-full">
            <CommunitySidebar />
            <div className="min-w-0 flex-1">
              <CommunityPlannerScene />
            </div>
          </div>
        )}

        {activeTab === 'ROBOT_DESIGN' && (
          <div className="flex h-full w-full">
            <RobotConfiguratorSidebar />
            <div className="min-w-0 flex-1">
              <RobotConfiguratorScene />
            </div>
          </div>
        )}

        {activeTab === 'MAKERSPACE' && (
          <div className="flex h-full w-full">
            <MakerspaceSidebar />
            <div className="min-w-0 flex-1">
              <MakerspaceFacilityScene />
            </div>
          </div>
        )}

        {activeTab === 'CUTLIST' && <CutListWorkspace />}

        {activeTab === 'DIAGRAMS' && <ComponentDiagramsView />}

        {activeTab === 'XR_CNC_LAB' && (
          <div className="flex h-full w-full">
            <div className="min-w-0 flex-1">
              <CncWorkshopScene />
            </div>
            <CertificationHUD />
          </div>
        )}

        {activeTab === 'CERTIFICATE' && <CertificateView />}

        {activeTab === 'DOCS' && <DocumentationView />}
      </main>
      <ProjectCircuitOverlayDrawer />
    </div>
  );
}

export default App;
