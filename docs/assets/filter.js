(function () {
  var f = document.getElementById('f'), c = document.getElementById('fc');
  var fold = function (s) { return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); };
  var first = document.querySelector('.filter'), items = [];
  document.querySelectorAll('main.bib li').forEach(function (li) { if (first.compareDocumentPosition(li) & 4) items.push([li, fold(li.textContent)]); });
  f.addEventListener('input', function () {
    var w = fold(f.value).split(/\s+/).filter(Boolean), n = 0;
    items.forEach(function (i) { var ok = w.every(function (x) { return i[1].indexOf(x) > -1; }); if (ok) n++; i[0].hidden = !ok; });
    items.forEach(function (i) { if (!i[0].hidden) { var p = i[0].parentNode.closest('li'); if (p) p.hidden = false; } });
    // While filtering, put away headings with nothing under them, the rules and the jump links.
    document.querySelectorAll('.bib > hr, .bib > .jump').forEach(function (e) { e.hidden = !!w.length; });
    document.querySelectorAll('.bib > h2').forEach(function (h) {
      var any = false; for (var e = h.nextElementSibling; e && e.tagName !== 'H2'; e = e.nextElementSibling) if (e.querySelector('li:not([hidden])')) any = true;
      h.hidden = !!w.length && !any;
    });
    c.textContent = w.length ? (n ? n + (n === 1 ? ' entry' : ' entries') : 'No entries match. Try a surname or a single word.') : '';
  });
})();
