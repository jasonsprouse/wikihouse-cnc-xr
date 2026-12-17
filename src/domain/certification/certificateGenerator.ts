import type { AuditEvent, ModuleScoreBreakdown } from './certificationSchema';
import type { CredentialTier } from './proctoredGating';

export interface CertificatePayload {
  schemaVersion: 'wikihouse-cnc-cert/1.0';
  certificateId: string;
  operatorName: string;
  organization: string;
  issuedAtIso: string;
  communityId: string;
  communityName: string;
  activeSheetCode: string;
  skylarkStandard: 'WikiHouse Skylark 200/250 (2440x1220x18 mm Metric)';
  scores: ModuleScoreBreakdown;
  auditEventCount: number;
}

export interface IssuedCertificate {
  payload: CertificatePayload;
  sha256Hex: string;
  verificationJson: string;
  certificateSvg: string;
}

function canonicalPayloadString(payload: CertificatePayload): string {
  return JSON.stringify({
    schemaVersion: payload.schemaVersion,
    certificateId: payload.certificateId,
    operatorName: payload.operatorName,
    organization: payload.organization,
    issuedAtIso: payload.issuedAtIso,
    communityId: payload.communityId,
    communityName: payload.communityName,
    activeSheetCode: payload.activeSheetCode,
    skylarkStandard: payload.skylarkStandard,
    scores: payload.scores,
    auditEventCount: payload.auditEventCount,
  });
}

