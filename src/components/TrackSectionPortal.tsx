import {
  ArrowRight,
  Bot,
  Building2,
  CheckCircle2,
  Cpu,
  Layers,
  ShieldCheck,
  Sparkles,
  Wrench,
} from 'lucide-react';
import {
  evaluateTrackEligibility,
  getApplicationTracks,
  MACHINE_BADGE_SPECS,
  type ApplicationTrackSpec,
  type MachineBadgeId,
  type SectionId,
} from '../domain/tracks/trackRegistry';
import { ROBOT_DESIGNS } from '../domain/robotics/robotCatalog';
import { useAppStore } from '../state/useAppStore';

const FUTURE_TRACK_PREVIEWS: ReadonlyArray<{
  code: string;
  title: string;
  requiredMachineBadges: MachineBadgeId[];
  note: string;
}> = [
  {
    code: 'FUT-MOB-01',
    title: 'Micro-Mobility Cargo Trikes',
    requiredMachineBadges: ['MACHINE_ZONING', 'MACHINE_WELDING', 'MACHINE_LASER'],
    note: 'Plugs into the same welding, laser & 48V VESC badges.',
  },
  {
    code: 'FUT-HLT-02',
    title: 'Modular Solar Health Huts',
    requiredMachineBadges: ['MACHINE_ZONING', 'MACHINE_WOOD_CNC', 'MACHINE_LASER'],
    note: 'Reuses Skylark 250 timber CNC + Raising bay certification.',
  },
  {
    code: 'FUT-AGR-03',
    title: 'Agri-Rigs & Biochar Energy',
    requiredMachineBadges: ['MACHINE_ZONING', 'MACHINE_WELDING', 'MACHINE_MACHINING'],
    note: 'Extends ASTM A706 truss & 4140 machining operator credentials.',
  },
];

export interface TrackSectionPortalProps {
  compact?: boolean;
  className?: string;
}

