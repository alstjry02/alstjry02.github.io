/*!
 * qrcode.js — 의존성 없는 순수 자바스크립트 QR 코드 생성기
 * 바이트 모드, 버전 1~40, 오류정정 L/M/Q/H 지원.
 * QR.generate(text, level) -> { size, modules }  (modules[y][x] === true 이면 검은 칸)
 */
(function (root) {
  'use strict';

  var ECC_CW_PER_BLOCK = {
    L: [-1,7,10,15,20,26,18,20,24,30,18,20,24,26,30,22,24,28,30,28,28,28,28,30,30,26,28,30,30,30,30,30,30,30,30,30,30,30,30,30,30],
    M: [-1,10,16,26,18,24,16,18,22,22,26,30,22,22,24,24,28,28,26,26,26,26,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28],
    Q: [-1,13,22,18,26,18,24,18,22,20,24,28,26,24,20,30,24,28,28,26,30,28,30,30,30,30,28,30,30,30,30,30,30,30,30,30,30,30,30,30,30],
    H: [-1,17,28,22,16,22,28,26,26,24,28,24,28,22,24,24,30,28,28,26,28,30,24,30,30,30,30,30,30,30,30,30,30,30,30,30,30,30,30,30,30]
  };

  var NUM_BLOCKS = {
    L: [-1,1,1,1,1,1,2,2,2,2,4,4,4,4,4,6,6,6,6,7,8,8,9,9,10,12,12,12,13,14,15,16,17,18,19,19,20,21,22,24,25],
    M: [-1,1,1,1,2,2,4,4,4,5,5,5,8,9,9,10,10,11,13,14,16,17,17,18,20,21,23,25,26,28,29,31,33,35,37,38,40,43,45,47,49],
    Q: [-1,1,1,2,2,4,4,6,6,8,8,8,10,12,16,12,17,16,18,21,20,23,23,25,27,29,34,34,35,38,40,43,45,48,51,53,56,59,62,65,68],
    H: [-1,1,1,2,4,4,4,5,6,8,8,11,11,16,16,18,16,19,21,25,25,25,34,30,32,35,37,40,42,45,48,51,54,57,60,63,66,70,74,77,81]
  };

  var ECC_FORMAT_BITS = { L: 1, M: 0, Q: 3, H: 2 };

  function rawDataModules(ver) {
    var result = (16 * ver + 128) * ver + 64;
    if (ver >= 2) {
      var numAlign = Math.floor(ver / 7) + 2;
      result -= (25 * numAlign - 10) * numAlign - 55;
      if (ver >= 7) result -= 36;
    }
    return result;
  }

  function numDataCodewords(ver, ecl) {
    return Math.floor(rawDataModules(ver) / 8) -
      ECC_CW_PER_BLOCK[ecl][ver] * NUM_BLOCKS[ecl][ver];
  }

  function utf8Bytes(str) {
    if (root.TextEncoder) return Array.prototype.slice.call(new root.TextEncoder().encode(str));
    var out = [];
    for (var i = 0; i < str.length; i++) {
      var c = str.charCodeAt(i);
      if (c < 0x80) out.push(c);
      else if (c < 0x800) out.push(0xC0 | (c >> 6), 0x80 | (c & 0x3F));
      else if (c >= 0xD800 && c <= 0xDBFF && i + 1 < str.length) {
        var d = str.charCodeAt(++i);
        var cp = 0x10000 + ((c - 0xD800) << 10) + (d - 0xDC00);
        out.push(0xF0 | (cp >> 18), 0x80 | ((cp >> 12) & 0x3F), 0x80 | ((cp >> 6) & 0x3F), 0x80 | (cp & 0x3F));
      } else out.push(0xE0 | (c >> 12), 0x80 | ((c >> 6) & 0x3F), 0x80 | (c & 0x3F));
    }
    return out;
  }

  function appendBits(val, len, arr) {
    for (var i = len - 1; i >= 0; i--) arr.push((val >>> i) & 1);
  }

  function encodeData(bytes, ver, ecl) {
    var bits = [];
    appendBits(4, 4, bits);                                  // 바이트 모드
    appendBits(bytes.length, ver < 10 ? 8 : 16, bits);        // 글자 수
    for (var i = 0; i < bytes.length; i++) appendBits(bytes[i], 8, bits);
    var cap = numDataCodewords(ver, ecl) * 8;
    var term = Math.min(4, cap - bits.length);
    appendBits(0, term, bits);
    appendBits(0, (8 - (bits.length % 8)) % 8, bits);
    for (var pad = 0; bits.length < cap; pad = (pad + 1) % 2) appendBits(pad ? 0x11 : 0xEC, 8, bits);
    var cw = [];
    for (var b = 0; b < bits.length; b += 8) {
      var v = 0;
      for (var j = 0; j < 8; j++) v = (v << 1) | bits[b + j];
      cw.push(v);
    }
    return cw;
  }

  function gfMul(x, y) {
    var z = 0;
    for (var i = 7; i >= 0; i--) {
      z = (z << 1) ^ ((z >>> 7) * 0x11D);
      z ^= ((y >>> i) & 1) * x;
    }
    return z & 0xFF;
  }

  function rsDivisor(degree) {
    var res = [];
    for (var i = 0; i < degree - 1; i++) res.push(0);
    res.push(1);
    var root = 1;
    for (var d = 0; d < degree; d++) {
      for (var k = 0; k < res.length; k++) {
        res[k] = gfMul(res[k], root);
        if (k + 1 < res.length) res[k] ^= res[k + 1];
      }
      root = gfMul(root, 2);
    }
    return res;
  }

  function rsRemainder(data, divisor) {
    var res = divisor.map(function () { return 0; });
    for (var i = 0; i < data.length; i++) {
      var factor = data[i] ^ res.shift();
      res.push(0);
      for (var j = 0; j < res.length; j++) res[j] ^= gfMul(divisor[j], factor);
    }
    return res;
  }

  function addEccAndInterleave(data, ver, ecl) {
    var numBlocks = NUM_BLOCKS[ecl][ver];
    var blockEccLen = ECC_CW_PER_BLOCK[ecl][ver];
    var rawCw = Math.floor(rawDataModules(ver) / 8);
    var numShort = numBlocks - (rawCw % numBlocks);
    var shortLen = Math.floor(rawCw / numBlocks);
    var div = rsDivisor(blockEccLen);
    var blocks = [];
    for (var i = 0, k = 0; i < numBlocks; i++) {
      var dat = data.slice(k, k + shortLen - blockEccLen + (i < numShort ? 0 : 1));
      k += dat.length;
      var ecc = rsRemainder(dat, div);
      if (i < numShort) dat.push(0);
      blocks.push(dat.concat(ecc));
    }
    var out = [];
    for (var n = 0; n < blocks[0].length; n++) {
      for (var b = 0; b < blocks.length; b++) {
        if (n !== shortLen - blockEccLen || b >= numShort) out.push(blocks[b][n]);
      }
    }
    return out;
  }

  function alignmentPositions(ver) {
    if (ver === 1) return [];
    var numAlign = Math.floor(ver / 7) + 2;
    var step = (ver === 32) ? 26 : Math.ceil((ver * 4 + 4) / (numAlign * 2 - 2)) * 2;
    var res = [6];
    for (var pos = ver * 4 + 10; res.length < numAlign; pos -= step) res.splice(1, 0, pos);
    return res;
  }

  function build(bytes, ecl, ver) {
    var size = ver * 4 + 17;
    var mods = [], fn = [];
    for (var y = 0; y < size; y++) {
      mods.push(new Array(size).fill(false));
      fn.push(new Array(size).fill(false));
    }
    function setFn(x, yy, dark) {
      if (x < 0 || yy < 0 || x >= size || yy >= size) return;
      mods[yy][x] = dark; fn[yy][x] = true;
    }
    function bit(v, i) { return ((v >>> i) & 1) !== 0; }

    // 타이밍 패턴
    for (var i = 0; i < size; i++) {
      setFn(6, i, i % 2 === 0);
      setFn(i, 6, i % 2 === 0);
    }
    // 파인더 패턴 + 분리자
    [[3, 3], [size - 4, 3], [3, size - 4]].forEach(function (p) {
      for (var dy = -4; dy <= 4; dy++) {
        for (var dx = -4; dx <= 4; dx++) {
          var dist = Math.max(Math.abs(dx), Math.abs(dy));
          setFn(p[0] + dx, p[1] + dy, dist !== 2 && dist !== 4);
        }
      }
    });
    // 정렬 패턴
    var ap = alignmentPositions(ver);
    for (var a = 0; a < ap.length; a++) {
      for (var b = 0; b < ap.length; b++) {
        if ((a === 0 && b === 0) || (a === 0 && b === ap.length - 1) || (a === ap.length - 1 && b === 0)) continue;
        for (var dy2 = -2; dy2 <= 2; dy2++) {
          for (var dx2 = -2; dx2 <= 2; dx2++) {
            setFn(ap[a] + dx2, ap[b] + dy2, Math.max(Math.abs(dx2), Math.abs(dy2)) !== 1);
          }
        }
      }
    }
    // 버전 정보
    if (ver >= 7) {
      var rem = ver;
      for (var r = 0; r < 12; r++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1F25);
      var vbits = (ver << 12) | rem;
      for (var v = 0; v < 18; v++) {
        var vb = bit(vbits, v);
        var x1 = size - 11 + (v % 3), y1 = Math.floor(v / 3);
        setFn(x1, y1, vb);
        setFn(y1, x1, vb);
      }
    }
    function drawFormat(mask) {
      var data = (ECC_FORMAT_BITS[ecl] << 3) | mask;
      var rm = data;
      for (var t = 0; t < 10; t++) rm = (rm << 1) ^ ((rm >>> 9) * 0x537);
      var bits = ((data << 10) | rm) ^ 0x5412;
      for (var p = 0; p <= 5; p++) setFn(8, p, bit(bits, p));
      setFn(8, 7, bit(bits, 6));
      setFn(8, 8, bit(bits, 7));
      setFn(7, 8, bit(bits, 8));
      for (var q = 9; q < 15; q++) setFn(14 - q, 8, bit(bits, q));
      for (var s = 0; s < 8; s++) setFn(size - 1 - s, 8, bit(bits, s));
      for (var u = 8; u < 15; u++) setFn(8, size - 15 + u, bit(bits, u));
      setFn(8, size - 8, true);
    }
    drawFormat(0);

    var cw = addEccAndInterleave(encodeData(bytes, ver, ecl), ver, ecl);
    var idx = 0;
    for (var right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (var vert = 0; vert < size; vert++) {
        for (var j2 = 0; j2 < 2; j2++) {
          var x = right - j2;
          var upward = ((right + 1) & 2) === 0;
          var yy2 = upward ? size - 1 - vert : vert;
          if (!fn[yy2][x] && idx < cw.length * 8) {
            mods[yy2][x] = bit(cw[idx >>> 3], 7 - (idx & 7));
            idx++;
          }
        }
      }
    }

    function applyMask(mask) {
      for (var my = 0; my < size; my++) {
        for (var mx = 0; mx < size; mx++) {
          if (fn[my][mx]) continue;
          var inv;
          switch (mask) {
            case 0: inv = (mx + my) % 2 === 0; break;
            case 1: inv = my % 2 === 0; break;
            case 2: inv = mx % 3 === 0; break;
            case 3: inv = (mx + my) % 3 === 0; break;
            case 4: inv = (Math.floor(mx / 3) + Math.floor(my / 2)) % 2 === 0; break;
            case 5: inv = ((mx * my) % 2) + ((mx * my) % 3) === 0; break;
            case 6: inv = (((mx * my) % 2) + ((mx * my) % 3)) % 2 === 0; break;
            default: inv = ((((mx + my)) % 2) + ((mx * my) % 3)) % 2 === 0; break;
          }
          if (inv) mods[my][mx] = !mods[my][mx];
        }
      }
    }

    function penalty() {
      var score = 0;
      var darkCount = 0;
      // 가로/세로 연속
      for (var p = 0; p < size; p++) {
        var runRow = 1, runCol = 1;
        for (var k = 1; k < size; k++) {
          if (mods[p][k] === mods[p][k - 1]) { runRow++; } else { if (runRow >= 5) score += 3 + (runRow - 5); runRow = 1; }
          if (mods[k][p] === mods[k - 1][p]) { runCol++; } else { if (runCol >= 5) score += 3 + (runCol - 5); runCol = 1; }
        }
        if (runRow >= 5) score += 3 + (runRow - 5);
        if (runCol >= 5) score += 3 + (runCol - 5);
      }
      // 2x2 블록
      for (var by = 0; by < size - 1; by++) {
        for (var bx = 0; bx < size - 1; bx++) {
          var c0 = mods[by][bx];
          if (c0 === mods[by][bx + 1] && c0 === mods[by + 1][bx] && c0 === mods[by + 1][bx + 1]) score += 3;
        }
      }
      // 파인더 유사 패턴 (1:1:3:1:1 + 4칸 여백)
      var pat = [true, false, true, true, true, false, true, false, false, false, false];
      var patRev = [false, false, false, false, true, false, true, true, true, false, true];
      function matches(get, start) {
        for (var t2 = 0; t2 < 11; t2++) if (get(start + t2) !== pat[t2]) return false;
        return true;
      }
      function matchesRev(get, start) {
        for (var t3 = 0; t3 < 11; t3++) if (get(start + t3) !== patRev[t3]) return false;
        return true;
      }
      for (var ry = 0; ry < size; ry++) {
        var rowGet = (function (y0) { return function (i0) { return mods[y0][i0]; }; })(ry);
        for (var rx = 0; rx + 11 <= size; rx++) {
          if (matches(rowGet, rx) || matchesRev(rowGet, rx)) score += 40;
        }
      }
      for (var cx = 0; cx < size; cx++) {
        var colGet = (function (x0) { return function (i1) { return mods[i1][x0]; }; })(cx);
        for (var cy = 0; cy + 11 <= size; cy++) {
          if (matches(colGet, cy) || matchesRev(colGet, cy)) score += 40;
        }
      }
      // 검은 칸 비율
      for (var ay = 0; ay < size; ay++) for (var ax = 0; ax < size; ax++) if (mods[ay][ax]) darkCount++;
      var total = size * size;
      score += Math.floor(Math.abs(darkCount * 20 - total * 10) / total) * 10;
      return score;
    }

    var bestMask = 0, minScore = Infinity;
    for (var m = 0; m < 8; m++) {
      applyMask(m);
      drawFormat(m);
      var sc = penalty();
      if (sc < minScore) { minScore = sc; bestMask = m; }
      applyMask(m);
    }
    applyMask(bestMask);
    drawFormat(bestMask);

    return { size: size, version: ver, modules: mods, mask: bestMask };
  }

  function generate(text, level) {
    var ecl = ECC_CW_PER_BLOCK[level] ? level : 'M';
    var bytes = utf8Bytes(String(text));
    var ver = 1;
    for (; ver <= 40; ver++) {
      var capBits = numDataCodewords(ver, ecl) * 8;
      var need = 4 + (ver < 10 ? 8 : 16) + bytes.length * 8;
      if (need <= capBits) break;
    }
    if (ver > 40) throw new Error('내용이 너무 깁니다. 조금 줄여 주세요.');
    return build(bytes, ecl, ver);
  }

  root.QR = { generate: generate };
})(typeof window !== 'undefined' ? window : this);
