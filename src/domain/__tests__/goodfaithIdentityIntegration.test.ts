import { createHash, generateKeyPairSync, sign as nodeSign, verify as nodeVerify } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { evaluateCertificationScore } from '../certification/cncPhysics';
import {
  issueVerifiableCertificate,
  verifyCertificateProof,
} from '../certification/certificateGenerator';
import {
  ITEM_DID_REGEX,
  RESEARCH_DID_REGEX,
  canonicalJson,
  deriveItemDid,
  deriveResearchDid,
  generateEd25519KeyPairPem,
  sha256Hex,
  signJson,
  verifyJson,
  verifySelectiveDisclosureProof,
} from '../identity/gfpCrypto';
import {
  CLAIM_NAMESPACE,
  CLAIMS,
  clearSybilRegistry,
  getSybilRegistrySize,
  provisionVerifiedIdentity,
} from '../identity/gfpIdentityClient';
import { evaluateHitlLaborEligibility } from '../identity/hitlLaborGate';
import {
  mintItemBuildPassport,
  verifyItemBuildPassport,
} from '../identity/itemPassportService';
import {
  buildShopBadgeQrPayload,
  encodeQrMatrix,
  renderQrCodeSvg,
} from '../identity/qrSvg';
import {
  RESEARCH_ISSUER_DID,
  issueStageAW3cCredential,
  signStageBProctorCheckoff,
  verifyStageBProctorCheckoff,
  verifyW3cCredential,
} from '../identity/w3cCredentialService';
import { getApplicationTrackById } from '../tracks/trackRegistry';

