import { CheckCircle2, Clock, Download, Printer, QrCode, X } from 'lucide-react';
import { triggerBrowserDownload } from '../domain/exporters/csvJsonExporter';
import {
  buildShopBadgeQrPayload,
  renderQrCodeSvg,
} from '../domain/identity/qrSvg';
import type {
  GfpVerifiableCredentialRecord,
  ProctorCheckoffRecord,
} from '../state/useAppStore';

export interface QrBadgeModalProps {
  open: boolean;
  onClose: () => void;
  credential: GfpVerifiableCredentialRecord;
  proctorCheckoff?: ProctorCheckoffRecord | null;
  operatorName?: string;
  trackTitle?: string;
}

export function QrBadgeModal({
  open,
  onClose,
  credential,
  proctorCheckoff,
  operatorName,
  trackTitle,
}: QrBadgeModalProps) {
  if (!open) return null;

  let sigPreview = '';
  try {
    const parsed = JSON.parse(credential.vcJson) as { proof?: { jws?: string } };
    sigPreview = (parsed.proof?.jws ?? '').slice(0, 32);
  } catch {
    sigPreview = credential.vcId.slice(0, 24);
  }

  const stageBStatus: 'APPROVED' | 'PENDING' = proctorCheckoff ? 'APPROVED' : 'PENDING';
  const qrPayload = buildShopBadgeQrPayload({
    vcId: credential.vcId,
    did: credential.subjectDid,
    trackId: credential.gfpVrTrackId,
    microfactoryTrackId: credential.microfactoryTrackId,
    stageA: credential.stageAStatus,
    stageB: stageBStatus,
    exp: credential.expirationDate.slice(0, 10),
    sig: sigPreview,
  });
  const qrSvg = renderQrCodeSvg(qrPayload, { sizePx: 224 });

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Scannable QR Shop Badge"
    >
      <div className="w-full max-w-xl rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <QrCode className="h-5 w-5 text-amber-400" />
            <div>
              <div className="font-mono text-[10px] uppercase tracking-widest text-amber-400">
                goodfaith-nx · Printable Microfactory Shop Badge
              </div>
              <h3 className="text-sm font-bold text-slate-100">
                {trackTitle ?? credential.microfactoryTrackId}
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-700 p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
            aria-label="Close QR Badge Modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Badge Card Body */}
        <div className="grid grid-cols-1 gap-5 p-5 sm:grid-cols-[232px_1fr]">
          <div className="flex flex-col items-center justify-center rounded-xl border border-slate-700 bg-slate-50 p-2.5">
            <div dangerouslySetInnerHTML={{ __html: qrSvg }} />
            <div className="mt-1.5 font-mono text-[10px] font-bold text-slate-800">
              SCAN TO VERIFY VC
            </div>
          </div>

          <div className="space-y-3 text-xs">
            <div>
              <div className="font-mono text-[10px] uppercase text-slate-400">
                Operator &amp; Sovereign DID
              </div>
              <div className="text-base font-bold text-slate-100">
                {operatorName || 'Verified Microfactory Operator'}
              </div>
              <div className="break-all font-mono text-[11px] text-cyan-300">
                {credential.subjectDid}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-lg border border-emerald-500/40 bg-emerald-950/40 p-2">
                <div className="font-mono text-[10px] text-slate-400">Stage A · VR/XR Exam</div>
                <div className="mt-0.5 flex items-center gap-1 font-mono text-xs font-bold text-emerald-300">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {credential.stageAStatus}
                </div>
              </div>
              <div
                className={`rounded-lg border p-2 ${
                  proctorCheckoff
                    ? 'border-emerald-500/40 bg-emerald-950/40'
                    : 'border-amber-500/40 bg-amber-950/40'
                }`}
              >
                <div className="font-mono text-[10px] text-slate-400">Stage B · Proctor</div>
                <div
                  className={`mt-0.5 flex items-center gap-1 font-mono text-xs font-bold ${
                    proctorCheckoff ? 'text-emerald-300' : 'text-amber-300'
                  }`}
                >
                  {proctorCheckoff ? (
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  ) : (
                    <Clock className="h-3.5 w-3.5" />
                  )}
                  {stageBStatus}
                </div>
              </div>
            </div>

            <div className="space-y-1 rounded-lg border border-slate-800 bg-slate-950/80 p-2.5 font-mono text-[11px]">
              <div className="flex justify-between gap-2">
                <span className="text-slate-400">VC ID:</span>
                <span className="text-slate-200">{credential.vcId}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-400">GFP Track:</span>
                <span className="text-cyan-300">{credential.gfpVrTrackId}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-400">Microfactory ID:</span>
                <span className="text-slate-200">{credential.microfactoryTrackId}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-400">Issued:</span>
                <span className="text-slate-300">{credential.issuanceDate.slice(0, 10)}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-400">12-Mo Recert Due:</span>
                <span className="font-bold text-amber-300">
                  {credential.expirationDate.slice(0, 10)}
                </span>
              </div>
              {proctorCheckoff && (
                <div className="flex justify-between gap-2">
                  <span className="text-slate-400">Proctor:</span>
                  <span className="text-emerald-300">
                    {proctorCheckoff.proctorName} ({proctorCheckoff.facilityId})
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-800 px-5 py-3">
          <button
            type="button"
            onClick={() =>
              triggerBrowserDownload(
                `${credential.vcId}-qr-badge.svg`,
                qrSvg,
                'image/svg+xml',
              )
            }
            className="flex items-center gap-1.5 rounded-lg border border-cyan-500/50 bg-cyan-500/15 px-3 py-1.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25"
          >
            <Download className="h-3.5 w-3.5" />
            Download QR (.svg)
          </button>
          <button
            type="button"
            onClick={() => {
              if (typeof window !== 'undefined' && typeof window.print === 'function') {
                window.print();
              }
            }}
            className="flex items-center gap-1.5 rounded-lg bg-amber-500 px-3.5 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400"
          >
            <Printer className="h-3.5 w-3.5" />
            Print Shop Badge
          </button>
        </div>
      </div>
    </div>
  );
}
