import type { GfpIdentitySession } from '../../state/useAppStore';
import type { ApplicationTrackSpec } from '../tracks/trackRegistry';
import { RESEARCH_DID_REGEX } from './gfpCrypto';
import { KYC_TIER_RANK, type KycTier } from './gfpIdentityClient';
import {
  verifyStageBProctorCheckoff,
  verifyW3cCredential,
  type GfpVerifiableCredential,
  type ProctorCheckoffAttestation,
} from './w3cCredentialService';

export type HitlGateErrorCode =
  | 'TRAINING_VC_REQUIRED'
  | 'STAGE_B_PROCTOR_REQUIRED'
  | 'KYC_TIER_REQUIRED'
  | 'STATUTORY_LICENSE_REQUIRED'
  | 'CREDENTIAL_EXPIRED'
  | 'SIGNATURE_INVALID';

export interface HitlGateDecision {
  allowed: boolean;
  statusCode: 200 | 403;
  errorCode?: HitlGateErrorCode;
  reasons: string[];
}

export interface EvaluateHitlLaborEligibilityInput {
  session: Pick<GfpIdentitySession, 'did' | 'kycTier' | 'sybilDuplicateBlocked'> | null;
  stageAVc: GfpVerifiableCredential | null;
  issuerPublicKeyPem: string;
  stageBAttestation: ProctorCheckoffAttestation | null;
  track: Pick<
    ApplicationTrackSpec,
    'id' | 'title' | 'gfpVrTrackId' | 'credentialTrackId'
  >;
  hasStatutoryLicenseAttested: boolean;
  healthSanitationGateCleared?: boolean;
  requiredKycTier?: KycTier;
  now?: Date;
}

/**
 * Evaluates Human-in-the-Loop (HITL) physical dispatch / labor shift eligibility
 * matching `goodfaith-nx`'s `claimLaborShift` and `updateAppointmentStatus` 403 gates:
 *  1. Verified `did:gfp:research:*` identity + KYC tier >= `tier1_plaid_bank`
 *  2. Active, unexpired Stage A Ed25519 W3C VC matching the track's `gfpVrTrackId`
 *  3. Valid detached Stage B Local Shop Proctor checkoff attestation linked via `stageAJwsSha256`
 *  4. External statutory license attestation & health/sanitation fitness gate
 */
export async function evaluateHitlLaborEligibility(
  input: EvaluateHitlLaborEligibilityInput,
): Promise<HitlGateDecision> {
  const reasons: string[] = [];
  let primaryError: HitlGateErrorCode | undefined;

  const setError = (code: HitlGateErrorCode, reason: string) => {
    if (!primaryError) primaryError = code;
    reasons.push(reason);
  };

  const requiredKycTier: KycTier = input.requiredKycTier ?? 'tier1_plaid_bank';

  // 1. Identity & KYC tier check
  if (!input.session || !RESEARCH_DID_REGEX.test(input.session.did)) {
    setError(
      'KYC_TIER_REQUIRED',
      'Active Auth0 + Plaid verified did:gfp:research:* identity is required.',
    );
  } else {
    if (input.session.sybilDuplicateBlocked) {
      setError(
        'KYC_TIER_REQUIRED',
        'Sybil duplicate identity block active — resolve duplicate IDV verification before dispatch.',
      );
    }
    if (KYC_TIER_RANK[input.session.kycTier] < KYC_TIER_RANK[requiredKycTier]) {
      setError(
        'KYC_TIER_REQUIRED',
        `KYC tier ${input.session.kycTier} is below required ${requiredKycTier} for HITL physical dispatch.`,
      );
    }
  }

  // 2. Stage A Ed25519 W3C Verifiable Credential check
  if (!input.stageAVc) {
    setError(
      'TRAINING_VC_REQUIRED',
      `HITL Labor Gate: Active Stage A Ed25519 W3C Verifiable Credential required for ${input.track.gfpVrTrackId} (${input.track.credentialTrackId}).`,
    );
  } else {
    const vcCheck = await verifyW3cCredential(input.stageAVc, {
      issuerPublicKeyPem: input.issuerPublicKeyPem,
      now: input.now,
    });

    if (!vcCheck.signatureValid) {
      setError(
        'SIGNATURE_INVALID',
        'Stage A W3C Verifiable Credential failed Ed25519Signature2020 verification.',
      );
    }
    if (vcCheck.expired) {
      setError(
        'CREDENTIAL_EXPIRED',
        `Stage A Verifiable Credential expired on ${input.stageAVc.expirationDate} (12-month recertification required).`,
      );
    }
    if (
      input.session &&
      input.stageAVc.credentialSubject.id !== input.session.did
    ) {
      setError(
        'TRAINING_VC_REQUIRED',
        'Stage A Verifiable Credential subject DID does not match active operator session.',
      );
    }
    if (input.stageAVc.credentialSubject.trackId !== input.track.gfpVrTrackId) {
      setError(
        'TRAINING_VC_REQUIRED',
        `Stage A VC track (${input.stageAVc.credentialSubject.trackId}) does not satisfy required track (${input.track.gfpVrTrackId}).`,
      );
    }
    if (input.stageAVc.credentialSubject.stageAStatus !== 'PASSED') {
      setError(
        'TRAINING_VC_REQUIRED',
        'Stage A Virtual VR/XR Exam must be PASSED before HITL dispatch.',
      );
    }
  }

  // 3. Stage B Detached Local Shop Proctor Checkoff
  if (!input.stageBAttestation) {
    setError(
      'STAGE_B_PROCTOR_REQUIRED',
      'Stage B Local Shop Proctor live physical checkoff attestation is required before physical dispatch.',
    );
  } else if (input.stageAVc) {
    const stageBCheck = await verifyStageBProctorCheckoff(
      input.stageBAttestation,
      input.stageAVc,
    );
    if (!stageBCheck.signatureValid) {
      setError(
        'SIGNATURE_INVALID',
        'Stage B Proctor Checkoff failed Ed25519 signature verification.',
      );
    } else if (!stageBCheck.jwsLinkValid) {
      setError(
        'STAGE_B_PROCTOR_REQUIRED',
        'Stage B Proctor Checkoff does not match Stage A VC JWS SHA-256 digest.',
      );
    }
  }

  // 4. Statutory License & Health/Sanitation Fitness Gates
  if (!input.hasStatutoryLicenseAttested) {
    setError(
      'STATUTORY_LICENSE_REQUIRED',
      'Statutory license / EHS compliance attestation is required (VR credentials never replace statutory licenses).',
    );
  }

  if (input.healthSanitationGateCleared === false) {
    setError(
      'STATUTORY_LICENSE_REQUIRED',
      'Zero-PII pre-shift health & sanitation fitness gate has not been cleared.',
    );
  }

  if (reasons.length === 0) {
    return {
      allowed: true,
      statusCode: 200,
      reasons: [
        `HITL Labor Gate CLEARED: ${input.track.title} (${input.track.gfpVrTrackId} / ${input.track.credentialTrackId}) verified for physical dispatch.`,
      ],
    };
  }

  return {
    allowed: false,
    statusCode: 403,
    errorCode: primaryError,
    reasons,
  };
}
