import type { GfpIdentitySession } from '../../state/useAppStore';
import type { ApplicationTrackSpec } from '../tracks/trackRegistry';
import {
  RESEARCH_DID_REGEX,
  randomHex,
  sha256Hex,
  signJson,
  verifyJson,
  type Ed25519KeyPairPem,
} from './gfpCrypto';
import type { KycTier } from './gfpIdentityClient';

export const RESEARCH_ISSUER_DID = 'did:gfp:issuer:501c3-research-anchor' as const;
export const VC_VALIDITY_DAYS = 365;
export const VC_VALIDITY_MS = VC_VALIDITY_DAYS * 86_400 * 1000;

export interface GfpVrCredentialSubject {
  id: string;
  displayName: string;
  chapterName: string | null;
  /** Canonical goodfaith-nx closed VR_TRACKS ID (e.g. 'VR-CERT-CIVIC-05' or 'VR-CERT-MECH-06'). */
  trackId: string;
  /** Specific WikiHouse microfactory track ID (e.g. 'VR-CERT-WH-TIMBER-07' .. 'VR-CERT-RBT-H2-10'). */
  microfactoryTrackId: string;
  trackTitle: string;
  xrModule: string;
  headsetDevice: string;
  vrScorePct: number;
  vrSessionDurationMin: number;
  checkpointsPassed: string[];
  certificationScope: 'INTERNAL_501C3_RESEARCH_VR_CERTIFIED';
  statutoryLicenseRequired: string;
  statutoryLicenseRef: string;
  kycTier: KycTier;
  stageAStatus: 'PASSED';
  stageAPassedAtIso: string;
}

export interface UnsignedGfpVerifiableCredential {
  '@context': ['https://www.w3.org/2018/credentials/v1'];
  id: string;
  type: ['VerifiableCredential', 'GfpVrServiceCertification', ...string[]];
  issuer: string;
  issuanceDate: string;
  expirationDate: string;
  credentialSubject: GfpVrCredentialSubject;
}

export interface Ed25519Signature2020Proof {
  type: 'Ed25519Signature2020';
  created: string;
  verificationMethod: string;
  proofPurpose: 'assertionMethod';
  /** base64url Ed25519 signature over canonicalJson(credential without proof). */
  jws: string;
}

export interface GfpVerifiableCredential extends UnsignedGfpVerifiableCredential {
  proof: Ed25519Signature2020Proof;
}

export interface ProctorCheckoffAttestation {
  vcId: string;
  stageAJwsSha256: string;
  subjectDid: string;
  trackId: string;
  microfactoryTrackId: string;
  proctorDid: string;
  proctorName: string;
  facilityId: string;
  checkedOffAtIso: string;
  notes: string;
  proctorPublicKeyPem: string;
  proctorSignatureB64Url: string;
}

const STATUTORY_LICENSE_BY_GFP_TRACK: Record<string, string> = {
  'VR-CERT-CIVIC-05':
    'Local Timber Framing / Microfactory Structural Building Code Inspection & OSHA 10/30 Compliance',
  'VR-CERT-MECH-06':
    'High-Voltage EV/48V-480V Lockout-Tagout (LOTO) & NFPA 51B Hot-Work Safety Certification',
};

export interface IssueStageAVcInput {
  session: Pick<
    GfpIdentitySession,
    'did' | 'displayName' | 'chapterName' | 'kycTier'
  >;
  track: ApplicationTrackSpec;
  scorePct: number;
  durationMin?: number;
  checkpointsPassed?: string[];
  headsetDevice?: string;
  statutoryLicenseRef?: string;
  issuerKeyPair: Pick<Ed25519KeyPairPem, 'publicKeyPem' | 'privateKeyPem'>;
  issuerDid?: string;
  now?: Date;
}

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

/**
 * Issues an immutable Stage A W3C Ed25519 Verifiable Credential bound to the operator's
 * `did:gfp:research:*` identity with a 12-month (+365 day) recertification expiry.
 */
