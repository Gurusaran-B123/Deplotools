/* Age calculator - current age and age on exam date */
function initAge() {
  var root = document.getElementById('tool');
  root.innerHTML =
    '<div class="card">' +
    '<label class="lbl" for="dob">Date of birth</label><input type="date" id="dob" class="inp">' +
    '<label class="lbl" for="exam">Exam / last date (age on this date)</label><input type="date" id="exam" class="inp">' +
    '<button type="button" class="btn light" id="todayBtn"><i class="bi bi-calendar-check"></i> Use today\'s date as exam date</button>' +
    '<details class="adv"><summary>Optional: check age limit</summary><div class="grid2"><div><label class="lbl" for="minA">Minimum age</label><input type="number" id="minA" class="inp" min="0" max="80" placeholder="e.g. 18"></div>' +
    '<div><label class="lbl" for="maxA">Maximum age</label><input type="number" id="maxA" class="inp" min="0" max="80" placeholder="e.g. 32"></div></div>' +
    '<p class="hint">Quick guide only. Each notification counts age and relaxations differently, so always check the official rules.</p></details>' +
    '<button type="button" class="btn" id="calc"><i class="bi bi-calculator"></i> Calculate Age</button>' +
    '<div id="out"></div></div>';

  var $ = function (id) { return document.getElementById(id); };
  function pd(s) { var a = s.split('-'); return new Date(+a[0], +a[1] - 1, +a[2]); }
  function iso(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function fmt(d) { return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }); }
  function diff(a, b) {
    var y = b.getFullYear() - a.getFullYear(), m = b.getMonth() - a.getMonth(), d = b.getDate() - a.getDate();
    if (d < 0) { m--; d += new Date(b.getFullYear(), b.getMonth(), 0).getDate(); }
    if (m < 0) { y--; m += 12; }
    return { y: y, m: m, d: d };
  }
  function txt(a) { return a.y + ' Years, ' + a.m + ' Months, ' + a.d + ' Days'; }
  var today = new Date(); today = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  $('dob').max = iso(today);

  $('todayBtn').addEventListener('click', function () { $('exam').value = iso(today); });
  $('calc').addEventListener('click', function () {
    var out = $('out');
    if (!$('dob').value) { out.innerHTML = '<p class="note warn">Please select your date of birth.</p>'; return; }
    var dob = pd($('dob').value);
    if (dob > today) { out.innerHTML = '<p class="note warn">Date of birth cannot be in the future.</p>'; return; }
    var h = '<div class="res-box"><h3>Your age today (' + fmt(today) + ')</h3><div class="big">' + txt(diff(dob, today)) + '</div></div>';
    var days = Math.round((today - dob) / 864e5);
    var nb = new Date(today.getFullYear(), dob.getMonth(), dob.getDate()); if (nb < today) nb = new Date(today.getFullYear() + 1, dob.getMonth(), dob.getDate());
    h += '<div class="res-box"><h3>Extra info</h3>Total days lived: <b>' + days.toLocaleString('en-IN') + '</b><br>Next birthday: <b>' + fmt(nb) + '</b> (' + Math.round((nb - today) / 864e5) + ' days to go)</div>';
    if ($('exam').value) {
      var ex = pd($('exam').value);
      if (ex < dob) h += '<p class="note warn">Exam date is before your date of birth.</p>';
      else {
        var a = diff(dob, ex);
        h += '<div class="res-box"><h3>Your age on exam date (' + fmt(ex) + ')</h3><div class="big">' + txt(a) + '</div>';
        var mn = $('minA').value, mx = $('maxA').value;
        if (mn !== '' || mx !== '') {
          var ok = true, why = [];
          if (mn !== '' && a.y < +mn) { ok = false; why.push('below minimum age ' + mn); }
          if (mx !== '' && a.y > +mx) { ok = false; why.push('above maximum age ' + mx); }
          h += '<p class="note ' + (ok ? 'ok' : 'warn') + '" style="margin-bottom:0">' + (ok ? '\u2714 Within the age limit you entered.' : '\u26A0 ' + why.join(', ') + '.') + ' (Check relaxation for your category in the notification.)</p>';
        }
        h += '</div>';
      }
    } else h += '<p class="hint">Select an exam date above to see your age on that day.</p>';
    out.innerHTML = h;
  });
}
