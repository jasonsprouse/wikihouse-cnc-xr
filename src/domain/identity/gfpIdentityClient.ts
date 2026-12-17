import type { GfpIdentitySession as StoreGfpIdentitySession } from '../../state/useAppStore';
import {
  deriveResearchDid,
  generateEd25519KeyPairPem,
  sha256Hex,
} from './gfpCrypto';

export const CLAIM_NAMESPACE = 'https://goodfaith.church' as const;

export const CLAIMS = {
  did: `${CLAIM_NAMESPACE}/did`,
  kycTier: `${CLAIM_NAMESPACE}/kyc_tier`,
  bankLinked: `${CLAIM_NAMESPACE}/bank_linked`,
  orgType: `${CLAIM_NAMESPACE}/org_type`,
  roles: `${CLAIM_NAMESPACE}/roles`,
} as const;

export type KycTier = 'tier0_social' | 'tier1_plaid_bank' | 'tier2_plaid_idv';

export const KYC_TIER_RANK: Record<KycTier, number> = {
  tier0_social: 0,
  tier1_plaid_bank: 1,
  tier2_plaid_idv: 2,
};

export type OrgType =
  | 'hq_opco'
  | 'hq_charity_501c3'
  | 'commercial_franchise'
  | 'charity_chapter';

export interface GfpClaims {
  sub: string;
  did?: string;
  kycTier: KycTier;
  bankLinked: boolean;
  orgId?: string;
  orgType?: OrgType;
  roles: string[];
  permissions: string[];
}

export interface PlaidIdvStatus {
  verificationId: string;
  entity: 'opco' | 'charity';
  subjectDid?: string;
  kycTier: KycTier;
  status: 'pending' | 'success' | 'failed' | 'duplicate_blocked';
  sybilDuplicateBlocked: boolean;
  signalRisk: 'low' | 'medium' | 'high' | 'unknown';
  verifiedAt: string | null;
}

export interface ProvisionedIdentitySession extends StoreGfpIdentitySession {
  publicKeyFingerprint: string;
  auth0Claims: GfpClaims;
  auth0NamespacedClaims: Record<string, unknown>;
  plaidIdvStatus: PlaidIdvStatus;
  mode: 'LOCAL_SANDBOX' | 'REMOTE_API';
}

export interface ProvisionIdentityInput {
  displayName: string;
  organization?: string;
  chapterName?: string | null;
  kycTier?: KycTier;
  bankLinked?: boolean;
  legalName?: string;
  dob?: string;
  documentLast4?: string;
  entity?: 'opco' | 'charity';
  orgType?: OrgType;
  roles?: string[];
  apiBaseUrl?: string;
  fetchImpl?: typeof fetch;
  now?: Date;
}

interface SybilRegistryEntry {
  did: string;
  publicKeyPem: string;
  privateKeyPem: string;
  publicKeyFingerprint: string;
  auth0Sub: string;
  createdAtIso: string;
}

/** In-memory Sybil 1-Human-1-DID deduplication registry keyed by `verifiedHumanHash`. */
const sybilHumanRegistry = new Map<string, SybilRegistryEntry>();

export function clearSybilRegistry(): void {
  sybilHumanRegistry.clear();
}

export function getRegisteredHumanDid(verifiedHumanHash: string): string | null {
  return sybilHumanRegistry.get(verifiedHumanHash)?.did ?? null;
}

export function getSybilRegistrySize(): number {
  return sybilHumanRegistry.size;
}

