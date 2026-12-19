import { Suspense, lazy, useEffect, useState } from 'react';
import { ChevronDown, ChevronRight, Layers } from 'lucide-react';
import { AppHeader } from './components/AppHeader';
import { CommunitySidebar } from './components/CommunitySidebar';
import { GuidedBuildBar } from './components/GuidedBuildBar';
import { MakerspaceSidebar } from './components/MakerspaceSidebar';
import { ProjectCircuitOverlayDrawer } from './components/ProjectCircuitDiagram';
import { RobotConfiguratorSidebar } from './components/RobotConfiguratorSidebar';
import { SceneErrorBoundary } from './components/SceneErrorBoundary';
import { TrackSectionPortal } from './components/TrackSectionPortal';
import { useAppStore } from './state/useAppStore';
import { applyDeepLinkFromSearch } from './utils/deepLink';

const CommunityPlannerScene = lazy(() =>
  import('./scenes/CommunityPlannerScene').then((m) => ({
    default: m.CommunityPlannerScene,
  }))
);
const RobotConfiguratorScene = lazy(() =>
  import('./scenes/RobotConfiguratorScene').then((m) => ({
    default: m.RobotConfiguratorScene,
  }))
);
const MakerspaceFacilityScene = lazy(() =>
  import('./scenes/MakerspaceFacilityScene').then((m) => ({
    default: m.MakerspaceFacilityScene,
  }))
);
const CncWorkshopScene = lazy(() =>
  import('./scenes/CncWorkshopScene').then((m) => ({
    default: m.CncWorkshopScene,
  }))
);

const CutListWorkspace = lazy(() =>
  import('./components/CutListWorkspace').then((m) => ({
    default: m.CutListWorkspace,
  }))
);
const ComponentDiagramsView = lazy(() =>
  import('./components/ComponentDiagramsView').then((m) => ({
    default: m.ComponentDiagramsView,
  }))
);
const CertificationHUD = lazy(() =>
  import('./components/CertificationHUD').then((m) => ({
    default: m.CertificationHUD,
  }))
);
const CertificateView = lazy(() =>
  import('./components/CertificateView').then((m) => ({
    default: m.CertificateView,
  }))
);
const DocumentationView = lazy(() =>
  import('./components/DocumentationView').then((m) => ({
    default: m.DocumentationView,
  }))
);

function StageFallback({ label }: { label: string }) {
  return (
    <div className="flex h-full w-full items-center justify-center bg-slate-950 font-mono text-xs text-slate-400">
      <div className="rounded-lg border border-slate-800 bg-slate-900/80 px-4 py-2.5">
        Loading {label}…
      </div>
    </div>
  );
}

