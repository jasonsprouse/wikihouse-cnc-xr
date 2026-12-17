/**
 * Pure WebCrypto Ed25519, SHA-256, canonical JSON, DER/PEM, and Salted Merkle
 * Selective Disclosure toolkit compatible byte-for-byte with `goodfaith-nx`
 * (`libs/shared/util-crypto/src/lib/crypto.ts` and `privacy.ts`) and Node 22 `node:crypto`.
 */

export interface Ed25519KeyPairPem {
  publicKeyPem: string;
  privateKeyPem: string;
  /** First 24 hex chars of SHA-256 over the SPKI DER public key. */
  fingerprint: string;
}

export function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

export function toStrictUint8Array(bytes: Uint8Array): Uint8Array<ArrayBuffer> {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy;
}

function sortKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortKeys);
  if (value && typeof value === 'object' && !(value instanceof Date)) {
    return Object.fromEntries(
      Object.keys(value as Record<string, unknown>)
        .sort()
        .filter((k) => (value as Record<string, unknown>)[k] !== undefined)
        .map((k) => [k, sortKeys((value as Record<string, unknown>)[k])]),
    );
  }
  return value;
}

/** Deterministic JSON: object keys sorted recursively, omitting `undefined` keys. */
export function canonicalJson(value: unknown): string {
  return JSON.stringify(sortKeys(value));
}

export function bytesToHex(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 1) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}

export function randomHex(byteCount = 16): string {
  const buf = new Uint8Array(byteCount);
  globalThis.crypto.getRandomValues(buf);
  return bytesToHex(buf);
}

export function base64Encode(bytes: Uint8Array): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes).toString('base64');
  }
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return globalThis.btoa(binary);
}

