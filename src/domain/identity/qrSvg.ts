/**
 * Pure TypeScript ISO/IEC 18004 QR Code (Byte Mode, Error Correction Level M, Versions 1..20)
 * and Shop Badge SVG Renderer with zero external or network dependencies.
 */

export interface ShopBadgeQrPayload {
  v: 1;
  vcId: string;
  did: string;
  trackId: string;
  microfactoryTrackId: string;
  stageA: 'PASSED' | 'PENDING';
  stageB: 'APPROVED' | 'PENDING';
  exp: string;
  sig: string;
}

export function buildShopBadgeQrPayload(input: {
  vcId: string;
  did: string;
  trackId: string;
  microfactoryTrackId: string;
  stageA: 'PASSED' | 'PENDING';
  stageB: 'APPROVED' | 'PENDING';
  exp: string;
  sig: string;
}): ShopBadgeQrPayload {
  return {
    v: 1,
    vcId: input.vcId,
    did: input.did,
    trackId: input.trackId,
    microfactoryTrackId: input.microfactoryTrackId,
    stageA: input.stageA,
    stageB: input.stageB,
    exp: input.exp,
    sig: input.sig,
  };
}

// ── GF(256) Arithmetic (x^8 + x^4 + x^3 + x^2 + 1 = 0x11D) ───────────────────────

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);

(() => {
  let x = 1;
  for (let i = 0; i < 255; i += 1) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i += 1) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
})();

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(degree: number): Uint8Array {
  let poly = new Uint8Array([1]);
  for (let i = 0; i < degree; i += 1) {
    const factor = new Uint8Array([1, GF_EXP[i]]);
    const next = new Uint8Array(poly.length + 1);
    for (let j = 0; j < poly.length; j += 1) {
      next[j] ^= gfMul(poly[j], factor[0]);
      next[j + 1] ^= gfMul(poly[j], factor[1]);
    }
    poly = next;
  }
  return poly;
}

function rsComputeEc(data: Uint8Array, ecLen: number): Uint8Array {
  const gen = rsGeneratorPoly(ecLen);
  const msg = new Uint8Array(data.length + ecLen);
  msg.set(data, 0);
  for (let i = 0; i < data.length; i += 1) {
    const coef = msg[i];
    if (coef !== 0) {
      for (let j = 0; j < gen.length; j += 1) {
        msg[i + j] ^= gfMul(gen[j], coef);
      }
    }
  }
  return msg.slice(data.length);
}

// ── Version Tables (Level M, Versions 1..20) ─────────────────────────────────────

interface QrVersionSpec {
  version: number;
  size: number;
  ecPerBlock: number;
  b1Count: number;
  b1Data: number;
  b2Count: number;
  b2Data: number;
  align: readonly number[];
}