describe('goodfaith-nx Phase 3 Identity, W3C Ed25519 VC, Item Passports & HITL Gate', () => {
  beforeEach(() => {
    clearSybilRegistry();
  });

  it('produces deterministic canonicalJson and Ed25519 signatures 100% interoperable with Node node:crypto', async () => {
    const sampleA = { z: 1, a: { d: true, b: undefined, c: 'ok' }, list: [{ y: 2, x: 1 }] };
    const sampleB = { list: [{ x: 1, y: 2 }], a: { c: 'ok', d: true }, z: 1 };
    expect(canonicalJson(sampleA)).toBe(canonicalJson(sampleB));
    expect(canonicalJson(sampleA)).toBe('{"a":{"c":"ok","d":true},"list":[{"x":1,"y":2}],"z":1}');

    // SHA-256 matches Node crypto
    const expectedDigest = createHash('sha256').update(canonicalJson(sampleA), 'utf8').digest('hex');
    expect(await sha256Hex(sampleA)).toBe(expectedDigest);

    // WebCrypto signJson -> Node crypto verify
    const kp = await generateEd25519KeyPairPem();
    const sig = await signJson(kp.privateKeyPem, sampleA);
    expect(await verifyJson(kp.publicKeyPem, sampleB, sig)).toBe(true);

    const nodeVerified = nodeVerify(
      null,
      Buffer.from(canonicalJson(sampleB), 'utf8'),
      kp.publicKeyPem,
      Buffer.from(sig, 'base64url'),
    );
    expect(nodeVerified).toBe(true);

    // Node crypto sign -> WebCrypto verifyJson
    const nodeKp = generateKeyPairSync('ed25519');
    const nodePubPem = nodeKp.publicKey.export({ type: 'spki', format: 'pem' }).toString();
    const nodeSig = nodeSign(
      null,
      Buffer.from(canonicalJson(sampleA), 'utf8'),
      nodeKp.privateKey,
    ).toString('base64url');
    expect(await verifyJson(nodePubPem, sampleB, nodeSig)).toBe(true);
    expect(await verifyJson(nodePubPem, { ...sampleB, z: 2 }, nodeSig)).toBe(false);

    // DID formats
    const researchDid = await deriveResearchDid(kp.publicKeyPem);
    const itemDid = await deriveItemDid('WH-XXXS-0001');
    expect(researchDid).toMatch(RESEARCH_DID_REGEX);
    expect(itemDid).toMatch(ITEM_DID_REGEX);
  });

  it('provisions Auth0 + Plaid IDV identity and enforces 1-Human-1-DID Sybil deduplication', async () => {
    const first = await provisionVerifiedIdentity({
      displayName: 'Ada Lovelace',
      organization: 'Cascadia Microfactory',
      chapterName: 'Chapter 01',
      kycTier: 'tier2_plaid_idv',
      bankLinked: true,
      legalName: 'Ada Augusta Lovelace',
      dob: '1992-12-10',
      documentLast4: '4821',
    });

    expect(first.did).toMatch(RESEARCH_DID_REGEX);
    expect(first.verifiedHumanHash).toMatch(/^[0-9a-f]{64}$/);
    expect(first.sybilDuplicateBlocked).toBe(false);
    expect(first.plaidIdvStatus.status).toBe('success');
    expect(first.auth0NamespacedClaims[CLAIMS.did]).toBe(first.did);
    expect(first.auth0NamespacedClaims[`${CLAIM_NAMESPACE}/kyc_tier`]).toBe('tier2_plaid_idv');
    expect(getSybilRegistrySize()).toBe(1);

    // Second provisioning attempt with same human PII must NOT create a second distinct DID
    const secondAttempt = await provisionVerifiedIdentity({
      displayName: 'Ada Alt Account',
      organization: 'Other Org',
      kycTier: 'tier2_plaid_idv',
      legalName: 'ada augusta lovelace',
      dob: '1992-12-10',
      documentLast4: '4821',
    });

    expect(secondAttempt.sybilDuplicateBlocked).toBe(true);
    expect(secondAttempt.plaidIdvStatus.status).toBe('duplicate_blocked');
    expect(secondAttempt.did).toBe(first.did);
    expect(getSybilRegistrySize()).toBe(1);

    // Optional remote apiBaseUrl adapter
    let calledUrl = '';
    const remoteSession = await provisionVerifiedIdentity({
      displayName: 'Remote Operator',
      apiBaseUrl: 'https://api.goodfaith.example/',
      fetchImpl: (async (url: string | URL | Request) => {
        calledUrl = String(url);
        return new Response(
          JSON.stringify({
            did: first.did,
            publicKeyPem: first.publicKeyPem,
            privateKeyPem: first.privateKeyPem,
            kycTier: 'tier2_plaid_idv',
            bankLinked: true,
            sybilDuplicateBlocked: false,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }) as typeof fetch,
    });
    expect(calledUrl).toBe('https://api.goodfaith.example/api/identity/provision');
    expect(remoteSession.mode).toBe('REMOTE_API');
    expect(remoteSession.did).toBe(first.did);
  });

  it('issues immutable Stage A W3C VC, cross-verifies via Node crypto, and links detached Stage B Proctor Checkoff', async () => {
    const operator = await provisionVerifiedIdentity({
      displayName: 'Grace Hopper',
      legalName: 'Grace Brewster Hopper',
      dob: '1990-12-09',
      documentLast4: '1906',
      kycTier: 'tier2_plaid_idv',
    });
    const issuerKp = await generateEd25519KeyPairPem();
    const proctorKp = await generateEd25519KeyPairPem();
    const proctorDid = await deriveResearchDid(proctorKp.publicKeyPem);
    const track = getApplicationTrackById('TRACK_HYBRID_H2_REBAR_ARM')!;

    const issuedAt = new Date('2026-12-17T12:00:00.000Z');
    const stageAVc = await issueStageAW3cCredential({
      session: operator,
      track,
      scorePct: 94,
      durationMin: 42,
      issuerKeyPair: issuerKp,
      now: issuedAt,
    });

    expect(stageAVc.issuer).toBe(RESEARCH_ISSUER_DID);
    expect(stageAVc.credentialSubject.trackId).toBe('VR-CERT-MECH-06');
    expect(stageAVc.credentialSubject.microfactoryTrackId).toBe('VR-CERT-RBT-H2-10');
    expect(stageAVc.credentialSubject.stageAStatus).toBe('PASSED');
    expect(Date.parse(stageAVc.expirationDate) - Date.parse(stageAVc.issuanceDate)).toBe(
      365 * 86_400 * 1000,
    );

    // Verify with WebCrypto + Node node:crypto
    const vcCheck = await verifyW3cCredential(stageAVc, {
      issuerPublicKeyPem: issuerKp.publicKeyPem,
      now: new Date('2027-01-15T00:00:00.000Z'),
    });
    expect(vcCheck.valid).toBe(true);

    const { proof, ...vcBodyWithoutProof } = stageAVc;
    expect(
      nodeVerify(
        null,
        Buffer.from(canonicalJson(vcBodyWithoutProof), 'utf8'),
        issuerKp.publicKeyPem,
        Buffer.from(proof.jws, 'base64url'),
      ),
    ).toBe(true);

    // Detached Stage B Proctor Checkoff
    const stageB = await signStageBProctorCheckoff({
      stageAVc,
      proctorDid,
      proctorName: 'Lead Shop Proctor',
      facilityId: 'FAC-PDX-01',
      notes: 'Verified LOTO, ASTM A706 welds, and 48V safety cutoff.',
      proctorKeyPair: proctorKp,
      now: new Date('2026-12-17T14:00:00.000Z'),
    });

    expect(stageB.stageAJwsSha256).toBe(await sha256Hex(stageAVc.proof.jws));
    const stageBCheck = await verifyStageBProctorCheckoff(stageB, stageAVc);
    expect(stageBCheck.valid).toBe(true);
    expect(stageBCheck.signatureValid).toBe(true);
    expect(stageBCheck.jwsLinkValid).toBe(true);

    // Tampered Stage B signature or mismatched Stage A JWS fails verification
    const tamperedB = { ...stageB, facilityId: 'FAC-EVIL-99' };
    expect((await verifyStageBProctorCheckoff(tamperedB, stageAVc)).valid).toBe(false);

    const otherVc = { ...stageAVc, proof: { ...stageAVc.proof, jws: `${stageAVc.proof.jws}x` } };
    expect((await verifyStageBProctorCheckoff(stageB, otherVc)).jwsLinkValid).toBe(false);
  });

  it('mints ItemBuildPassports (WikiHouse + Robot) with APPRAISAL_ASSAY VC & Salted Merkle Selective Disclosure', async () => {
    const operator = await provisionVerifiedIdentity({
      displayName: 'Nikola Tesla',
      legalName: 'Nikola Tesla',
      dob: '1988-07-10',
      documentLast4: '3690',
      kycTier: 'tier2_plaid_idv',
    });
    const issuerKp = await generateEd25519KeyPairPem();

    const robotPassport = await mintItemBuildPassport({
      assetKind: 'ROBOT',
      serialNumber: 'RBT-05-261217',
      designCode: 'RBT-05',
      designId: 'RBT_REBAR_H2_ARM',
      powertrainMode: 'H2_HYBRID',
      facilityName: 'Portland Open Microfactory',
      operatorDid: operator.did,
      appraisedValueCents: 878000, // $8,780.00
      issuerKeyPair: issuerKp,
    });

    expect(robotPassport.itemDid).toMatch(ITEM_DID_REGEX);
    expect(robotPassport.category).toBe('robotics_hardware');
    expect(robotPassport.attestationVc.payload.kind).toBe('APPRAISAL_ASSAY');
    expect(robotPassport.attestationVc.payload.appraisedValueCents).toBe(878000);
    expect(robotPassport.attestationVc.payload.assayMethod).toBe('WIKIHOUSE_XR_MICROFACTORY_QC');

    const robotVerify = await verifyItemBuildPassport(robotPassport, issuerKp.publicKeyPem);
    expect(robotVerify.valid).toBe(true);
    expect(robotVerify.disclosedFields).toEqual({
      serialNumber: 'RBT-05-261217',
      assetType: 'MODULAR_MICROFACTORY_ROBOT',
    });

    // WikiHouse passport uses 'collectible' + WIKIHOUSE_SKYLARK_STRUCTURE domain
    const housePassport = await mintItemBuildPassport({
      assetKind: 'WIKIHOUSE',
      serialNumber: 'WH-S-261217',
      designCode: 'WH-S',
      designId: 'WH_BUNGALOW_S',
      facilityName: 'Portland Open Microfactory',
      operatorDid: operator.did,
      appraisedValueCents: 2450000,
      issuerKeyPair: issuerKp,
    });

    expect(housePassport.itemDid).toMatch(ITEM_DID_REGEX);
    expect(housePassport.category).toBe('collectible');
    expect(housePassport.privateVaultAttributes.assetDomain).toBe('WIKIHOUSE_SKYLARK_STRUCTURE');
    const houseVerify = await verifyItemBuildPassport(housePassport, issuerKp.publicKeyPem);
    expect(houseVerify.valid).toBe(true);

    // Tampered disclosed serialNumber fails salted Merkle leaf check
    const tamperedDisclosure = {
      ...housePassport.selectiveDisclosure,
      disclosed: {
        ...housePassport.selectiveDisclosure.disclosed,
        serialNumber: {
          ...housePassport.selectiveDisclosure.disclosed.serialNumber,
          value: 'WH-S-FORGED',
        },
      },
    };
    const badProof = await verifySelectiveDisclosureProof(
      tamperedDisclosure,
      housePassport.commitmentRoot,
    );
    expect(badProof.valid).toBe(false);

    // Rejects non-positive appraisedValueCents
    await expect(
      mintItemBuildPassport({
        assetKind: 'ROBOT',
        serialNumber: 'RBT-01-ZERO',
        designCode: 'RBT-01',
        designId: 'RBT_OMNI_COBOT',
        facilityName: 'Test Shop',
        operatorDid: operator.did,
        appraisedValueCents: 0,
        issuerKeyPair: issuerKp,
      }),
    ).rejects.toThrow(/APPRAISAL_VALUE_REQUIRED/);
  });

  it('generates ISO/IEC 18004 compliant QR matrices (BCH(15,5) format strips, dark module, round-trip byte decode) & SVGs', () => {
    const decodeAndVerifyQr = (modules: Uint8Array, n: number) => {
      const version = (n - 17) / 4;
      expect(Number.isInteger(version)).toBe(true);

      // 1. Mandatory fixed dark module at (4 * version + 9, 8) = (n - 8, 8)
      expect(modules[(4 * version + 9) * n + 8]).toBe(1);

      // 2. Read BOTH format-info copies in MSB (bit 14) -> LSB (bit 0) order per ISO/IEC 18004 §7.9.1
      const topLeftCoords: Array<[number, number]> = [
        [8, 0],
        [8, 1],
        [8, 2],
        [8, 3],
        [8, 4],
        [8, 5],
        [8, 7],
        [8, 8],
        [7, 8],
        [5, 8],
        [4, 8],
        [3, 8],
        [2, 8],
        [1, 8],
        [0, 8],
      ];
      let fmtCopy1 = 0;
      for (const [r, c] of topLeftCoords) {
        fmtCopy1 = (fmtCopy1 << 1) | modules[r * n + c];
      }

      const copy2Coords: Array<[number, number]> = [];
      for (let i = 0; i < 7; i += 1) copy2Coords.push([n - 1 - i, 8]); // bits 14..8
      for (let i = 7; i < 15; i += 1) copy2Coords.push([8, n - 15 + i]); // bits 7..0
      let fmtCopy2 = 0;
      for (const [r, c] of copy2Coords) {
        fmtCopy2 = (fmtCopy2 << 1) | modules[r * n + c];
      }

      expect(fmtCopy1).toBe(fmtCopy2);

      // Unmask format word with 0x5412 and verify BCH(15,5) syndrome === 0 (mod 0x537)
      const unmaskedFmt = fmtCopy1 ^ 0x5412;
      let bchRem = unmaskedFmt;
      for (let bit = 14; bit >= 10; bit -= 1) {
        if ((bchRem >>> bit) & 1) bchRem ^= 0x537 << (bit - 10);
      }
      expect(bchRem).toBe(0);

      const ecLevel = (unmaskedFmt >>> 13) & 0b11;
      const maskId = (unmaskedFmt >>> 10) & 0b111;
      expect(ecLevel).toBe(0b00); // Level M

      // 3. For V >= 7, verify both 18-bit version-info blocks match BCH(18,6) & decode to `version`
      if (version >= 7) {
        let vTopRight = 0;
        let vBottomLeft = 0;
        for (let i = 17; i >= 0; i -= 1) {
          const a = Math.floor(i / 3);
          const b = n - 11 + (i % 3);
          vTopRight = (vTopRight << 1) | modules[a * n + b];
          vBottomLeft = (vBottomLeft << 1) | modules[b * n + a];
        }
        expect(vTopRight).toBe(vBottomLeft);
        expect(vTopRight >>> 12).toBe(version);
        let vRem = vTopRight;
        for (let bit = 17; bit >= 12; bit -= 1) {
          if ((vRem >>> bit) & 1) vRem ^= 0x1f25 << (bit - 12);
        }
        expect(vRem).toBe(0);
      }

      // 4. Mark function modules & extract unmasked codeword bitstream in ISO zig-zag order
      const isFunc = new Uint8Array(n * n);
      const markRect = (r0: number, c0: number, h: number, w: number) => {
        for (let dr = 0; dr < h; dr += 1) {
          for (let dc = 0; dc < w; dc += 1) {
            const r = r0 + dr;
            const c = c0 + dc;
            if (r >= 0 && r < n && c >= 0 && c < n) isFunc[r * n + c] = 1;
          }
        }
      };
      markRect(0, 0, 9, 9);
      markRect(0, n - 8, 9, 8);
      markRect(n - 8, 0, 8, 9);
      for (let i = 8; i < n - 8; i += 1) {
        isFunc[6 * n + i] = 1;
        isFunc[i * n + 6] = 1;
      }
      const alignByVer: Record<number, number[]> = {
        1: [],
        2: [6, 18],
        3: [6, 22],
        4: [6, 26],
        5: [6, 30],
        6: [6, 34],
        7: [6, 22, 38],
        8: [6, 24, 42],
        9: [6, 26, 46],
        10: [6, 28, 50],
        11: [6, 30, 54],
        12: [6, 32, 58],
        13: [6, 34, 62],
        14: [6, 26, 46, 66],
      };
      for (const rC of alignByVer[version] ?? []) {
        for (const cC of alignByVer[version] ?? []) {
          if (
            (rC <= 8 && cC <= 8) ||
            (rC <= 8 && cC >= n - 9) ||
            (rC >= n - 9 && cC <= 8)
          ) {
            continue;
          }
          markRect(rC - 2, cC - 2, 5, 5);
        }
      }
      if (version >= 7) {
        markRect(0, n - 11, 6, 3);
        markRect(n - 11, 0, 3, 6);
      }

      const maskFn = (m: number, r: number, c: number): boolean => {
        switch (m) {
          case 0:
            return (r + c) % 2 === 0;
          case 1:
            return r % 2 === 0;
          case 2:
            return c % 3 === 0;
          case 3:
            return (r + c) % 3 === 0;
          case 4:
            return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
          case 5:
            return ((r * c) % 2) + ((r * c) % 3) === 0;
          case 6:
            return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
          default:
            return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
        }
      };

      const rawBits: number[] = [];
      let upward = true;
      for (let right = n - 1; right >= 1; right -= 2) {
        if (right === 6) right = 5;
        for (let vert = 0; vert < n; vert += 1) {
          const r = upward ? n - 1 - vert : vert;
          for (let dx = 0; dx < 2; dx += 1) {
            const c = right - dx;
            if (isFunc[r * n + c] === 0) {
              const bit = modules[r * n + c] ^ (maskFn(maskId, r, c) ? 1 : 0);
              rawBits.push(bit);
            }
          }
        }
        upward = !upward;
      }

      const codewords: number[] = [];
      for (let i = 0; i + 8 <= rawBits.length; i += 8) {
        let byte = 0;
        for (let b = 0; b < 8; b += 1) byte = (byte << 1) | rawBits[i + b];
        codewords.push(byte);
      }

      // De-interleave Level M data blocks for tested versions
      const blockSpecsM: Record<number, { b1: number; d1: number; b2: number; d2: number }> = {
        1: { b1: 1, d1: 16, b2: 0, d2: 0 },
        9: { b1: 3, d1: 36, b2: 2, d2: 37 },
        10: { b1: 4, d1: 43, b2: 1, d2: 44 },
        11: { b1: 1, d1: 50, b2: 4, d2: 51 },
        12: { b1: 6, d1: 36, b2: 2, d2: 37 },
      };
      const bs = blockSpecsM[version];
      expect(bs).toBeDefined();

      const totalBlocks = bs.b1 + bs.b2;
      const blocks: number[][] = Array.from({ length: totalBlocks }, () => []);
      let cwIdx = 0;
      for (let col = 0; col < bs.d1; col += 1) {
        for (let b = 0; b < totalBlocks; b += 1) {
          blocks[b].push(codewords[cwIdx++]);
        }
      }
      for (let b = bs.b1; b < totalBlocks; b += 1) {
        blocks[b].push(codewords[cwIdx++]);
      }
      const dataBytes = blocks.flat();
      const dataBits: number[] = [];
      for (const byte of dataBytes) {
        for (let b = 7; b >= 0; b -= 1) dataBits.push((byte >>> b) & 1);
      }

      const readBits = (offset: number, len: number) => {
        let v = 0;
        for (let i = 0; i < len; i += 1) v = (v << 1) | dataBits[offset + i];
        return v;
      };
      expect(readBits(0, 4)).toBe(0b0100); // Byte mode
      const countBits = version >= 10 ? 16 : 8;
      const charCount = readBits(4, countBits);
      const out = new Uint8Array(charCount);
      for (let i = 0; i < charCount; i += 1) {
        out[i] = readBits(4 + countBits + i * 8, 8);
      }
      return new TextDecoder().decode(out);
    };

    // Version 1 short payload decode
    const shortText = 'did:gfp:v1';
    const v1Matrix = encodeQrMatrix(shortText);
    expect(v1Matrix.size).toBe(21);
    expect(decodeAndVerifyQr(v1Matrix.modules, v1Matrix.size)).toBe(shortText);

    // Multi-block ShopBadgeQrPayload (V9-V12) decode
    const payload = buildShopBadgeQrPayload({
      vcId: 'VC-GFP-20261217-abcd',
      did: 'did:gfp:research:0123456789abcdef0123456789abcdef',
      trackId: 'VR-CERT-MECH-06',
      microfactoryTrackId: 'VR-CERT-RBT-H2-10',
      stageA: 'PASSED',
      stageB: 'APPROVED',
      exp: '2027-12-17',
      sig: 'sampleEd25519SigPreview',
    });

    const matrix1 = encodeQrMatrix(payload);
    const matrix2 = encodeQrMatrix(payload);
    expect(matrix1.size).toBeGreaterThanOrEqual(45);
    expect(matrix1.modules).toEqual(matrix2.modules);
    expect(decodeAndVerifyQr(matrix1.modules, matrix1.size)).toBe(JSON.stringify(payload));

    const svg = renderQrCodeSvg(payload, { sizePx: 240 });
    expect(svg).toContain('<svg xmlns="http://www.w3.org/2000/svg"');
    expect(svg).toContain('width="240" height="240"');
    expect(svg).toContain('#020617');
    expect(svg).toContain('#f8fafc');
    expect(svg).toContain('<path d="M');
  });

  it('enforces HITL Labor Gate 200 ALLOWED and 403 BLOCKED across all security failure modes', async () => {
    const operator = await provisionVerifiedIdentity({
      displayName: 'Katherine Johnson',
      legalName: 'Katherine Coleman Johnson',
      dob: '1989-08-26',
      documentLast4: '1918',
      kycTier: 'tier2_plaid_idv',
    });
    const issuerKp = await generateEd25519KeyPairPem();
    const proctorKp = await generateEd25519KeyPairPem();
    const proctorDid = await deriveResearchDid(proctorKp.publicKeyPem);
    const track = getApplicationTrackById('TRACK_WIKIHOUSE_TIMBER_RAISING')!;
    const issuedAt = new Date('2026-12-17T10:00:00.000Z');

    const stageAVc = await issueStageAW3cCredential({
      session: operator,
      track,
      scorePct: 92,
      issuerKeyPair: issuerKp,
      now: issuedAt,
    });
    const stageB = await signStageBProctorCheckoff({
      stageAVc,
      proctorDid,
      proctorName: 'Shop Proctor',
      facilityId: 'FAC-01',
      proctorKeyPair: proctorKp,
      now: issuedAt,
    });

    // 1. Happy path -> 200 ALLOWED
    const ok = await evaluateHitlLaborEligibility({
      session: operator,
      stageAVc,
      issuerPublicKeyPem: issuerKp.publicKeyPem,
      stageBAttestation: stageB,
      track,
      hasStatutoryLicenseAttested: true,
      healthSanitationGateCleared: true,
      now: new Date('2027-02-01T00:00:00.000Z'),
    });
    expect(ok.allowed).toBe(true);
    expect(ok.statusCode).toBe(200);
    expect(ok.errorCode).toBeUndefined();

    // 2. Missing Stage A VC -> 403 TRAINING_VC_REQUIRED
    const noVc = await evaluateHitlLaborEligibility({
      session: operator,
      stageAVc: null,
      issuerPublicKeyPem: issuerKp.publicKeyPem,
      stageBAttestation: stageB,
      track,
      hasStatutoryLicenseAttested: true,
      healthSanitationGateCleared: true,
    });
    expect(noVc.allowed).toBe(false);
    expect(noVc.statusCode).toBe(403);
    expect(noVc.errorCode).toBe('TRAINING_VC_REQUIRED');

    // 3. Missing Stage B Proctor -> 403 STAGE_B_PROCTOR_REQUIRED
    const noStageB = await evaluateHitlLaborEligibility({
      session: operator,
      stageAVc,
      issuerPublicKeyPem: issuerKp.publicKeyPem,
      stageBAttestation: null,
      track,
      hasStatutoryLicenseAttested: true,
      healthSanitationGateCleared: true,
      now: issuedAt,
    });
    expect(noStageB.allowed).toBe(false);
    expect(noStageB.statusCode).toBe(403);
    expect(noStageB.errorCode).toBe('STAGE_B_PROCTOR_REQUIRED');

    // 4. Tier 0 KYC -> 403 KYC_TIER_REQUIRED
    const lowKyc = await evaluateHitlLaborEligibility({
      session: { ...operator, kycTier: 'tier0_social' },
      stageAVc,
      issuerPublicKeyPem: issuerKp.publicKeyPem,
      stageBAttestation: stageB,
      track,
      hasStatutoryLicenseAttested: true,
      healthSanitationGateCleared: true,
      now: issuedAt,
    });
    expect(lowKyc.allowed).toBe(false);
    expect(lowKyc.statusCode).toBe(403);
    expect(lowKyc.errorCode).toBe('KYC_TIER_REQUIRED');

    // 5. Missing statutory license -> 403 STATUTORY_LICENSE_REQUIRED
    const noStat = await evaluateHitlLaborEligibility({
      session: operator,
      stageAVc,
      issuerPublicKeyPem: issuerKp.publicKeyPem,
      stageBAttestation: stageB,
      track,
      hasStatutoryLicenseAttested: false,
      healthSanitationGateCleared: true,
      now: issuedAt,
    });
    expect(noStat.allowed).toBe(false);
    expect(noStat.statusCode).toBe(403);
    expect(noStat.errorCode).toBe('STATUTORY_LICENSE_REQUIRED');

    // 6. Expired VC (+366 days) -> 403 CREDENTIAL_EXPIRED
    const expired = await evaluateHitlLaborEligibility({
      session: operator,
      stageAVc,
      issuerPublicKeyPem: issuerKp.publicKeyPem,
      stageBAttestation: stageB,
      track,
      hasStatutoryLicenseAttested: true,
      healthSanitationGateCleared: true,
      now: new Date(issuedAt.getTime() + 366 * 86_400 * 1000),
    });
    expect(expired.allowed).toBe(false);
    expect(expired.statusCode).toBe(403);
    expect(expired.errorCode).toBe('CREDENTIAL_EXPIRED');

    // 7. Tampered VC signature -> 403 SIGNATURE_INVALID
    const badSigVc = {
      ...stageAVc,
      credentialSubject: { ...stageAVc.credentialSubject, vrScorePct: 100 },
    };
    const tampered = await evaluateHitlLaborEligibility({
      session: operator,
      stageAVc: badSigVc,
      issuerPublicKeyPem: issuerKp.publicKeyPem,
      stageBAttestation: stageB,
      track,
      hasStatutoryLicenseAttested: true,
      healthSanitationGateCleared: true,
      now: issuedAt,
    });
    expect(tampered.allowed).toBe(false);
    expect(tampered.statusCode).toBe(403);
    expect(tampered.errorCode).toBe('SIGNATURE_INVALID');
  });

  it('renders PRACTICE ONLY diagonal watermark when credentialTier !== PROCTORED_CERTIFIED while preserving SHA-256 verification', async () => {
    const scores = evaluateCertificationScore({
      ppeGlasses: true,
      ppeEarmuffs: true,
      ppeDustMask: true,
      ppeLooseGlovesTrap: false,
      spoilboardVerified: true,
      vacuumSafe: true,
      installedBit: 'BIT_12_5MM_COMPRESSION',
      colletTorqued: true,
      machineHomed: true,
      xyzZeroed: true,
      eStopTested: true,
      layersAuditedCount: 7,
      camDefectsFixedCount: 4,
      cutCompleted: true,
      vacuumFaultHandledSafely: true,
      chatterFaultHandledSafely: true,
      caliperQaSubmittedCorrectly: true,
      examModeCompleted: true,
      auditLog: [],
    });

    const practiceCert = await issueVerifiableCertificate({
      operatorName: 'Practice Operator',
      organization: 'Test Microfactory',
      communityId: 'meadowbrook-courtyard',
      communityName: 'Meadowbrook Courtyard',
      activeSheetCode: 'SH-001',
      scores,
      auditLog: [],
      credentialTier: 'PRACTICE_ONLY',
    });

    expect(practiceCert.certificateSvg).toContain('PRACTICE ONLY — NOT CERTIFIED');
    const proofCheck = await verifyCertificateProof(practiceCert.verificationJson);
    expect(proofCheck.valid).toBe(true);

    const proctoredCert = await issueVerifiableCertificate({
      operatorName: 'Certified Operator',
      organization: 'Test Microfactory',
      communityId: 'meadowbrook-courtyard',
      communityName: 'Meadowbrook Courtyard',
      activeSheetCode: 'SH-001',
      scores,
      auditLog: [],
      credentialTier: 'PROCTORED_CERTIFIED',
    });

    expect(proctoredCert.certificateSvg).toContain('CERTIFIED CNC MICROFACTORY OPERATOR');
    expect(proctoredCert.certificateSvg).not.toContain('PRACTICE ONLY — NOT CERTIFIED');
  });
});