export function TrackSectionPortal({
  compact = false,
  className = '',
}: TrackSectionPortalProps) {
  const activeSection = useAppStore((s) => s.activeSection);
  const setActiveSection = useAppStore((s) => s.setActiveSection);
  const activeTrackId = useAppStore((s) => s.activeTrackId);
  const setActiveTrackId = useAppStore((s) => s.setActiveTrackId);
  const activeRobotDesignId = useAppStore((s) => s.activeRobotDesignId);
  const certMode = useAppStore((s) => s.certMode);
  const getAllBayBadges = useAppStore((s) => s.getAllBayBadges);
  const getHouseRaisingBadge = useAppStore((s) => s.getHouseRaisingBadge);
  const openCertificationStationInXrLab = useAppStore(
    (s) => s.openCertificationStationInXrLab
  );
  const setActiveTab = useAppStore((s) => s.setActiveTab);

  // Subscribe to reactive store triggers
  useAppStore((s) => s.auditLog.length);
  useAppStore((s) => s.houseRaisingCert);
  useAppStore((s) => s.rebarH2ArmCert.powertrainMode);

  const allBayBadges = getAllBayBadges();
  const raisingBadge = getHouseRaisingBadge();
  const combinedScores = [...allBayBadges, raisingBadge];
  const badgeScoreMap = new Map(combinedScores.map((b) => [b.bayId, b]));

  const earnedMachineBadges: MachineBadgeId[] = MACHINE_BADGE_SPECS.filter(
    (spec) => badgeScoreMap.get(spec.bayId)?.passed
  ).map((spec) => spec.id);

  const activeRobotDesign = ROBOT_DESIGNS.find((d) => d.id === activeRobotDesignId);

  const houseTracks = getApplicationTracks('HOUSES');
  const robotTracks = getApplicationTracks('ROBOTS');
  const machineTracks = getApplicationTracks('MACHINES');
  const futureTracks = getApplicationTracks('FUTURE');

  const handleActivateTrack = (track: ApplicationTrackSpec) => {
    if (track.section !== 'FUTURE') {
      setActiveSection(track.section);
    }
    setActiveTrackId(track.id);
    const firstPending = track.requiredBays.find((bay) => !badgeScoreMap.get(bay)?.passed);
    openCertificationStationInXrLab(firstPending ?? track.requiredBays[0] ?? 'ZONING_SAFETY');
  };

  const renderMachineBadgePills = (badgeIds: MachineBadgeId[]) => (
    <div className="mt-2 flex flex-wrap gap-1">
      {badgeIds.map((bId) => {
        const spec = MACHINE_BADGE_SPECS.find((m) => m.id === bId);
        if (!spec) return null;
        const score = badgeScoreMap.get(spec.bayId);
        const passed = Boolean(score?.passed);
        return (
          <button
            key={bId}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setActiveSection('MACHINES');
              openCertificationStationInXrLab(spec.bayId);
            }}
            title={`${spec.title} (${score?.score ?? 0}%) — Click to open Bay ${spec.stationNumber}`}
            className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 font-mono text-[9px] font-semibold transition ${
              passed
                ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                : 'border-slate-700 bg-slate-950 text-slate-300 hover:border-amber-400/60'
            }`}
          >
            {passed ? (
              <CheckCircle2 className="h-2.5 w-2.5 text-emerald-400" />
            ) : (
              <Wrench className="h-2.5 w-2.5 text-slate-400" />
            )}
            <span>{spec.code}</span>
          </button>
        );
      })}
    </div>
  );

  const renderTrackCard = (
    track: ApplicationTrackSpec,
    accent: 'amber' | 'cyan' | 'emerald'
  ) => {
    const isActive = activeTrackId === track.id;
    const elig = evaluateTrackEligibility({
      trackId: track.id,
      bayScores: combinedScores,
      certMode,
      machineBadgesEarned: earnedMachineBadges,
      robotDesign: activeRobotDesign,
    });
    const borderCls =
      accent === 'amber'
        ? isActive
          ? 'border-amber-400 bg-amber-950/25'
          : 'border-slate-800 bg-slate-900/70 hover:border-amber-500/50'
        : accent === 'cyan'
          ? isActive
            ? 'border-cyan-400 bg-cyan-950/25'
            : 'border-slate-800 bg-slate-900/70 hover:border-cyan-500/50'
          : isActive
            ? 'border-emerald-400 bg-emerald-950/25'
            : 'border-slate-800 bg-slate-900/70 hover:border-emerald-500/50';

    return (
      <div
        key={track.id}
        onClick={() => {
          if (track.section !== 'FUTURE') setActiveSection(track.section);
          setActiveTrackId(track.id);
        }}
        className={`cursor-pointer rounded-xl border p-2.5 transition ${borderCls}`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 font-mono text-[10px]">
              <span className="rounded bg-slate-950 px-1.5 py-0.5 font-bold text-slate-200">
                {track.code}
              </span>
              <span className="text-slate-400">{track.credentialTrackId}</span>
            </div>
            <div className="mt-1 text-xs font-bold text-slate-100">{track.title}</div>
          </div>
          <span
            className={`shrink-0 rounded px-1.5 py-0.5 font-mono text-[9px] font-bold ${
              elig.eligible
                ? 'bg-emerald-500/20 text-emerald-300'
                : 'bg-slate-800 text-slate-300'
            }`}
          >
            {elig.completedBays.length}/{elig.requiredBays.length} Bays
          </span>
        </div>

        {!compact && (
          <p className="mt-1 text-[11px] leading-snug text-slate-400">{track.summary}</p>
        )}

        {renderMachineBadgePills(track.requiredMachineBadges)}

        <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-slate-800/80 pt-2">
          <span className="font-mono text-[9px] text-slate-400">
            {track.supportsItemPassport ? 'VC + did:gfp:item:* Passport' : 'Operator W3C VC'}
          </span>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleActivateTrack(track);
            }}
            className="inline-flex items-center gap-1 rounded bg-slate-800 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-300 hover:bg-amber-500 hover:text-slate-950"
          >
            <span>Open Track</span>
            <ArrowRight className="h-3 w-3" />
          </button>
        </div>
      </div>
    );
  };

  return (
    <section
      data-testid="track-section-portal"
      className={`border-b border-slate-800 bg-slate-950/90 px-3 py-2.5 ${className}`}
    >
      {/* Top Section Strip Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Layers className="h-3.5 w-3.5 text-amber-400" />
          <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-slate-200">
            Sectioned Certification Architecture
          </span>
          <span className="hidden font-mono text-[10px] text-slate-500 sm:inline">
            Machines → Houses → Robots → Future Applications
          </span>
        </div>

        <div className="flex items-center gap-1 font-mono text-[10px]">
          {(
            [
              { id: 'MACHINES', label: '1. Machines (5)', icon: Wrench },
              { id: 'HOUSES', label: '2. Houses', icon: Building2 },
              { id: 'ROBOTS', label: '3. Robots (2)', icon: Bot },
            ] as Array<{ id: SectionId; label: string; icon: typeof Wrench }>
          ).map((sec) => {
            const Icon = sec.icon;
            const active = activeSection === sec.id;
            return (
              <button
                key={sec.id}
                type="button"
                onClick={() => setActiveSection(sec.id)}
                className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 font-semibold transition ${
                  active
                    ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                    : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className="h-3 w-3" />
                <span>{sec.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Section Content */}
      <div className="mt-2.5">
        {activeSection === 'MACHINES' && (
          <div className="space-y-2">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
              {MACHINE_BADGE_SPECS.map((badge) => {
                const score = badgeScoreMap.get(badge.bayId);
                const passed = Boolean(score?.passed);
                return (
                  <button
                    key={badge.id}
                    type="button"
                    onClick={() => openCertificationStationInXrLab(badge.bayId)}
                    className={`flex flex-col justify-between rounded-xl border p-2.5 text-left transition ${
                      passed
                        ? 'border-emerald-500/50 bg-emerald-950/25'
                        : 'border-slate-800 bg-slate-900/70 hover:border-emerald-400/50'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between font-mono text-[10px]">
                        <span className="font-bold text-emerald-300">
                          {badge.code} · Bay {badge.stationNumber}
                        </span>
                        <span
                          className={
                            passed ? 'font-bold text-emerald-300' : 'text-slate-400'
                          }
                        >
                          {score?.score ?? 0}%
                        </span>
                      </div>
                      <div className="mt-1 text-[11px] font-bold text-slate-100">
                        {badge.title}
                      </div>
                      {!compact && (
                        <p className="mt-1 text-[10px] leading-snug text-slate-400">
                          {badge.summary}
                        </p>
                      )}
                    </div>
                    <div className="mt-2 flex items-center justify-between font-mono text-[9px] text-amber-300">
                      <span>{passed ? 'Badge Earned' : 'Certify Machine'}</span>
                      <ArrowRight className="h-3 w-3" />
                    </div>
                  </button>
                );
              })}
            </div>
            {machineTracks.length > 0 && (
              <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                {machineTracks.map((t) => renderTrackCard(t, 'emerald'))}
              </div>
            )}
          </div>
        )}

        {activeSection === 'HOUSES' && (
          <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
            {houseTracks.map((t) => renderTrackCard(t, 'amber'))}
            <div className="flex flex-col justify-between rounded-xl border border-slate-800 bg-slate-900/50 p-2.5">
              <div>
                <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold text-amber-300">
                  <Building2 className="h-3.5 w-3.5" />
                  WIKIHOUSE SKYLARK 200 / 250 PIPELINE
                </div>
                <p className="mt-1 text-[11px] text-slate-300">
                  Compose foundational <span className="font-mono text-emerald-300">MCH-01</span> +{' '}
                  <span className="font-mono text-emerald-300">MCH-02</span> machine badges with the
                  5-size planner (<code className="text-amber-200">WH-XXXS..WH-L</code>), 7-layer CAM,
                  and Bay 9 Cassette Raising.
                </p>
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setActiveTab('COMMUNITY')}
                  className="rounded border border-amber-500/40 bg-amber-500/15 px-2 py-1 font-mono text-[10px] font-bold text-amber-200 hover:bg-amber-500/25"
                >
                  5-Size House Planner
                </button>
                <button
                  type="button"
                  onClick={() => openCertificationStationInXrLab('HOUSE_RAISING')}
                  className="rounded border border-cyan-500/40 bg-cyan-500/15 px-2 py-1 font-mono text-[10px] font-bold text-cyan-200 hover:bg-cyan-500/25"
                >
                  Open Bay 9 Raising
                </button>
              </div>
            </div>
          </div>
        )}

        {activeSection === 'ROBOTS' && (
          <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
            {robotTracks.map((t) =>
              renderTrackCard(t, t.powertrainScope === 'H2_HYBRID' ? 'emerald' : 'cyan')
            )}
          </div>
        )}
      </div>

      {/* Extensible Future Application Tracks Strip */}
      {!compact && (
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800/90 bg-slate-900/40 px-2.5 py-1.5">
          <div className="flex items-center gap-1.5 font-mono text-[10px] text-slate-300">
            <Sparkles className="h-3 w-3 text-cyan-400" />
            <span className="font-bold text-slate-200">Extensible Track Registry:</span>
            {futureTracks.length > 0 ? (
              futureTracks.map((ft) => (
                <span
                  key={ft.id}
                  className="rounded border border-cyan-500/40 bg-cyan-950/30 px-1.5 py-0.5 text-[9px] text-cyan-200"
                >
                  {ft.code} · {ft.title}
                </span>
              ))
            ) : (
              FUTURE_TRACK_PREVIEWS.map((ft) => (
                <span
                  key={ft.code}
                  title={ft.note}
                  className="inline-flex items-center gap-1 rounded border border-slate-800 bg-slate-950 px-1.5 py-0.5 text-[9px] text-slate-400"
                >
                  <Cpu className="h-2.5 w-2.5 text-slate-500" />
                  {ft.title}
                </span>
              ))
            )}
          </div>
          <span className="inline-flex items-center gap-1 font-mono text-[9px] text-slate-500">
            <ShieldCheck className="h-3 w-3" />
            Plug-in via registerApplicationTrack()
          </span>
        </div>
      )}
    </section>
  );
}
