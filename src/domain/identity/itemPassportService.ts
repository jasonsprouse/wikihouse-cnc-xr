import {
  ITEM_DID_REGEX,
  RESEARCH_DID_REGEX,
  buildSaltedFieldCommitment,
  createSelectiveDisclosureProof,
  deriveItemDid,
  randomHex,
  signJson,
  verifyJson,
  verifySelectiveDisclosureProof,
  type Ed25519KeyPairPem,
  type SelectiveDisclosureProof,
} from './gfpCrypto';
import { RESEARCH_ISSUER_DID } from './w3cCredentialService';

export type GoodfaithItemCategory =
  | 'precious_metal'
  | 'gemstone_jewelry'
  | 'timepiece'
  | 'vehicle_fleet'
  | 'robotics_hardware'
  | 'stored_food_lot'
  | 'collectible'
  | 'art_edition';

export type ItemAttestationKind = 'APPRAISAL_ASSAY' | 'PHYSICAL_CUSTODY';

export interface ItemAttestationPayload {
  vcId: string;
  kind: ItemAttestationKind;
  itemDid: string;
  commitmentRoot: string;
  issuerDid: string;
  issuerName: string;
  issuedAt: string;
  expiresAt: string;
  appraisedValueCents?: number;
  assayMethod?: string;
}

export interface ItemAttestationVc {
  payload: ItemAttestationPayload;
  status: 'ACTIVE' | 'REVOKED';
  proof: {
    type: 'Ed25519Signature2020';
    issuerPublicKeyPem: string;
    signatureB64Url: string;
  };
}

export interface ItemBuildPassport {
  itemDid: string;
  ownerDid: string;
  assetKind: 'WIKIHOUSE' | 'ROBOT';
  category: GoodfaithItemCategory;
  visibility: 'SELECTIVELY_DISCLOSED';
  serialNumber: string;
  designCode: string;
  designId: string;
  commitmentRoot: string;
  committedLeaves: Record<string, string>;
  selectiveDisclosure: SelectiveDisclosureProof;
  attestationVc: ItemAttestationVc;
  /** Owner-retained private vault attributes & salts (kept off-chain / private). */
  privateVaultAttributes: Record<string, unknown>;
  salts: Record<string, string>;
  issuedAtIso: string;
}

export interface MintItemBuildPassportInput {
  assetKind: 'WIKIHOUSE' | 'ROBOT';
  serialNumber: string;
  designCode: string;
  designId: string;
  powertrainMode?: string;
  facilityName: string;
  operatorDid: string;
  appraisedValueCents: number;
  issuerKeyPair: Pick<Ed25519KeyPairPem, 'publicKeyPem' | 'privateKeyPem'>;
  issuerDid?: string;
  issuerName?: string;
  validDays?: number;
  now?: Date;
  saltProvider?: (key: string) => string;
}

/**
 * Mints a `did:gfp:item:<32 hex>` Build Passport matching `goodfaith-nx`
 * `ItemVaultRecord` + `ItemAttestationVc` (`APPRAISAL_ASSAY`) + Salted Merkle
 * `SelectiveDisclosureProof` (publicly revealing `serialNumber` & `assetType`
 * while keeping facility/operator/build attributes committed privately).
 */