export function App() {
  useEffect(() => {
    if (typeof window !== 'undefined' && window.location.search) {
      applyDeepLinkFromSearch(window.location.search);
    }
  }, []);

  const activeTab = useAppStore((s) => s.activeTab);
  const activeSection = useAppStore((s) => s.activeSection);
  const [guidedPickerOpen, setGuidedPickerOpen] = useState(false);
  const [tracksExpanded, setTracksExpanded] = useState(false);

  const showSectionPortalBar =
    activeTab === 'COMMUNITY' ||
    activeTab === 'ROBOT_DESIGN' ||
    activeTab === 'MAKERSPACE' ||
    activeTab === 'XR_CNC_LAB';

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-slate-950 text-slate-100">
      {/* Slim Consolidated 4-Workspace Header */}
      <AppHeader onOpenGuidedBuildPicker={() => setGuidedPickerOpen(true)} />

      {/* 3-Minute Guided First-Run Build Bar & Picker */}
      <GuidedBuildBar
        pickerOpen={guidedPickerOpen}
        onClosePicker={() => setGuidedPickerOpen(false)}
      />

      {/* Toggleable Sectioned Track Portal (Machines -> Houses -> Robots) in Plan & Certify */}
      {showSectionPortalBar && (
        <div className="shrink-0 border-b border-slate-800 bg-slate-950/90">
          <div className="flex items-center justify-between px-3 py-1">
            <button
              type="button"
              onClick={() => setTracksExpanded((v) => !v)}
              aria-expanded={tracksExpanded}
              className="flex items-center gap-1.5 font-mono text-[10px] font-semibold text-slate-300 hover:text-amber-300"
            >
              {tracksExpanded ? (
                <ChevronDown className="h-3 w-3 text-amber-400" />
              ) : (
                <ChevronRight className="h-3 w-3 text-slate-400" />
              )}
              <Layers className="h-3 w-3 text-amber-400" />
              <span>
                Track Registry ({activeSection}): Machines → Houses → Robots
              </span>
            </button>
            <span className="font-mono text-[9px] text-slate-500">
              {tracksExpanded ? 'Click to collapse' : 'Click to inspect badges & 4 certification tracks'}
            </span>
          </div>
          {tracksExpanded && <TrackSectionPortal compact />}
        </div>
      )}

      {/* Main Content Stage */}
      <main className="min-h-0 flex-1 overflow-hidden">
        {activeTab === 'COMMUNITY' && (
          <div className="flex h-full w-full">
            <CommunitySidebar />
            <div className="min-w-0 flex-1">
              <SceneErrorBoundary label="WikiHouse Community 3D Stage">
                <Suspense fallback={<StageFallback label="WikiHouse Community 3D Stage" />}>
                  <CommunityPlannerScene />
                </Suspense>
              </SceneErrorBoundary>
            </div>
          </div>
        )}

        {activeTab === 'ROBOT_DESIGN' && (
          <div className="flex h-full w-full">
            <RobotConfiguratorSidebar />
            <div className="min-w-0 flex-1">
              <SceneErrorBoundary label="Modular Robot 3D Configurator">
                <Suspense fallback={<StageFallback label="Modular Robot 3D Configurator" />}>
                  <RobotConfiguratorScene />
                </Suspense>
              </SceneErrorBoundary>
            </div>
          </div>
        )}

        {activeTab === 'MAKERSPACE' && (
          <div className="flex h-full w-full">
            <MakerspaceSidebar />
            <div className="min-w-0 flex-1">
              <SceneErrorBoundary label="Makerspace Facility 3D Stage">
                <Suspense fallback={<StageFallback label="Makerspace Facility 3D Stage" />}>
                  <MakerspaceFacilityScene />
                </Suspense>
              </SceneErrorBoundary>
            </div>
          </div>
        )}

        {activeTab === 'CUTLIST' && (
          <Suspense fallback={<StageFallback label="Cut Lists, Toolpaths & Master BOM" />}>
            <CutListWorkspace />
          </Suspense>
        )}

        {activeTab === 'DIAGRAMS' && (
          <Suspense fallback={<StageFallback label="Component CAD Diagrams" />}>
            <ComponentDiagramsView />
          </Suspense>
        )}

        {activeTab === 'XR_CNC_LAB' && (
          <div className="flex h-full w-full">
            <div className="min-w-0 flex-1">
              <SceneErrorBoundary label="WebXR Workshop Certification Bay">
                <Suspense fallback={<StageFallback label="WebXR Workshop Certification Bay" />}>
                  <CncWorkshopScene />
                </Suspense>
              </SceneErrorBoundary>
            </div>
            <Suspense fallback={<StageFallback label="Certification HUD" />}>
              <CertificationHUD />
            </Suspense>
          </div>
        )}

        {activeTab === 'CERTIFICATE' && (
          <Suspense fallback={<StageFallback label="Verifiable Credentials & Passports" />}>
            <CertificateView />
          </Suspense>
        )}

        {activeTab === 'DOCS' && (
          <Suspense fallback={<StageFallback label="Manual & Specifications" />}>
            <DocumentationView />
          </Suspense>
        )}
      </main>
      <ProjectCircuitOverlayDrawer />
    </div>
  );
}

export default App;
