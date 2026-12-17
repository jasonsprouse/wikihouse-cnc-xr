import { useMemo, useRef } from 'react';
import {
  Activity,
  ArrowRight,
  Award,
  BookOpen,
  Bot,
  Building2,
  Compass,
  Cpu,
  Factory,
  Layers,
  Network,
  Sparkles,
  Volume2,
  VolumeX,
  Wrench,
} from 'lucide-react';
import { getApplicationTrackById, type SectionId } from '../domain/tracks/trackRegistry';
import type { WorkspaceTab } from '../domain/workflow/unifiedPipeline';
import { useAppStore } from '../state/useAppStore';

export type WorkspaceGroupId = 'PLAN' | 'FABRICATE' | 'CERTIFY' | 'VERIFY';

export const WORKSPACE_GROUPS: ReadonlyArray<{
  id: WorkspaceGroupId;
  label: string;
  defaultTab: WorkspaceTab;
  tabs: ReadonlyArray<{ id: WorkspaceTab; label: string }>;
}> = [
  {
    id: 'PLAN',
    label: 'Plan',
    defaultTab: 'COMMUNITY',
    tabs: [
      { id: 'COMMUNITY', label: 'Houses' },
      { id: 'ROBOT_DESIGN', label: 'Robots' },
      { id: 'MAKERSPACE', label: 'Facility' },
    ],
  },
  {
    id: 'FABRICATE',
    label: 'Fabricate',
    defaultTab: 'CUTLIST',
    tabs: [
      { id: 'CUTLIST', label: 'Cut Lists & BOM' },
      { id: 'DIAGRAMS', label: 'CAD Diagrams' },
    ],
  },
  {
    id: 'CERTIFY',
    label: 'Certify',
    defaultTab: 'XR_CNC_LAB',
    tabs: [{ id: 'XR_CNC_LAB', label: 'WebXR Lab' }],
  },
  {
    id: 'VERIFY',
    label: 'Verify',
    defaultTab: 'CERTIFICATE',
    tabs: [
      { id: 'CERTIFICATE', label: 'Credentials' },
      { id: 'DOCS', label: 'Manual' },
    ],
  },
];

export function getWorkspaceGroupForTab(tab: WorkspaceTab): WorkspaceGroupId {
  const match = WORKSPACE_GROUPS.find((g) => g.tabs.some((t) => t.id === tab));
  return match?.id ?? 'PLAN';
}

export const OPEN_GUIDED_PICKER_EVENT = 'wikihouse:open-guided-build-picker';

export interface AppHeaderProps {
  onOpenGuidedBuildPicker?: () => void;
}

