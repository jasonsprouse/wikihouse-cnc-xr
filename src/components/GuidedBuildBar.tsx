import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bot,
  Building2,
  CheckCircle2,
  Compass,
  Flame,
  Info,
  Sparkles,
  X,
} from 'lucide-react';
import {
  GUIDED_STARTER_BUILDS,
  type GuidedStarterChoice,
} from '../domain/guided/guidedBuild';
import { useAppStore } from '../state/useAppStore';
import { OPEN_GUIDED_PICKER_EVENT } from './AppHeader';

export interface GuidedBuildBarProps {
  pickerOpen?: boolean;
  onClosePicker?: () => void;
}

const STARTER_ORDER: GuidedStarterChoice[] = [
  'WH_MICRO_STUDIO_XXXS',
  'RBT_BIRCH_DOG',
  'RBT_REBAR_H2_ARM',
];

export function GuidedBuildBar({
  pickerOpen: controlledOpen,
  onClosePicker,
}: GuidedBuildBarProps) {
  const [internalOpen, setInternalOpen] = useState(false);

  const guidedBuild = useAppStore((s) => s.guidedBuild);
  const startGuidedBuild = useAppStore((s) => s.startGuidedBuild);
  const advanceGuidedBuildStep = useAppStore((s) => s.advanceGuidedBuildStep);
  const setGuidedBuildStep = useAppStore((s) => s.setGuidedBuildStep);
  const exitGuidedBuild = useAppStore((s) => s.exitGuidedBuild);
  const setActiveTab = useAppStore((s) => s.setActiveTab);
  const openCertificationStationInXrLab = useAppStore(
    (s) => s.openCertificationStationInXrLab
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handler = () => setInternalOpen(true);
    window.addEventListener(OPEN_GUIDED_PICKER_EVENT, handler);
    return () => window.removeEventListener(OPEN_GUIDED_PICKER_EVENT, handler);
  }, []);

  const isPickerOpen = controlledOpen ?? internalOpen;
  const closePicker = () => {
    setInternalOpen(false);
    onClosePicker?.();
  };

  const handleSelectStarter = (choice: GuidedStarterChoice) => {
    startGuidedBuild(choice);
    closePicker();
  };

  const activeSpec = guidedBuild.starterId
    ? GUIDED_STARTER_BUILDS[guidedBuild.starterId]
    : null;
  const activeStep = activeSpec
    ? activeSpec.steps[guidedBuild.stepIndex] ?? activeSpec.steps[0]
    : null;

  const handleJumpToCurrentStep = () => {
    if (!activeStep) return;
    if (activeStep.targetBay) {
      openCertificationStationInXrLab(activeStep.targetBay);
    } else {
      setActiveTab(activeStep.targetTab);
    }
  };

  return (
    <>
      {/* Guided First-Run Progress Bar */}
      {guidedBuild.active && activeSpec && activeStep && (
        <div
          data-testid="guided-build-bar"
          className="shrink-0 border-b border-cyan-500/40 bg-gradient-to-r from-slate-950 via-cyan-950/35 to-slate-950 px-3 py-2 text-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            {/* Left: Starter identity + 6 step progress pills */}
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded border border-cyan-400/50 bg-cyan-500/15 px-2 py-0.5 font-mono text-[10px] font-bold text-cyan-200">
                <Compass className="h-3 w-3" />
                {activeSpec.code} · {activeSpec.estimatedMinutes}-Min Guided Build
              </span>

              <div className="flex items-center gap-1">
                {activeSpec.steps.map((st, idx) => {
                  const isCurrent = idx === guidedBuild.stepIndex;
                  const isDone = guidedBuild.completedSteps.includes(idx);
                  return (
                    <button
                      key={st.stepIndex}
                      type="button"
                      onClick={() => setGuidedBuildStep(idx)}
                      title={st.title}
                      className={`flex h-5 items-center gap-1 rounded border px-1.5 font-mono text-[10px] font-bold transition ${
                        isCurrent
                          ? 'border-amber-400 bg-amber-500 text-slate-950'
                          : isDone
                            ? 'border-emerald-500/60 bg-emerald-500/20 text-emerald-300'
                            : 'border-slate-700 bg-slate-900 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {isDone && !isCurrent ? (
                        <CheckCircle2 className="h-2.5 w-2.5" />
                      ) : null}
                      <span>{idx + 1}</span>
                    </button>
                  );
                })}
              </div>

              <div className="min-w-0">
                <span className="font-bold text-slate-100">{activeStep.title}</span>
                <span className="mx-1.5 text-slate-600">·</span>
                <span className="text-[11px] text-slate-300">{activeStep.instruction}</span>
              </div>
            </div>

            {/* Right: Navigation Controls */}
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={handleJumpToCurrentStep}
                className="rounded border border-cyan-500/50 bg-cyan-500/15 px-2 py-1 font-mono text-[10px] font-semibold text-cyan-200 hover:bg-cyan-500/25"
              >
                {activeStep.ctaLabel}
              </button>

              <button
                type="button"
                disabled={guidedBuild.stepIndex === 0}
                onClick={() => setGuidedBuildStep(guidedBuild.stepIndex - 1)}
                className="flex items-center gap-1 rounded border border-slate-700 bg-slate-900 px-2 py-1 font-mono text-[10px] text-slate-200 hover:border-slate-500 disabled:opacity-40"
              >
                <ArrowLeft className="h-3 w-3" />
                Prev
              </button>

              {guidedBuild.stepIndex < activeSpec.steps.length - 1 ? (
                <button
                  type="button"
                  onClick={advanceGuidedBuildStep}
                  className="flex items-center gap-1 rounded bg-amber-500 px-2.5 py-1 font-mono text-[10px] font-bold text-slate-950 hover:bg-amber-400"
                >
                  <span>Next Step</span>
                  <ArrowRight className="h-3 w-3" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={exitGuidedBuild}
                  className="flex items-center gap-1 rounded bg-emerald-500 px-2.5 py-1 font-mono text-[10px] font-bold text-slate-950 hover:bg-emerald-400"
                >
                  <CheckCircle2 className="h-3 w-3" />
                  <span>Complete Tour</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setInternalOpen(true)}
                className="rounded border border-slate-700 bg-slate-900 px-2 py-1 font-mono text-[10px] text-slate-300 hover:text-white"
              >
                Switch
              </button>

              <button
                type="button"
                onClick={exitGuidedBuild}
                aria-label="Exit Guided Build"
                title="Exit Guided Build"
                className="rounded border border-slate-700 bg-slate-900 p-1 text-slate-400 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* One-sentence Why This Matters */}
          <div className="mt-1 flex items-center gap-1.5 font-mono text-[10px] text-cyan-200/90">
            <Info className="h-3 w-3 shrink-0 text-cyan-400" />
            <span>
              <strong className="text-cyan-300">Why this matters:</strong>{' '}
              {activeStep.whyItMatters}
            </span>
          </div>
        </div>
      )}

      {/* Starter Picker Modal */}
      {isPickerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Choose Guided Starter Build"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-2xl rounded-2xl border border-slate-700 bg-slate-950 p-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-3">
              <div>
                <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-cyan-400">
                  <Sparkles className="h-3.5 w-3.5" />
                  3-Minute First-Run Guided Build
                </div>
                <h2 className="mt-0.5 font-display text-lg font-bold text-slate-100">
                  Pick a Starter Build to Walk Plan → Fabricate → Certify → Verify
                </h2>
              </div>
              <button
                type="button"
                onClick={closePicker}
                aria-label="Close starter picker"
                className="rounded-lg border border-slate-700 bg-slate-900 p-1.5 text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
              {STARTER_ORDER.map((choice) => {
                const spec = GUIDED_STARTER_BUILDS[choice];
                const isSelected = guidedBuild.starterId === choice && guidedBuild.active;
                const Icon =
                  choice === 'WH_MICRO_STUDIO_XXXS'
                    ? Building2
                    : choice === 'RBT_BIRCH_DOG'
                      ? Bot
                      : Flame;
                const accentCls =
                  choice === 'WH_MICRO_STUDIO_XXXS'
                    ? 'border-amber-500/50 hover:border-amber-400 bg-amber-950/20'
                    : choice === 'RBT_BIRCH_DOG'
                      ? 'border-cyan-500/50 hover:border-cyan-400 bg-cyan-950/20'
                      : 'border-emerald-500/50 hover:border-emerald-400 bg-emerald-950/20';

                return (
                  <button
                    key={choice}
                    type="button"
                    onClick={() => handleSelectStarter(choice)}
                    className={`flex flex-col justify-between rounded-xl border p-3.5 text-left transition ${accentCls} ${
                      isSelected ? 'ring-2 ring-amber-400' : ''
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="rounded bg-slate-900 px-2 py-0.5 font-mono text-[10px] font-bold text-slate-100">
                          {spec.code}
                        </span>
                        <Icon className="h-4 w-4 text-slate-300" />
                      </div>
                      <div className="mt-2 text-sm font-bold text-slate-100">
                        {spec.title}
                      </div>
                      <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
                        {spec.subtitle}
                      </p>
                    </div>

                    <div className="mt-3 flex items-center justify-between border-t border-slate-800/80 pt-2 font-mono text-[10px] font-bold text-amber-300">
                      <span>{spec.steps.length} Guided Steps</span>
                      <span className="flex items-center gap-1">
                        Start <ArrowRight className="h-3 w-3" />
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