const QR_M_SPECS: readonly QrVersionSpec[] = [
  { version: 1, size: 21, ecPerBlock: 10, b1Count: 1, b1Data: 16, b2Count: 0, b2Data: 0, align: [] },
  { version: 2, size: 25, ecPerBlock: 16, b1Count: 1, b1Data: 28, b2Count: 0, b2Data: 0, align: [6, 18] },
  { version: 3, size: 29, ecPerBlock: 26, b1Count: 1, b1Data: 44, b2Count: 0, b2Data: 0, align: [6, 22] },
  { version: 4, size: 33, ecPerBlock: 18, b1Count: 2, b1Data: 32, b2Count: 0, b2Data: 0, align: [6, 26] },
  { version: 5, size: 37, ecPerBlock: 24, b1Count: 2, b1Data: 43, b2Count: 0, b2Data: 0, align: [6, 30] },
  { version: 6, size: 41, ecPerBlock: 16, b1Count: 4, b1Data: 27, b2Count: 0, b2Data: 0, align: [6, 34] },
  { version: 7, size: 45, ecPerBlock: 18, b1Count: 4, b1Data: 31, b2Count: 0, b2Data: 0, align: [6, 22, 38] },
  { version: 8, size: 49, ecPerBlock: 22, b1Count: 2, b1Data: 38, b2Count: 2, b2Data: 39, align: [6, 24, 42] },
  { version: 9, size: 53, ecPerBlock: 22, b1Count: 3, b1Data: 36, b2Count: 2, b2Data: 37, align: [6, 26, 46] },
  { version: 10, size: 57, ecPerBlock: 26, b1Count: 4, b1Data: 43, b2Count: 1, b2Data: 44, align: [6, 28, 50] },
  { version: 11, size: 61, ecPerBlock: 30, b1Count: 1, b1Data: 50, b2Count: 4, b2Data: 51, align: [6, 30, 54] },
  { version: 12, size: 65, ecPerBlock: 22, b1Count: 6, b1Data: 36, b2Count: 2, b2Data: 37, align: [6, 32, 58] },
  { version: 13, size: 69, ecPerBlock: 22, b1Count: 8, b1Data: 37, b2Count: 1, b2Data: 38, align: [6, 34, 62] },
  { version: 14, size: 73, ecPerBlock: 24, b1Count: 4, b1Data: 40, b2Count: 5, b2Data: 41, align: [6, 26, 46, 66] },
  { version: 15, size: 77, ecPerBlock: 24, b1Count: 5, b1Data: 41, b2Count: 5, b2Data: 42, align: [6, 26, 48, 70] },
  { version: 16, size: 81, ecPerBlock: 28, b1Count: 7, b1Data: 45, b2Count: 3, b2Data: 46, align: [6, 26, 50, 74] },
  { version: 17, size: 85, ecPerBlock: 28, b1Count: 10, b1Data: 46, b2Count: 1, b2Data: 47, align: [6, 30, 54, 78] },
  { version: 18, size: 89, ecPerBlock: 26, b1Count: 9, b1Data: 43, b2Count: 4, b2Data: 44, align: [6, 30, 56, 82] },
  { version: 19, size: 93, ecPerBlock: 26, b1Count: 3, b1Data: 44, b2Count: 11, b2Data: 45, align: [6, 30, 58, 86] },
  { version: 20, size: 97, ecPerBlock: 26, b1Count: 3, b1Data: 41, b2Count: 13, b2Data: 42, align: [6, 34, 62, 90] },
];

function selectVersionForBytes(byteLen: number): QrVersionSpec {
  for (const spec of QR_M_SPECS) {
    const totalDataCodewords = spec.b1Count * spec.b1Data + spec.b2Count * spec.b2Data;
    const countBits = spec.version >= 10 ? 16 : 8;
    const headerBits = 4 + countBits;
    const capBytes = Math.floor((totalDataCodewords * 8 - headerBits) / 8);
    if (byteLen <= capBytes) return spec;
  }
  throw new RangeError(`QR payload too large (${byteLen} bytes > Version 20 Level M capacity).`);
}

function encodeDataCodewords(bytes: Uint8Array, spec: QrVersionSpec): Uint8Array {
  const totalDataCodewords = spec.b1Count * spec.b1Data + spec.b2Count * spec.b2Data;
  const totalBits = totalDataCodewords * 8;
  const bits: number[] = [];
  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i -= 1) {
      bits.push((val >>> i) & 1);
    }
  };

  // Mode: Byte (0100)
  pushBits(0b0100, 4);
  // Character count
  pushBits(bytes.length, spec.version >= 10 ? 16 : 8);
  for (let i = 0; i < bytes.length; i += 1) {
    pushBits(bytes[i], 8);
  }
  // Terminator (up to 4 zero bits)
  const termLen = Math.min(4, totalBits - bits.length);
  for (let i = 0; i < termLen; i += 1) bits.push(0);
  // Pad to byte boundary
  while (bits.length % 8 !== 0) bits.push(0);

  const codewords = new Uint8Array(totalDataCodewords);
  for (let i = 0; i < bits.length / 8; i += 1) {
    let b = 0;
    for (let bit = 0; bit < 8; bit += 1) {
      b = (b << 1) | bits[i * 8 + bit];
    }
    codewords[i] = b;
  }

  let idx = bits.length / 8;
  let padToggle = 0;
  while (idx < totalDataCodewords) {
    codewords[idx] = padToggle === 0 ? 0xec : 0x11;
    padToggle ^= 1;
    idx += 1;
  }
  return codewords;
}