function normalizeToken(val: string | undefined): string {
  return (val ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
}

export async function computeVerifiedHumanHash(input: {
  legalName?: string;
  dob?: string;
  documentLast4?: string;
  displayName: string;
}): Promise<string> {
  const legal = normalizeToken(input.legalName);
  const dob = normalizeToken(input.dob);
  const doc4 = normalizeToken(input.documentLast4);
  const material =
    legal || dob || doc4
      ? `gfp:idv:v1|${legal}|${dob}|${doc4}`
      : `gfp:social:v1|${normalizeToken(input.displayName)}`;
  return sha256Hex(material);
}

/**
 * Provisions an Auth0 + Plaid IDV verified `did:gfp:research:<32 hex>` digital identity.
 * Defaults to local WebCrypto sandbox mode for offline/GitHub Pages SPA use, and supports
 * an optional `apiBaseUrl` + `fetchImpl` adapter for live `goodfaith-nx` `api-platform` calls.
 */
export async function provisionVerifiedIdentity(
  input: ProvisionIdentityInput,
): Promise<ProvisionedIdentitySession> {
  const displayName = input.displayName.trim() || 'Microfactory Operator';
  const organization = (input.organization ?? 'WikiHouse Community Microfactory').trim();
  const chapterName = input.chapterName?.trim() || null;
  const requestedTier: KycTier = input.kycTier ?? 'tier2_plaid_idv';
  const bankLinked = input.bankLinked ?? requestedTier !== 'tier0_social';
  const now = input.now ?? new Date();
  const nowIso = now.toISOString();
  const entity: 'opco' | 'charity' = input.entity ?? 'charity';
  const orgType: OrgType = input.orgType ?? (entity === 'charity' ? 'charity_chapter' : 'commercial_franchise');
  const roles = input.roles ?? ['provider'];

  const verifiedHumanHash = await computeVerifiedHumanHash({
    legalName: input.legalName,
    dob: input.dob,
    documentLast4: input.documentLast4,
    displayName,
  });

  if (input.apiBaseUrl) {
    const fetcher = input.fetchImpl ?? globalThis.fetch;
    if (!fetcher) {
      throw new Error('Remote apiBaseUrl requested, but no fetch implementation is available.');
    }
    const base = input.apiBaseUrl.replace(/\/+$/, '');
    const res = await fetcher(`${base}/api/identity/provision`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        displayName,
        organization,
        chapterName,
        kycTier: requestedTier,
        bankLinked,
        verifiedHumanHash,
      }),
    });
    if (!res.ok) {
      throw new Error(`Remote goodfaith-nx provisioning failed (${res.status})`);
    }
    const remote = (await res.json()) as Partial<ProvisionedIdentitySession> & {
      did: string;
      publicKeyPem: string;
      privateKeyPem?: string;
      auth0Sub?: string;
      sybilDuplicateBlocked?: boolean;
    };
    const keyPair = remote.privateKeyPem
      ? {
          publicKeyPem: remote.publicKeyPem,
          privateKeyPem: remote.privateKeyPem,
          fingerprint: remote.publicKeyFingerprint ?? (await sha256Hex(remote.publicKeyPem)).slice(0, 24),
        }
      : await generateEd25519KeyPairPem();
    const did = remote.did;
    const auth0Sub = remote.auth0Sub ?? `auth0|gfp-${verifiedHumanHash.slice(0, 16)}`;
    const sybilDuplicateBlocked = Boolean(remote.sybilDuplicateBlocked);
    return buildSessionResult({
      did,
      publicKeyPem: keyPair.publicKeyPem,
      privateKeyPem: keyPair.privateKeyPem,
      publicKeyFingerprint: keyPair.fingerprint,
      displayName,
      organization,
      chapterName,
      kycTier: remote.kycTier ?? requestedTier,
      bankLinked: remote.bankLinked ?? bankLinked,
      sybilDuplicateBlocked,
      verifiedHumanHash,
      auth0Sub,
      createdAtIso: remote.createdAtIso ?? nowIso,
      entity,
      orgType,
      roles,
      mode: 'REMOTE_API',
    });
  }

  // Local Sandbox Mode with strict 1-Human-1-DID Sybil protection
  const existing = sybilHumanRegistry.get(verifiedHumanHash);
  if (existing) {
    return buildSessionResult({
      did: existing.did,
      publicKeyPem: existing.publicKeyPem,
      privateKeyPem: existing.privateKeyPem,
      publicKeyFingerprint: existing.publicKeyFingerprint,
      displayName,
      organization,
      chapterName,
      kycTier: requestedTier,
      bankLinked,
      sybilDuplicateBlocked: true,
      verifiedHumanHash,
      auth0Sub: existing.auth0Sub,
      createdAtIso: existing.createdAtIso,
      entity,
      orgType,
      roles,
      mode: 'LOCAL_SANDBOX',
    });
  }

  const keyPair = await generateEd25519KeyPairPem();
  const did = await deriveResearchDid(keyPair.publicKeyPem);
  const auth0Sub = `auth0|gfp-${verifiedHumanHash.slice(0, 16)}`;

  sybilHumanRegistry.set(verifiedHumanHash, {
    did,
    publicKeyPem: keyPair.publicKeyPem,
    privateKeyPem: keyPair.privateKeyPem,
    publicKeyFingerprint: keyPair.fingerprint,
    auth0Sub,
    createdAtIso: nowIso,
  });

  return buildSessionResult({
    did,
    publicKeyPem: keyPair.publicKeyPem,
    privateKeyPem: keyPair.privateKeyPem,
    publicKeyFingerprint: keyPair.fingerprint,
    displayName,
    organization,
    chapterName,
    kycTier: requestedTier,
    bankLinked,
    sybilDuplicateBlocked: false,
    verifiedHumanHash,
    auth0Sub,
    createdAtIso: nowIso,
    entity,
    orgType,
    roles,
    mode: 'LOCAL_SANDBOX',
  });
}

