/* =========================================================
   Pure JS QR Code Generator (Byte Mode, ECC-L, Version 1-4)
   Zero dependencies — produces crisp, scannable inline SVG.
   ========================================================= */
(function (global) {
  "use strict";

  // Version capacities in bytes for ECC Level L (Byte mode)
  // Version 1 (21x21): 17 bytes (19 total data codewords)
  // Version 2 (25x25): 32 bytes (34 total data codewords)
  // Version 3 (29x29): 53 bytes (55 total data codewords)
  // Version 4 (33x33): 78 bytes (80 total data codewords)
  const VERSIONS = [
    null,
    { size: 21, dataCodewords: 19, ecCodewords: 7, maxBytes: 17, align: [] },
    { size: 25, dataCodewords: 34, ecCodewords: 10, maxBytes: 32, align: [6, 18] },
    { size: 29, dataCodewords: 55, ecCodewords: 15, maxBytes: 53, align: [6, 22] },
    { size: 33, dataCodewords: 80, ecCodewords: 20, maxBytes: 78, align: [6, 26] },
  ];

  // GF(256) log/exp tables with primitive polynomial 0x11D
  const EXP = new Uint8Array(512);
  const LOG = new Uint8Array(256);
  (function initGF() {
    let x = 1;
    for (let i = 0; i < 255; i++) {
      EXP[i] = x;
      LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (let i = 255; i < 512; i++) {
      EXP[i] = EXP[i - 255];
    }
  })();

  function gfMul(a, b) {
    if (a === 0 || b === 0) return 0;
    return EXP[LOG[a] + LOG[b]];
  }

  function rsGeneratorPoly(degree) {
    let poly = [1];
    for (let i = 0; i < degree; i++) {
      const next = new Array(poly.length + 1).fill(0);
      const root = EXP[i];
      for (let j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], root);
      }
      poly = next;
    }
    return poly;
  }

  function rsRemainder(data, ecCount) {
    const gen = rsGeneratorPoly(ecCount);
    const res = new Uint8Array(data.length + ecCount);
    res.set(data);
    for (let i = 0; i < data.length; i++) {
      const factor = res[i];
      if (factor !== 0) {
        for (let j = 0; j < gen.length; j++) {
          res[i + j] ^= gfMul(gen[j], factor);
        }
      }
    }
    return res.slice(data.length);
  }

  function encodeData(text) {
    const bytes = new TextEncoder().encode(text);
    let version = 1;
    while (version <= 4 && bytes.length > VERSIONS[version].maxBytes) {
      version++;
    }
    if (version > 4) {
      throw new Error("QR payload too long (max 78 bytes)");
    }

    const spec = VERSIONS[version];
    const bits = [];
    const pushBits = (val, len) => {
      for (let i = len - 1; i >= 0; i--) {
        bits.push((val >>> i) & 1);
      }
    };

    // Mode: Byte (0100) + length (8 bits for v1-9)
    pushBits(0b0100, 4);
    pushBits(bytes.length, 8);
    for (const b of bytes) pushBits(b, 8);

    // Terminator (up to 4 zero bits)
    const maxBits = spec.dataCodewords * 8;
    const termLen = Math.min(4, maxBits - bits.length);
    pushBits(0, termLen);

    // Pad to byte boundary
    while (bits.length % 8 !== 0) bits.push(0);

    // Convert bits to bytes
    const codewords = [];
    for (let i = 0; i < bits.length; i += 8) {
      let byte = 0;
      for (let j = 0; j < 8; j++) byte = (byte << 1) | bits[i + j];
      codewords.push(byte);
    }

    // Pad bytes 0xEC, 0x11
    const padBytes = [0xec, 0x11];
    let padIdx = 0;
    while (codewords.length < spec.dataCodewords) {
      codewords.push(padBytes[padIdx % 2]);
      padIdx++;
    }

    const ec = rsRemainder(Uint8Array.from(codewords), spec.ecCodewords);
    const allCodewords = [...codewords, ...ec];
    return { version, spec, allCodewords };
  }

  function buildMatrix(version, spec, allCodewords) {
    const size = spec.size;
    // -1 = empty, 0 = white, 1 = black
    const grid = Array.from({ length: size }, () => new Int8Array(size).fill(-1));
    const reserved = Array.from({ length: size }, () => new Uint8Array(size));

    function setFunc(r, c, val) {
      if (r >= 0 && r < size && c >= 0 && c < size) {
        grid[r][c] = val ? 1 : 0;
        reserved[r][c] = 1;
      }
    }

    function drawFinder(top, left) {
      for (let dr = -1; dr <= 7; dr++) {
        for (let dc = -1; dc <= 7; dc++) {
          const r = top + dr;
          const c = left + dc;
          if (r < 0 || r >= size || c < 0 || c >= size) continue;
          const isSep = dr === -1 || dr === 7 || dc === -1 || dc === 7;
          const isOuter = dr === 0 || dr === 6 || dc === 0 || dc === 6;
          const isInner = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
          setFunc(r, c, !isSep && (isOuter || isInner));
        }
      }
    }

    drawFinder(0, 0);
    drawFinder(0, size - 7);
    drawFinder(size - 7, 0);

    // Alignment pattern (version 2..4 have 1 center at [max, max])
    if (spec.align.length === 2) {
      const center = spec.align[1];
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const on = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
          setFunc(center + dr, center + dc, on);
        }
      }
    }

    // Timing patterns
    for (let i = 8; i < size - 8; i++) {
      const bit = i % 2 === 0;
      if (!reserved[6][i]) setFunc(6, i, bit);
      if (!reserved[i][6]) setFunc(i, 6, bit);
    }

    // Dark module
    setFunc(size - 8, 8, true);

    // Reserve format info strips
    for (let i = 0; i < 9; i++) {
      if (i !== 6) {
        reserved[8][i] = 1;
        reserved[i][8] = 1;
      }
    }
    for (let i = 0; i < 8; i++) {
      reserved[8][size - 1 - i] = 1;
      reserved[size - 1 - i][8] = 1;
    }

    // Place data bits in zig-zag columns
    const bitStream = [];
    for (const cw of allCodewords) {
      for (let b = 7; b >= 0; b--) bitStream.push((cw >>> b) & 1);
    }

    let bitIdx = 0;
    let upward = true;
    for (let col = size - 1; col >= 1; col -= 2) {
      if (col === 6) col--; // Skip vertical timing column
      for (let i = 0; i < size; i++) {
        const row = upward ? size - 1 - i : i;
        for (let dx = 0; dx < 2; dx++) {
          const c = col - dx;
          if (!reserved[row][c]) {
            const bit = bitIdx < bitStream.length ? bitStream[bitIdx++] : 0;
            grid[row][c] = bit;
          }
        }
      }
      upward = !upward;
    }

    // Apply Mask 0: (r + c) % 2 === 0 (clean & simple; format ECC L + mask 0 = 0b111011111000100)
    // Wait: let's evaluate masks 0..7 and pick lowest penalty for optimal scannability
    const masks = [
      (r, c) => (r + c) % 2 === 0,
      (r) => r % 2 === 0,
      (_, c) => c % 3 === 0,
      (r, c) => (r + c) % 3 === 0,
      (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
      (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
      (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
      (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0,
    ];

    // Precomputed 15-bit format strings for ECC Level L (01) and Mask 0..7, XORed with 0x5412
    const FORMAT_L = [
      0x77c4, 0x72f3, 0x7daa, 0x789d, 0x662f, 0x6318, 0x6c41, 0x6976,
    ];

    function applyFormat(mat, maskIdx) {
      const fmt = FORMAT_L[maskIdx];
      for (let i = 0; i <= 5; i++) mat[8][i] = (fmt >>> (14 - i)) & 1;
      mat[8][7] = (fmt >>> 8) & 1;
      mat[8][8] = (fmt >>> 7) & 1;
      mat[7][8] = (fmt >>> 6) & 1;
      for (let i = 0; i < 6; i++) mat[5 - i][8] = (fmt >>> (5 - i)) & 1;

      for (let i = 0; i < 7; i++) mat[size - 1 - i][8] = (fmt >>> (14 - i)) & 1;
      for (let i = 0; i < 8; i++) mat[8][size - 8 + i] = (fmt >>> (7 - i)) & 1;
    }

    function penalty(mat) {
      let score = 0;
      for (let r = 0; r < size; r++) {
        let run = 1;
        for (let c = 1; c < size; c++) {
          if (mat[r][c] === mat[r][c - 1]) run++;
          else {
            if (run >= 5) score += 3 + (run - 5);
            run = 1;
          }
        }
        if (run >= 5) score += 3 + (run - 5);
      }
      for (let c = 0; c < size; c++) {
        let run = 1;
        for (let r = 1; r < size; r++) {
          if (mat[r][c] === mat[r - 1][c]) run++;
          else {
            if (run >= 5) score += 3 + (run - 5);
            run = 1;
          }
        }
        if (run >= 5) score += 3 + (run - 5);
      }
      return score;
    }

    let bestMatrix = null;
    let bestScore = Infinity;

    for (let m = 0; m < 8; m++) {
      const cand = grid.map((row) => Int8Array.from(row));
      const fn = masks[m];
      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
          if (!reserved[r][c] && fn(r, c)) {
            cand[r][c] ^= 1;
          }
        }
      }
      applyFormat(cand, m);
      const s = penalty(cand);
      if (s < bestScore) {
        bestScore = s;
        bestMatrix = cand;
      }
    }

    return bestMatrix;
  }

  function renderQRCodeSVG(text, pixelSize = 180) {
    const { version, spec, allCodewords } = encodeData(text);
    const matrix = buildMatrix(version, spec, allCodewords);
    const quiet = 2;
    const total = spec.size + quiet * 2;

    let rects = "";
    for (let r = 0; r < spec.size; r++) {
      for (let c = 0; c < spec.size; c++) {
        if (matrix[r][c] === 1) {
          rects += `<rect x="${c + quiet}" y="${r + quiet}" width="1" height="1"/>`;
        }
      }
    }

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" width="${pixelSize}" height="${pixelSize}" role="img" aria-label="QR Code for ${text.replace(/"/g, "")}">
      <rect width="${total}" height="${total}" fill="#ffffff"/>
      <g fill="#111827">${rects}</g>
    </svg>`;
  }

  global.CampusQR = { renderQRCodeSVG };
})(window);
