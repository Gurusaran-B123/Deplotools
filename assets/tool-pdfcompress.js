/* PDF compress to KB - re-renders each page as a JPEG and rebuilds the PDF until it is under the limit */
function initPdfCompress() {
  var root = document.getElementById('tool');
  root.innerHTML =
    '<div class="card">' +
    '<label class="upload-box" for="file"><i class="bi bi-file-earmark-pdf-fill"></i><strong>Tap to select PDF file</strong>' +
    '<small>Works inside your phone &mdash; your PDF is never uploaded</small></label>' +
    '<input type="file" id="file" accept="application/pdf,.pdf" hidden>' +
    '<label class="lbl" for="sizeSel">Compress below</label><select id="sizeSel" class="inp">' +
    '<option value="100">100 KB</option><option value="200" selected>200 KB</option><option value="500">500 KB</option></select>' +
    '<button id="goBtn" class="btn" disabled><i class="bi bi-arrows-collapse"></i> Compress PDF</button>' +
    '<div id="prog" class="hidden"><div class="progress"><i id="bar"></i></div></div>' +
    '<div id="result" class="hidden"><div class="stats"><div><span>Original</span><b id="origKB">-</b></div><div id="newBox"><span>Compressed</span><b id="newKB">-</b></div><div><span>Pages</span><b id="pgs">-</b></div></div></div>' +
    '<div id="note" class="note"></div>' +
    '<button id="dlBtn" class="btn-download" disabled><i class="bi bi-download"></i> Download Compressed PDF</button>' +
    '</div>';

  var $ = function (id) { return document.getElementById(id); };
  var file = null, outBlob = null, busy = false;
  var ladder = [[1.5, .75], [1.3, .65], [1.1, .55], [1.0, .45], [.85, .4], [.7, .35], [.6, .3], [.5, .25], [.4, .2], [.3, .18]];

  $('file').addEventListener('change', function () {
    file = this.files && this.files[0]; if (!file) return;
    outBlob = null; $('dlBtn').disabled = true;
    $('result').classList.remove('hidden'); $('origKB').textContent = D.kb(file.size);
    $('newKB').textContent = '-'; $('pgs').textContent = '-'; $('newBox').className = '';
    $('note').className = 'note'; $('note').textContent = 'PDF selected. Now tap "Compress PDF".';
    $('goBtn').disabled = false;
  });

  function note(cls, t) { $('note').className = 'note ' + cls; $('note').textContent = t; }

  $('goBtn').addEventListener('click', async function () {
    if (!file || busy) return;
    if (!window.pdfjsLib || !window.jspdf) { note('warn', 'Libraries are still loading. Check internet and try again in a few seconds.'); return; }
    busy = true; $('goBtn').disabled = true; $('dlBtn').disabled = true; outBlob = null;
    $('prog').classList.remove('hidden'); $('bar').style.width = '2%';
    var maxKB = +$('sizeSel').value, limit = maxKB * 1000 - 300;
    try {
      pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
      var buf = await file.arrayBuffer();
      var doc = await pdfjsLib.getDocument({ data: buf }).promise;
      var n = doc.numPages; $('pgs').textContent = n;
      if (file.size <= limit) {
        outBlob = file; $('newKB').textContent = D.kb(file.size); $('newBox').className = 'ok';
        note('ok', '\u2714 Your PDF is already below ' + maxKB + ' KB. You can download it as it is.');
        $('dlBtn').disabled = false; $('bar').style.width = '100%'; busy = false; $('goBtn').disabled = false; return;
      }
      if (n > 60) note('warn', 'Big PDF (' + n + ' pages). This can take a few minutes, please wait...'); else note('', 'Compressing... please wait.');
      var best = null, done = false;
      for (var li = 0; li < ladder.length && !done; li++) {
        var sc = ladder[li][0], q = ladder[li][1], pdf = null, total = 0, tooBig = false;
        for (var p = 1; p <= n; p++) {
          $('bar').style.width = Math.round(((li + p / n) / ladder.length) * 100) + '%';
          var page = await doc.getPage(p), v1 = page.getViewport({ scale: 1 }), v = page.getViewport({ scale: sc });
          var c = document.createElement('canvas'); c.width = Math.round(v.width); c.height = Math.round(v.height);
          var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
          await page.render({ canvasContext: x, viewport: v }).promise;
          var data = c.toDataURL('image/jpeg', q); total += data.length * 0.75;
          var pw = v1.width, ph = v1.height, orient = pw > ph ? 'l' : 'p';
          if (!pdf) pdf = new jspdf.jsPDF({ unit: 'pt', format: [pw, ph], orientation: orient, compress: true });
          else pdf.addPage([pw, ph], orient);
          pdf.addImage(data, 'JPEG', 0, 0, pw, ph, undefined, 'FAST');
          c.width = c.height = 0;
          if (total > limit * 1.15) { tooBig = true; break; }
        }
        if (tooBig) continue;
        var blob = pdf.output('blob');
        if (!best || blob.size < best.size) best = blob;
        if (blob.size <= limit) { outBlob = blob; done = true; }
      }
      $('bar').style.width = '100%';
      if (done) {
        $('newKB').textContent = D.kb(outBlob.size); $('newBox').className = 'ok';
        note('ok', '\u2714 Done! PDF is now below ' + maxKB + ' KB. (Pages are saved as images, so text may not be selectable.)');
        $('dlBtn').disabled = false;
      } else {
        outBlob = best; $('newKB').textContent = best ? D.kb(best.size) : '-';
        note('warn', 'This PDF could not go below ' + maxKB + ' KB without becoming unreadable' + (best ? '. Best result is ' + D.kb(best.size) + ' - you can download it or choose a bigger limit.' : '. Try a bigger limit.'));
        $('dlBtn').disabled = !best;
      }
    } catch (e) {
      note('warn', 'Could not read this PDF (it may be password protected or damaged). ' + (e.message || ''));
    }
    busy = false; $('goBtn').disabled = false;
  });

  $('dlBtn').addEventListener('click', function () {
    if (outBlob) D.download(outBlob, 'compressed-' + $('sizeSel').value + 'kb.pdf');
  });
}