function buildSessionResult(params: {
  did: string;
  publicKeyPem: string;
  privateKeyPem: string;
  publicKeyFingerprint: string;
  displayName: string;
  organization: string;
  chapterName: string | null;
  kycTier: KycTier;
  bankLinked: boolean;
  sybilDuplicateBlocked: boolean;
  verifiedHumanHash: string;
  auth0Sub: string;
  createdAtIso: string;
  entity: 'opco' | 'charity';
  orgType: OrgType;
  roles: string[];
  mode: 'LOCAL_SANDBOX' | 'REMOTE_API';
}): ProvisionedIdentitySession {
  const auth0Claims: GfpClaims = {
    sub: params.auth0Sub,
    did: params.did,
    kycTier: params.kycTier,
    bankLinked: params.bankLinked,
    orgType: params.orgType,
    roles: params.roles,
    permissions: ['vr:certify', 'item:passport:mint', 'hitl:dispatch'],
  };

  const auth0NamespacedClaims: Record<string, unknown> = {
    sub: params.auth0Sub,
    [CLAIMS.did]: params.did,
    [CLAIMS.kycTier]: params.kycTier,
    [CLAIMS.bankLinked]: params.bankLinked,
    [CLAIMS.orgType]: params.orgType,
    [CLAIMS.roles]: params.roles,
  };

  const plaidIdvStatus: PlaidIdvStatus = {
    verificationId: `idv_${params.verifiedHumanHash.slice(0, 16)}`,
    entity: params.entity,
    subjectDid: params.did,
    kycTier: params.kycTier,
    status: params.sybilDuplicateBlocked
      ? 'duplicate_blocked'
      : params.kycTier === 'tier0_social'
        ? 'pending'
        : 'success',
    sybilDuplicateBlocked: params.sybilDuplicateBlocked,
    signalRisk: params.bankLinked ? 'low' : 'medium',
    verifiedAt: params.kycTier === 'tier0_social' ? null : params.createdAtIso,
  };

  return {
    did: params.did,
    publicKeyPem: params.publicKeyPem,
    privateKeyPem: params.privateKeyPem,
    publicKeyFingerprint: params.publicKeyFingerprint,
    displayName: params.displayName,
    organization: params.organization,
    chapterName: params.chapterName,
    kycTier: params.kycTier,
    bankLinked: params.bankLinked,
    sybilDuplicateBlocked: params.sybilDuplicateBlocked,
    verifiedHumanHash: params.verifiedHumanHash,
    auth0Sub: params.auth0Sub,
    createdAtIso: params.createdAtIso,
    auth0Claims,
    auth0NamespacedClaims,
    plaidIdvStatus,
    mode: params.mode,
  };
}
