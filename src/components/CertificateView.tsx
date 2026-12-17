import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Bot,
  Building2,
  CheckCircle2,
  Download,
  FileJson,
  FileText,
  KeyRound,
  Lock,
  QrCode,
  ShieldCheck,
  ShieldX,
} from 'lucide-react';
import {
  buildMasterProjectBom,
  formatFromUsd,
} from '../domain/bom/masterBom';
import { renderCertificateSvg } from '../domain/certification/certificateGenerator';
import { triggerBrowserDownload } from '../domain/exporters/csvJsonExporter';
import { generateShopFloorPacketMarkdown } from '../domain/exporters/shopPacketExporter';
import {
  generateEd25519KeyPairPem,
  type Ed25519KeyPairPem,
} from '../domain/identity/gfpCrypto';
import { mintItemBuildPassport } from '../domain/identity/itemPassportService';
import { buildShopBadgeQrPayload } from '../domain/identity/qrSvg';
import { issueStageAW3cCredential } from '../domain/identity/w3cCredentialService';
import { getCertificateInstructorGuidance } from '../domain/instructor/npcGuide';
import { ROBOT_DESIGNS } from '../domain/robotics/robotCatalog';
import { WIKIHOUSE_DESIGNS } from '../domain/skylark/presets';
import {
  evaluateTrackEligibility,
  getApplicationTrackById,
  getApplicationTracks,
} from '../domain/tracks/trackRegistry';
import {
  useAppStore,
  type GfpVerifiableCredentialRecord,
  type ItemBuildPassportRecord,
} from '../state/useAppStore';
import { IdentityWalletPanel } from './IdentityWalletPanel';
import { InstructorGuidanceBanner } from './InstructorGuidanceBanner';
import { ProctorCheckoffPanel } from './ProctorCheckoffPanel';
import { ProjectCircuitPanel } from './ProjectCircuitDiagram';
import { QrBadgeModal } from './QrBadgeModal';

let cachedResearchIssuerPromise: Promise<Ed25519KeyPairPem> | null = null;
function getResearchIssuerKeyPair(): Promise<Ed25519KeyPairPem> {
  if (!cachedResearchIssuerPromise) {
    cachedResearchIssuerPromise = generateEd25519KeyPairPem();
  }
  return cachedResearchIssuerPromise;
}