export async function mintItemBuildPassport(
  input: MintItemBuildPassportInput,
): Promise<ItemBuildPassport> {
  if (!RESEARCH_DID_REGEX.test(input.operatorDid)) {
    throw new Error(
      `operatorDid must be a valid did:gfp:research:<32 hex>, received "${input.operatorDid}".`,
    );
  }
  const appraisedValueCents = Math.round(Number(input.appraisedValueCents));
  if (!Number.isSafeInteger(appraisedValueCents) || appraisedValueCents <= 0) {
    throw new Error(
      `APPRAISAL_VALUE_REQUIRED: appraisedValueCents must be a positive integer (received ${input.appraisedValueCents}).`,
    );
  }
  const serialNumber = input.serialNumber.trim();
  if (!serialNumber) {
    throw new Error('serialNumber is required to mint an item build passport.');
  }

  const now = input.now ?? new Date();
  const issuedAt = now.toISOString();
  const validDays = Math.max(1, input.validDays ?? 365);
  const expiresAt = new Date(now.getTime() + validDays * 86_400_000).toISOString();

  const category: GoodfaithItemCategory =
    input.assetKind === 'ROBOT' ? 'robotics_hardware' : 'collectible';

  const assetType =
    input.assetKind === 'ROBOT'
      ? 'MODULAR_MICROFACTORY_ROBOT'
      : 'WIKIHOUSE_SKYLARK_STRUCTURE';

  const privateVaultAttributes: Record<string, unknown> = {
    serialNumber,
    assetType,
    buildingCodeOrUnitCode: input.designCode,
    designId: input.designId,
    powertrainMode:
      input.powertrainMode ?? (input.assetKind === 'ROBOT' ? 'BATTERY_ONLY' : 'TIMBER_STRUCTURAL'),
    facilityName: input.facilityName.trim() || 'WikiHouse Community Microfactory',
    operatorDid: input.operatorDid,
    buildTimestampIso: issuedAt,
    ...(input.assetKind === 'WIKIHOUSE'
      ? { assetDomain: 'WIKIHOUSE_SKYLARK_STRUCTURE' }
      : { assetDomain: 'MODULAR_ROBOTICS_HARDWARE' }),
  };

  const commitment = await buildSaltedFieldCommitment(
    privateVaultAttributes,
    input.saltProvider,
  );

  const selectiveDisclosure = createSelectiveDisclosureProof(
    privateVaultAttributes,
    commitment,
    ['serialNumber', 'assetType'],
  );

  const itemDid = await deriveItemDid({
    assetKind: input.assetKind,
    serialNumber,
    designId: input.designId,
    operatorDid: input.operatorDid,
    issuedAt,
  });

  const vcId = `VC-GFP-ASSAY-${now.toISOString().replace(/[^0-9]/g, '').slice(0, 12)}-${randomHex(4)}`;
  const issuerDid = input.issuerDid ?? RESEARCH_ISSUER_DID;
  const issuerName =
    input.issuerName ?? 'WikiHouse XR Microfactory Quality Assurance Authority';

  const payload: ItemAttestationPayload = {
    vcId,
    kind: 'APPRAISAL_ASSAY',
    itemDid,
    commitmentRoot: commitment.commitmentRoot,
    issuerDid,
    issuerName,
    issuedAt,
    expiresAt,
    appraisedValueCents,
    assayMethod: 'WIKIHOUSE_XR_MICROFACTORY_QC',
  };

  const signatureB64Url = await signJson(input.issuerKeyPair.privateKeyPem, payload);
  const attestationVc: ItemAttestationVc = {
    payload,
    status: 'ACTIVE',
    proof: {
      type: 'Ed25519Signature2020',
      issuerPublicKeyPem: input.issuerKeyPair.publicKeyPem,
      signatureB64Url,
    },
  };

  return {
    itemDid,
    ownerDid: input.operatorDid,
    assetKind: input.assetKind,
    category,
    visibility: 'SELECTIVELY_DISCLOSED',
    serialNumber,
    designCode: input.designCode,
    designId: input.designId,
    commitmentRoot: commitment.commitmentRoot,
    committedLeaves: commitment.leaves,
    selectiveDisclosure,
    attestationVc,
    privateVaultAttributes,
    salts: commitment.salts,
    issuedAtIso: issuedAt,
  };
}

export interface VerifyItemPassportResult {
  valid: boolean;
  signatureValid: boolean;
  disclosureValid: boolean;
  expired: boolean;
  disclosedFields: Record<string, unknown>;
  reasons: string[];
}

export async function verifyItemBuildPassport(
  passport: ItemBuildPassport,
  issuerPublicKeyPem?: string,
  now: Date = new Date(),
): Promise<VerifyItemPassportResult> {
  const reasons: string[] = [];

  if (!ITEM_DID_REGEX.test(passport.itemDid)) {
    reasons.push('INVALID_ITEM_DID');
  }
  if (passport.attestationVc.payload.itemDid !== passport.itemDid) {
    reasons.push('ITEM_DID_MISMATCH');
  }
  if (passport.attestationVc.status !== 'ACTIVE') {
    reasons.push('ATTESTATION_REVOKED');
  }
  if (
    !passport.attestationVc.payload.appraisedValueCents ||
    passport.attestationVc.payload.appraisedValueCents <= 0
  ) {
    reasons.push('APPRAISAL_VALUE_REQUIRED');
  }

  const expMs = Date.parse(passport.attestationVc.payload.expiresAt);
  const expired = !Number.isFinite(expMs) || now.getTime() > expMs;
  if (expired) {
    reasons.push('ATTESTATION_EXPIRED');
  }

  const expectedPubKey = issuerPublicKeyPem ?? passport.attestationVc.proof.issuerPublicKeyPem;
  const keyMatches =
    !issuerPublicKeyPem ||
    issuerPublicKeyPem.trim() === passport.attestationVc.proof.issuerPublicKeyPem.trim();
  if (!keyMatches) {
    reasons.push('ISSUER_KEY_MISMATCH');
  }

  const signatureValid =
    keyMatches &&
    passport.attestationVc.proof.type === 'Ed25519Signature2020' &&
    (await verifyJson(
      expectedPubKey,
      passport.attestationVc.payload,
      passport.attestationVc.proof.signatureB64Url,
    ));
  if (!signatureValid) {
    reasons.push('INVALID_ED25519_SIGNATURE');
  }

  if (passport.attestationVc.payload.commitmentRoot !== passport.commitmentRoot) {
    reasons.push('COMMITMENT_ROOT_MISMATCH');
  }

  const disclosureCheck = await verifySelectiveDisclosureProof(
    passport.selectiveDisclosure,
    passport.commitmentRoot,
  );
  if (!disclosureCheck.valid) {
    reasons.push(disclosureCheck.reason ?? 'SELECTIVE_DISCLOSURE_FAILED');
  }

  return {
    valid: reasons.length === 0,
    signatureValid,
    disclosureValid: disclosureCheck.valid,
    expired,
    disclosedFields: disclosureCheck.verifiedFields,
    reasons,
  };
}
