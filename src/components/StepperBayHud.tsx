import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Info,
  Lock,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  speakForgeGuidance,
  stopForgeGuidance,
} from '../domain/audio/workshopAudio';
import { getBayStepperModel } from '../domain/instructor/baySteps';
import type { CertificationBayId } from '../domain/tracks/trackRegistry';
import { useAppStore } from '../state/useAppStore';

export interface StepperBayHudProps {
  bayId?: CertificationBayId;
  className?: string;
}

export function StepperBayHud({ bayId, className = '' }: StepperBayHudProps) {
  const fullState = useAppStore();
  const targetBay = bayId ?? fullState.activeCertificationStation;
  const audioMuted = fullState.audioMuted;
  const toggleAudioMuted = fullState.toggleAudioMuted;

  const model = getBayStepperModel(targetBay, fullState);
  const [viewedStepIndex, setViewedStepIndex] = useState<number>(model.currentStepIndex);

  useEffect(() => {
    setViewedStepIndex(model.currentStepIndex);
  }, [targetBay, model.currentStepIndex]);

  const activeStep =
    model.steps[viewedStepIndex] ?? model.steps[model.currentStepIndex] ?? model.steps[0];

  if (!activeStep) return null;

  const handleSpeak = () => {
    if (audioMuted) {
      toggleAudioMuted();
      speakForgeGuidance(
        `Step ${activeStep.stepNumber} of ${model.totalSteps}: ${activeStep.title}. ${activeStep.instruction} Why this matters: ${activeStep.whyItMatters}`,
        false
      );
      return;
    }
    speakForgeGuidance(
      `Step ${activeStep.stepNumber} of ${model.totalSteps}: ${activeStep.title}. ${activeStep.instruction} Why this matters: ${activeStep.whyItMatters}`,
      false
    );
  };

  const handleMuteToggle = () => {
    if (!audioMuted) {
      stopForgeGuidance();
    }
    toggleAudioMuted();
  };

  const trapLabel = activeStep.activeTrap ?? model.activeTrap;

  return (
    <section
      data-testid="stepper-bay-hud"
      data-bay={targetBay}
      aria-label={`${model.bayTitle} Stepper`}
      className={`rounded-xl border border-slate-700/80 bg-slate-900/90 p-3 shadow-lg ${className}`}
    >
      {/* Top Bar: Step X of N + Bay Title + FORGE-01 Speak/Mute */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span
            className={`rounded-md px-2 py-0.5 font-mono text-[10px] font-bold ${
              model.allCompleted
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                : 'bg-amber-500/20 text-amber-200 border border-amber-500/40'
            }`}
          >
            Step {activeStep.stepNumber} of {model.totalSteps}
          </span>
          <span className="truncate font-mono text-[10px] font-semibold text-slate-400">
            {model.bayTitle}
          </span>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={handleSpeak}
            title="FORGE-01 Read Current Step Aloud"
            className="inline-flex items-center gap-1 rounded border border-cyan-500/50 bg-cyan-500/15 px-2 py-0.5 font-mono text-[10px] font-bold text-cyan-200 hover:bg-cyan-500/25"
          >
            <Volume2 className="h-3 w-3" />
            <span>FORGE-01 Speak</span>
          </button>
          <button
            type="button"
            onClick={handleMuteToggle}
            aria-pressed={audioMuted}
            title={audioMuted ? 'Unmute Audio' : 'Mute Audio'}
            className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
              audioMuted
                ? 'border-slate-700 bg-slate-950 text-slate-400'
                : 'border-emerald-500/40 bg-emerald-950/40 text-emerald-300'
            }`}
          >
            {audioMuted ? (
              <VolumeX className="h-3 w-3" />
            ) : (
              <Volume2 className="h-3 w-3" />
            )}
            <span>{audioMuted ? 'Muted' : 'Audio'}</span>
          </button>
        </div>
      </div>

      {/* Linear Step Pills (Uncompleted Future Steps Visually Locked) */}
      <div className="mt-2.5 flex items-center gap-1">
        {model.steps.map((st, idx) => {
          const isSelected = idx === activeStep.stepIndex;
          return (
            <button
              key={st.stepIndex}
              type="button"
              disabled={st.locked}
              onClick={() => setViewedStepIndex(idx)}
              title={
                st.locked
                  ? `Locked: Complete Step ${idx} first`
                  : `Step ${st.stepNumber}: ${st.title}`
              }
              className={`flex flex-1 items-center justify-center gap-1 rounded border py-1 font-mono text-[10px] font-bold transition ${
                isSelected
                  ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                  : st.completed
                    ? 'border-emerald-500/50 bg-emerald-950/40 text-emerald-300 hover:bg-emerald-950/70'
                    : st.locked
                      ? 'cursor-not-allowed border-slate-800 bg-slate-950/60 text-slate-600'
                      : 'border-cyan-500/50 bg-cyan-950/30 text-cyan-200'
              }`}
            >
              {st.completed ? (
                <CheckCircle2 className="h-3 w-3 shrink-0 text-emerald-400" />
              ) : st.locked ? (
                <Lock className="h-2.5 w-2.5 shrink-0 text-slate-600" />
              ) : null}
              <span>{st.stepNumber}</span>
            </button>
          );
        })}
      </div>

      {/* Active Trap Warning */}
      {trapLabel && (
        <div
          role="alert"
          className="mt-2.5 flex items-center gap-2 rounded-lg border border-red-500/70 bg-red-950/70 px-2.5 py-1.5 font-mono text-[10px] font-bold text-red-200"
        >
          <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-red-400" />
          <span>ACTIVE TRAP / FAULT: {trapLabel}</span>
        </div>
      )}

      {/* Current Step Instruction */}
      <div className="mt-2.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-bold text-slate-100">{activeStep.title}</h3>
          {activeStep.completed && (
            <span className="inline-flex items-center gap-1 rounded bg-emerald-500/20 px-1.5 py-0.5 font-mono text-[9px] font-bold text-emerald-300">
              <CheckCircle2 className="h-2.5 w-2.5" />
              DONE
            </span>
          )}
        </div>
        <p className="mt-1 text-[11px] leading-relaxed text-slate-200">
          {activeStep.instruction}
        </p>
      </div>

      {/* One-Sentence Why This Matters */}
      <div className="mt-2 flex items-start gap-1.5 rounded-lg border border-cyan-500/30 bg-cyan-950/30 px-2.5 py-1.5 text-[10px] leading-snug text-cyan-100">
        <Info className="mt-0.5 h-3 w-3 shrink-0 text-cyan-400" />
        <span>
          <strong className="font-mono uppercase text-cyan-300">Why this matters:</strong>{' '}
          {activeStep.whyItMatters}
        </span>
      </div>

      {/* Step Prev / Next Navigation */}
      <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-slate-800 pt-2">
        <button
          type="button"
          disabled={activeStep.stepIndex === 0}
          onClick={() => setViewedStepIndex(Math.max(0, activeStep.stepIndex - 1))}
          className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-[10px] text-slate-300 hover:border-slate-500 disabled:opacity-40"
        >
          <ChevronLeft className="h-3 w-3" />
          Prev Step
        </button>

        <span className="font-mono text-[10px] text-slate-400">
          {model.completedCount}/{model.totalSteps} Steps Complete
        </span>

        {(() => {
          const nextStep = model.steps[activeStep.stepIndex + 1];
          const nextLocked = !nextStep || nextStep.locked;
          return (
            <button
              type="button"
              disabled={nextLocked}
              onClick={() =>
                nextStep && !nextStep.locked && setViewedStepIndex(nextStep.stepIndex)
              }
              title={
                !nextStep
                  ? 'Final step reached'
                  : nextLocked
                    ? `Complete Step ${activeStep.stepNumber} to unlock Step ${nextStep.stepNumber}`
                    : `Go to Step ${nextStep.stepNumber}`
              }
              className="inline-flex items-center gap-1 rounded border border-amber-500/50 bg-amber-500/15 px-2 py-1 font-mono text-[10px] font-bold text-amber-200 hover:bg-amber-500/25 disabled:cursor-not-allowed disabled:border-slate-800 disabled:bg-slate-950 disabled:text-slate-600"
            >
              <span>{nextLocked && nextStep ? 'Locked' : 'Next Step'}</span>
              {nextLocked && nextStep ? (
                <Lock className="h-3 w-3" />
              ) : (
                <ChevronRight className="h-3 w-3" />
              )}
            </button>
          );
        })()}
      </div>
    </section>
  );
}