export async function issueStageAW3cCredential(
  input: IssueStageAVcInput,
): Promise<GfpVerifiableCredential> {
  if (!RESEARCH_DID_REGEX.test(input.session.did)) {
    throw new Error(
      `Invalid operator DID "${input.session.did}": expected did:gfp:research:<32 hex>.`,
    );
  }

  const score = round2(Number(input.scorePct));
  if (!Number.isFinite(score) || score < 0 || score > 100) {
    throw new Error(`Invalid scorePct: ${input.scorePct}. Must be 0..100.`);
  }
  const threshold = input.track.passingScorePct ?? 85;
  if (score < threshold) {
    throw new Error(
      `Score ${score}% is below passing threshold ${threshold}% for ${input.track.id}.`,
    );
  }

  const now = input.now ?? new Date();
  const issuedAt = now.toISOString();
  const expiresAt = new Date(now.getTime() + VC_VALIDITY_MS).toISOString();
  const issuerDid = input.issuerDid ?? RESEARCH_ISSUER_DID;
  const vcId = `VC-GFP-${now.toISOString().replace(/[^0-9]/g, '').slice(0, 12)}-${randomHex(4)}`;
  const duration = Math.max(5, Math.round(Number(input.durationMin) || 35));

  const checkpoints =
    input.checkpointsPassed && input.checkpointsPassed.length > 0
      ? [...input.checkpointsPassed]
      : input.track.stations.map((s) => s.label);

  const body: UnsignedGfpVerifiableCredential = {
    '@context': ['https://www.w3.org/2018/credentials/v1'],
    id: vcId,
    type: [
      'VerifiableCredential',
      'GfpVrServiceCertification',
      'WikiHouseMicrofactoryCredential',
    ],
    issuer: issuerDid,
    issuanceDate: issuedAt,
    expirationDate: expiresAt,
    credentialSubject: {
      id: input.session.did,
      displayName: input.session.displayName.trim() || 'Microfactory Operator',
      chapterName: input.session.chapterName,
      trackId: input.track.gfpVrTrackId,
      microfactoryTrackId: input.track.credentialTrackId,
      trackTitle: input.track.title,
      xrModule: `wikihouse-cnc-xr://tracks/${input.track.id.toLowerCase()}`,
      headsetDevice: input.headsetDevice?.trim() || 'Meta Quest 3 / WebXR',
      vrScorePct: score,
      vrSessionDurationMin: duration,
      checkpointsPassed: checkpoints,
      certificationScope: 'INTERNAL_501C3_RESEARCH_VR_CERTIFIED',
      statutoryLicenseRequired:
        STATUTORY_LICENSE_BY_GFP_TRACK[input.track.gfpVrTrackId] ??
        'Local Microfactory EHS & Statutory Compliance Attestation',
      statutoryLicenseRef:
        input.statutoryLicenseRef?.trim() || 'Pending External Verification',
      kycTier: input.session.kycTier,
      stageAStatus: 'PASSED',
      stageAPassedAtIso: issuedAt,
    },
  };

  const jws = await signJson(input.issuerKeyPair.privateKeyPem, body);

  const vc: GfpVerifiableCredential = {
    ...body,
    proof: {
      type: 'Ed25519Signature2020',
      created: issuedAt,
      verificationMethod: `${issuerDid}#key-1`,
      proofPurpose: 'assertionMethod',
      jws,
    },
  };

  return vc;
}

export interface W3cCredentialVerification {
  valid: boolean;
  signatureValid: boolean;
  expired: boolean;
  reasons: string[];
}

export async function verifyW3cCredential(
  vc: GfpVerifiableCredential,
  options: { issuerPublicKeyPem: string; now?: Date },
): Promise<W3cCredentialVerification> {
  const { proof, ...body } = vc;
  const reasons: string[] = [];
  const now = options.now ?? new Date();

  const signatureValid =
    proof?.type === 'Ed25519Signature2020' &&
    (await verifyJson(options.issuerPublicKeyPem, body, proof.jws));
  if (!signatureValid) reasons.push('INVALID_SIGNATURE');

  const expMs = Date.parse(vc.expirationDate);
  const expired = !Number.isFinite(expMs) || now.getTime() >= expMs;
  if (expired) reasons.push('EXPIRED');

  return {
    valid: reasons.length === 0,
    signatureValid,
    expired,
    reasons,
  };
}

export const verifyCredential = verifyW3cCredential;

