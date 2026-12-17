import { useState } from 'react';
import {
  Award,
  CheckCircle2,
  Download,
  FileJson,
  FileText,
  ShieldCheck,
  ShieldX,
} from 'lucide-react';
import { triggerBrowserDownload } from '../domain/exporters/csvJsonExporter';
import { generateShopFloorPacketMarkdown } from '../domain/exporters/shopPacketExporter';
import { getCertificateInstructorGuidance } from '../domain/instructor/npcGuide';
import { useAppStore } from '../state/useAppStore';
import { InstructorGuidanceBanner } from './InstructorGuidanceBanner';
import { ProjectCircuitPanel } from './ProjectCircuitDiagram';

export function CertificateView() {
  const issuedCertificate = useAppStore((s) => s.issuedCertificate);
  const issuedMasterCredential = useAppStore((s) => s.issuedMasterCredential);
  const issuedRobotPassport = useAppStore((s) => s.issuedRobotPassport);
  const community = useAppStore((s) => s.community);
  const cutList = useAppStore((s) => s.cutList);
  const fabrication = useAppStore((s) => s.fabrication);
  const robotFleet = useAppStore((s) => s.robotFleet);
  const robotBom = useAppStore((s) => s.robotBom);
  const rebarH2ArmCert = useAppStore((s) => s.rebarH2ArmCert);
  const getAllBayBadges = useAppStore((s) => s.getAllBayBadges);
  const getUnifiedWorkflow = useAppStore((s) => s.getUnifiedWorkflow);
  const verifyOfflineProof = useAppStore((s) => s.verifyOfflineProof);
  const markShopPacketExported = useAppStore((s) => s.markShopPacketExported);
  const openBayInXrLab = useAppStore((s) => s.openBayInXrLab);
  const auditLog = useAppStore((s) => s.auditLog);
  const completeExamAndIssueCertificate = useAppStore(
    (s) => s.completeExamAndIssueCertificate
  );
  const setActiveTab = useAppStore((s) => s.setActiveTab);

  const badges = getAllBayBadges();
  const certifiedCount = badges.filter((b) => b.passed).length;
  const workflow = getUnifiedWorkflow();
  const guidance = getCertificateInstructorGuidance({
    issuedCertificate,
    issuedMasterCredential,
    issuedRobotPassport,
    badges,
    auditEventCount: auditLog.length,
  });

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
      badges,
      workflow,
    });
    triggerBrowserDownload(`${community.id}-shop-packet.md`, md, 'text/markdown');
    markShopPacketExported();
  };

  return (
    <div className="h-full overflow-y-auto bg-slate-950 p-6">
      <div className="mx-auto max-w-6xl space-y-6">
        <InstructorGuidanceBanner guidance={guidance} />
        <ProjectCircuitPanel />

        {/* Header Actions */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="font-mono text-xs uppercase tracking-widest text-amber-400">
              07 · Verifiable Credentials &amp; Build Passports ({badges.length}-Bay Gate)
            </div>
            <h2 className="text-2xl font-bold text-slate-100">
              {issuedCertificate
                ? `${issuedCertificate.payload.operatorName} — ${issuedCertificate.payload.certificateId}`
                : 'Operator Credential & Robot Build Passport Center'}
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

            {issuedCertificate ? (
              <>
                <button
                  type="button"
                  onClick={() =>
                    triggerBrowserDownload(
                      `${issuedCertificate.payload.certificateId}.svg`,
                      issuedCertificate.certificateSvg,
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

        {/* Dynamic N-Bay (8-Bay) Master WikiHouse Makerspace Fabricator Matrix */}
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="font-mono text-[11px] uppercase tracking-wider text-orange-400">
                Multi-Discipline Makerspace Qualification Matrix ({badges.length}-Bay)
              </div>
              <h3 className="text-lg font-bold text-slate-100">
                Master Microfactory Fabricator Badges ({certifiedCount}/{badges.length} Certified)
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
                Master {badges.length}-Bay Proof (.json · {issuedMasterCredential.sha256Hex.slice(0, 10)}…)
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {badges.map((b) => (
              <button
                key={b.bayId}
                type="button"
                onClick={() => openBayInXrLab(b.bayId)}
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
                Complete all {badges.length} certification bays or click Sign Snapshot Credentials to mint your cryptographic Robot Build Passport.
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
        {issuedCertificate && (
          <div
            className="overflow-hidden rounded-xl border border-slate-800 bg-slate-900 shadow-2xl"
            dangerouslySetInnerHTML={{ __html: issuedCertificate.certificateSvg }}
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
    </div>
  );
}
