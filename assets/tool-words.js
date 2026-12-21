/* Words Editor - type text, download as PDF / Word (.docx) / Text */
function initWords() {
  var root = document.getElementById('tool');
  root.innerHTML =
    '<div class="card">' +
    '<div class="tb"><div><label class="lbl" for="fn">File name</label><input id="fn" class="inp" value="my-document" maxlength="60"></div>' +
    '<div><label class="lbl" for="fs">Font size</label><select id="fs" class="inp"><option>12</option><option selected>14</option><option>16</option><option>18</option><option>20</option></select></div></div>' +
    '<label class="lbl" for="txt">Type or paste your text here</label>' +
    '<textarea id="txt" class="inp editor" placeholder="Type here... (Tamil or English)" spellcheck="true"></textarea>' +
    '<div class="counts" id="cnt">0 words &bull; 0 characters &bull; Auto-saved in this phone</div>' +
    '<div class="dl3" style="margin-top:12px">' +
    '<button class="btn-download" id="bPdf"><i class="bi bi-file-earmark-pdf-fill"></i> PDF</button>' +
    '<button class="btn-download" id="bDoc"><i class="bi bi-file-earmark-word-fill"></i> Word</button>' +
    '<button class="btn-download" id="bTxt"><i class="bi bi-file-earmark-text-fill"></i> Text</button></div>' +
    '<div class="grid2" style="margin-top:12px"><button class="btn light" id="bCopy"><i class="bi bi-clipboard"></i> Copy</button><button class="btn light" id="bClr"><i class="bi bi-trash"></i> Clear</button></div>' +
    '<div id="note" class="note"></div></div>';

  var $ = function (id) { return document.getElementById(id); };
  var txt = $('txt'), KEY = 'deplo_words_text';
  try { txt.value = localStorage.getItem(KEY) || ''; } catch (e) {}

  function counts() {
    var t = txt.value.trim(), w = t ? t.split(/\s+/).length : 0;
    $('cnt').innerHTML = w + ' words &bull; ' + txt.value.length + ' characters &bull; Auto-saved in this phone';
  }
  txt.addEventListener('input', function () { counts(); try { localStorage.setItem(KEY, txt.value); } catch (e) {} });
  counts();

  function name(ext) { var n = ($('fn').value || 'my-document').replace(/[^\w\- ]+/g, '').trim() || 'my-document'; return n + '.' + ext; }
  function msg(cls, t) { $('note').className = 'note ' + cls; $('note').textContent = t; }
  function need() { if (!txt.value.trim()) { msg('warn', 'First type some text.'); return false; } return true; }

  $('bTxt').addEventListener('click', function () {
    if (!need()) return;
    D.download(new Blob(['\uFEFF' + txt.value], { type: 'text/plain;charset=utf-8' }), name('txt')); msg('ok', '\u2714 Text file downloaded.');
  });

  function esc(s) { return s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  $('bDoc').addEventListener('click', async function () {
    if (!need()) return;
    if (!window.JSZip) { msg('warn', 'Library is still loading. Check internet and try again.'); return; }
    var sz = +$('fs').value * 2, XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
    var paras = txt.value.replace(/\r/g, '').split('\n').map(function (l) {
      return l.trim() === '' && l === '' ? '<w:p/>' : '<w:p><w:r><w:rPr><w:sz w:val="' + sz + '"/><w:szCs w:val="' + sz + '"/></w:rPr><w:t xml:space="preserve">' + esc(l) + '</w:t></w:r></w:p>';
    }).join('');
    var zip = new JSZip();
    zip.file('[Content_Types].xml', XML + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>');
    zip.file('_rels/.rels', XML + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
    zip.file('word/document.xml', XML + '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' + paras + '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr></w:body></w:document>');
    var blob = await zip.generateAsync({ type: 'blob', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
    D.download(blob, name('docx')); msg('ok', '\u2714 Word file downloaded.');
  });

  $('bPdf').addEventListener('click', async function () {
    if (!need()) return;
    if (!window.jspdf) { msg('warn', 'PDF library is still loading. Check internet and try again.'); return; }
    var fs = +$('fs').value, text = txt.value.replace(/\r/g, ''), latin = /^[\x00-\x7F\u00A0-\u00FF]*$/.test(text);
    var pdf = new jspdf.jsPDF({ unit: 'mm', format: 'a4', compress: true });
    if (latin) {
      pdf.setFont('helvetica', 'normal'); pdf.setFontSize(fs);
      var lines = pdf.splitTextToSize(text, 170), lh = fs * 0.3528 * 1.45, y = 20;
      lines.forEach(function (ln) {
        if (y > 277) { pdf.addPage(); y = 20; }
        pdf.text(ln, 20, y); y += lh;
      });
    } else {
      /* Tamil / other languages: draw the text with the browser's own fonts, then place pages in the PDF */
      var W = 1240, H = 1754, M = 118, px = Math.round(fs * 150 / 72), lh2 = Math.round(px * 1.5);
      var font = px + 'px "Noto Sans Tamil","Latha","Nirmala UI","Tamil Sangam MN",system-ui,sans-serif';
      var c = document.createElement('canvas'); c.width = W; c.height = H; var x = c.getContext('2d');
      x.font = font; var lines2 = [];
      text.split('\n').forEach(function (para) {
        if (!para) { lines2.push(''); return; }
        var words = para.split(' '), cur = '';
        words.forEach(function (w) {
          var t = cur ? cur + ' ' + w : w;
          if (x.measureText(t).width <= W - 2 * M) { cur = t; return; }
          if (cur) lines2.push(cur);
          cur = w;
          while (x.measureText(cur).width > W - 2 * M) {
            var k = cur.length; while (k > 1 && x.measureText(cur.slice(0, k)).width > W - 2 * M) k--;
            lines2.push(cur.slice(0, k)); cur = cur.slice(k);
          }
        });
        lines2.push(cur);
      });
      var perPage = Math.floor((H - 2 * M) / lh2), pages = Math.max(1, Math.ceil(lines2.length / perPage));
      for (var p = 0; p < pages; p++) {
        x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); x.fillStyle = '#000'; x.font = font; x.textBaseline = 'top';
        lines2.slice(p * perPage, (p + 1) * perPage).forEach(function (ln, i) { x.fillText(ln, M, M + i * lh2); });
        if (p) pdf.addPage();
        pdf.addImage(c.toDataURL('image/jpeg', 0.88), 'JPEG', 0, 0, 210, 297, undefined, 'FAST');
      }
    }
    D.download(pdf.output('blob'), name('pdf')); msg('ok', '\u2714 PDF downloaded.');
  });

  $('bCopy').addEventListener('click', function () {
    txt.select();
    try { navigator.clipboard.writeText(txt.value).then(function () { msg('ok', '\u2714 Copied.'); }, function () { document.execCommand('copy'); msg('ok', '\u2714 Copied.'); }); }
    catch (e) { document.execCommand('copy'); msg('ok', '\u2714 Copied.'); }
  });
  $('bClr').addEventListener('click', function () {
    if (txt.value && !confirm('Clear all text?')) return;
    txt.value = ''; counts(); try { localStorage.removeItem(KEY); } catch (e) {} msg('', '');
  });
}
