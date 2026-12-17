import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  Lock,
  QrCode,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import {
  deriveResearchDid,
  generateEd25519KeyPairPem,
  sha256Hex,
  type Ed25519KeyPairPem,
} from '../domain/identity/gfpCrypto';
import {
  evaluateHitlLaborEligibility,
  type HitlGateDecision,
} from '../domain/identity/hitlLaborGate';
import {
  signStageBProctorCheckoff,
  type GfpVerifiableCredential,
  type ProctorCheckoffAttestation,
} from '../domain/identity/w3cCredentialService';
import { getApplicationTrackById } from '../domain/tracks/trackRegistry';
import {
  useAppStore,
  type GfpVerifiableCredentialRecord,
  type ProctorCheckoffRecord,
} from '../state/useAppStore';

export interface ProctorCheckoffPanelProps {
  issuerPublicKeyPem?: string;
  onOpenQrBadge?: (credential: GfpVerifiableCredentialRecord) => void;
}

export function ProctorCheckoffPanel({
  issuerPublicKeyPem,
  onOpenQrBadge,
}: ProctorCheckoffPanelProps) {
  const gfpIdentitySession = useAppStore((s) => s.gfpIdentitySession);
  const activeTrackId = useAppStore((s) => s.activeTrackId);
  const issuedTrackCredentials = useAppStore((s) => s.issuedTrackCredentials);
  const proctorCheckoffs = useAppStore((s) => s.proctorCheckoffs);
  const recordStageBProctorCheckoff = useAppStore(
    (s) => s.recordStageBProctorCheckoff,
  );
  const facilityName = useAppStore((s) => s.facilityConfig.facilityName);

  const track = getApplicationTrackById(activeTrackId);
  const matchingVcRecord =
    issuedTrackCredentials.find((c) => c.trackId === activeTrackId) ??
    issuedTrackCredentials[issuedTrackCredentials.length - 1] ??
    null;
  const matchingCheckoff: ProctorCheckoffRecord | null = matchingVcRecord
    ? proctorCheckoffs.find((p) => p.vcId === matchingVcRecord.vcId) ?? null
    : null;

  const [proctorName, setProctorName] = useState('Marcus Vance · Lead Shop Proctor');
  const [facilityId, setFacilityId] = useState(
    facilityName ? facilityName.toUpperCase().replace(/[^A-Z0-9]+/g, '-').slice(0, 24) : 'LOCAL-SHOP-01',
  );
  const [notes, setNotes] = useState(
    'Verified physical LOTO, E-Stop response, toolholding, and dimensional QC in shop.',
  );
  const [hasStatutoryLicense, setHasStatutoryLicense] = useState(true);
  const [healthSanitationCleared, setHealthSanitationCleared] = useState(true);
  const [proctorKeyPair, setProctorKeyPair] = useState<Ed25519KeyPairPem | null>(null);
  const [proctorDid, setProctorDid] = useState<string>('');
  const [signing, setSigning] = useState(false);
  const [hitlDecision, setHitlDecision] = useState<HitlGateDecision | null>(null);

  const parsedStageAVc: GfpVerifiableCredential | null = (() => {
    if (!matchingVcRecord) return null;
    try {
      return JSON.parse(matchingVcRecord.vcJson) as GfpVerifiableCredential;
    } catch {
      return null;
    }
  })();

  const parsedStageBAttestation: ProctorCheckoffAttestation | null = (() => {
    if (!matchingCheckoff) return null;
    try {
      return JSON.parse(matchingCheckoff.attestationJson) as ProctorCheckoffAttestation;
    } catch {
      return null;
    }
  })();

  // Re-evaluate live HITL Labor Gate eligibility whenever inputs change
  useEffect(() => {
    let cancelled = false;
    const runEval = async () => {
      const effectiveTrack = track ?? {
        id: activeTrackId,
        title: activeTrackId,
        gfpVrTrackId: 'VR-CERT-MECH-06',
        credentialTrackId: 'VR-CERT-RBT-H2-10',
      };
      const resolvedIssuerPubKey =
        issuerPublicKeyPem ?? gfpIdentitySession?.publicKeyPem ?? '';

      const decision = await evaluateHitlLaborEligibility({
        session: gfpIdentitySession,
        stageAVc: parsedStageAVc,
        issuerPublicKeyPem: resolvedIssuerPubKey,
        stageBAttestation: parsedStageBAttestation,
        track: effectiveTrack,
        hasStatutoryLicenseAttested: hasStatutoryLicense,
        healthSanitationGateCleared: healthSanitationCleared,
      });
      if (!cancelled) setHitlDecision(decision);
    };
    void runEval();
    return () => {
      cancelled = true;
    };
  }, [
    gfpIdentitySession,
    activeTrackId,
    track,
    matchingVcRecord,
    matchingCheckoff,
    issuerPublicKeyPem,
    hasStatutoryLicense,
    healthSanitationCleared,
  ]);

  const handleSignStageB = async () => {
    if (!parsedStageAVc) return;
    setSigning(true);
    try {
      let kp = proctorKeyPair;
      let pDid = proctorDid;
      if (!kp || !pDid) {
        kp = await generateEd25519KeyPairPem();
        pDid = await deriveResearchDid(kp.publicKeyPem);
        setProctorKeyPair(kp);
        setProctorDid(pDid);
      }

      const attestation = await signStageBProctorCheckoff({
        stageAVc: parsedStageAVc,
        proctorDid: pDid,
        proctorName,
        facilityId,
        notes,
        proctorKeyPair: kp,
      });
      const stageAJwsSha256 = await sha256Hex(parsedStageAVc.proof.jws);

      const record: ProctorCheckoffRecord = {
        vcId: attestation.vcId,
        stageAJwsSha256,
        subjectDid: attestation.subjectDid,
        trackId: attestation.trackId,
        microfactoryTrackId: attestation.microfactoryTrackId,
        proctorDid: attestation.proctorDid,
        proctorName: attestation.proctorName,
        facilityId: attestation.facilityId,
        checkedOffAtIso: attestation.checkedOffAtIso,
        notes: attestation.notes,
        attestationJson: JSON.stringify(attestation, null, 2),
      };
      recordStageBProctorCheckoff(record);
    } finally {
      setSigning(false);
    }
  };

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/75 p-4 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-wider text-amber-400">
            <ClipboardCheck className="h-4 w-4" />
            Two-Stage Sign-Off · Stage B Local Shop Proctor &amp; HITL Dispatch Gate
          </div>
          <h3 className="text-lg font-bold text-slate-100">
            Detached Stage B Proctor Checkoff &amp; Live HITL Labor Eligibility
          </h3>
          <p className="text-xs text-slate-400">
            Stage A W3C VC remains immutable after Ed25519 issuance. Local Shop Proctors sign a
            detached <code className="text-amber-300">ProctorCheckoffAttestation</code> bound to{' '}
            <code className="text-amber-300">sha256(stageAVc.proof.jws)</code>.
          </p>
        </div>

        {/* Live HITL Gate Status Badge */}
        {hitlDecision && (
          <div
            className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 font-mono text-xs font-bold ${
              hitlDecision.allowed
                ? 'border-emerald-500/60 bg-emerald-950/60 text-emerald-300'
                : 'border-red-500/50 bg-red-950/50 text-red-300'
            }`}
          >
            {hitlDecision.allowed ? (
              <>
                <ShieldCheck className="h-4 w-4 text-emerald-400" />
                HITL DISPATCH: 200 ALLOWED
              </>
            ) : (
              <>
                <Lock className="h-4 w-4 text-red-400" />
                HITL DISPATCH: 403 BLOCKED ({hitlDecision.errorCode})
              </>
            )}
          </div>
        )}
      </div>

      {/* Stage A / Stage B Status Strip */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div
          className={`rounded-lg border p-3 text-xs ${
            matchingVcRecord
              ? 'border-emerald-500/40 bg-emerald-950/25'
              : 'border-slate-800 bg-slate-950/70'
          }`}
        >
          <div className="font-mono text-[10px] uppercase text-slate-400">
            Stage A · Virtual VR/XR Exam W3C VC
          </div>
          {matchingVcRecord ? (
            <div className="mt-1 space-y-0.5 font-mono text-[11px]">
              <div className="flex items-center gap-1.5 font-bold text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5" />
                PASSED · {matchingVcRecord.vcId}
              </div>
              <div className="text-slate-300">
                Track: {matchingVcRecord.gfpVrTrackId} ({matchingVcRecord.microfactoryTrackId})
              </div>
              <div className="text-slate-400">
                Expires: {matchingVcRecord.expirationDate.slice(0, 10)} (12-mo refresh)
              </div>
            </div>
          ) : (
            <div className="mt-1 text-slate-400">
              No Stage A W3C VC issued yet. Pass Proctored Exam (&ge; 85%, 0 critical faults) to
              issue Stage A VC.
            </div>
          )}
        </div>

        <div
          className={`rounded-lg border p-3 text-xs ${
            matchingCheckoff
              ? 'border-emerald-500/40 bg-emerald-950/25'
              : 'border-amber-500/35 bg-amber-950/20'
          }`}
        >
          <div className="font-mono text-[10px] uppercase text-slate-400">
            Stage B · Detached Local Shop Proctor Attestation
          </div>
          {matchingCheckoff ? (
            <div className="mt-1 space-y-0.5 font-mono text-[11px]">
              <div className="flex items-center gap-1.5 font-bold text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5" />
                APPROVED · {matchingCheckoff.proctorName}
              </div>
              <div className="text-slate-300">Facility: {matchingCheckoff.facilityId}</div>
              <div className="truncate text-slate-400">
                JWS Link: {matchingCheckoff.stageAJwsSha256.slice(0, 24)}…
              </div>
            </div>
          ) : (
            <div className="mt-1 text-amber-200/80">
              Pending live shop proctor sign-off. Required before physical HITL shift dispatch.
            </div>
          )}
        </div>
      </div>

      {/* Proctor Form & Statutory Toggles */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <label className="space-y-1 text-xs">
          <span className="font-mono text-[11px] text-slate-400">Proctor Full Name</span>
          <input
            type="text"
            value={proctorName}
            onChange={(e) => setProctorName(e.target.value)}
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
          />
        </label>

        <label className="space-y-1 text-xs">
          <span className="font-mono text-[11px] text-slate-400">Shop Facility ID</span>
          <input
            type="text"
            value={facilityId}
            onChange={(e) => setFacilityId(e.target.value)}
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
          />
        </label>

        <label className="space-y-1 text-xs">
          <span className="font-mono text-[11px] text-slate-400">Proctor Inspection Notes</span>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
          />
        </label>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-4 text-xs text-slate-300">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={hasStatutoryLicense}
              onChange={(e) => setHasStatutoryLicense(e.target.checked)}
              className="accent-emerald-400"
            />
            Statutory License / LOTO Attested
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={healthSanitationCleared}
              onChange={(e) => setHealthSanitationCleared(e.target.checked)}
              className="accent-emerald-400"
            />
            Zero-PII Pre-Shift Health &amp; Safety Cleared
          </label>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={!parsedStageAVc || signing}
            onClick={handleSignStageB}
            className="flex items-center gap-1.5 rounded-lg bg-amber-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-45"
          >
            <UserCheck className="h-4 w-4" />
            {matchingCheckoff ? 'Re-Sign Stage B Checkoff' : 'Sign Stage B Proctor Checkoff'}
          </button>

          {matchingVcRecord && onOpenQrBadge && (
            <button
              type="button"
              onClick={() => onOpenQrBadge(matchingVcRecord)}
              className="flex items-center gap-1.5 rounded-lg border border-cyan-500/50 bg-cyan-500/15 px-3 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25"
            >
              <QrCode className="h-4 w-4" />
              View QR Shop Badge
            </button>
          )}
        </div>
      </div>

      {/* Live HITL Reasons */}
      {hitlDecision && (
        <div
          className={`rounded-lg border p-3 text-xs ${
            hitlDecision.allowed
              ? 'border-emerald-500/35 bg-emerald-950/30 text-emerald-200'
              : 'border-red-500/35 bg-red-950/30 text-red-200'
          }`}
        >
          <div className="mb-1 flex items-center gap-1.5 font-mono text-[11px] font-bold">
            {hitlDecision.allowed ? (
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
            ) : (
              <ShieldAlert className="h-4 w-4 text-red-400" />
            )}
            HITL Gate Evaluation ({hitlDecision.statusCode})
          </div>
          <ul className="list-disc space-y-0.5 pl-5 text-[11px]">
            {hitlDecision.reasons.map((r, i) => (
              <li key={i}>{r}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
