import {
  AlertOctagon,
  AlertTriangle,
  Bot,
  CheckCircle2,
  Compass,
  Eye,
  EyeOff,
  Info,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  speakForgeGuidance,
  stopForgeGuidance,
} from '../domain/audio/workshopAudio';
import type {
  InstructorGuidance,
  InstructorTone,
} from '../domain/instructor/npcGuide';
import { useAppStore } from '../state/useAppStore';

export interface InstructorGuidanceBannerProps {
  guidance: InstructorGuidance;
  whyItMatters?: string;
  compact?: boolean;
  npcVisible?: boolean;
  onToggle3dNpc?: () => void;
  className?: string;
}

function deriveWhyItMatters(guidance: InstructorGuidance): string {
  if (guidance.activeTrapOrFault) {
    switch (guidance.activeTrapOrFault) {
      case 'ENTANGLEMENT_TRAP':
        return 'Rotating spindles snag loose fabric in milliseconds and pull hands into the cutter.';
      case 'VACUUM_DROP':
        return 'Low vacuum suction allows heavy 18 mm plywood sheets to shift and snap bits mid-cut.';
      case 'SPINDLE_CHATTER':
        return 'Excessive chip load deflects the cutter, ruins slot tolerances, and risks tool breakage.';
      case 'PVC_CHLORINE_TRAP':
        return 'Laser cutting PVC releases toxic hydrochloric acid gas that corrodes optics and harms lungs.';
      case 'CHUCK_KEY_TRAP':
        return 'A seated chuck key launches as a high-velocity steel projectile the instant the lathe starts.';
      case 'A615_BRITTLE_TRAP':
        return 'Uncontrolled carbon in ASTM A615 rebar causes brittle weld cracking under 4-DOF arm loads.';
      case 'ENCLOSED_H2_TRAP':
        return 'Buoyant hydrogen gas pockets beneath solid canopies instead of venting safely upward.';
      default:
        return 'Resolving active safety traps protects both operator limbs and structural part integrity.';
    }
  }
  switch (guidance.stationId) {
    case 'ZONING_SAFETY':
      return 'Isolating combustible timber dust from hot-work sparks prevents workshop fires and explosions.';
    case 'WOOD_CNC':
      return 'Verified pre-flight hold-down, tooling, and ±0.25 mm tolerances ensure tight Skylark joints.';
    case 'WELDING':
      return 'Proper shielding gas, heat input, and PPE prevent porous structural welds and arc-flash injuries.';
    case 'LASER':
      return 'Correct material checks, OD6+ eyewear, and fume exhaust keep optical kerf clean and safe.';
    case 'MACHINING':
      return 'Removing the chuck key, closing guards, and using flood coolant holds H7 axle-hub tolerances.';
    case 'ROBOT_ASSEMBLY':
      return 'ESD grounding, 50 Ω pre-charge, and 28 N·m hub torque protect 48V electronics and drivetrains.';
    case 'ROBOT_TESTING':
      return 'Proving < 0.50 m stopping distance and E-stop cutoff guarantees safe human-shared operation.';
    case 'REBAR_H2_ARM':
      return 'Hardware STM32 cutoffs and open-top venting enforce fail-safe hydrogen and 4-DOF arm operation.';
    default:
      return 'Following sequential engineering checks prevents costly rework and shop hazards.';
  }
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
  whyItMatters,
  compact = false,
  npcVisible = true,
  onToggle3dNpc,
  className = '',
}: InstructorGuidanceBannerProps) {
  const theme = TONE_THEMES[guidance.tone];
  const audioMuted = useAppStore((s) => s.audioMuted);
  const toggleAudioMuted = useAppStore((s) => s.toggleAudioMuted);
  const resolvedWhy = whyItMatters ?? deriveWhyItMatters(guidance);

  const handleSpeakGuidance = () => {
    const narration = `${guidance.headline}. ${guidance.dialogue} Why this matters: ${resolvedWhy}`;
    if (audioMuted) {
      toggleAudioMuted();
    }
    speakForgeGuidance(narration, false);
  };

  const handleMuteToggle = () => {
    if (!audioMuted) {
      stopForgeGuidance();
    }
    toggleAudioMuted();
  };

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
      {/* Top Row: Instructor Identity, Step & Tone Badge, FORGE-01 Voice, 3D NPC Toggle */}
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

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="rounded border border-slate-700/80 bg-slate-950/70 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
            Step {guidance.stepNumber}/{guidance.totalSteps}
          </span>
          <span
            className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 font-mono text-[10px] font-bold ${theme.badge}`}
          >
            <ToneIcon tone={guidance.tone} className="h-3 w-3" />
            {theme.badgeLabel}
          </span>
          <button
            type="button"
            onClick={handleSpeakGuidance}
            title="Speak FORGE-01 guidance via Web Speech API"
            className="inline-flex items-center gap-1 rounded border border-cyan-500/50 bg-cyan-500/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-cyan-200 transition hover:bg-cyan-500/25"
          >
            <Volume2 className="h-3 w-3" />
            Speak
          </button>
          <button
            type="button"
            onClick={handleMuteToggle}
            aria-pressed={audioMuted}
            title={audioMuted ? 'Unmute FORGE-01 Voice' : 'Mute FORGE-01 Voice'}
            className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold transition ${
              audioMuted
                ? 'border-slate-700 bg-slate-900 text-slate-400 hover:text-slate-200'
                : 'border-emerald-500/50 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
            }`}
          >
            {audioMuted ? (
              <VolumeX className="h-3 w-3" />
            ) : (
              <Volume2 className="h-3 w-3" />
            )}
            {audioMuted ? 'Muted' : 'Unmuted'}
          </button>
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

      {/* One-Sentence Why This Matters Callout */}
      <div
        className={`mt-1.5 flex items-start gap-1.5 rounded border border-cyan-500/30 bg-slate-950/60 px-2 py-1 leading-snug text-cyan-100/90 ${
          compact ? 'text-[10px]' : 'text-[11px]'
        }`}
      >
        <Info className="mt-0.5 h-3 w-3 shrink-0 text-cyan-400" />
        <span>
          <strong className="font-mono uppercase text-cyan-300">Why this matters:</strong>{' '}
          {resolvedWhy}
        </span>
      </div>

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