export async function sha256HexString(message: string): Promise<string> {
  const bytes = new TextEncoder().encode(message);
  const hashBuf = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(hashBuf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function renderCertificateSvg(
  payload: CertificatePayload,
  sha256Hex: string,
  credentialTier?: CredentialTier
): string {
  const effectiveTier: CredentialTier =
    credentialTier ?? (payload.scores.passed ? 'PROCTORED_CERTIFIED' : 'PRACTICE_ONLY');
  const isCertified = effectiveTier === 'PROCTORED_CERTIFIED' && payload.scores.passed;
  const statusColor = isCertified
    ? '#10b981'
    : effectiveTier === 'EXAM_INCOMPLETE_BLOCKED'
      ? '#ef4444'
      : '#f59e0b';
  const statusBadge = isCertified
    ? 'CERTIFIED CNC MICROFACTORY OPERATOR'
    : effectiveTier === 'EXAM_INCOMPLETE_BLOCKED'
      ? 'EXAM INCOMPLETE — NOT CERTIFIED'
      : 'PRACTICE ONLY — NOT CERTIFIED';
  const watermarkSvg = isCertified
    ? ''
    : `
  <g transform="translate(560, 395) rotate(-24)" opacity="0.22" pointer-events="none">
    <rect x="-430" y="-56" width="860" height="112" rx="14" fill="none" stroke="${statusColor}" stroke-width="5" stroke-dasharray="14 8"/>
    <text x="0" y="18" text-anchor="middle" fill="${statusColor}" font-family="JetBrains Mono, monospace" font-size="50" font-weight="800" letter-spacing="4">PRACTICE ONLY — NOT CERTIFIED</text>
  </g>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1120 790" width="1120" height="790">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0f172a"/>
      <stop offset="100%" stop-color="#020617"/>
    </linearGradient>
    <linearGradient id="accent" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#f59e0b"/>
      <stop offset="100%" stop-color="#06b6d4"/>
    </linearGradient>
  </defs>
  <rect width="1120" height="790" fill="url(#bg)"/>
  <rect x="24" y="24" width="1072" height="742" rx="14" fill="none" stroke="#334155" stroke-width="2"/>
  <rect x="36" y="36" width="1048" height="718" rx="10" fill="none" stroke="url(#accent)" stroke-width="1.5" stroke-opacity="0.6"/>

  <text x="72" y="98" fill="#f59e0b" font-family="Space Grotesk, sans-serif" font-size="16" font-weight="700" letter-spacing="3">WIKIHOUSE SKYLARK MICROFACTORY NETWORK</text>
  <text x="72" y="144" fill="#f8fafc" font-family="Space Grotesk, sans-serif" font-size="38" font-weight="700">VR/XR CNC Operator Certification</text>
  <rect x="72" y="164" width="460" height="30" rx="6" fill="${statusColor}" fill-opacity="0.16" stroke="${statusColor}" stroke-width="1"/>
  <text x="86" y="184" fill="${statusColor}" font-family="JetBrains Mono, monospace" font-size="13" font-weight="700">${escapeXml(statusBadge)}</text>

  <text x="72" y="244" fill="#94a3b8" font-family="Inter, sans-serif" font-size="14">THIS CREDENTIAL CERTIFIES THAT</text>
  <text x="72" y="294" fill="#ffffff" font-family="Space Grotesk, sans-serif" font-size="42" font-weight="700">${escapeXml(payload.operatorName)}</text>
  <text x="72" y="328" fill="#cbd5e1" font-family="Inter, sans-serif" font-size="16">${escapeXml(payload.organization)} • Community Project: ${escapeXml(payload.communityName)} (${escapeXml(payload.activeSheetCode)})</text>
  <text x="72" y="356" fill="#94a3b8" font-family="Inter, sans-serif" font-size="14">Standard: ${escapeXml(payload.skylarkStandard)}</text>

  <line x1="72" y1="388" x2="1048" y2="388" stroke="#1e293b" stroke-width="2"/>

  <g font-family="JetBrains Mono, monospace">
    <rect x="72" y="414" width="225" height="106" rx="10" fill="#0f172a" stroke="#334155"/>
    <text x="90" y="444" fill="#94a3b8" font-size="12">M1 SAFETY &amp; SETUP</text>
    <text x="90" y="492" fill="#f8fafc" font-size="32" font-weight="700">${payload.scores.m1Setup}<tspan fill="#64748b" font-size="18">/25</tspan></text>

    <rect x="317" y="414" width="225" height="106" rx="10" fill="#0f172a" stroke="#334155"/>
    <text x="335" y="444" fill="#94a3b8" font-size="12">M2 CAM &amp; DXF AUDIT</text>
    <text x="335" y="492" fill="#f8fafc" font-size="32" font-weight="700">${payload.scores.m2CamAudit}<tspan fill="#64748b" font-size="18">/25</tspan></text>

    <rect x="562" y="414" width="225" height="106" rx="10" fill="#0f172a" stroke="#334155"/>
    <text x="580" y="444" fill="#94a3b8" font-size="12">M3 LIVE CUT &amp; QA</text>
    <text x="580" y="492" fill="#f8fafc" font-size="32" font-weight="700">${payload.scores.m3LiveCut}<tspan fill="#64748b" font-size="18">/30</tspan></text>

    <rect x="807" y="414" width="241" height="106" rx="10" fill="#0f172a" stroke="${statusColor}"/>
    <text x="825" y="442" fill="#94a3b8" font-size="12">TOTAL SCORE / EXAM</text>
    <text x="825" y="484" fill="${statusColor}" font-size="32" font-weight="700">${payload.scores.total}%</text>
    <text x="825" y="508" fill="#94a3b8" font-size="12">Safety Faults: ${payload.scores.criticalSafetyCount} (Gate: 0)</text>
  </g>

  <rect x="72" y="554" width="976" height="102" rx="10" fill="#020617" stroke="#1e293b"/>
  <text x="92" y="584" fill="#64748b" font-family="JetBrains Mono, monospace" font-size="12">CRYPTOGRAPHIC VERIFICATION DIGEST (SHA-256)</text>
  <text x="92" y="614" fill="#38bdf8" font-family="JetBrains Mono, monospace" font-size="15">${sha256Hex}</text>
  <text x="92" y="640" fill="#94a3b8" font-family="JetBrains Mono, monospace" font-size="12">Certificate ID: ${escapeXml(payload.certificateId)}   |   Issued: ${escapeXml(payload.issuedAtIso)}   |   Audit Events: ${payload.auditEventCount}</text>

  <text x="72" y="718" fill="#64748b" font-family="Inter, sans-serif" font-size="12">Generated by WikiHouse CNC XR Certification Platform • Verify offline with accompanying JSON credential proof.</text>${watermarkSvg}
</svg>`;
}

export async function issueVerifiableCertificate(params: {
  operatorName: string;
  organization: string;
  communityId: string;
  communityName: string;
  activeSheetCode: string;
  scores: ModuleScoreBreakdown;
  auditLog: AuditEvent[];
  issuedAtIso?: string;
  credentialTier?: CredentialTier;
}): Promise<IssuedCertificate> {
  const issuedAtIso = params.issuedAtIso ?? new Date().toISOString();
  const shortCode = issuedAtIso.replace(/[^0-9]/g, '').slice(0, 12);
  const payload: CertificatePayload = {
    schemaVersion: 'wikihouse-cnc-cert/1.0',
    certificateId: `WH-CNC-${shortCode}`,
    operatorName: params.operatorName.trim() || 'Certified Operator',
    organization: params.organization.trim() || 'WikiHouse Community Microfactory',
    issuedAtIso,
    communityId: params.communityId,
    communityName: params.communityName,
    activeSheetCode: params.activeSheetCode,
    skylarkStandard: 'WikiHouse Skylark 200/250 (2440x1220x18 mm Metric)',
    scores: params.scores,
    auditEventCount: params.auditLog.length,
  };

  const sha256Hex = await sha256HexString(canonicalPayloadString(payload));
  const verificationJson = JSON.stringify(
    {
      payload,
      sha256Hex,
      auditLog: params.auditLog,
    },
    null,
    2
  );
  const certificateSvg = renderCertificateSvg(payload, sha256Hex, params.credentialTier);

  return {
    payload,
    sha256Hex,
    verificationJson,
    certificateSvg,
  };
}

export async function verifyCertificateProof(
  jsonText: string
): Promise<{ valid: boolean; reason: string; payload?: CertificatePayload }> {
  try {
    const parsed = JSON.parse(jsonText) as {
      payload?: CertificatePayload;
      sha256Hex?: string;
    };
    if (!parsed.payload || !parsed.sha256Hex) {
      return { valid: false, reason: 'Missing payload or sha256Hex signature field.' };
    }
    const recomputed = await sha256HexString(canonicalPayloadString(parsed.payload));
    if (recomputed !== parsed.sha256Hex) {
      return {
        valid: false,
        reason: 'SHA-256 digest mismatch — credential payload has been altered or tampered with.',
        payload: parsed.payload,
      };
    }
    return {
      valid: true,
      reason: 'Cryptographic SHA-256 signature verified intact.',
      payload: parsed.payload,
    };
  } catch {
    return { valid: false, reason: 'Invalid JSON credential format.' };
  }
}

export type AnyCredentialSchemaVersion =
  | 'wikihouse-cnc-cert/1.0'
  | 'wikihouse-makerspace-master/1.0'
  | 'wikihouse-modular-robot-passport/1.0';

export interface AnyCredentialVerificationResult {
  valid: boolean;
  reason: string;
  schemaVersion?: AnyCredentialSchemaVersion | string;
  payload?: Record<string, unknown>;
}

export async function verifyAnyCredentialProof(
  jsonText: string
): Promise<AnyCredentialVerificationResult> {
  try {
    const parsed = JSON.parse(jsonText) as {
      payload?: Record<string, unknown> & { schemaVersion?: string };
      sha256Hex?: string;
    };

    if (!parsed.payload || typeof parsed.payload !== 'object' || !parsed.sha256Hex) {
      return { valid: false, reason: 'Missing payload or sha256Hex signature field.' };
    }

    const schemaVersion = parsed.payload.schemaVersion;
    if (schemaVersion === 'wikihouse-cnc-cert/1.0') {
      const recomputed = await sha256HexString(
        canonicalPayloadString(parsed.payload as unknown as CertificatePayload)
      );
      const valid = recomputed === parsed.sha256Hex;
      return {
        valid,
        schemaVersion,
        payload: parsed.payload,
        reason: valid
          ? 'Cryptographic SHA-256 signature verified intact (WikiHouse Wood CNC Certificate).'
          : 'SHA-256 digest mismatch — Wood CNC credential payload has been altered or tampered with.',
      };
    }

    if (
      schemaVersion === 'wikihouse-makerspace-master/1.0' ||
      schemaVersion === 'wikihouse-modular-robot-passport/1.0'
    ) {
      const recomputed = await sha256HexString(JSON.stringify(parsed.payload));
      const valid = recomputed === parsed.sha256Hex;
      const label =
        schemaVersion === 'wikihouse-makerspace-master/1.0'
          ? 'Makerspace Master Credential'
          : 'Modular Robot Build Passport';
      return {
        valid,
        schemaVersion,
        payload: parsed.payload,
        reason: valid
          ? `Cryptographic SHA-256 signature verified intact (${label}).`
          : `SHA-256 digest mismatch — ${label} payload has been altered or tampered with.`,
      };
    }

    return {
      valid: false,
      schemaVersion,
      payload: parsed.payload,
      reason: `Unsupported credential schemaVersion: ${String(schemaVersion ?? 'unknown')}.`,
    };
  } catch {
    return { valid: false, reason: 'Invalid JSON credential format.' };
  }
}
