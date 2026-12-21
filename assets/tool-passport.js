/* Passport size photo maker 3.5 x 4.5 cm (413 x 531 px at 300 DPI) */
function initPassport() {
  var root = document.getElementById('tool');
  root.innerHTML =
    '<div class="card">' +
    '<label class="upload-box" for="file"><i class="bi bi-person-bounding-box"></i><strong>Tap to select your photo</strong>' +
    '<small>Make sure your face is clear &bull; Nothing is uploaded</small></label>' +
    '<input type="file" id="file" accept="image/*" hidden>' +
    '<div id="work" class="hidden">' +
    '<div class="cropwrap"><canvas id="cv" width="280" height="360"></canvas>' +
    '<p class="hint">Drag the photo to move it. Keep the face inside the oval.</p></div>' +
    '<label class="lbl" for="zoom">Zoom</label><input type="range" id="zoom" min="0.5" max="3" step="0.01" value="1">' +
    '<label class="lbl" for="limSel">File size</label><select id="limSel" class="inp">' +
    '<option value="0">Best quality (no limit)</option><option value="50">Below 50 KB</option><option value="100">Below 100 KB</option><option value="200">Below 200 KB</option></select>' +
    '<div class="stats"><div><span>Original</span><b id="origKB">-</b></div><div id="newBox"><span>Download</span><b id="newKB">-</b></div><div><span>Size</span><b>3.5\u00D74.5 cm</b></div></div>' +
    '<div id="note" class="note"></div>' +
    '</div>' +
    '<button id="dlBtn" class="btn-download" disabled><i class="bi bi-download"></i> Download Passport Photo</button>' +
    '</div>';

  var $ = function (id) { return document.getElementById(id); };
  var cv = $('cv'), ctx = cv.getContext('2d'), img = null, z = 1, ox = 0, oy = 0, drag = null, timer = null, runId = 0, outBlob = null;
  var OW = 413, OH = 531;

  function render(c, W, H, guide) {
    var x = c.getContext('2d');
    x.fillStyle = '#fff'; x.fillRect(0, 0, W, H);
    if (!img) return;
    var iw = img.naturalWidth, ih = img.naturalHeight, s = Math.max(W / iw, H / ih) * z, dw = iw * s, dh = ih * s;
    var mx = Math.max(0, (dw - W) / 2) / W, my = Math.max(0, (dh - H) / 2) / H;
    ox = Math.max(-mx, Math.min(mx, ox)); oy = Math.max(-my, Math.min(my, oy));
    x.imageSmoothingQuality = 'high';
    x.drawImage(img, W / 2 - dw / 2 + ox * W, H / 2 - dh / 2 + oy * H, dw, dh);
    if (guide) {
      x.strokeStyle = 'rgba(29,78,216,.8)'; x.setLineDash([6, 5]); x.lineWidth = 2;
      x.beginPath(); x.ellipse(W / 2, H * 0.43, W * 0.28, H * 0.27, 0, 0, Math.PI * 2); x.stroke();
      x.setLineDash([]);
    }
  }
  function redraw() { render(cv, cv.width, cv.height, true); }

  async function make() {
    var id = ++runId; dlBtn.disabled = true; outBlob = null;
    $('newKB').textContent = '...'; $('note').className = 'note'; $('note').textContent = 'Processing...';
    var oc = document.createElement('canvas'); oc.width = OW; oc.height = OH;
    render(oc, OW, OH, false);
    var lim = +$('limSel').value, blob;
    if (!lim) blob = await D.toBlob(oc, 'image/jpeg', 0.95);
    else {
      var r = await D.compress(oc, { maxKB: lim, w: OW, h: OH, fit: 'cover', bg: '#fff' });
      if (!r.ok) { $('note').className = 'note warn'; $('note').textContent = 'Could not reach ' + lim + ' KB.'; return; }
      blob = r.blob;
    }
    if (id !== runId) return;
    outBlob = blob; $('newKB').textContent = D.kb(blob.size);
    $('newBox').className = lim ? 'ok' : '';
    $('note').className = 'note ok';
    $('note').textContent = '\u2714 Ready! 413\u00D7531 px = 3.5\u00D74.5 cm at 300 DPI' + (lim ? ', below ' + lim + ' KB.' : '.');
    dlBtn.disabled = false;
  }
  function schedule() { clearTimeout(timer); timer = setTimeout(make, 350); }

  $('file').addEventListener('change', async function () {
    var f = this.files && this.files[0]; if (!f) return;
    try {
      img = await D.loadImage(f); z = 1; ox = 0; oy = 0; $('zoom').value = 1;
      $('work').classList.remove('hidden'); $('origKB').textContent = D.kb(f.size);
      redraw(); make();
    } catch (e) { alert(e.message); }
  });
  $('zoom').addEventListener('input', function () { z = +this.value; redraw(); schedule(); });
  $('limSel').addEventListener('change', make);

  cv.addEventListener('pointerdown', function (e) { drag = { x: e.clientX, y: e.clientY }; cv.setPointerCapture(e.pointerId); cv.style.cursor = 'grabbing'; });
  cv.addEventListener('pointermove', function (e) {
    if (!drag) return;
    var r = cv.getBoundingClientRect();
    ox += (e.clientX - drag.x) / r.width; oy += (e.clientY - drag.y) / r.height;
    drag = { x: e.clientX, y: e.clientY }; redraw(); schedule();
  });
  function end() { drag = null; cv.style.cursor = 'grab'; }
  cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);

  var dlBtn = $('dlBtn');
  dlBtn.addEventListener('click', function () { if (outBlob) D.download(outBlob, 'passport-photo-3.5x4.5cm.jpg'); });
}
