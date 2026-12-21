/* Photo / signature resize to KB */
function initImageTool(cfg) {
  var root = document.getElementById('tool');
  var sizes = cfg.sizes, presets = cfg.presets || [];
  var prefix = cfg.prefix || 'photo';

  var presetHtml = presets.length
    ? '<label class="lbl" for="presetSel">Exam preset</label><select id="presetSel" class="inp"><option value="">Custom (my own size)</option>' +
      presets.map(function (p, i) { return '<option value="' + i + '">' + p.n + '</option>'; }).join('') + '</select><p class="hint" id="presetHint"></p>'
    : '';

  root.innerHTML =
    '<div class="card">' +
    '<label class="upload-box" for="file"><i class="bi bi-cloud-arrow-up-fill"></i><strong>Tap to select ' + cfg.label + '</strong>' +
    '<small>JPG, PNG, WEBP &bull; Works inside your phone &mdash; nothing is uploaded</small></label>' +
    '<input type="file" id="file" accept="image/*" hidden>' + presetHtml +
    '<label class="lbl" for="sizeSel">Download size (below)</label><select id="sizeSel" class="inp">' +
    sizes.map(function (s) { return '<option value="' + s + '"' + (s === cfg.defaultSize ? ' selected' : '') + '>' + s + ' KB</option>'; }).join('') + '</select>' +
    '<details class="adv"><summary>Advanced: exact pixels / fit (optional)</summary>' +
    '<div class="grid2"><div><label class="lbl" for="wIn">Width (px)</label><input id="wIn" type="number" min="20" max="4000" class="inp" placeholder="Auto"></div>' +
    '<div><label class="lbl" for="hIn">Height (px)</label><input id="hIn" type="number" min="20" max="4000" class="inp" placeholder="Auto"></div></div>' +
    '<label class="lbl" for="fitSel">When size is fixed</label><select id="fitSel" class="inp"><option value="cover">Crop to fill</option><option value="contain">Keep full image (white padding)</option></select>' +
    (cfg.clean ? '<label class="chk"><input type="checkbox" id="cleanChk" checked> Clean background (make paper white)</label>' : '') +
    '</details>' +
    '<div id="result" class="hidden"><div class="preview"><img id="prev" alt="Preview"></div>' +
    '<div class="stats"><div><span>Original</span><b id="origKB">-</b></div><div id="newBox"><span>Download</span><b id="newKB">-</b></div><div><span>Pixels</span><b id="pxTxt">-</b></div></div>' +
    '<div id="note" class="note"></div></div>' +
    '<button id="dlBtn" class="btn-download" disabled><i class="bi bi-download"></i> Download ' + cfg.label + '</button>' +
    '</div>';

  var $ = function (id) { return document.getElementById(id); };
  var fileIn = $('file'), sizeSel = $('sizeSel'), wIn = $('wIn'), hIn = $('hIn'), fitSel = $('fitSel'),
      cleanChk = $('cleanChk'), presetSel = $('presetSel'), dlBtn = $('dlBtn');
  var img = null, outBlob = null, runId = 0, timer = null, minKB = 0, maxKB = cfg.defaultSize, active = null, origName = '';
  fitSel.value = cfg.fit || 'cover';

  function setSizeOption(kb) {
    var found = false;
    for (var i = 0; i < sizeSel.options.length; i++) if (+sizeSel.options[i].value === kb) found = true;
    if (!found) {
      var op = document.createElement('option'); op.value = kb; op.textContent = kb + ' KB';
      var placed = false;
      for (var j = 0; j < sizeSel.options.length; j++) if (+sizeSel.options[j].value > kb) { sizeSel.insertBefore(op, sizeSel.options[j]); placed = true; break; }
      if (!placed) sizeSel.appendChild(op);
    }
    sizeSel.value = kb;
  }

  function schedule() { clearTimeout(timer); timer = setTimeout(run, 300); }

  async function run() {
    if (!img) return;
    var id = ++runId;
    dlBtn.disabled = true; outBlob = null;
    $('newKB').textContent = '...'; $('pxTxt').textContent = '...';
    $('note').className = 'note'; $('note').textContent = 'Processing...';
    try {
      var r = await D.compress(img, {
        maxKB: maxKB, minKB: minKB, w: +wIn.value || 0, h: +hIn.value || 0, fit: fitSel.value,
        bg: '#ffffff', maxSide: cfg.maxSide || 1600, clean: !!(cleanChk && cleanChk.checked)
      });
      if (id !== runId) return;
      if (!r.ok) {
        $('newKB').textContent = '-'; $('pxTxt').textContent = r.w + '\u00D7' + r.h;
        $('note').className = 'note warn';
        $('note').textContent = 'Could not reach ' + maxKB + ' KB at ' + r.w + '\u00D7' + r.h + ' px. Clear the width/height boxes (or pick a bigger KB) and try again.';
        return;
      }
      outBlob = r.blob;
      $('prev').src = URL.createObjectURL(r.blob);
      $('newKB').textContent = D.kb(r.blob.size);
      $('pxTxt').textContent = r.w + '\u00D7' + r.h;
      var under = r.blob.size < maxKB * 1000;
      $('newBox').className = under ? 'ok' : '';
      $('note').className = 'note ok';
      $('note').textContent = '\u2714 Ready! File is below ' + maxKB + ' KB' + (minKB ? ' (and above the ' + minKB + ' KB minimum)' : '') + '.' +
        (r.padded ? ' Tiny photo, so we added invisible padding bytes to reach the minimum size.' : '');
      dlBtn.disabled = false;
    } catch (e) {
      $('note').className = 'note warn'; $('note').textContent = e.message || 'Something went wrong. Try another photo.';
    }
  }

  fileIn.addEventListener('change', async function () {
    var f = fileIn.files && fileIn.files[0]; if (!f) return;
    origName = f.name.replace(/\.[^.]+$/, '');
    try {
      img = await D.loadImage(f);
      $('result').classList.remove('hidden');
      $('prev').src = img._url;
      $('origKB').textContent = D.kb(f.size);
      $('newKB').textContent = '...'; $('pxTxt').textContent = '...';
      run();
    } catch (e) { alert(e.message); }
  });

  sizeSel.addEventListener('change', function () {
    maxKB = +sizeSel.value;
    minKB = (active && active.min && active.min < maxKB) ? active.min : 0;
    schedule();
  });
  [wIn, hIn].forEach(function (el) {
    el.addEventListener('input', function () {
      if (active) { active = null; minKB = 0; if (presetSel) { presetSel.value = ''; $('presetHint').textContent = ''; } }
      schedule();
    });
  });
  fitSel.addEventListener('change', schedule);
  if (cleanChk) cleanChk.addEventListener('change', schedule);

  if (presetSel) presetSel.addEventListener('change', function () {
    if (presetSel.value === '') { active = null; minKB = 0; wIn.value = ''; hIn.value = ''; $('presetHint').textContent = ''; schedule(); return; }
    active = presets[+presetSel.value];
    wIn.value = active.w; hIn.value = active.h; fitSel.value = active.fit || 'cover';
    maxKB = active.max; minKB = active.min || 0; setSizeOption(maxKB);
    $('presetHint').textContent = 'Target: ' + (active.min ? active.min + '\u2013' : 'below ') + active.max + ' KB, ' + active.w + '\u00D7' + active.h + ' px. Always match this with your official notification.';
    schedule();
  });

  dlBtn.addEventListener('click', function () {
    if (!outBlob) return;
    D.download(outBlob, (cfg.prefix || 'photo') + '-' + maxKB + 'kb.jpg');
  });
}