function interleaveBlocks(data: Uint8Array, spec: QrVersionSpec): number[] {
  const dataBlocks: Uint8Array[] = [];
  const ecBlocks: Uint8Array[] = [];
  let offset = 0;

  for (let i = 0; i < spec.b1Count; i += 1) {
    const block = data.slice(offset, offset + spec.b1Data);
    dataBlocks.push(block);
    ecBlocks.push(rsComputeEc(block, spec.ecPerBlock));
    offset += spec.b1Data;
  }
  for (let i = 0; i < spec.b2Count; i += 1) {
    const block = data.slice(offset, offset + spec.b2Data);
    dataBlocks.push(block);
    ecBlocks.push(rsComputeEc(block, spec.ecPerBlock));
    offset += spec.b2Data;
  }

  const outBytes: number[] = [];
  const maxDataLen = Math.max(spec.b1Data, spec.b2Data);
  for (let col = 0; col < maxDataLen; col += 1) {
    for (const block of dataBlocks) {
      if (col < block.length) outBytes.push(block[col]);
    }
  }
  for (let col = 0; col < spec.ecPerBlock; col += 1) {
    for (const block of ecBlocks) {
      outBytes.push(block[col]);
    }
  }

  const outBits: number[] = [];
  for (const byte of outBytes) {
    for (let bit = 7; bit >= 0; bit -= 1) {
      outBits.push((byte >>> bit) & 1);
    }
  }
  return outBits;
}

function formatInfoBits(maskId: number): number {
  // Error correction level M = 0b00
  const data = (0b00 << 3) | (maskId & 0b111);
  let rem = data << 10;
  for (let i = 14; i >= 10; i -= 1) {
    if ((rem >>> i) & 1) rem ^= 0x537 << (i - 10);
  }
  return ((data << 10) | rem) ^ 0x5412;
}

function versionInfoBits(version: number): number {
  let rem = version << 12;
  for (let i = 17; i >= 12; i -= 1) {
    if ((rem >>> i) & 1) rem ^= 0x1f25 << (i - 12);
  }
  return (version << 12) | rem;
}

