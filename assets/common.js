/* Deplo Tools - shared helpers (everything runs in the visitor's own browser) */
(function () {
  var b = document.getElementById('menuBtn'), n = document.getElementById('nav');
  if (b && n) b.addEventListener('click', function () { n.classList.toggle('open'); });
})();

var D = {
  kb: function (bytes) { return (bytes / 1024).toFixed(1) + ' KB'; },

  loadImage: function (file) {
    return new Promise(function (res, rej) {
      var url = URL.createObjectURL(file), im = new Image();
      im.onload = function () { res(im); };
      im.onerror = function () { rej(new Error('Could not read this image. Please choose a JPG or PNG photo.')); };
      im.src = url; im._url = url;
    });
  },

  toBlob: function (canvas, type, q) {
    return new Promise(function (res) { canvas.toBlob(res, type, q); });
  },

  download: function (blob, name) {
    var a = document.createElement('a'), u = URL.createObjectURL(blob);
    a.href = u; a.download = name; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(u); a.remove(); }, 2000);
  },

  /* Paper -> white (for signature photos taken on paper) */
  cleanPaper: function (ctx, w, h) {
    var id = ctx.getImageData(0, 0, w, h), d = id.data, lo = 70, hi = 190, k = 255 / (hi - lo);
    for (var i = 0; i < d.length; i += 4) {
      for (var j = 0; j < 3; j++) { var v = (d[i + j] - lo) * k; d[i + j] = v < 0 ? 0 : v > 255 ? 255 : v; }
    }
    ctx.putImageData(id, 0, 0);
  },

  /* If a JPEG is smaller than a portal's MINIMUM size, add harmless comment bytes (image is unchanged) */
  padJpeg: function (blob, minBytes) {
    return blob.arrayBuffer().then(function (buf) {
      var need = minBytes - buf.byteLength;
      if (need <= 0) return blob;
      var src = new Uint8Array(buf);
      if (src[0] !== 0xFF || src[1] !== 0xD8) return blob;
      var pos = 2;
      if (src[2] === 0xFF && src[3] === 0xE0) pos = 4 + ((src[4] << 8) | src[5]);
      var parts = [src.subarray(0, pos)], left = need;
      while (left > 0) {
        var dl = Math.max(1, Math.min(65533, left - 4)), seg = new Uint8Array(4 + dl), L = dl + 2;
        seg[0] = 0xFF; seg[1] = 0xFE; seg[2] = L >> 8; seg[3] = L & 255; seg.fill(0x20, 4);
        parts.push(seg); left -= 4 + dl;
      }
      parts.push(src.subarray(pos));
      return new Blob(parts, { type: 'image/jpeg' });
    });
  },

  /*
   * Compress an image (or canvas) to a JPEG below o.maxKB.
   * o: {maxKB, minKB, w, h, fit:'cover'|'contain', bg, maxSide, clean}
   * With w+h: exact pixel size, only quality is reduced.
   * Without: quality first, then the picture is scaled down until it fits.
   */
  compress: async function (img, o) {
    var sw = img.naturalWidth || img.width, sh = img.naturalHeight || img.height;
    var limit = o.maxKB * 1000 - 200; /* safe for portals that count 1KB = 1000 bytes too */
    var w = o.w || 0, h = o.h || 0;
    if (w && !h) h = Math.round(w * sh / sw);
    if (h && !w) w = Math.round(h * sw / sh);
    var fixed = !!(w && h);

    function draw(W, H) {
      var c = document.createElement('canvas'); c.width = W; c.height = H;
      var x = c.getContext('2d', { willReadFrequently: !!o.clean });
      x.fillStyle = o.bg || '#fff'; x.fillRect(0, 0, W, H);
      x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
      if (fixed) {
        var s = o.fit === 'contain' ? Math.min(W / sw, H / sh) : Math.max(W / sw, H / sh);
        var dw = sw * s, dh = sh * s;
        x.drawImage(img, (W - dw) / 2, (H - dh) / 2, dw, dh);
      } else { x.drawImage(img, 0, 0, W, H); }
      if (o.clean) D.cleanPaper(x, W, H);
      return c;
    }
    async function search(c, qLow) {
      var b = await D.toBlob(c, 'image/jpeg', qLow);
      if (b.size > limit) return { blob: null, size: b.size };
      var best = b, lo = qLow, hi = 0.95;
      var t = await D.toBlob(c, 'image/jpeg', hi);
      if (t.size <= limit) return { blob: t };
      for (var i = 0; i < 7; i++) {
        var m = (lo + hi) / 2; t = await D.toBlob(c, 'image/jpeg', m);
        if (t.size <= limit) { best = t; lo = m; } else { hi = m; }
      }
      return { blob: best };
    }

    var W, H, res;
    if (fixed) { W = w; H = h; res = await search(draw(W, H), 0.02); }
    else {
      var s0 = Math.min(1, (o.maxSide || 1600) / Math.max(sw, sh)), f = 1;
      for (var k = 0; k < 14; k++) {
        W = Math.max(30, Math.round(sw * s0 * f)); H = Math.max(30, Math.round(sh * s0 * f));
        res = await search(draw(W, H), 0.4);
        if (res.blob) break;
        f *= Math.max(0.4, Math.min(0.92, Math.sqrt(limit / res.size) * 0.97));
      }
    }
    if (!res.blob) return { ok: false, w: W, h: H };

    var blob = res.blob, padded = false;
    if (o.minKB) {
      var minBytes = o.minKB * 1024 + 800;
      if (blob.size < minBytes && minBytes < limit) { blob = await D.padJpeg(blob, minBytes); padded = true; }
    }
    return { ok: true, blob: blob, w: W, h: H, padded: padded };
  }
};
