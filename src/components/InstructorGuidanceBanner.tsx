import {
  AlertOctagon,
  AlertTriangle,
  Bot,
  CheckCircle2,
  Compass,
  Eye,
  EyeOff,
} from 'lucide-react';
import type {
  InstructorGuidance,
  InstructorTone,
} from '../domain/instructor/npcGuide';

export interface InstructorGuidanceBannerProps {
  guidance: InstructorGuidance;
  compact?: boolean;
  npcVisible?: boolean;
  onToggle3dNpc?: () => void;
  className?: string;
}

interface ToneTheme {
  container: string;
  badge: string;
  badgeLabel: 'ALERT' | 'CAUTION' | 'VERIFIED' | 'GUIDE';
  headline: string;
  nextPill: string;
  iconCls: string;
}

const TONE_THEMES: Record<InstructorTone, ToneTheme> = {
  ALERT: {
    container: 'border-red-500/70 bg-red-950/60 text-red-50',
    badge: 'border-red-400/60 bg-red-500/25 text-red-200',
    badgeLabel: 'ALERT',
    headline: 'text-red-200',
    nextPill: 'border-red-500/50 bg-red-950/80 text-red-100',
    iconCls: 'text-red-400',
  },
  CAUTION: {
    container: 'border-amber-500/60 bg-amber-950/45 text-amber-50',
    badge: 'border-amber-400/60 bg-amber-500/20 text-amber-200',
    badgeLabel: 'CAUTION',
    headline: 'text-amber-200',
    nextPill: 'border-amber-500/50 bg-amber-950/70 text-amber-100',
    iconCls: 'text-amber-400',
  },
  CELEBRATE: {
    container: 'border-emerald-500/60 bg-emerald-950/45 text-emerald-50',
    badge: 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200',
    badgeLabel: 'VERIFIED',
    headline: 'text-emerald-200',
    nextPill: 'border-emerald-500/50 bg-emerald-950/70 text-emerald-100',
    iconCls: 'text-emerald-400',
  },
  GUIDE: {
    container: 'border-cyan-500/50 bg-cyan-950/35 text-slate-100',
    badge: 'border-cyan-400/50 bg-cyan-500/20 text-cyan-200',
    badgeLabel: 'GUIDE',
    headline: 'text-cyan-200',
    nextPill: 'border-cyan-500/40 bg-slate-950/80 text-cyan-100',
    iconCls: 'text-cyan-400',
  },
  GREETING: {
    container: 'border-cyan-500/50 bg-cyan-950/35 text-slate-100',
    badge: 'border-cyan-400/50 bg-cyan-500/20 text-cyan-200',
    badgeLabel: 'GUIDE',
    headline: 'text-cyan-200',
    nextPill: 'border-cyan-500/40 bg-slate-950/80 text-cyan-100',
    iconCls: 'text-cyan-400',
  },
};

function ToneIcon({ tone, className }: { tone: InstructorTone; className: string }) {
  if (tone === 'ALERT') return <AlertOctagon className={className} />;
  if (tone === 'CAUTION') return <AlertTriangle className={className} />;
  if (tone === 'CELEBRATE') return <CheckCircle2 className={className} />;
  return <Compass className={className} />;
}

export function InstructorGuidanceBanner({
  guidance,
  compact = false,
  npcVisible = true,
  onToggle3dNpc,
  className = '',
}: InstructorGuidanceBannerProps) {
  const theme = TONE_THEMES[guidance.tone];

  return (
    <section
      data-testid="instructor-guidance-banner"
      data-tone={guidance.tone}
      data-station={guidance.stationId}
      aria-label={`${guidance.instructorName} Procedural Guidance`}
      className={`rounded-lg border ${theme.container} ${
        compact ? 'px-3 py-2.5' : 'px-4 py-3'
      } ${className}`}
    >
      {/* Top Row: Instructor Identity, Step & Tone Badge, Optional 3D NPC Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <div className="flex min-w-0 items-center gap-1.5">
          <Bot className={`h-3.5 w-3.5 shrink-0 ${theme.iconCls}`} />
          <span className="font-mono text-[11px] font-bold tracking-wide text-slate-100">
            {guidance.instructorName}
          </span>
          <span className="truncate text-[10px] text-slate-400">
            · {guidance.instructorRole}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <span className="rounded border border-slate-700/80 bg-slate-950/70 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
            Step {guidance.stepNumber}/{guidance.totalSteps}
          </span>
          <span
            className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 font-mono text-[10px] font-bold ${theme.badge}`}
          >
            <ToneIcon tone={guidance.tone} className="h-3 w-3" />
            {theme.badgeLabel}
          </span>
          {onToggle3dNpc && (
            <button
              type="button"
              onClick={onToggle3dNpc}
              aria-pressed={npcVisible}
              title={npcVisible ? 'Hide 3D Instructor NPC' : 'Show 3D Instructor NPC'}
              className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold transition ${
                npcVisible
                  ? 'border-cyan-500/60 bg-cyan-500/15 text-cyan-200 hover:bg-cyan-500/25'
                  : 'border-slate-700 bg-slate-900 text-slate-400 hover:text-slate-200'
              }`}
            >
              {npcVisible ? (
                <Eye className="h-3 w-3" />
              ) : (
                <EyeOff className="h-3 w-3" />
              )}
              3D NPC: {npcVisible ? 'ON' : 'OFF'}
            </button>
          )}
        </div>
      </div>

      {/* Phase Label & Headline */}
      <div className={compact ? 'mt-1.5' : 'mt-2'}>
        <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
          {guidance.phaseLabel}
        </div>
        <div
          className={`font-display font-bold leading-snug ${
            compact ? 'text-xs' : 'text-sm'
          } ${theme.headline}`}
        >
          {guidance.headline}
        </div>
      </div>

      {/* Procedural Dialogue */}
      <p
        className={`mt-1 leading-relaxed text-slate-200/95 ${
          compact ? 'text-[11px]' : 'text-xs'
        }`}
      >
        {guidance.dialogue}
      </p>

      {/* Next Action Pill */}
      <div
        className={`mt-2 flex items-start gap-1.5 rounded-md border px-2.5 py-1.5 font-mono leading-snug ${
          compact ? 'text-[10px]' : 'text-[11px]'
        } ${theme.nextPill}`}
      >
        <span className="shrink-0 font-bold uppercase tracking-wider">NEXT:</span>
        <span>{guidance.checklistHint}</span>
      </div>
    </section>
  );
}