export function base64Decode(b64: string): Uint8Array<ArrayBuffer> {
  const clean = b64.replace(/\s+/g, '');
  if (typeof Buffer !== 'undefined') {
    const raw = Buffer.from(clean, 'base64');
    return toStrictUint8Array(raw);
  }
  const binary = globalThis.atob(clean);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

export function base64UrlEncode(bytes: Uint8Array): string {
  return base64Encode(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export function base64UrlDecode(b64url: string): Uint8Array<ArrayBuffer> {
  const padded = b64url.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  return base64Decode(padded + '='.repeat(padLen));
}

export function derToPem(
  der: ArrayBuffer | Uint8Array,
  label: 'PUBLIC KEY' | 'PRIVATE KEY',
): string {
  const bytes = der instanceof Uint8Array ? der : new Uint8Array(der);
  const b64 = base64Encode(bytes);
  const lines = b64.match(/.{1,64}/g) ?? [];
  return `-----BEGIN ${label}-----\n${lines.join('\n')}\n-----END ${label}-----\n`;
}

export function pemToArrayBuffer(pem: string): ArrayBuffer {
  const stripped = pem
    .replace(/-----BEGIN [A-Z0-9 ]+-----/g, '')
    .replace(/-----END [A-Z0-9 ]+-----/g, '')
    .replace(/\s+/g, '');
  return base64Decode(stripped).buffer;
}

export async function sha256Hex(input: string | Uint8Array | object): Promise<string> {
  const dataBytes: Uint8Array<ArrayBuffer> =
    typeof input === 'string'
      ? toStrictUint8Array(new TextEncoder().encode(input))
      : input instanceof Uint8Array
        ? toStrictUint8Array(input)
        : toStrictUint8Array(new TextEncoder().encode(canonicalJson(input)));
  const digest = await globalThis.crypto.subtle.digest('SHA-256', dataBytes);
  return bytesToHex(new Uint8Array(digest));
}

export async function fingerprintOfPublicKeyPem(publicKeyPem: string): Promise<string> {
  const der = new Uint8Array(pemToArrayBuffer(publicKeyPem));
  return (await sha256Hex(der)).slice(0, 24);
}

export async function generateEd25519KeyPairPem(): Promise<Ed25519KeyPairPem> {
  const keyPair = (await globalThis.crypto.subtle.generateKey(
    { name: 'Ed25519' },
    true,
    ['sign', 'verify'],
  )) as CryptoKeyPair;

  const spkiDer = await globalThis.crypto.subtle.exportKey('spki', keyPair.publicKey);
  const pkcs8Der = await globalThis.crypto.subtle.exportKey('pkcs8', keyPair.privateKey);
  const publicKeyPem = derToPem(spkiDer, 'PUBLIC KEY');
  const privateKeyPem = derToPem(pkcs8Der, 'PRIVATE KEY');
  const fingerprint = (await sha256Hex(new Uint8Array(spkiDer))).slice(0, 24);

  return { publicKeyPem, privateKeyPem, fingerprint };
}

async function importPrivateEd25519(privateKeyPem: string): Promise<CryptoKey> {
  return globalThis.crypto.subtle.importKey(
    'pkcs8',
    pemToArrayBuffer(privateKeyPem),
    { name: 'Ed25519' },
    false,
    ['sign'],
  );
}

async function importPublicEd25519(publicKeyPem: string): Promise<CryptoKey> {
  return globalThis.crypto.subtle.importKey(
    'spki',
    pemToArrayBuffer(publicKeyPem),
    { name: 'Ed25519' },
    true,
    ['verify'],
  );
}

export async function signJson(privateKeyPem: string, payload: unknown): Promise<string> {
  const key = await importPrivateEd25519(privateKeyPem);
  const msgBytes = toStrictUint8Array(new TextEncoder().encode(canonicalJson(payload)));
  const sigBuf = await globalThis.crypto.subtle.sign({ name: 'Ed25519' }, key, msgBytes);
  return base64UrlEncode(new Uint8Array(sigBuf));
}

export async function verifyJson(
  publicKeyPem: string,
  payload: unknown,
  signatureB64Url: string,
): Promise<boolean> {
  try {
    if (!publicKeyPem || !signatureB64Url) return false;
    const key = await importPublicEd25519(publicKeyPem);
    const sigBytes = base64UrlDecode(signatureB64Url);
    const msgBytes = toStrictUint8Array(new TextEncoder().encode(canonicalJson(payload)));
    return await globalThis.crypto.subtle.verify({ name: 'Ed25519' }, key, sigBytes, msgBytes);
  } catch {
    return false;
  }
}

export const RESEARCH_DID_REGEX = /^did:gfp:research:[0-9a-f]{32}$/;
export const ITEM_DID_REGEX = /^did:gfp:item:[0-9a-f]{32}$/;

/** Matches `goodfaith-nx/libs/shared/domain-identity/src/lib/provisioning.ts:22`. */
export async function deriveResearchDid(publicKeyPem: string): Promise<string> {
  const hash = await sha256Hex(publicKeyPem.trim());
  return `did:gfp:research:${hash.slice(0, 32)}`;
}

/** Deterministic `did:gfp:item:<32 hex>` derived from seed input (or random entropy). */
export async function deriveItemDid(seedInput?: string | object): Promise<string> {
  const raw = seedInput ?? randomHex(16);
  const hash = await sha256Hex(raw);
  return `did:gfp:item:${hash.slice(0, 32)}`;
}

// ── Salted Merkle Field Commitments & Selective Disclosure (matches privacy.ts) ──

export interface SaltedFieldCommitment {
  commitmentRoot: string;
  salts: Record<string, string>;
  leaves: Record<string, string>;
}

export interface SelectiveDisclosureProof {
  commitmentRoot: string;
  disclosed: Record<string, { value: unknown; salt: string }>;
  allLeaves: Record<string, string>;
}

export async function computeSaltedFieldLeaf(
  key: string,
  value: unknown,
  salt: string,
): Promise<string> {
  return sha256Hex({ key, value, salt });
}

export async function computeCommitmentRoot(leaves: Record<string, string>): Promise<string> {
  const ordered = Object.keys(leaves)
    .sort()
    .map((k) => `${k}:${leaves[k]}`);
  return sha256Hex(ordered.join('|'));
}

export async function buildSaltedFieldCommitment(
  attributes: Record<string, unknown>,
  saltProvider: (key: string) => string = () => randomHex(16),
): Promise<SaltedFieldCommitment> {
  const salts: Record<string, string> = {};
  const leaves: Record<string, string> = {};
  for (const key of Object.keys(attributes).sort()) {
    const val = attributes[key];
    if (val === undefined) continue;
    const salt = saltProvider(key);
    salts[key] = salt;
    leaves[key] = await computeSaltedFieldLeaf(key, val, salt);
  }
  const commitmentRoot = await computeCommitmentRoot(leaves);
  return { commitmentRoot, salts, leaves };
}

export function createSelectiveDisclosureProof(
  attributes: Record<string, unknown>,
  commitment: SaltedFieldCommitment,
  fieldsToReveal: readonly string[],
): SelectiveDisclosureProof {
  const disclosed: Record<string, { value: unknown; salt: string }> = {};
  for (const key of fieldsToReveal) {
    const salt = commitment.salts[key];
    if (salt === undefined || attributes[key] === undefined) {
      throw new RangeError(`Cannot disclose unknown attribute "${key}"`);
    }
    disclosed[key] = { value: attributes[key], salt };
  }
  return {
    commitmentRoot: commitment.commitmentRoot,
    disclosed,
    allLeaves: { ...commitment.leaves },
  };
}

export async function verifySelectiveDisclosureProof(
  proof: SelectiveDisclosureProof,
  expectedCommitmentRoot: string,
): Promise<{ valid: boolean; verifiedFields: Record<string, unknown>; reason?: string }> {
  if (proof.commitmentRoot !== expectedCommitmentRoot) {
    return { valid: false, verifiedFields: {}, reason: 'Commitment root mismatch' };
  }
  const recomputedRoot = await computeCommitmentRoot(proof.allLeaves);
  if (recomputedRoot !== expectedCommitmentRoot) {
    return {
      valid: false,
      verifiedFields: {},
      reason: 'Leaf set does not match commitment root',
    };
  }
  const verifiedFields: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(proof.disclosed)) {
    const expectedLeaf = proof.allLeaves[key];
    if (!expectedLeaf) {
      return {
        valid: false,
        verifiedFields: {},
        reason: `Disclosed key "${key}" missing from committed leaves`,
      };
    }
    const recomputedLeaf = await computeSaltedFieldLeaf(key, entry.value, entry.salt);
    if (recomputedLeaf !== expectedLeaf) {
      return {
        valid: false,
        verifiedFields: {},
        reason: `Field "${key}" failed salted leaf hash verification`,
      };
    }
    verifiedFields[key] = entry.value;
  }
  return { valid: true, verifiedFields };
}