export function AppHeader({ onOpenGuidedBuildPicker }: AppHeaderProps) {
  const activeTab = useAppStore((s) => s.activeTab);
  const setActiveTab = useAppStore((s) => s.setActiveTab);
  const openCertificationStationInXrLab = useAppStore(
    (s) => s.openCertificationStationInXrLab
  );
  const openBayInXrLab = useAppStore((s) => s.openBayInXrLab);

  const activeSection = useAppStore((s) => s.activeSection);
  const setActiveSection = useAppStore((s) => s.setActiveSection);
  const activeTrackId = useAppStore((s) => s.activeTrackId);
  const setActiveTrackId = useAppStore((s) => s.setActiveTrackId);
  const powertrainMode = useAppStore((s) => s.rebarH2ArmCert.powertrainMode);

  const bomCurrency = useAppStore((s) => s.bomCurrency);
  const setBomCurrency = useAppStore((s) => s.setBomCurrency);
  const audioMuted = useAppStore((s) => s.audioMuted);
  const toggleAudioMuted = useAppStore((s) => s.toggleAudioMuted);

  const guidedBuild = useAppStore((s) => s.guidedBuild);
  const showCircuitOverlay = useAppStore((s) => s.showCircuitOverlay);
  const setShowCircuitOverlay = useAppStore((s) => s.setShowCircuitOverlay);
  const setCircuitViewMode = useAppStore((s) => s.setCircuitViewMode);

  const getAllBayBadges = useAppStore((s) => s.getAllBayBadges);
  const getUnifiedWorkflow = useAppStore((s) => s.getUnifiedWorkflow);
  const getProjectCircuit = useAppStore((s) => s.getProjectCircuit);
  const auditLogLength = useAppStore((s) => s.auditLog.length);
  const stockChecklist = useAppStore((s) => s.stockChecklist);
  const hasExportedShopPacket = useAppStore((s) => s.hasExportedShopPacket);
  void auditLogLength;
  void stockChecklist;
  void hasExportedShopPacket;

  const lastTabByGroupRef = useRef<Record<WorkspaceGroupId, WorkspaceTab>>({
    PLAN: 'COMMUNITY',
    FABRICATE: 'CUTLIST',
    CERTIFY: 'XR_CNC_LAB',
    VERIFY: 'CERTIFICATE',
  });

  const activeWorkspaceGroup = getWorkspaceGroupForTab(activeTab);
  lastTabByGroupRef.current[activeWorkspaceGroup] = activeTab;

  const activeGroupSpec = useMemo(
    () =>
      WORKSPACE_GROUPS.find((g) => g.id === activeWorkspaceGroup) ??
      WORKSPACE_GROUPS[0],
    [activeWorkspaceGroup]
  );

  const badges = getAllBayBadges();
  const certifiedCount = badges.filter((b) => b.passed).length;
  const workflow = getUnifiedWorkflow();
  const combinedCircuit = getProjectCircuit('COMBINED');
  const activeTrack = getApplicationTrackById(activeTrackId);

  const handleSelectSection = (section: SectionId) => {
    setActiveSection(section);
    if (section === 'MACHINES') {
      setActiveTrackId('TRACK_MAKERSPACE_METAL_FAB');
      if (activeWorkspaceGroup === 'PLAN') {
        setActiveTab('MAKERSPACE');
      }
    } else if (section === 'HOUSES') {
      setActiveTrackId('TRACK_WIKIHOUSE_TIMBER_RAISING');
      if (activeWorkspaceGroup === 'PLAN') {
        setActiveTab('COMMUNITY');
      }
    } else {
      setActiveTrackId(
        powertrainMode === 'H2_HYBRID'
          ? 'TRACK_HYBRID_H2_REBAR_ARM'
          : 'TRACK_ROBOT_TECH_BATTERY'
      );
      if (activeWorkspaceGroup === 'PLAN') {
        setActiveTab('ROBOT_DESIGN');
      }
    }
  };

  const handleSelectGroup = (groupId: WorkspaceGroupId) => {
    const group = WORKSPACE_GROUPS.find((g) => g.id === groupId);
    if (!group) return;
    if (groupId === 'PLAN') {
      const sectionDefault: WorkspaceTab =
        activeSection === 'MACHINES'
          ? 'MAKERSPACE'
          : activeSection === 'ROBOTS'
            ? 'ROBOT_DESIGN'
            : 'COMMUNITY';
      setActiveTab(
        activeWorkspaceGroup === 'PLAN'
          ? group.defaultTab
          : lastTabByGroupRef.current.PLAN || sectionDefault
      );
      return;
    }
    setActiveTab(lastTabByGroupRef.current[groupId] ?? group.defaultTab);
  };

  const handleNextAction = () => {
    const { targetTab, targetBay } = workflow.nextAction;
    if (targetBay) {
      openBayInXrLab(targetBay);
    } else if (targetTab === 'XR_CNC_LAB') {
      openCertificationStationInXrLab('WOOD_CNC');
    } else {
      setActiveTab(targetTab);
    }
  };

  const handleGuidedTrigger = () => {
    if (onOpenGuidedBuildPicker) {
      onOpenGuidedBuildPicker();
      return;
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(OPEN_GUIDED_PICKER_EVENT));
    }
  };

  const TabMiniIcon = ({ id }: { id: WorkspaceTab }) => {
    if (id === 'COMMUNITY') return <Building2 className="h-3 w-3" />;
    if (id === 'ROBOT_DESIGN') return <Bot className="h-3 w-3" />;
    if (id === 'MAKERSPACE') return <Factory className="h-3 w-3" />;
    if (id === 'CUTLIST') return <Layers className="h-3 w-3" />;
    if (id === 'DIAGRAMS') return <Network className="h-3 w-3" />;
    if (id === 'XR_CNC_LAB') return <Cpu className="h-3 w-3" />;
    if (id === 'CERTIFICATE') return <Award className="h-3 w-3" />;
    return <BookOpen className="h-3 w-3" />;
  };

  return (
    <header
      data-testid="app-header"
      data-workspace-group={activeWorkspaceGroup}
      className="flex h-[50px] shrink-0 items-center justify-between gap-2 border-b border-slate-800 bg-slate-950/95 px-3"
    >
      {/* Left: Brand Mark + Section Switcher + Active Track Badge */}
      <div className="flex min-w-0 items-center gap-2">
        <div
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-gradient-to-br from-amber-500 via-orange-500 to-cyan-500 font-display text-xs font-black text-slate-950 shadow-sm shadow-amber-500/20"
          title="WikiHouse Modular Robot Microfactory XR"
        >
          WH
        </div>

        {/* Section Switcher: Machines | Houses | Robots */}
        <div
          role="group"
          aria-label="Training Section Switcher"
          className="flex items-center rounded-md border border-slate-800 bg-slate-900/90 p-0.5 font-mono text-[10px]"
        >
          {(
            [
              { id: 'MACHINES', label: 'Machines', icon: Wrench },
              { id: 'HOUSES', label: 'Houses', icon: Building2 },
              { id: 'ROBOTS', label: 'Robots', icon: Bot },
            ] as const
          ).map((sec) => {
            const Icon = sec.icon;
            const active = activeSection === sec.id;
            return (
              <button
                key={sec.id}
                type="button"
                onClick={() => handleSelectSection(sec.id)}
                className={`flex items-center gap-1 rounded px-2 py-1 font-semibold transition ${
                  active
                    ? sec.id === 'HOUSES'
                      ? 'bg-amber-500 text-slate-950'
                      : sec.id === 'ROBOTS'
                        ? 'bg-cyan-400 text-slate-950'
                        : 'bg-emerald-400 text-slate-950'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                <Icon className="h-3 w-3" />
                <span className="hidden sm:inline">{sec.label}</span>
              </button>
            );
          })}
        </div>

        {/* Active Track Badge */}
        {activeTrack && (
          <span
            title={activeTrack.title}
            className="hidden items-center gap-1 truncate rounded border border-slate-800 bg-slate-900/70 px-1.5 py-0.5 font-mono text-[10px] text-slate-300 xl:inline-flex"
          >
            <span className="font-bold text-amber-300">{activeTrack.code}</span>
            <span className="max-w-[140px] truncate text-slate-400">
              {activeTrack.title}
            </span>
          </span>
        )}
      </div>

      {/* Center: 4 Grouped Workspaces (Plan · Fabricate · Certify · Verify) + Active Sub-Tabs */}
      <nav
        aria-label="Primary Workspace Groups"
        className="flex min-w-0 items-center gap-1.5 overflow-x-auto"
      >
        <div className="flex items-center rounded-lg border border-slate-800 bg-slate-900/80 p-0.5">
          {WORKSPACE_GROUPS.map((group) => {
            const isActive = activeWorkspaceGroup === group.id;
            return (
              <button
                key={group.id}
                type="button"
                data-workspace-btn={group.id}
                onClick={() => handleSelectGroup(group.id)}
                className={`flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-bold transition ${
                  isActive
                    ? 'bg-slate-800 text-amber-300 shadow-sm'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                <span>{group.label}</span>
                {group.id === 'CERTIFY' && (
                  <span
                    className={`rounded px-1 py-0.2 font-mono text-[9px] ${
                      certifiedCount === badges.length
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-slate-950 text-slate-300'
                    }`}
                  >
                    {certifiedCount}/{badges.length}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Compact Sub-Tab Pills for Active Group (when group has >1 tab) */}
        {activeGroupSpec.tabs.length > 1 && (
          <div className="hidden items-center gap-1 border-l border-slate-800 pl-1.5 md:flex">
            {activeGroupSpec.tabs.map((tab) => {
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-1 rounded-md border px-2 py-1 font-mono text-[10px] font-semibold transition ${
                    selected
                      ? 'border-cyan-500/60 bg-cyan-500/15 text-cyan-200'
                      : 'border-slate-800 bg-slate-950/70 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                  }`}
                >
                  <TabMiniIcon id={tab.id} />
                  <span className="whitespace-nowrap">{tab.label}</span>
                </button>
              );
            })}
          </div>
        )}
      </nav>

      {/* Right: Guided Build + Currency Toggle + Audio Mute + % Map + Next Action */}
      <div className="flex shrink-0 items-center gap-1.5">
        <button
          type="button"
          onClick={handleGuidedTrigger}
          className={`flex items-center gap-1 rounded-md border px-2 py-1 font-mono text-[10px] font-bold transition ${
            guidedBuild.active
              ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
              : 'border-cyan-500/60 bg-cyan-500/15 text-cyan-200 hover:bg-cyan-500/25'
          }`}
          title="Launch 3-Minute Guided Build Walkthrough"
        >
          {guidedBuild.active ? (
            <Compass className="h-3 w-3" />
          ) : (
            <Sparkles className="h-3 w-3" />
          )}
          <span className="hidden lg:inline">
            {guidedBuild.active ? 'Guided Active' : 'Start Guided Build'}
          </span>
          <span className="lg:hidden">Guide</span>
        </button>

        {/* USD / EUR Currency Pill Toggle */}
        <div
          role="group"
          aria-label="BOM Currency Toggle"
          className="flex items-center rounded-md border border-slate-800 bg-slate-900 p-0.5 font-mono text-[10px]"
        >
          {(['USD', 'EUR'] as const).map((cur) => (
            <button
              key={cur}
              type="button"
              onClick={() => setBomCurrency(cur)}
              className={`rounded px-1.5 py-0.5 font-bold transition ${
                bomCurrency === cur
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              {cur}
            </button>
          ))}
        </div>

        {/* Audio / TTS Mute Toggle */}
        <button
          type="button"
          onClick={toggleAudioMuted}
          aria-pressed={audioMuted}
          title={audioMuted ? 'Unmute Workshop Audio & FORGE-01 Voice' : 'Mute Workshop Audio & Voice'}
          className={`flex h-7 w-7 items-center justify-center rounded-md border transition ${
            audioMuted
              ? 'border-slate-700 bg-slate-900 text-slate-500 hover:text-slate-300'
              : 'border-emerald-500/50 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
          }`}
        >
          {audioMuted ? (
            <VolumeX className="h-3.5 w-3.5" />
          ) : (
            <Volume2 className="h-3.5 w-3.5" />
          )}
        </button>

        {/* % Map / Circuit Trigger */}
        <button
          type="button"
          onClick={() => {
            setCircuitViewMode('CIRCUIT');
            setShowCircuitOverlay(!showCircuitOverlay);
          }}
          title={`Project Completion Map (${combinedCircuit.completionPct}%)`}
          className={`hidden items-center gap-1 rounded-md border px-2 py-1 font-mono text-[10px] font-bold transition sm:flex ${
            showCircuitOverlay
              ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
              : 'border-slate-700 bg-slate-900 text-slate-200 hover:border-cyan-500/60'
          }`}
        >
          <Activity className="h-3 w-3 text-cyan-400" />
          <span>{combinedCircuit.completionPct}% Map</span>
        </button>

        {/* Next Action CTA */}
        <button
          type="button"
          onClick={handleNextAction}
          title={`Next: ${workflow.nextAction.label}`}
          className="flex items-center gap-1 rounded-md bg-amber-500 px-2.5 py-1 font-mono text-[10px] font-bold text-slate-950 transition hover:bg-amber-400"
        >
          <span className="max-w-[115px] truncate">{workflow.nextAction.label}</span>
          <ArrowRight className="h-3 w-3 shrink-0" />
        </button>
      </div>
    </header>
  );
}
