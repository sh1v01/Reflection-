/* Minimal QR code encoder for Reflection TV.
   Byte mode, error correction level L, versions 1 to 6 (up to 134 bytes).
   Usage: QR.svg("https://example.com/phone.html?c=ABC123") returns an SVG string. */
(function (root) {
  'use strict';

  // Per version: data codewords, error-correction codewords per block, number of blocks.
  var EC = [null,
    { data: 19, ec: 7, blocks: 1 }, { data: 34, ec: 10, blocks: 1 }, { data: 55, ec: 15, blocks: 1 },
    { data: 80, ec: 20, blocks: 1 }, { data: 108, ec: 26, blocks: 1 }, { data: 136, ec: 18, blocks: 2 }
  ];
  var ALIGN = [null, [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34]];

  // Arithmetic in GF(256) with polynomial 0x11D.
  var EXP = new Array(512), LOG = new Array(256);
  (function () {
    var x = 1, i;
    for (i = 0; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 0x100) x ^= 0x11D; }
    for (i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
  })();
  function mul(a, b) { return (a && b) ? EXP[LOG[a] + LOG[b]] : 0; }

  function generator(deg) {
    var g = [1], i, j;
    for (i = 0; i < deg; i++) {
      var ng = new Array(g.length + 1).fill(0);
      for (j = 0; j < g.length; j++) { ng[j] ^= g[j]; ng[j + 1] ^= mul(g[j], EXP[i]); }
      g = ng;
    }
    return g;
  }
  function remainder(data, deg) {
    var g = generator(deg), res = new Array(deg).fill(0), k, i;
    for (k = 0; k < data.length; k++) {
      var f = data[k] ^ res.shift();
      res.push(0);
      for (i = 0; i < deg; i++) res[i] ^= mul(g[i + 1], f);
    }
    return res;
  }

  function utf8(text) {
    if (typeof TextEncoder !== 'undefined') return Array.from(new TextEncoder().encode(text));
    var s = unescape(encodeURIComponent(text)), out = [], i;
    for (i = 0; i < s.length; i++) out.push(s.charCodeAt(i));
    return out;
  }

  function bit(x, i) { return ((x >>> i) & 1) !== 0; }

  function encode(text) {
    var bytes = utf8(text), v = 1;
    while (v <= 6 && EC[v].data * 8 < 12 + bytes.length * 8) v++;
    if (v > 6) throw new Error('Text is too long for this QR encoder');
    var info = EC[v], size = 17 + 4 * v, i, j;

    // Bit stream: mode (byte), length, data, terminator, padding.
    var bits = [];
    function put(val, len) { for (var k = len - 1; k >= 0; k--) bits.push((val >>> k) & 1); }
    put(4, 4); put(bytes.length, 8);
    for (i = 0; i < bytes.length; i++) put(bytes[i], 8);
    put(0, Math.min(4, info.data * 8 - bits.length));
    while (bits.length % 8) bits.push(0);
    var cw = [];
    for (i = 0; i < bits.length; i += 8) {
      var b = 0; for (j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
      cw.push(b);
    }
    for (var pad = 0xEC; cw.length < info.data; pad ^= 0xEC ^ 0x11) cw.push(pad);

    // Split into blocks, add error correction, interleave.
    var per = info.data / info.blocks, blocks = [], ecs = [];
    for (i = 0; i < info.blocks; i++) {
      var d = cw.slice(i * per, (i + 1) * per);
      blocks.push(d); ecs.push(remainder(d, info.ec));
    }
    var all = [];
    for (i = 0; i < per; i++) for (j = 0; j < blocks.length; j++) all.push(blocks[j][i]);
    for (i = 0; i < info.ec; i++) for (j = 0; j < ecs.length; j++) all.push(ecs[j][i]);
    var stream = [];
    for (i = 0; i < all.length; i++) for (j = 7; j >= 0; j--) stream.push((all[i] >>> j) & 1);

    // Matrix and function patterns.
    var m = [], fn = [];
    for (i = 0; i < size; i++) { m.push(new Array(size).fill(false)); fn.push(new Array(size).fill(false)); }
    function setFn(x, y, dark) { m[y][x] = dark; fn[y][x] = true; }

    for (i = 0; i < size; i++) { setFn(6, i, i % 2 === 0); setFn(i, 6, i % 2 === 0); }
    function finder(cx, cy) {
      for (var dy = -4; dy <= 4; dy++) for (var dx = -4; dx <= 4; dx++) {
        var x = cx + dx, y = cy + dy;
        if (x < 0 || y < 0 || x >= size || y >= size) continue;
        var dist = Math.max(Math.abs(dx), Math.abs(dy));
        setFn(x, y, dist !== 2 && dist !== 4);
      }
    }
    finder(3, 3); finder(size - 4, 3); finder(3, size - 4);
    var pos = ALIGN[v], last = pos.length - 1;
    for (i = 0; i < pos.length; i++) for (j = 0; j < pos.length; j++) {
      if ((i === 0 && j === 0) || (i === 0 && j === last) || (i === last && j === 0)) continue;
      for (var dy = -2; dy <= 2; dy++) for (var dx = -2; dx <= 2; dx++)
        setFn(pos[i] + dx, pos[j] + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    }

    function formatBits(mask) {
      var data = (1 << 3) | mask, rem = data, k;      // level L = 01
      for (k = 0; k < 10; k++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
      var f = ((data << 10) | rem) ^ 0x5412;
      for (k = 0; k <= 5; k++) setFn(8, k, bit(f, k));
      setFn(8, 7, bit(f, 6)); setFn(8, 8, bit(f, 7)); setFn(7, 8, bit(f, 8));
      for (k = 9; k < 15; k++) setFn(14 - k, 8, bit(f, k));
      for (k = 0; k < 8; k++) setFn(size - 1 - k, 8, bit(f, k));
      for (k = 8; k < 15; k++) setFn(8, size - 15 + k, bit(f, k));
      setFn(8, size - 8, true);
    }
    formatBits(0);   // reserves the format areas

    // Place data bits in the zigzag order.
    var n = 0, right, vert, jj, x, y, upward;
    for (right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (vert = 0; vert < size; vert++) for (jj = 0; jj < 2; jj++) {
        x = right - jj; upward = ((right + 1) & 2) === 0; y = upward ? size - 1 - vert : vert;
        if (!fn[y][x] && n < stream.length) { m[y][x] = stream[n] === 1; n++; }
      }
    }

    function applyMask(mask) {
      for (var yy = 0; yy < size; yy++) for (var xx = 0; xx < size; xx++) {
        var inv;
        switch (mask) {
          case 0: inv = (xx + yy) % 2 === 0; break;
          case 1: inv = yy % 2 === 0; break;
          case 2: inv = xx % 3 === 0; break;
          case 3: inv = (xx + yy) % 3 === 0; break;
          case 4: inv = (Math.floor(xx / 3) + Math.floor(yy / 2)) % 2 === 0; break;
          case 5: inv = (xx * yy) % 2 + (xx * yy) % 3 === 0; break;
          case 6: inv = ((xx * yy) % 2 + (xx * yy) % 3) % 2 === 0; break;
          default: inv = ((xx + yy) % 2 + (xx * yy) % 3) % 2 === 0;
        }
        if (!fn[yy][xx] && inv) m[yy][xx] = !m[yy][xx];
      }
    }
    function count(s, pat) { var c = 0, at = s.indexOf(pat); while (at >= 0) { c++; at = s.indexOf(pat, at + 1); } return c; }
    function penalty() {
      var p = 0, a, b, dark = 0;
      for (var dir = 0; dir < 2; dir++) for (a = 0; a < size; a++) {
        var s = '';
        for (b = 0; b < size; b++) s += (dir ? m[b][a] : m[a][b]) ? '1' : '0';
        var q = 0;
        while (q < size) { var r = q; while (r < size && s[r] === s[q]) r++; if (r - q >= 5) p += 3 + (r - q - 5); q = r; }
        p += 40 * (count(s, '00001011101') + count(s, '10111010000'));
      }
      for (a = 0; a < size - 1; a++) for (b = 0; b < size - 1; b++) {
        var c = m[a][b];
        if (c === m[a][b + 1] && c === m[a + 1][b] && c === m[a + 1][b + 1]) p += 3;
      }
      for (a = 0; a < size; a++) for (b = 0; b < size; b++) if (m[a][b]) dark++;
      var total = size * size;
      p += (Math.ceil(Math.abs(dark * 20 - total * 10) / total) - 1) * 10;
      return p;
    }

    var best = 0, bestScore = Infinity, mask;
    for (mask = 0; mask < 8; mask++) {
      applyMask(mask); formatBits(mask);
      var score = penalty();
      if (score < bestScore) { bestScore = score; best = mask; }
      applyMask(mask);   // undo
    }
    applyMask(best); formatBits(best);
    return { size: size, modules: m, version: v, mask: best };
  }

  function svg(text, opts) {
    opts = opts || {};
    var margin = opts.margin == null ? 4 : opts.margin, q = encode(text), n = q.size + margin * 2, d = '', x, y;
    for (y = 0; y < q.size; y++) for (x = 0; x < q.size; x++)
      if (q.modules[y][x]) d += 'M' + (x + margin) + ' ' + (y + margin) + 'h1v1h-1z';
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + n + ' ' + n + '" shape-rendering="crispEdges" role="img" aria-label="QR code">' +
      '<rect width="' + n + '" height="' + n + '" fill="#fff"/><path d="' + d + '" fill="#000"/></svg>';
  }

  root.QR = { encode: encode, svg: svg };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.QR;
})(typeof window !== 'undefined' ? window : globalThis);