export function CertificateView() {
  const issuedCertificate = useAppStore((s) => s.issuedCertificate);
  const issuedMasterCredential = useAppStore((s) => s.issuedMasterCredential);
  const issuedRobotPassport = useAppStore((s) => s.issuedRobotPassport);
  const lastCredentialGateResult = useAppStore((s) => s.lastCredentialGateResult);
  const certMode = useAppStore((s) => s.certMode);
  const community = useAppStore((s) => s.community);
  const cutList = useAppStore((s) => s.cutList);
  const fabrication = useAppStore((s) => s.fabrication);
  const facilityConfig = useAppStore((s) => s.facilityConfig);
  const robotFleet = useAppStore((s) => s.robotFleet);
  const robotBom = useAppStore((s) => s.robotBom);
  const rebarH2ArmCert = useAppStore((s) => s.rebarH2ArmCert);
  const activeWikihouseDesignId = useAppStore((s) => s.activeWikihouseDesignId);
  const activeRobotDesignId = useAppStore((s) => s.activeRobotDesignId);
  const bomCurrency = useAppStore((s) => s.bomCurrency);
  const bomSourcingTier = useAppStore((s) => s.bomSourcingTier);
  const timedFaultDrills = useAppStore((s) => s.timedFaultDrills);

  const gfpIdentitySession = useAppStore((s) => s.gfpIdentitySession);
  const issuedTrackCredentials = useAppStore((s) => s.issuedTrackCredentials);
  const issueTrackVerifiableCredential = useAppStore((s) => s.issueTrackVerifiableCredential);
  const proctorCheckoffs = useAppStore((s) => s.proctorCheckoffs);
  const issuedItemPassports = useAppStore((s) => s.issuedItemPassports);
  const mintItemBuildPassportRecord = useAppStore((s) => s.mintItemBuildPassport);

  const getAllBayBadges = useAppStore((s) => s.getAllBayBadges);
  const getHouseRaisingBadge = useAppStore((s) => s.getHouseRaisingBadge);
  const getUnifiedWorkflow = useAppStore((s) => s.getUnifiedWorkflow);
  const verifyOfflineProof = useAppStore((s) => s.verifyOfflineProof);
  const markShopPacketExported = useAppStore((s) => s.markShopPacketExported);
  const openCertificationStationInXrLab = useAppStore(
    (s) => s.openCertificationStationInXrLab
  );
  const auditLog = useAppStore((s) => s.auditLog);
  const completeExamAndIssueCertificate = useAppStore(
    (s) => s.completeExamAndIssueCertificate
  );
  const setActiveTab = useAppStore((s) => s.setActiveTab);

  const [issuerKeyPair, setIssuerKeyPair] = useState<Ed25519KeyPairPem | null>(null);
  const [vcBusyTrackId, setVcBusyTrackId] = useState<string | null>(null);
  const [passportBusyKind, setPassportBusyKind] = useState<'WIKIHOUSE' | 'ROBOT' | null>(null);
  const [phase3Notice, setPhase3Notice] = useState<string | null>(null);
  const [selectedQrVc, setSelectedQrVc] = useState<GfpVerifiableCredentialRecord | null>(null);

  useEffect(() => {
    let cancelled = false;
    void getResearchIssuerKeyPair().then((kp) => {
      if (!cancelled) setIssuerKeyPair(kp);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const baseBadges = getAllBayBadges();
  const raisingBadge = getHouseRaisingBadge();
  const allTrackScores = [...baseBadges, raisingBadge];
  const certifiedCount = baseBadges.filter((b) => b.passed).length;
  const workflow = getUnifiedWorkflow();
  const guidance = getCertificateInstructorGuidance({
    issuedCertificate,
    issuedMasterCredential,
    issuedRobotPassport,
    badges: baseBadges,
    auditEventCount: auditLog.length,
  });

  const whDesign =
    WIKIHOUSE_DESIGNS.find((d) => d.id === activeWikihouseDesignId) ?? WIKIHOUSE_DESIGNS[0];
  const robotDesign =
    ROBOT_DESIGNS.find((d) => d.id === activeRobotDesignId) ?? ROBOT_DESIGNS[4];
  const tracks = getApplicationTracks();

  const houseMasterBom = buildMasterProjectBom({
    scope: 'HOUSE',
    wikihouseDesign: whDesign,
    community,
    communityCutList: cutList,
    fabrication,
    facilityConfig,
    sourcingTier: bomSourcingTier,
    currency: bomCurrency,
  });

  const robotMasterBom = buildMasterProjectBom({
    scope: 'ROBOT',
    robotDesign,
    robotFleet,
    robotBom,
    fabrication,
    facilityConfig,
    powertrainMode: rebarH2ArmCert.powertrainMode,
    sourcingTier: bomSourcingTier,
    currency: bomCurrency,
  });

  const isPracticeOnly =
    certMode === 'TRAINING' ||
    (lastCredentialGateResult !== null &&
      lastCredentialGateResult.credentialTier !== 'PROCTORED_CERTIFIED');

  const effectiveCertSvg = issuedCertificate
    ? isPracticeOnly
      ? renderCertificateSvg(
          issuedCertificate.payload,
          issuedCertificate.sha256Hex,
          certMode === 'TRAINING' ? 'PRACTICE_ONLY' : 'EXAM_INCOMPLETE_BLOCKED'
        )
      : issuedCertificate.certificateSvg
    : null;

  const [verifyInput, setVerifyInput] = useState('');
  const [verifyResult, setVerifyResult] = useState<{
    valid: boolean;
    reason: string;
  } | null>(null);

  const handleVerify = async () => {
    const raw =
      verifyInput.trim() ||
      issuedCertificate?.verificationJson ||
      issuedMasterCredential?.verificationJson ||
      issuedRobotPassport?.verificationJson ||
      '';
    if (!raw) return;
    const res = await verifyOfflineProof(raw);
    setVerifyResult({ valid: res.valid, reason: res.reason });
  };

  const handleDownloadShopPacket = () => {
    const md = generateShopFloorPacketMarkdown({
      community,
      cutList,
      fabrication,
      robotFleet,
      robotBom,
      rebarH2State: rebarH2ArmCert,
      badges: baseBadges,
      workflow,
    });
    triggerBrowserDownload(`${community.id}-shop-packet.md`, md, 'text/markdown');
    markShopPacketExported();
  };

  const handleIssueTrackVc = async (trackId: string) => {
    setPhase3Notice(null);
    const track = getApplicationTrackById(trackId);
    if (!track) return;

    const elig = evaluateTrackEligibility({
      trackId,
      bayScores: allTrackScores,
      certMode,
      robotDesign,
      timedDrillPassed: timedFaultDrills.outcome === 'TIMED_OUT' ? false : undefined,
    });
    if (!elig.eligible) {
      setPhase3Notice(
        `Stage A W3C VC Blocked (${elig.credentialTier}): ${elig.reasons.join(' ')}`
      );
      return;
    }
    if (!gfpIdentitySession) {
      setPhase3Notice(
        'Provision your goodfaith-nx Auth0 + Plaid IDV DID wallet above before issuing a Stage A W3C VC.'
      );
      return;
    }

    setVcBusyTrackId(trackId);
    try {
      const kp = issuerKeyPair ?? (await getResearchIssuerKeyPair());
      const requiredScores = elig.requiredBays.map(
        (bId) => allTrackScores.find((x) => x.bayId === bId)?.score ?? 0
      );
      const avgScore =
        requiredScores.length > 0
          ? Math.round(
              requiredScores.reduce((acc, v) => acc + v, 0) / requiredScores.length
            )
          : 90;

      const vc = await issueStageAW3cCredential({
        session: gfpIdentitySession,
        track,
        scorePct: avgScore,
        checkpointsPassed: track.stations.map((st) => st.label),
        issuerKeyPair: kp,
      });

      const qrPayload = JSON.stringify(
        buildShopBadgeQrPayload({
          vcId: vc.id,
          did: vc.credentialSubject.id,
          trackId: vc.credentialSubject.trackId,
          microfactoryTrackId: vc.credentialSubject.microfactoryTrackId,
          stageA: 'PASSED',
          stageB: 'PENDING',
          exp: vc.expirationDate.slice(0, 10),
          sig: vc.proof.jws.slice(0, 32),
        })
      );

      const record: GfpVerifiableCredentialRecord = {
        trackId: track.id,
        gfpVrTrackId: vc.credentialSubject.trackId,
        microfactoryTrackId: vc.credentialSubject.microfactoryTrackId,
        vcId: vc.id,
        vcJson: JSON.stringify(vc, null, 2),
        subjectDid: vc.credentialSubject.id,
        issuerDid: vc.issuer,
        issuanceDate: vc.issuanceDate,
        expirationDate: vc.expirationDate,
        stageAStatus: 'PASSED',
        qrPayload,
      };
      issueTrackVerifiableCredential(record);
      setPhase3Notice(
        `Issued immutable Stage A Ed25519 W3C VC (${vc.id}) for ${track.title}. Ready for Stage B Local Shop Proctor sign-off.`
      );
    } finally {
      setVcBusyTrackId(null);
    }
  };

  const handleMintItemPassport = async (assetKind: 'WIKIHOUSE' | 'ROBOT') => {
    setPhase3Notice(null);
    if (!gfpIdentitySession) {
      setPhase3Notice(
        'Provision your goodfaith-nx Operator DID wallet above before minting a did:gfp:item:* Build Passport.'
      );
      return;
    }

    setPassportBusyKind(assetKind);
    try {
      const kp = issuerKeyPair ?? (await getResearchIssuerKeyPair());
      const stamp = new Date().toISOString().replace(/[^0-9]/g, '').slice(2, 12);
      const isHouse = assetKind === 'WIKIHOUSE';
      const serialNumber = isHouse
        ? `${whDesign.code}-${stamp}`
        : `${robotDesign.code}-${stamp}`;
      const appraisedValueCents = Math.max(
        100,
        Math.round((isHouse ? houseMasterBom.activeTotalUsd : robotMasterBom.activeTotalUsd) * 100)
      );

      const passport = await mintItemBuildPassport({
        assetKind,
        serialNumber,
        designCode: isHouse ? whDesign.code : robotDesign.code,
        designId: isHouse ? whDesign.id : robotDesign.id,
        powertrainMode: isHouse ? 'TIMBER_STRUCTURAL' : rebarH2ArmCert.powertrainMode,
        facilityName: facilityConfig.facilityName,
        operatorDid: gfpIdentitySession.did,
        appraisedValueCents,
        issuerKeyPair: kp,
      });

      const record: ItemBuildPassportRecord = {
        itemDid: passport.itemDid,
        assetKind: passport.assetKind,
        serialNumber: passport.serialNumber,
        designCode: passport.designCode,
        commitmentRoot: passport.commitmentRoot,
        appraisedValueCents: passport.attestationVc.payload.appraisedValueCents ?? appraisedValueCents,
        issuedAtIso: passport.issuedAtIso,
        passportJson: JSON.stringify(passport, null, 2),
      };
      mintItemBuildPassportRecord(record);
      setPhase3Notice(
        `Minted ${assetKind} Build Passport ${passport.itemDid} for serial ${passport.serialNumber} (${formatFromUsd(appraisedValueCents / 100, bomCurrency)} appraised).`
      );
    } finally {
      setPassportBusyKind(null);
    }
  };

  return (
    <div className="h-full overflow-y-auto bg-slate-950 p-6">
      <div className="mx-auto max-w-6xl space-y-6">
        <InstructorGuidanceBanner guidance={guidance} />

        {/* PRACTICE ONLY / EXAM GATE WATERMARK BANNER */}
        {isPracticeOnly && (
          <div
            data-testid="certificate-practice-banner"
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/60 bg-amber-950/35 px-4 py-3 text-xs text-amber-100"
          >
            <div className="flex items-center gap-2.5">
              <AlertTriangle className="h-5 w-5 shrink-0 text-amber-400" />
              <div>
                <div className="font-mono text-xs font-extrabold uppercase tracking-wider text-amber-300">
                  {certMode === 'TRAINING'
                    ? 'PRACTICE ONLY — NOT CERTIFIED (TRAINING MODE ACTIVE)'
                    : 'PROCTORED EXAM INCOMPLETE — STAGE A W3C VC BLOCKED'}
                </div>
                <div className="text-[11px] text-amber-100/85">
                  {certMode === 'TRAINING'
                    ? 'Training Mode snapshots carry a PRACTICE ONLY watermark. Switch to Proctored Exam Mode in the WebXR Lab and score >= 85% with 0 critical faults to mint a certified W3C Ed25519 VC.'
                    : lastCredentialGateResult?.reasons.join(' ') ||
                      'Complete all required track bays >= 85% with 0 critical faults in Exam Mode.'}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('XR_CNC_LAB')}
              className="rounded-lg bg-amber-500 px-3 py-1.5 font-mono text-[11px] font-bold text-slate-950 hover:bg-amber-400"
            >
              Open WebXR Exam Lab →
            </button>
          </div>
        )}

        <ProjectCircuitPanel />

        {/* Header Actions */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="font-mono text-xs uppercase tracking-widest text-amber-400">
              07 · Verifiable Credentials &amp; Build Passports ({baseBadges.length}-Bay + Bay 9 Raising)
            </div>
            <h2 className="text-2xl font-bold text-slate-100">
              {issuedCertificate
                ? `${issuedCertificate.payload.operatorName} — ${issuedCertificate.payload.certificateId}`
                : 'goodfaith-nx W3C Ed25519 Credentials & Item Build Passports'}
            </h2>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleDownloadShopPacket}
              className="flex items-center gap-1.5 rounded-lg border border-emerald-500/50 bg-emerald-500/15 px-3.5 py-2 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25"
            >
              <FileText className="h-4 w-4" />
              Download Shop-Floor Packet (.md)
            </button>

            {issuedCertificate && effectiveCertSvg ? (
              <>
                <button
                  type="button"
                  onClick={() =>
                    triggerBrowserDownload(
                      `${issuedCertificate.payload.certificateId}.svg`,
                      effectiveCertSvg,
                      'image/svg+xml'
                    )
                  }
                  className="flex items-center gap-2 rounded-lg bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400"
                >
                  <Download className="h-4 w-4" />
                  Download Certificate (.svg)
                </button>
                <button
                  type="button"
                  onClick={() =>
                    triggerBrowserDownload(
                      `${issuedCertificate.payload.certificateId}-proof.json`,
                      issuedCertificate.verificationJson,
                      'application/json'
                    )
                  }
                  className="flex items-center gap-2 rounded-lg border border-cyan-500/50 bg-cyan-500/15 px-4 py-2 text-xs font-semibold text-cyan-300 hover:bg-cyan-500/25"
                >
                  <FileJson className="h-4 w-4" />
                  Download SHA-256 Proof (.json)
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setActiveTab('XR_CNC_LAB')}
                  className="rounded-lg bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400"
                >
                  Go to WebXR Build &amp; Cert Lab
                </button>
                <button
                  type="button"
                  onClick={completeExamAndIssueCertificate}
                  className="flex items-center gap-1.5 rounded-lg border border-cyan-500/50 bg-cyan-500/15 px-4 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25"
                >
                  <Award className="h-4 w-4" />
                  Sign Snapshot Credentials
                </button>
              </>
            )}
          </div>
        </div>

        {phase3Notice && (
          <div className="rounded-xl border border-cyan-500/40 bg-cyan-950/35 px-4 py-2.5 font-mono text-xs text-cyan-100">
            {phase3Notice}
          </div>
        )}

        {/* PHASE 3.1: Auth0 + Plaid IDV Sovereign Digital Identity Wallet */}
        <IdentityWalletPanel />

        {/* PHASE 3.2: 4-Track Ed25519 W3C Verifiable Credential Issuance */}
        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-emerald-400">
                <KeyRound className="h-4 w-4" />
                4-Track W3C Ed25519 Verifiable Credentials (Stage A Gate)
              </div>
              <h3 className="text-lg font-bold text-slate-100">
                Role-Based Certification Tracks ({issuedTrackCredentials.length}/{tracks.length} VCs Issued)
              </h3>
            </div>
            <span className="rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1 font-mono text-[11px] text-slate-300">
              Mode: <strong className={certMode === 'EXAM' ? 'text-emerald-300' : 'text-amber-300'}>{certMode}</strong> · Gate: ≥ 85% &amp; 0 Faults
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {tracks.map((tr) => {
              const elig = evaluateTrackEligibility({
                trackId: tr.id,
                bayScores: allTrackScores,
                certMode,
                robotDesign,
                timedDrillPassed: timedFaultDrills.outcome === 'TIMED_OUT' ? false : undefined,
              });
              const issuedVc = issuedTrackCredentials.find((c) => c.trackId === tr.id);
              const checkoff = issuedVc
                ? proctorCheckoffs.find((p) => p.vcId === issuedVc.vcId) ?? null
                : null;
              const canMint = elig.eligible && Boolean(gfpIdentitySession);

              return (
                <div
                  key={tr.id}
                  className={`flex flex-col justify-between rounded-xl border p-3.5 space-y-2.5 ${
                    issuedVc
                      ? 'border-emerald-500/50 bg-emerald-950/20'
                      : elig.eligible
                        ? 'border-cyan-500/50 bg-cyan-950/20'
                        : 'border-slate-800 bg-slate-950/75'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                      <span className="rounded bg-slate-900 px-1.5 py-0.5 font-bold text-amber-300">
                        {tr.code} · {tr.gfpVrTrackId}
                      </span>
                      <span
                        className={`rounded px-1.5 py-0.5 font-bold ${
                          elig.credentialTier === 'PROCTORED_CERTIFIED'
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : elig.credentialTier === 'PRACTICE_ONLY'
                              ? 'bg-amber-500/20 text-amber-300'
                              : 'bg-red-500/20 text-red-300'
                        }`}
                      >
                        {elig.credentialTier}
                      </span>
                    </div>
                    <div className="mt-1.5 text-sm font-bold text-slate-100">{tr.title}</div>
                    <p className="mt-0.5 text-[11px] text-slate-400">{tr.summary}</p>
                    <div className="mt-2 font-mono text-[10px] text-slate-300">
                      Bays Ready: {elig.completedBays.length}/{elig.requiredBays.length} · Min Score:{' '}
                      {elig.lowestRequiredScorePct}% · Faults: {elig.criticalFaultCount}
                    </div>
                    {!elig.eligible && elig.reasons.length > 0 && (
                      <div className="mt-1.5 text-[10px] text-amber-200/85">
                        Blocked: {elig.reasons[0]}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-2">
                    <button
                      type="button"
                      disabled={!canMint || vcBusyTrackId === tr.id}
                      onClick={() => handleIssueTrackVc(tr.id)}
                      className="flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1.5 text-[11px] font-bold text-slate-950 hover:bg-emerald-400 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500"
                    >
                      {canMint ? (
                        <Award className="h-3.5 w-3.5" />
                      ) : (
                        <Lock className="h-3.5 w-3.5" />
                      )}
                      {vcBusyTrackId === tr.id
                        ? 'Signing Ed25519…'
                        : issuedVc
                          ? 'Re-Issue Stage A VC'
                          : 'Issue Stage A W3C VC'}
                    </button>

                    {issuedVc && (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setSelectedQrVc(issuedVc)}
                          className="flex items-center gap-1 rounded border border-cyan-500/50 bg-cyan-500/15 px-2.5 py-1 font-mono text-[10px] font-semibold text-cyan-200 hover:bg-cyan-500/25"
                        >
                          <QrCode className="h-3 w-3" />
                          QR Badge {checkoff ? '(A+B)' : '(A)'}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            triggerBrowserDownload(
                              `${issuedVc.vcId}.json`,
                              issuedVc.vcJson,
                              'application/json'
                            )
                          }
                          className="flex items-center gap-1 rounded border border-slate-700 bg-slate-900 px-2 py-1 font-mono text-[10px] text-slate-200 hover:border-slate-500"
                        >
                          <FileJson className="h-3 w-3" />
                          VC
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* PHASE 3.3: Two-Stage Proctor Checkoff & Live HITL Labor Dispatch Gate */}
        <ProctorCheckoffPanel
          issuerPublicKeyPem={issuerKeyPair?.publicKeyPem}
          onOpenQrBadge={(vc) => setSelectedQrVc(vc)}
        />

        {/* PHASE 3.4: did:gfp:item:* Build Passports (WikiHouse Structure & Modular Robot) */}
        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-cyan-400">
                goodfaith-nx Item Registry · did:gfp:item:* Build Passports
              </div>
              <h3 className="text-lg font-bold text-slate-100">
                Salted Merkle Selective-Disclosure Asset Passports ({issuedItemPassports.length})
              </h3>
            </div>
            <span className="font-mono text-[11px] text-slate-400">
              BOM Currency: {bomCurrency} ({bomSourcingTier})
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div className="flex items-center justify-between gap-3 rounded-xl border border-amber-500/35 bg-amber-950/15 p-3.5">
              <div>
                <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold text-amber-300">
                  <Building2 className="h-3.5 w-3.5" />
                  WIKIHOUSE STRUCTURE PASSPORT
                </div>
                <div className="mt-1 text-sm font-bold text-slate-100">
                  {whDesign.code} · {whDesign.name}
                </div>
                <div className="font-mono text-[11px] text-slate-400">
                  Appraised BOM: {formatFromUsd(houseMasterBom.activeTotalUsd, bomCurrency)} · Category: collectible
                </div>
              </div>
              <button
                type="button"
                disabled={!gfpIdentitySession || passportBusyKind === 'WIKIHOUSE'}
                onClick={() => handleMintItemPassport('WIKIHOUSE')}
                className="shrink-0 rounded-lg bg-amber-500 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-45"
              >
                {passportBusyKind === 'WIKIHOUSE' ? 'Minting…' : 'Mint House Passport'}
              </button>
            </div>

            <div className="flex items-center justify-between gap-3 rounded-xl border border-cyan-500/35 bg-cyan-950/15 p-3.5">
              <div>
                <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold text-cyan-300">
                  <Bot className="h-3.5 w-3.5" />
                  MODULAR ROBOT PASSPORT
                </div>
                <div className="mt-1 text-sm font-bold text-slate-100">
                  {robotDesign.code} · {robotDesign.name} ({rebarH2ArmCert.powertrainMode})
                </div>
                <div className="font-mono text-[11px] text-slate-400">
                  Appraised BOM: {formatFromUsd(robotMasterBom.activeTotalUsd, bomCurrency)} · Category: robotics_hardware
                </div>
              </div>
              <button
                type="button"
                disabled={!gfpIdentitySession || passportBusyKind === 'ROBOT'}
                onClick={() => handleMintItemPassport('ROBOT')}
                className="shrink-0 rounded-lg bg-cyan-500 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-400 disabled:opacity-45"
              >
                {passportBusyKind === 'ROBOT' ? 'Minting…' : 'Mint Robot Passport'}
              </button>
            </div>
          </div>

          {issuedItemPassports.length > 0 && (
            <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
              {issuedItemPassports.map((p) => (
                <div
                  key={p.itemDid}
                  className="rounded-lg border border-slate-800 bg-slate-950/90 p-3 font-mono text-[11px] space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-emerald-300">
                      {p.assetKind} · {p.serialNumber}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        triggerBrowserDownload(
                          `${p.serialNumber}-item-passport.json`,
                          p.passportJson,
                          'application/json'
                        )
                      }
                      className="rounded border border-slate-700 px-2 py-0.5 text-[10px] text-cyan-300 hover:border-cyan-400"
                    >
                      Download JSON
                    </button>
                  </div>
                  <div className="break-all text-cyan-300">{p.itemDid}</div>
                  <div className="text-slate-400">
                    Appraised: {formatFromUsd(p.appraisedValueCents / 100, bomCurrency)} ({p.appraisedValueCents}¢)
                  </div>
                  <div className="truncate text-slate-500">
                    Merkle Root: {p.commitmentRoot}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Dynamic N-Bay (8+1 Bay) Master WikiHouse Makerspace Fabricator Matrix */}
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="font-mono text-[11px] uppercase tracking-wider text-orange-400">
                Multi-Discipline Makerspace Qualification Matrix ({baseBadges.length}-Bay + Bay 9 Raising)
              </div>
              <h3 className="text-lg font-bold text-slate-100">
                Master Microfactory Fabricator Badges ({certifiedCount}/{baseBadges.length} Base Bays Certified)
              </h3>
            </div>
            {issuedMasterCredential && (
              <button
                type="button"
                onClick={() =>
                  triggerBrowserDownload(
                    `${issuedMasterCredential.payload.credentialId}-master-proof.json`,
                    issuedMasterCredential.verificationJson,
                    'application/json'
                  )
                }
                className="flex items-center gap-1.5 rounded-md border border-orange-500/50 bg-orange-500/15 px-3 py-1.5 font-mono text-xs font-semibold text-orange-300 hover:bg-orange-500/25"
              >
                <FileJson className="h-3.5 w-3.5" />
                Master {baseBadges.length}-Bay Proof (.json · {issuedMasterCredential.sha256Hex.slice(0, 10)}…)
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {allTrackScores.map((b) => (
              <button
                key={b.bayId}
                type="button"
                onClick={() => openCertificationStationInXrLab(b.bayId)}
                className={`rounded-lg border p-3 text-left transition hover:brightness-110 ${
                  b.passed
                    ? 'border-emerald-500/50 bg-emerald-950/30'
                    : 'border-slate-800 bg-slate-950/70'
                }`}
              >
                <div className="mb-1 flex items-center justify-between font-mono text-[10px]">
                  <span className={b.passed ? 'font-bold text-emerald-400' : 'text-slate-400'}>
                    {b.passed ? 'CERTIFIED' : 'IN PROGRESS'}
                  </span>
                  <span className="font-bold text-slate-200">{b.score}%</span>
                </div>
                <div className="text-xs font-semibold text-slate-100">{b.title}</div>
                <div className="mt-1 font-mono text-[10px] text-slate-500">
                  Safety Faults: {b.criticalFaults}
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* SHA-256 Modular Robot Build & Commissioning Passport */}
        {issuedRobotPassport ? (
          <div className="space-y-3 rounded-xl border border-emerald-500/35 bg-slate-900/70 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-emerald-400">
                  Proof-of-Entropy Modular Robot Commissioning Passport
                </div>
                <h3 className="text-lg font-bold text-slate-100">
                  {issuedRobotPassport.payload.robotSerial} — {issuedRobotPassport.payload.baseName} +{' '}
                  {issuedRobotPassport.payload.payloadName}
                </h3>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    triggerBrowserDownload(
                      `${issuedRobotPassport.payload.passportId}.svg`,
                      issuedRobotPassport.passportSvg,
                      'image/svg+xml'
                    )
                  }
                  className="flex items-center gap-1.5 rounded-md bg-emerald-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-emerald-400"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download Robot Passport (.svg)
                </button>
                <button
                  type="button"
                  onClick={() =>
                    triggerBrowserDownload(
                      `${issuedRobotPassport.payload.passportId}-proof.json`,
                      issuedRobotPassport.verificationJson,
                      'application/json'
                    )
                  }
                  className="flex items-center gap-1.5 rounded-md border border-emerald-500/50 bg-emerald-500/15 px-3 py-1.5 font-mono text-xs font-semibold text-emerald-300 hover:bg-emerald-500/25"
                >
                  <FileJson className="h-3.5 w-3.5" />
                  Robot Passport SHA-256 (.json)
                </button>
              </div>
            </div>
            <div
              className="overflow-hidden rounded-xl border border-slate-800 bg-slate-950 shadow-xl"
              dangerouslySetInnerHTML={{ __html: issuedRobotPassport.passportSvg }}
            />
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/50 p-4">
            <div>
              <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-emerald-400">
                Modular Robot Build &amp; Commissioning Passport (Preview Ready)
              </div>
              <div className="text-sm font-bold text-slate-100">
                {robotBom.quantity}× {robotBom.robotLabel} ({robotBom.chassisMaterialLabel}) ·{' '}
                {rebarH2ArmCert.powertrainMode}
              </div>
              <div className="text-xs text-slate-400">
                Complete all {baseBadges.length} certification bays or click Sign Snapshot Credentials to mint your cryptographic Robot Build Passport.
              </div>
            </div>
            <button
              type="button"
              onClick={completeExamAndIssueCertificate}
              className="rounded-lg border border-emerald-500/50 bg-emerald-500/15 px-3.5 py-2 text-xs font-bold text-emerald-200 hover:bg-emerald-500/25"
            >
              Mint Robot Build Passport
            </button>
          </div>
        )}

        {/* Rendered SVG Certificate Preview (when issued) */}
        {effectiveCertSvg && (
          <div
            className="overflow-hidden rounded-xl border border-slate-800 bg-slate-900 shadow-2xl"
            dangerouslySetInnerHTML={{ __html: effectiveCertSvg }}
          />
        )}

        {/* Offline SHA-256 Verifier & Audit Log (always accessible) */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
            <div className="mb-2 flex items-center justify-between">
              <span className="flex items-center gap-2 font-semibold text-slate-100">
                <ShieldCheck className="h-4 w-4 text-cyan-400" />
                Offline SHA-256 Credential Verifier
              </span>
              <div className="flex gap-2">
                {issuedCertificate && (
                  <button
                    type="button"
                    onClick={() => setVerifyInput(issuedCertificate.verificationJson)}
                    className="font-mono text-[11px] text-amber-400 hover:underline"
                  >
                    Load Cert Proof
                  </button>
                )}
                {issuedRobotPassport && (
                  <button
                    type="button"
                    onClick={() => setVerifyInput(issuedRobotPassport.verificationJson)}
                    className="font-mono text-[11px] text-emerald-400 hover:underline"
                  >
                    Load Passport
                  </button>
                )}
              </div>
            </div>
            <p className="mb-2 text-xs text-slate-400">
              Paste any exported JSON proof (`wikihouse-cnc-cert/1.0`, `wikihouse-makerspace-master/1.0`, or `wikihouse-modular-robot-passport/1.0`) or tamper a field to test digest verification.
              {issuedCertificate && (
                <>
                  {' '}Active digest:{' '}
                  <code className="text-cyan-300">{issuedCertificate.sha256Hex.slice(0, 16)}…</code>
                </>
              )}
            </p>
            <textarea
              rows={6}
              value={verifyInput}
              onChange={(e) => setVerifyInput(e.target.value)}
              placeholder="Paste verification JSON proof here..."
              className="mb-2.5 w-full rounded-lg border border-slate-800 bg-slate-950 p-2.5 font-mono text-[11px] text-slate-200 focus:border-cyan-500 focus:outline-none"
            />
            <button
              type="button"
              onClick={handleVerify}
              className="rounded-md bg-cyan-500 px-3.5 py-1.5 text-xs font-bold text-slate-950 hover:bg-cyan-400"
            >
              Verify Cryptographic Digest
            </button>

            {verifyResult && (
              <div
                className={`mt-3 flex items-center gap-2 rounded-lg border p-2.5 text-xs ${
                  verifyResult.valid
                    ? 'border-emerald-500/50 bg-emerald-950/50 text-emerald-200'
                    : 'border-red-500/50 bg-red-950/50 text-red-200'
                }`}
              >
                {verifyResult.valid ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                ) : (
                  <ShieldX className="h-4 w-4 shrink-0 text-red-400" />
                )}
                <span>{verifyResult.reason}</span>
              </div>
            )}
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
            <div className="mb-2 font-semibold text-slate-100">
              Complete Timestamped Safety &amp; Competency Audit Trail ({auditLog.length})
            </div>
            <div className="max-h-56 space-y-1.5 overflow-y-auto font-mono text-[11px]">
              {auditLog.map((ev) => (
                <div
                  key={ev.id}
                  className="flex items-start gap-2 rounded border border-slate-800/80 bg-slate-950/80 px-2.5 py-1.5"
                >
                  <span className="shrink-0 text-slate-500">
                    {ev.timestampIso.slice(11, 19)}
                  </span>
                  <span
                    className={
                      ev.severity === 'CRITICAL_SAFETY'
                        ? 'text-red-400'
                        : ev.severity === 'PASS'
                          ? 'text-emerald-300'
                          : ev.severity === 'WARNING'
                            ? 'text-amber-300'
                            : 'text-slate-300'
                    }
                  >
                    {ev.message}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Scannable QR Shop Badge Modal */}
      {selectedQrVc && (
        <QrBadgeModal
          open={Boolean(selectedQrVc)}
          onClose={() => setSelectedQrVc(null)}
          credential={selectedQrVc}
          proctorCheckoff={
            proctorCheckoffs.find((p) => p.vcId === selectedQrVc.vcId) ?? null
          }
          operatorName={gfpIdentitySession?.displayName}
          trackTitle={getApplicationTrackById(selectedQrVc.trackId)?.title}
        />
      )}
    </div>
  );
}