function proctorCheckoffCanonicalPayload(
  att: Pick<
    ProctorCheckoffAttestation,
    | 'vcId'
    | 'stageAJwsSha256'
    | 'subjectDid'
    | 'trackId'
    | 'microfactoryTrackId'
    | 'proctorDid'
    | 'facilityId'
    | 'checkedOffAtIso'
  >,
) {
  return {
    vcId: att.vcId,
    stageAJwsSha256: att.stageAJwsSha256,
    subjectDid: att.subjectDid,
    trackId: att.trackId,
    microfactoryTrackId: att.microfactoryTrackId,
    proctorDid: att.proctorDid,
    facilityId: att.facilityId,
    checkedOffAtIso: att.checkedOffAtIso,
  };
}

export interface SignStageBProctorCheckoffInput {
  stageAVc: GfpVerifiableCredential;
  proctorDid: string;
  proctorName: string;
  facilityId: string;
  notes?: string;
  proctorKeyPair: Pick<Ed25519KeyPairPem, 'publicKeyPem' | 'privateKeyPem'>;
  now?: Date;
}

/**
 * Signs a detached Stage B Local Shop Proctor live checkoff attestation bound
 * cryptographically to the immutable Stage A VC via `sha256Hex(stageAVc.proof.jws)`.
 */
export async function signStageBProctorCheckoff(
  input: SignStageBProctorCheckoffInput,
): Promise<ProctorCheckoffAttestation> {
  if (!RESEARCH_DID_REGEX.test(input.proctorDid)) {
    throw new Error(
      `Invalid proctor DID "${input.proctorDid}": expected did:gfp:research:<32 hex>.`,
    );
  }
  const now = input.now ?? new Date();
  const checkedOffAtIso = now.toISOString();
  const stageAJwsSha256 = await sha256Hex(input.stageAVc.proof.jws);

  const signingPayload = proctorCheckoffCanonicalPayload({
    vcId: input.stageAVc.id,
    stageAJwsSha256,
    subjectDid: input.stageAVc.credentialSubject.id,
    trackId: input.stageAVc.credentialSubject.trackId,
    microfactoryTrackId: input.stageAVc.credentialSubject.microfactoryTrackId,
    proctorDid: input.proctorDid,
    facilityId: input.facilityId.trim() || 'LOCAL-SHOP-01',
    checkedOffAtIso,
  });

  const proctorSignatureB64Url = await signJson(
    input.proctorKeyPair.privateKeyPem,
    signingPayload,
  );

  return {
    ...signingPayload,
    proctorName: input.proctorName.trim() || 'Lead Shop Proctor',
    notes: input.notes?.trim() || 'Live physical machine & safety checkoff verified.',
    proctorPublicKeyPem: input.proctorKeyPair.publicKeyPem,
    proctorSignatureB64Url,
  };
}

export async function verifyStageBProctorCheckoff(
  attestation: ProctorCheckoffAttestation,
  stageAVc: GfpVerifiableCredential,
): Promise<{
  valid: boolean;
  signatureValid: boolean;
  jwsLinkValid: boolean;
  reasons: string[];
}> {
  const reasons: string[] = [];
  const expectedStageAJwsHash = await sha256Hex(stageAVc.proof.jws);

  const jwsLinkValid =
    attestation.vcId === stageAVc.id &&
    attestation.stageAJwsSha256 === expectedStageAJwsHash &&
    attestation.subjectDid === stageAVc.credentialSubject.id &&
    attestation.trackId === stageAVc.credentialSubject.trackId &&
    attestation.microfactoryTrackId === stageAVc.credentialSubject.microfactoryTrackId;

  if (!jwsLinkValid) {
    reasons.push('STAGE_A_JWS_LINK_MISMATCH');
  }

  const signingPayload = proctorCheckoffCanonicalPayload(attestation);
  const signatureValid = await verifyJson(
    attestation.proctorPublicKeyPem,
    signingPayload,
    attestation.proctorSignatureB64Url,
  );

  if (!signatureValid) {
    reasons.push('INVALID_PROCTOR_SIGNATURE');
  }

  return {
    valid: reasons.length === 0,
    signatureValid,
    jwsLinkValid,
    reasons,
  };
}
