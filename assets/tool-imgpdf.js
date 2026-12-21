/* Image to PDF - many photos into one PDF, with optional target size */
function initImgPdf() {
  var root = document.getElementById('tool');
  root.innerHTML =
    '<div class="card">' +
    '<label class="upload-box" for="file"><i class="bi bi-images"></i><strong>Tap to select photos</strong>' +
    '<small>Select many photos at once &bull; Nothing is uploaded</small></label>' +
    '<input type="file" id="file" accept="image/*" multiple hidden>' +
    '<div id="list" class="ilist"></div>' +
    '<label class="lbl" for="limSel">Target PDF size</label><select id="limSel" class="inp">' +
    '<option value="0">No limit (use quality below)</option><option value="100">Below 100 KB</option><option value="200">Below 200 KB</option><option value="500">Below 500 KB</option></select>' +
    '<div class="grid2"><div><label class="lbl" for="pageSel">Page size</label><select id="pageSel" class="inp"><option value="a4">A4</option><option value="letter">Letter</option><option value="fit">Same as photo</option></select></div>' +
    '<div><label class="lbl" for="qualSel">PDF quality</label><select id="qualSel" class="inp"><option value="0.92,2400">High</option><option value="0.75,1600" selected>Medium</option><option value="0.55,1100">Low (smallest)</option></select></div></div>' +
    '<label class="lbl" for="marSel">Margin</label><select id="marSel" class="inp"><option value="0">No margin</option><option value="8" selected>Small</option><option value="15">Medium</option></select>' +
    '<div class="stats"><div><span>Photos</span><b id="cnt">0</b></div><div id="newBox"><span>PDF size</span><b id="newKB">-</b></div><div><span>Pages</span><b id="pgs">0</b></div></div>' +
    '<div id="note" class="note"></div>' +
    '<button id="dlBtn" class="btn-download" disabled><i class="bi bi-download"></i> Download PDF</button>' +
    '</div>';

  var $ = function (id) { return document.getElementById(id); };
  var items = [], outBlob = null, timer = null, runId = 0;
  var ladder = [[0.7, 1400], [0.55, 1100], [0.45, 900], [0.35, 750], [0.3, 600], [0.25, 500], [0.2, 420], [0.15, 340]];

  function drawList() {
    var l = $('list'); l.innerHTML = '';
    items.forEach(function (it, i) {
      var r = document.createElement('div'); r.className = 'irow';
      r.innerHTML = '<img src="' + it.img._url + '" alt=""><div class="nm">' + (i + 1) + '. ' + it.name.replace(/[<>&"]/g, '') + '</div>' +
        '<button type="button" data-a="up" aria-label="Move up">&uarr;</button><button type="button" data-a="dn" aria-label="Move down">&darr;</button><button type="button" class="del" data-a="rm" aria-label="Remove">&times;</button>';
      r.addEventListener('click', function (e) {
        var a = e.target.getAttribute('data-a'); if (!a) return;
        if (a === 'rm') items.splice(i, 1);
        if (a === 'up' && i > 0) { var t = items[i]; items[i] = items[i - 1]; items[i - 1] = t; }
        if (a === 'dn' && i < items.length - 1) { var u = items[i]; items[i] = items[i + 1]; items[i + 1] = u; }
        drawList(); schedule();
      });
      l.appendChild(r);
    });
    $('cnt').textContent = items.length; $('pgs').textContent = items.length;
  }

  function schedule() { clearTimeout(timer); timer = setTimeout(build, 400); }

  /* builds one PDF at a given quality; returns null if a newer run started */
  async function makePdf(q, maxSide, id) {
    var page = $('pageSel').value, mar = +$('marSel').value, pdf = null;
    for (var i = 0; i < items.length; i++) {
      var im = items[i].img, sw = im.naturalWidth, sh = im.naturalHeight, s = Math.min(1, maxSide / Math.max(sw, sh));
      var c = document.createElement('canvas'); c.width = Math.round(sw * s); c.height = Math.round(sh * s);
      var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height);
      var data = c.toDataURL('image/jpeg', q), pw, ph;
      if (page === 'fit') { pw = 210; ph = 210 * sh / sw; }
      else { pw = page === 'a4' ? 210 : 215.9; ph = page === 'a4' ? 297 : 279.4; if (sw > sh) { var t = pw; pw = ph; ph = t; } }
      var orient = pw > ph ? 'l' : 'p';
      if (!pdf) pdf = new jspdf.jsPDF({ unit: 'mm', format: [pw, ph], orientation: orient, compress: true });
      else pdf.addPage([pw, ph], orient);
      var aw = pw - 2 * mar, ah = ph - 2 * mar, r = Math.min(aw / sw, ah / sh), dw = sw * r, dh = sh * r;
      pdf.addImage(data, 'JPEG', (pw - dw) / 2, (ph - dh) / 2, dw, dh, undefined, 'FAST');
      c.width = c.height = 0;
      if (id !== runId) return null;
    }
    return pdf.output('blob');
  }

  async function build() {
    var id = ++runId; outBlob = null; $('dlBtn').disabled = true; $('newBox').className = '';
    if (!items.length) { $('newKB').textContent = '-'; $('note').textContent = ''; return; }
    if (!window.jspdf) { $('note').className = 'note warn'; $('note').textContent = 'PDF library is still loading. Check internet and try again.'; return; }
    $('note').className = 'note'; $('note').textContent = 'Creating PDF...'; $('newKB').textContent = '...';
    var lim = +$('limSel').value, limit = lim * 1000 - 300, qs = $('qualSel').value.split(',');
    var tries = lim ? ladder : [[+qs[0], +qs[1]]], blob = null, fit = !lim;
    for (var k = 0; k < tries.length; k++) {
      var b = await makePdf(tries[k][0], tries[k][1], id);
      if (b === null) return;
      blob = b;
      if (lim && b.size <= limit) { fit = true; break; }
    }
    if (id !== runId) return;
    outBlob = blob; $('newKB').textContent = D.kb(blob.size);
    var n = items.length;
    if (fit) {
      $('newBox').className = lim ? 'ok' : '';
      $('note').className = 'note ok';
      $('note').textContent = '\u2714 PDF ready with ' + n + ' page' + (n > 1 ? 's' : '') + (lim ? ', below ' + lim + ' KB' : '') + '. Use the arrows to change the order.';
    } else {
      $('note').className = 'note warn';
      $('note').textContent = 'Could not fit ' + n + ' photo' + (n > 1 ? 's' : '') + ' in ' + lim + ' KB. Choose a bigger limit or remove some photos. You can still download this smallest version.';
    }
    $('dlBtn').disabled = false;
  }

  $('file').addEventListener('change', async function () {
    var files = Array.prototype.slice.call(this.files || []); if (!files.length) return;
    $('note').className = 'note'; $('note').textContent = 'Loading photos...';
    for (var i = 0; i < files.length; i++) {
      try { var im = await D.loadImage(files[i]); items.push({ name: files[i].name, img: im }); } catch (e) { /* skip bad file */ }
    }
    this.value = ''; drawList(); schedule();
  });
  ['pageSel', 'qualSel', 'marSel', 'limSel'].forEach(function (k) { $(k).addEventListener('change', schedule); });
  $('dlBtn').addEventListener('click', function () { if (outBlob) D.download(outBlob, 'images-' + items.length + 'pages.pdf'); });
}