function buildMatrix(text: string): { size: number; modules: Uint8Array } {
  const bytes = new TextEncoder().encode(text);
  const spec = selectVersionForBytes(bytes.length);
  const dataCw = encodeDataCodewords(bytes, spec);
  const bitStream = interleaveBlocks(dataCw, spec);
  const n = spec.size;

  const isFunc = new Uint8Array(n * n);
  const base = new Uint8Array(n * n);

  const setFunc = (r: number, c: number, dark: boolean) => {
    if (r < 0 || r >= n || c < 0 || c >= n) return;
    isFunc[r * n + c] = 1;
    base[r * n + c] = dark ? 1 : 0;
  };

  const drawFinder = (r0: number, c0: number) => {
    for (let dr = -1; dr <= 7; dr += 1) {
      for (let dc = -1; dc <= 7; dc += 1) {
        const r = r0 + dr;
        const c = c0 + dc;
        if (r < 0 || r >= n || c < 0 || c >= n) continue;
        const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        const onBorder = dr === 0 || dr === 6 || dc === 0 || dc === 6;
        const inInner = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
        setFunc(r, c, inOuter && (onBorder || inInner));
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(0, n - 7);
  drawFinder(n - 7, 0);

  // Timing patterns
  for (let i = 8; i < n - 8; i += 1) {
    setFunc(6, i, i % 2 === 0);
    setFunc(i, 6, i % 2 === 0);
  }

  // Alignment patterns
  for (const rCenter of spec.align) {
    for (const cCenter of spec.align) {
      // Skip corners overlapping finders
      if (
        (rCenter <= 8 && cCenter <= 8) ||
        (rCenter <= 8 && cCenter >= n - 9) ||
        (rCenter >= n - 9 && cCenter <= 8)
      ) {
        continue;
      }
      for (let dr = -2; dr <= 2; dr += 1) {
        for (let dc = -2; dc <= 2; dc += 1) {
          const dark =
            Math.abs(dr) === 2 || Math.abs(dc) === 2 || (dr === 0 && dc === 0);
          setFunc(rCenter + dr, cCenter + dc, dark);
        }
      }
    }
  }

  // Reserve format info strips + dark module
  for (let i = 0; i <= 8; i += 1) {
    if (i !== 6) {
      setFunc(8, i, false);
      setFunc(i, 8, false);
    }
  }
  for (let i = 0; i < 8; i += 1) {
    setFunc(8, n - 1 - i, false);
  }
  for (let i = 0; i < 7; i += 1) {
    setFunc(n - 1 - i, 8, false);
  }
  setFunc(4 * spec.version + 9, 8, true);

  // Version info (V >= 7)
  if (spec.version >= 7) {
    const vBits = versionInfoBits(spec.version);
    for (let i = 0; i < 18; i += 1) {
      const bit = Boolean((vBits >>> i) & 1);
      const a = Math.floor(i / 3);
      const b = n - 11 + (i % 3);
      setFunc(a, b, bit);
      setFunc(b, a, bit);
    }
  }

  // Place data bits in zig-zag columns
  let bitIdx = 0;
  let upward = true;
  for (let right = n - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < n; vert += 1) {
      const r = upward ? n - 1 - vert : vert;
      for (let dx = 0; dx < 2; dx += 1) {
        const c = right - dx;
        if (isFunc[r * n + c] === 0) {
          const bit = bitIdx < bitStream.length ? bitStream[bitIdx] : 0;
          base[r * n + c] = bit;
          bitIdx += 1;
        }
      }
    }
    upward = !upward;
  }

  // Evaluate all 8 masks & pick lowest penalty
  let bestMask = 0;
  let bestPenalty = Number.POSITIVE_INFINITY;
  let bestModules = base;

  for (let mask = 0; mask < 8; mask += 1) {
    const cand = new Uint8Array(base);
    for (let r = 0; r < n; r += 1) {
      for (let c = 0; c < n; c += 1) {
        if (isFunc[r * n + c] === 0 && maskBit(mask, r, c)) {
          cand[r * n + c] ^= 1;
        }
      }
    }
    applyFormatInfo(cand, n, mask);
    const penalty = evaluatePenalty(cand, n);
    if (penalty < bestPenalty) {
      bestPenalty = penalty;
      bestMask = mask;
      bestModules = cand;
    }
  }
  void bestMask;

  return { size: n, modules: bestModules };
}

function maskBit(mask: number, r: number, c: number): boolean {
  switch (mask) {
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
    case 7:
      return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
    default:
      return false;
  }
}

function applyFormatInfo(m: Uint8Array, n: number, mask: number): void {
  const fmt = formatInfoBits(mask);
  // ISO/IEC 18004 §7.9.1: MSB (bit 14) -> LSB (bit 0)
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
  for (let i = 0; i < 15; i += 1) {
    const bit = (fmt >>> (14 - i)) & 1;
    const [r, c] = topLeftCoords[i];
    m[r * n + c] = bit;
    if (i < 7) {
      // Bottom-left column 8: (n-1, 8) gets bit 14 .. (n-7, 8) gets bit 8; (n-8, 8) is always-dark module
      m[(n - 1 - i) * n + 8] = bit;
    } else {
      // Top-right row 8: (8, n-8) gets bit 7 .. (8, n-1) gets bit 0
      m[8 * n + (n - 15 + i)] = bit;
    }
  }
}

function evaluatePenalty(m: Uint8Array, n: number): number {
  let penalty = 0;

  // Rule 1: 5+ same-color modules in a row/col
  for (let r = 0; r < n; r += 1) {
    let runColor = m[r * n];
    let runLen = 1;
    for (let c = 1; c < n; c += 1) {
      const val = m[r * n + c];
      if (val === runColor) {
        runLen += 1;
        if (runLen === 5) penalty += 3;
        else if (runLen > 5) penalty += 1;
      } else {
        runColor = val;
        runLen = 1;
      }
    }
  }
  for (let c = 0; c < n; c += 1) {
    let runColor = m[c];
    let runLen = 1;
    for (let r = 1; r < n; r += 1) {
      const val = m[r * n + c];
      if (val === runColor) {
        runLen += 1;
        if (runLen === 5) penalty += 3;
        else if (runLen > 5) penalty += 1;
      } else {
        runColor = val;
        runLen = 1;
      }
    }
  }

  // Rule 2: 2x2 blocks
  for (let r = 0; r < n - 1; r += 1) {
    for (let c = 0; c < n - 1; c += 1) {
      const v = m[r * n + c];
      if (
        v === m[r * n + c + 1] &&
        v === m[(r + 1) * n + c] &&
        v === m[(r + 1) * n + c + 1]
      ) {
        penalty += 3;
      }
    }
  }

  // Rule 3: 1011101 with 4 light modules on either side
  const checkPattern = (get: (i: number) => number, len: number) => {
    for (let i = 0; i <= len - 11; i += 1) {
      const p1 =
        get(i) === 1 &&
        get(i + 1) === 0 &&
        get(i + 2) === 1 &&
        get(i + 3) === 1 &&
        get(i + 4) === 1 &&
        get(i + 5) === 0 &&
        get(i + 6) === 1 &&
        get(i + 7) === 0 &&
        get(i + 8) === 0 &&
        get(i + 9) === 0 &&
        get(i + 10) === 0;
      const p2 =
        get(i) === 0 &&
        get(i + 1) === 0 &&
        get(i + 2) === 0 &&
        get(i + 3) === 0 &&
        get(i + 4) === 1 &&
        get(i + 5) === 0 &&
        get(i + 6) === 1 &&
        get(i + 7) === 1 &&
        get(i + 8) === 1 &&
        get(i + 9) === 0 &&
        get(i + 10) === 1;
      if (p1 || p2) penalty += 40;
    }
  };
  for (let r = 0; r < n; r += 1) checkPattern((c) => m[r * n + c], n);
  for (let c = 0; c < n; c += 1) checkPattern((r) => m[r * n + c], n);

  // Rule 4: dark module balance vs 50%
  let darkCount = 0;
  for (let i = 0; i < n * n; i += 1) darkCount += m[i];
  const pct = (darkCount * 100) / (n * n);
  const k = Math.floor(Math.abs(pct - 50) / 5);
  penalty += k * 10;

  return penalty;
}

export interface QrMatrixResult {
  size: number;
  modules: Uint8Array;
}

export function encodeQrMatrix(payload: string | ShopBadgeQrPayload): QrMatrixResult {
  const text = typeof payload === 'string' ? payload : JSON.stringify(payload);
  return buildMatrix(text);
}

/**
 * Generates a high-contrast, offline-scannable QR Code SVG string (`#020617` modules on `#f8fafc`)
 * encoding either a raw string or a `ShopBadgeQrPayload`.
 */
export function renderQrCodeSvg(
  payload: string | ShopBadgeQrPayload,
  options: { quietZoneModules?: number; sizePx?: number; darkColor?: string; lightColor?: string } = {},
): string {
  const { size, modules } = encodeQrMatrix(payload);
  const quiet = options.quietZoneModules ?? 4;
  const totalUnits = size + quiet * 2;
  const sizePx = options.sizePx ?? 220;
  const dark = options.darkColor ?? '#020617';
  const light = options.lightColor ?? '#f8fafc';

  const parts: string[] = [];
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      if (modules[r * size + c] === 1) {
        parts.push(`M${c + quiet},${r + quiet}h1v1h-1z`);
      }
    }
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalUnits} ${totalUnits}" width="${sizePx}" height="${sizePx}" shape-rendering="crispEdges" role="img" aria-label="QR Verification Badge">
  <rect width="${totalUnits}" height="${totalUnits}" fill="${light}"/>
  <path d="${parts.join('')}" fill="${dark}"/>
</svg>`;
}
