import { useState } from 'react';
import {
  AlertTriangle,
  BadgeCheck,
  Fingerprint,
  KeyRound,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import {
  CLAIM_NAMESPACE,
  clearSybilRegistry,
  provisionVerifiedIdentity,
  type KycTier,
} from '../domain/identity/gfpIdentityClient';
import { useAppStore } from '../state/useAppStore';

const KYC_TIER_LABELS: Record<KycTier, { label: string; badgeClass: string; desc: string }> = {
  tier0_social: {
    label: 'Tier 0 · Auth0 Social Login',
    badgeClass: 'border-slate-600 bg-slate-800/80 text-slate-300',
    desc: 'Practice wallet only — blocked from HITL physical shop dispatch.',
  },
  tier1_plaid_bank: {
    label: 'Tier 1 · Plaid Bank Linked',
    badgeClass: 'border-cyan-500/50 bg-cyan-950/50 text-cyan-300',
    desc: 'Bank-verified operator eligible for standard microfactory shifts.',
  },
  tier2_plaid_idv: {
    label: 'Tier 2 · Plaid IDV + Sybil Guard',
    badgeClass: 'border-emerald-500/50 bg-emerald-950/50 text-emerald-300',
    desc: 'Full 1-Human-1-DID government ID + ACH verification for HITL & Item Passports.',
  },
};

export function IdentityWalletPanel() {
  const gfpIdentitySession = useAppStore((s) => s.gfpIdentitySession);
  const setGfpIdentitySession = useAppStore((s) => s.setGfpIdentitySession);
  const operatorName = useAppStore((s) => s.operatorName);
  const organization = useAppStore((s) => s.organization);
  const setOperatorMeta = useAppStore((s) => s.setOperatorMeta);

  const [displayName, setDisplayName] = useState(
    gfpIdentitySession?.displayName || operatorName || 'Ada Lovelace',
  );
  const [orgInput, setOrgInput] = useState(
    gfpIdentitySession?.organization || organization || 'WikiHouse Community Microfactory',
  );
  const [chapterName, setChapterName] = useState(
    gfpIdentitySession?.chapterName ?? 'Chapter 01 · Cascadia Microfactory',
  );
  const [kycTier, setKycTier] = useState<KycTier>(
    gfpIdentitySession?.kycTier ?? 'tier2_plaid_idv',
  );
  const [bankLinked, setBankLinked] = useState(
    gfpIdentitySession?.bankLinked ?? true,
  );
  const [legalName, setLegalName] = useState('Ada Augusta Lovelace');
  const [dob, setDob] = useState('1992-12-10');
  const [documentLast4, setDocumentLast4] = useState('4821');
  const [busy, setBusy] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  const handleProvision = async () => {
    setBusy(true);
    setStatusNote(null);
    try {
      const session = await provisionVerifiedIdentity({
        displayName,
        organization: orgInput,
        chapterName,
        kycTier,
        bankLinked,
        legalName,
        dob,
        documentLast4,
      });
      setGfpIdentitySession(session);
      setOperatorMeta(displayName, orgInput);
      setStatusNote(
        session.sybilDuplicateBlocked
          ? `Sybil protection triggered: ${session.verifiedHumanHash.slice(0, 12)}… is already bound to ${session.did}. Returned canonical DID without minting a duplicate.`
          : `Provisioned Ed25519 keypair & bound ${session.did} (${session.plaidIdvStatus.status}).`,
      );
    } finally {
      setBusy(false);
    }
  };

  const handleResetWallet = () => {
    clearSybilRegistry();
    setGfpIdentitySession(null);
    setStatusNote('Cleared local sandbox DID session & Sybil registry.');
  };

  const tierMeta = gfpIdentitySession
    ? KYC_TIER_LABELS[gfpIdentitySession.kycTier]
    : KYC_TIER_LABELS[kycTier];

  return (
    <div className="rounded-xl border border-cyan-500/30 bg-slate-900/75 p-4 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-wider text-cyan-400">
            <Fingerprint className="h-4 w-4" />
            goodfaith-nx Sovereign Digital Identity (Auth0 + Plaid IDV)
          </div>
          <h3 className="text-lg font-bold text-slate-100">
            Operator DID Wallet &amp; Sybil-Protected KYC Onboarding
          </h3>
          <p className="text-xs text-slate-400">
            Generates a client-side WebCrypto Ed25519 keypair, binds{' '}
            <code className="text-cyan-300">did:gfp:research:&lt;32 hex&gt;</code>, and hashes
            IDV inputs locally into a Zero-PII 64-hex{' '}
            <code className="text-cyan-300">verifiedHumanHash</code>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[11px] font-semibold ${tierMeta.badgeClass}`}
          >
            <BadgeCheck className="h-3.5 w-3.5" />
            {tierMeta.label}
          </span>
          {gfpIdentitySession && (
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[11px] font-semibold ${
                gfpIdentitySession.sybilDuplicateBlocked
                  ? 'border-amber-500/50 bg-amber-950/50 text-amber-300'
                  : 'border-emerald-500/50 bg-emerald-950/50 text-emerald-300'
              }`}
            >
              {gfpIdentitySession.sybilDuplicateBlocked ? (
                <>
                  <ShieldAlert className="h-3.5 w-3.5" />
                  SYBIL DUPLICATE BLOCKED
                </>
              ) : (
                <>
                  <ShieldCheck className="h-3.5 w-3.5" />
                  1-HUMAN-1-DID ACTIVE
                </>
              )}
            </span>
          )}
        </div>
      </div>

      {/* Provisioning Form */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="space-y-1 text-xs">
          <span className="font-mono text-[11px] text-slate-400">Operator Display Name</span>
          <input
            type="text"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
          />
        </label>

        <label className="space-y-1 text-xs">
          <span className="font-mono text-[11px] text-slate-400">Organization / Microfactory</span>
          <input
            type="text"
            value={orgInput}
            onChange={(e) => setOrgInput(e.target.value)}
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
          />
        </label>

        <label className="space-y-1 text-xs">
          <span className="font-mono text-[11px] text-slate-400">Chapter Name</span>
          <input
            type="text"
            value={chapterName}
            onChange={(e) => setChapterName(e.target.value)}
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
          />
        </label>

        <label className="space-y-1 text-xs">
          <span className="font-mono text-[11px] text-slate-400">Plaid KYC Verification Tier</span>
          <select
            value={kycTier}
            onChange={(e) => {
              const next = e.target.value as KycTier;
              setKycTier(next);
              setBankLinked(next !== 'tier0_social');
            }}
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
          >
            <option value="tier2_plaid_idv">tier2_plaid_idv (Full IDV + ACH)</option>
            <option value="tier1_plaid_bank">tier1_plaid_bank (Bank Linked)</option>
            <option value="tier0_social">tier0_social (Social Only)</option>
          </select>
        </label>

        <label className="space-y-1 text-xs">
          <span className="font-mono text-[11px] text-slate-400">Legal Name (Local SHA-256 Only)</span>
          <input
            type="text"
            value={legalName}
            onChange={(e) => setLegalName(e.target.value)}
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
          />
        </label>

        <label className="space-y-1 text-xs">
          <span className="font-mono text-[11px] text-slate-400">Date of Birth (Hashed)</span>
          <input
            type="date"
            value={dob}
            onChange={(e) => setDob(e.target.value)}
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
          />
        </label>

        <label className="space-y-1 text-xs">
          <span className="font-mono text-[11px] text-slate-400">Gov ID Last 4 (Hashed)</span>
          <input
            type="text"
            maxLength={4}
            value={documentLast4}
            onChange={(e) => setDocumentLast4(e.target.value)}
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
          />
        </label>

        <div className="flex items-end gap-2">
          <label className="flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-300">
            <input
              type="checkbox"
              checked={bankLinked}
              onChange={(e) => setBankLinked(e.target.checked)}
              className="accent-cyan-400"
            />
            Plaid ACH Linked
          </label>
        </div>
      </div>

      {/* Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-[11px] text-slate-400">{tierMeta.desc}</div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={handleProvision}
            className="flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
          >
            <UserCheck className="h-4 w-4" />
            {gfpIdentitySession
              ? 'Re-Verify / Test Sybil Dedup'
              : 'Provision Auth0 + Plaid IDV DID'}
          </button>
          {gfpIdentitySession && (
            <button
              type="button"
              onClick={handleResetWallet}
              className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Reset Sandbox Wallet
            </button>
          )}
        </div>
      </div>

      {statusNote && (
        <div className="flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-950/90 px-3 py-2 font-mono text-[11px] text-slate-200">
          {gfpIdentitySession?.sybilDuplicateBlocked ? (
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
          ) : (
            <KeyRound className="h-4 w-4 shrink-0 text-cyan-400" />
          )}
          <span>{statusNote}</span>
        </div>
      )}

      {/* Active DID Details */}
      {gfpIdentitySession && (
        <div className="grid grid-cols-1 gap-3 rounded-lg border border-slate-800 bg-slate-950/90 p-3 font-mono text-[11px] lg:grid-cols-2">
          <div className="space-y-1">
            <div className="text-[10px] uppercase text-slate-500">Sovereign Operator DID</div>
            <div className="break-all font-bold text-cyan-300">{gfpIdentitySession.did}</div>
            <div className="text-slate-400">
              Auth0 Sub: <span className="text-slate-200">{gfpIdentitySession.auth0Sub}</span>
            </div>
          </div>
          <div className="space-y-1">
            <div className="text-[10px] uppercase text-slate-500">
              Zero-PII Sybil Hash &amp; Claims ({CLAIM_NAMESPACE})
            </div>
            <div className="break-all text-emerald-300">
              {gfpIdentitySession.verifiedHumanHash}
            </div>
            <div className="text-slate-400">
              Claims: <span className="text-slate-200">kyc_tier={gfpIdentitySession.kycTier}</span>{' '}
              · bank_linked=<span className="text-slate-200">{String(gfpIdentitySession.bankLinked)}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
