// Builds the site: legacy/ (the original pages, untouched) -> docs/ (what GitHub Pages serves).
// Run: npm install && npm run build. All links are relative, so docs/index.html also opens straight from disk.
import * as cheerio from 'cheerio';
import fs from 'node:fs';
import path from 'node:path';
const ROOT = path.resolve(import.meta.dirname, '..');
const L = path.join(ROOT, 'legacy'), OUT = path.join(ROOT, 'docs');
fs.mkdirSync(path.join(OUT, 'assets'), { recursive: true });

const EMAIL = 'bruce.janz@ucf.edu';
const WAYBACK = 'https://web.archive.org/web/2008/';
// links.json: what the December 2026 link check found. now = new address, copy = saved Internet Archive copy, gone = neither. Links not listed are left alone.
const LINKS = JSON.parse(fs.readFileSync(path.join(ROOT, 'links.json'), 'utf8'));
// additions.json: entries added to the bibliography since 2009. They are merged into both versions; legacy/ stays as it was.
const ADD = JSON.parse(fs.readFileSync(path.join(ROOT, 'additions.json'), 'utf8'));
const OLD = 'http://pegasus.cc.ucf.edu/~janzb/';

// The old home page was one long list. Each of its headings is now a page.
const GUIDE = [
  ['introductions', /^General Introductory/, 'Introductions'], ['primary-texts', /^Boehme Primary/, 'Primary texts'],
  ['text-archives', /^Text Archives/, 'Text archives'], ['secondary-sources', /^Boehme Secondary/, 'Secondary sources'],
  ['images', /^Images Connected/, 'Images'], ['esoterica-images', /^Boehme Images on/, 'Images on the Esoterica site'],
  ['related-thinkers', /^Related Thinkers/, 'Related thinkers and movements'], ['related-pages', /^Related Useful/, 'Related pages'], ['miscellaneous', /^Miscellaneous/, 'Miscellaneous'],
];
const GROUPS = [
  { id: 'texts', title: 'Texts and translations', pages: { boehmemystmag: 'Mysterium Magnum, introduction and chapter 1, translated by Bruce Janz', sigrer1: 'The Signature of All Things, chapter 1' } },
  { id: 'bib', title: 'Bibliography', pages: { boehmebib: 'By period and type', boehmebibsingle: 'Alphabetical' } },
  { id: 'web', title: 'Guide to the web', pages: Object.fromEntries(GUIDE.map(([s, , l]) => [s, l])) },
];
const NOTES = { boehmemystmag: 'Bruce Janz’s translation from the German.',
  boehmebib: 'Compiled to 2009; additions made December 2026. The same entries are also listed <a href="boehmebibsingle.html">alphabetically</a>. The additions draw on the <a href="https://www.jacob-boehme.org/de/Forschung.html">research bibliography</a> of the Internationale Jacob-Böhme-Gesellschaft.',
  boehmebibsingle: 'Compiled to 2009; additions made December 2026. The same entries are also listed <a href="boehmebib.html">by period and type</a>. The additions draw on the <a href="https://www.jacob-boehme.org/de/Forschung.html">research bibliography</a> of the Internationale Jacob-Böhme-Gesellschaft.' };
const TITLES = { boehmemystmag: 'Mysterium Magnum: introduction and chapter 1', sigrer1: 'The Signature of All Things (Signatura Rerum): chapter 1', boehmebib: 'Jacob Boehme bibliography', boehmebibsingle: 'Jacob Boehme bibliography, alphabetical' };

const read = (f) => new TextDecoder('windows-1252').decode(fs.readFileSync(path.join(L, f)));
const sq = (s) => s.replace(/[\s\u00a0]+/g, ' ').trim();
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const has = (s) => GROUPS.some((g) => g.pages[s]);

function hrefFor(raw) {
  const h = raw.replace(/\s+/g, '').trim();
  if (/^mailto:/i.test(h)) return /janz/i.test(h) ? { href: 'mailto:' + EMAIL } : { drop: true };
  const own = h.match(/^https?:\/\/(?:pegasus\.cc\.ucf\.edu|www\.augustana\.(?:ab\.)?ca)\/~janzb\/?(.*)$/i);
  const local = own ? own[1] : /^[a-z]+:/i.test(h) ? null : h;
  if (local === null) return /^(https?|ftp):/i.test(h) ? { href: raw.trim().replace(/\s+/g, ''), ext: true } : (console.warn('odd', raw), { drop: true });
  if (/^wienrund/.test(local)) return { withheld: true }; // hosted on the old site, not included here
  if (/^boehmepic/.test(local)) return { href: 'images.html#portrait' };
  const s = local.replace(/\.$/, '').replace(/^.*\//, '').replace(/\.html?$/, '');
  if (has(s)) return { href: s + '.html' };
  if (/mysticism/.test(local)) return { href: WAYBACK + OLD + 'mysticism/' };
  if (/^(boehme\/)?home\.html?$|^boehme\/?$/.test(local)) return { href: 'index.html' };
  if (/^\.\.\/?(home\.html)?$/.test(local) || local === '') return { href: 'https://brucejanz.github.io/' };
  console.warn('unresolved', raw); return { drop: true };
}

// Puts new entries where they fit best among the old ones, which are not in strict alphabetical order.
const sortKey = (t) => sq(t.replace(/<[^>]+>/g, '')).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ł/g, 'l').replace(/ß/g, 'ss').toLowerCase().replace(/&amp;/g, '&').replace(/[^a-z0-9 .,&]/g, '');
// Surname, then given names, then title without its first article.
const parts2 = (t) => { const k = sortKey(t), m = k.match(/^(.*?[a-z]{2,})\.\s*(.*)$/) || [0, k, '']; return [m[1].split(',')[0].trim(), m[1].split(',').slice(1).join(' ').replace(/[^a-z ]/g, '').replace(/\b(eds?|von|van)\b/g, '').replace(/\s+/g, ' ').trim(), m[2].replace(/[^a-z0-9 ]/g, '').replace(/^(the|a|an|die|der|das|le|la|il)\s+/, '')]; };
const cmp = (a, b) => a[0].localeCompare(b[0], 'en') || a[1].localeCompare(b[1], 'en') || a[2].localeCompare(b[2], 'en');
function merge($, lis, entries) {
  const old = lis.map((e) => parts2($(e).html())), slots = new Map();
  for (const x of entries.map((e) => [parts2(e), e]).sort((a, b) => cmp(a[0], b[0]))) {
    let bad = old.filter((o) => cmp(o, x[0]) < 0).length, best = bad, at = 0;
    old.forEach((o, i) => { bad += cmp(o, x[0]) > 0 ? 1 : cmp(o, x[0]) < 0 ? -1 : 0; if (bad <= best) { best = bad; at = i + 1; } });
    slots.set(at, (slots.get(at) || '') + `<li>${x[1]}</li>`);
  }
  for (const [at, h] of slots) at ? $(lis[at - 1]).after(h) : $(lis[0]).before(h);
}
const top = ($, sel) => $(sel).toArray().filter((e) => !$(e).parents('li').length);

const seen = new Set();
const report = [], index = [], pages = {};
const slugify = (n) => n.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\(.*$/, '').replace(/[^A-Za-z]+/g, '-').replace(/^-|-$/g, '');

function convert(slug, $, title) {
  $('head,select,script,style,input,title,meta,link').remove();
  $('body').find('*').addBack().contents().each((_, n) => {
    if (n.type === 'text' && n.data.includes('@')) n.data = n.data.replace(/janzb@[\w.]*\w/gi, EMAIL);
  });
  $('img').remove();
  // Footer links back to pages that no longer exist
  $('a').each((_, e) => { if (/^(B\. Janz Home Page|Boehme Resource Page|Boehme Page|Back to Boehme Page|Mysticism Page)$/.test(sq($(e).text())) || (/^mailto/i.test($(e).attr('href') || '') && !sq($(e).text()))) $(e).remove(); });
  $('font,span,center,form').each((_, e) => { $(e).replaceWith($(e).contents()); });
  $('table').get().reverse().forEach((e) => { const f = $('<div></div>'); $(e).find('td,th').each((_, c) => { f.append($('<div></div>').append($(c).contents())); }); $(e).replaceWith(f); });

  // Headings
  $('h1,h2,h3,h4,h5,h6').each((_, e) => { if (!sq($(e).text())) $(e).remove(); });
  const lv = [...new Set($('h1,h2,h3,h4,h5,h6').get().map((e) => e.name))].sort();
  $('h1,h2,h3,h4,h5,h6').each((_, e) => { e.name = 'h' + Math.min(4, 2 + lv.indexOf(e.name)); });
  if (slug === 'primary-texts') $('h2,h3').each((_, e) => { e.name = 'h2'; });
  // Subheadings that were only bold italic paragraphs
  if (slug === 'primary-texts') $('p').each((_, e) => { const p = $(e); if (sq(p.text()) && p.next().is('ul')) { e.name = 'h2'; p.text(sq(p.text())); } });
  const jump = [];
  if (slug === 'related-thinkers') $('h2').each((_, e) => { const n = sq($(e).text()), id = slugify(n); $(e).attr('id', id); jump.push([id, n.replace(/\s*\(.*$/, '')]); });
  if (slug === 'boehmebib') $('h2').each((_, e) => { const n = sq($(e).text()); const id = n.replace(/[^\w]+/g, '-').toLowerCase().replace(/-$/, ''); $(e).attr('id', id); jump.push([id, n]); });

  let ext = 0;
  $('a').each((_, e) => {
    const a = $(e), raw = a.attr('href'), name = a.attr('name');
    for (const k of Object.keys(e.attribs)) a.removeAttr(k);
    if (!raw) { if (name) a.attr('id', name); else a.replaceWith(a.contents()); return; }
    const r = hrefFor(raw);
    if (r.withheld) { a.after(' <span class="withheld">(not included in this archive)</span>'); a.replaceWith(a.contents()); return; }
    if (r.drop || !sq(a.text())) { a.replaceWith(a.contents()); return; }
    const [page, spot] = r.href.split('#'), l = (r.ext && LINKS[page]) || {}, at = spot ? '#' + spot : '';
    if (r.ext) seen.add(page);
    if (l.gone) { ext++; a.after(' <span class="gone">(no longer available)</span>'); a.replaceWith(a.contents()); return; }
    if (l.copy) {
      ext++; a.attr({ href: l.copy + at, class: 'saved', title: `Copy saved by the Internet Archive in ${l.copy.slice(28, 32)}. Original address: ${r.href}` });
      return;
    }
    a.attr('href', l.now ?? r.href);
    if (r.ext) { ext++; a.after($('<a class="arch"></a>').attr({ href: WAYBACK + r.href, title: 'Look for an archived copy', 'aria-label': `Archived copy of ${sq(a.text())}` })); }
  });
  $('body *').each((_, e) => { for (const k of Object.keys(e.attribs || {})) if (!['href', 'id', 'class', 'title', 'aria-label'].includes(k)) $(e).removeAttr(k); });
  $('strong strong,b b,b strong,strong b,i i,em em,i em,em i').each((_, e) => { $(e).replaceWith($(e).contents()); });
  $('div').get().reverse().forEach((e) => { $(e).replaceWith($(e).contents()); });
  for (let i = 0; i < 6; i++) $('p').each((_, e) => { if ($(e).children('p,div,ul,ol,h2,h3,h4,hr,blockquote').length) $(e).replaceWith($(e).contents()); });
  for (let i = 0; i < 3; i++) $('p,b,strong,i,em,u,li,h2,h3,h4,sup').each((_, e) => { if (!sq($(e).text()) && !$(e).find('hr,a[id]').length) $(e).replaceWith(/\s/.test($(e).text()) ? ' ' : ''); });
  let html = $('body').html().replace(/(<br>\s*){2,}/g, '<br>').replace(/(<hr>\s*)+/g, '<hr>').replace(/(<br>\s*)+(?=<\/?(ul|li|h\d|hr|p))/g, '').replace(/^(\s|<hr>|<br>|\[|\])+|(\s|<hr>|<br>)+$/g, '').replace(/(<p>(?:<(?:b|strong|i|em)>)?)\s*(?:<br>\s*)+/g, '$1');

  if (/^boehmebib/.test(slug)) {
    const $a = cheerio.load(html, null, false), eds = ADD.editions.map((e) => e.entry);
    if (slug === 'boehmebibsingle') merge($a, top($a, 'li'), [...eds, ...ADD.books, ...ADD.articles, ...ADD['missing from the alphabetical version in 2009']].map((e) => e.replace(/<\/?i>/g, ''))); // titles are plain on this page, as in the original
    else {
      const under = (re) => { const h = $a('h2,h3').toArray().find((e) => re.test(sq($a(e).text()))); return $a(h).nextUntil('h2,h3').find('li').addBack('li').toArray().filter((e) => !$a(e).parents('li').length); };
      const A = under(/^A\. Editions/);
      for (const e of [...ADD.editions].reverse()) $a(e.after ? A.find((x) => $a(x).text().includes(e.after)) : A.at(-1)).after(`<li>${e.entry}</li>`);
      merge($a, under(/^Books, Dissertations.*1901/), ADD.books); merge($a, under(/^Articles.*1901/), ADD.articles);
    }
    html = $a.html();
  }
  if (slug === 'boehmebibsingle') {
    const $2 = cheerio.load(html, null, false);
    const lis = $2('ol > li,ul > li').toArray().filter((e) => !$2(e).parents('li').length);
    const first = lis.map((e) => sq($2(e).text()).normalize('NFD').charAt(0).toUpperCase());
    // A letter starts where most of the next few entries share it, so one misfiled entry can't throw it off.
    for (const c of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') {
      const all = first.filter((x) => x === c).length; if (!all) continue;
      const k = first.findIndex((x, n) => x === c && first.slice(n, n + Math.min(4, all)).filter((y) => y === c).length >= Math.min(3, all) && !/^n\.a/.test(sq($2(lis[n]).text())));
      if (k > -1) { $2(lis[k]).attr('id', 'letter-' + c); jump.push(['letter-' + c, c]); }
    }
    html = $2.html().replace(/<h2>\s*(<\w+>)?Single-File Edition(<\/\w+>)?\s*<\/h2>/, '');
  }
  // Search entries (the alphabetical bibliography repeats the other one, so it is left out)
  if (slug !== 'boehmebibsingle') { const $3 = cheerio.load(html, null, false); $3('.arch,.gone').remove();
    $3('li,p,h2[id]').each((_, e) => { const c = $3(e).clone(); c.find('li,p').remove(); const t = sq(c.text()); if (t.length > 3) { if (slug === 'boehmebib' && e.name === 'li') $3(e).attr('id', 'e' + index.length); index.push([slug, t, $3(e).attr('id') || $3(e).prevAll('h2[id]').first().attr('id') || $3(e).parent().prevAll('h2[id]').first().attr('id') || '']); } });
    if (slug === 'boehmebib') { const $4 = cheerio.load(html, null, false); let k = index.findIndex((r) => r[0] === slug); $4('li,p,h2[id]').each((_, e) => { const c = $4(e).clone(); c.find('li,p,.arch,.gone').remove(); if (sq(c.text()).length > 3) { if (e.name === 'li') $4(e).attr('id', 'e' + k); k++; } }); html = $4.html(); } }
  report.push({ slug, words: sq(cheerio.load(html)('body').text()).split(' ').length, ext });
  pages[slug] = { title, html, jump };
}

// Single pages
for (const s of Object.keys(TITLES)) {
  const $ = cheerio.load(read(s + '.htm'));
  if (s === 'sigrer1') $('h1').remove();
  if (s === 'boehmemystmag') $('h2').first().remove();
  convert(s, $, TITLES[s]);
}
// The old home page, split at its headings
const home = read('home.html');
const parts = home.split(/(?=<H2)/i);
const intro = cheerio.load(parts.shift());
for (const part of parts) {
  const $ = cheerio.load(part); const h = sq($('h2').first().text());
  const g = GUIDE.find(([, re]) => re.test(h)); if (!g) throw new Error('no page for ' + h);
  $('h2').first().remove();
  if (g[0] === 'related-pages') $('body').contents().each((_, n) => { if (n.type === 'text' && /Page address/.test(n.data)) n.data = ''; });
  convert(g[0], $, h);
}

// ---------- templates ----------
const list = (g, cur) => Object.entries(g.pages).map(([s, l]) => `<li><a href="${s}.html"${s === cur ? ' aria-current="page"' : ''}>${esc(l)}</a></li>`).join('');
const nav = (cur) => `<nav id="sections" class="sections" aria-label="All sections">${GROUPS.map((g) => `<section class="g-${g.id}"><h2>${g.title}</h2><ul>${list(g, cur)}</ul></section>`).join('')}</nav>`;
const shell = (title, body, home) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title ? esc(title) + ' | ' : ''}Jacob Boehme Resources</title>
<meta name="description" content="${title ? esc(title) + ': from the' : 'An'} archive of Jacob Boehme Resources: a bibliography, translations and a guide to the web, compiled by Bruce B. Janz.">
<meta name="author" content="Bruce B. Janz">
<link rel="stylesheet" href="assets/style.css">
</head>
<body${home ? ' class="home"' : ''}>
<a class="skip" href="#main">Skip to content</a>
<header class="banner"><div class="wrap">
${home ? '<div><h1><span class="fr">Jacob Boehme</span> Resources</h1>\n<p>Compiled by Bruce B. Janz</p></div>\n<img class="diagram" src="assets/frontispiece.svg" width="295" height="492" alt="Engraved diagram: a tall lozenge joins God, at the top, to Man, at the foot, with Christ at the centre between Faith, Grace, Heaven, Sense, Nature and Earth.">' : '<p class="site"><a href="index.html"><span class="fr">Jacob Boehme</span> Resources</a></p>\n<p class="tools"><a href="index.html#search">Search</a> <a href="#sections">All sections</a></p>'}
</div></header>
${body}
<footer><div class="wrap">
<p>Compiled by <a href="https://brucejanz.github.io/">Bruce B. Janz</a>, Department of Philosophy, University of Central Florida. Contact: <a href="mailto:${EMAIL}">${EMAIL}</a></p>
<p>This archive keeps the original wording of the pages in a new layout. Researchers and students are welcome to use it; please credit the author. See also <a href="https://brucejanz.github.io/African-Philosophy/">African Philosophy Resources</a> and <a href="https://brucejanz.github.io/Place-and-Space/">Research on Place and Space</a>.</p>
</div></footer>
</body>
</html>
`;
fs.copyFileSync(path.join(L, 'boehme.gif'), path.join(OUT, 'assets/portrait-1.gif'));
fs.copyFileSync(path.join(L, 'boehme4.gif'), path.join(OUT, 'assets/portrait-2.gif'));
pages.images.html = `<div class="figs" id="portrait"><img src="assets/portrait-1.gif" width="310" height="454" alt="Portrait of Jacob Boehme with long hair, a pointed beard and a white collar"><img src="assets/portrait-2.gif" width="185" height="260" alt="Woodcut-style portrait of an older Jacob Boehme, lettered with his name"></div>\n` + pages.images.html;
// The bibliography's long introduction opens on request, so the entries and filter come first.
// The paragraph giving the bibliography's old UCF addresses is replaced with its current ones.
const HERE = 'https://brucejanz.github.io/Jacob-Boehme/';
const located = (s) => { const [self, other, what] = s === 'boehmebib' ? ['boehmebib', 'boehmebibsingle', 'the alphabetical version (all entries in one long list)'] : ['boehmebibsingle', 'boehmebib', 'the version broken down by period and type of publication (books, articles)'];
  const a = (f) => `<a href="${f || 'index'}.html">${HERE}${f ? f + '.html' : ''}</a>`;
  return `<p>This bibliography is located at ${a(self)}. If you wish to use ${what}, go to ${a(other)}. Both are part of a larger site called Jacob Boehme Resources, at ${a('')}.</p>`; };
const about = (html, tools, s) => {
  const at = html.search(/<h2|<ul|<ol/);
  const words = html.slice(0, at).replace(/^(?:<[^>]+>|\s)*Jacob Boehme Bibliography\s*(?:<\/\w+>\s*)*/, '').replace(/^(\s|<hr>|<h2[^>]*>Single-File Edition<\/h2>)+/, '').replace(/<\/?p>/g, '<br>').split(/(?:<br>|<hr>)\s*/).filter((t) => sq(t.replace(/<[^>]+>/g, ''))).map((t) => `<p>${t}</p>`).join('\n');
  const now = words.replace(/<p>This bibliography is located at[\s\S]*?<\/p>/, () => located(s));
  if (now === words) throw new Error('address paragraph not found in ' + s);
  const dated = now.replace(/(©|&copy;) Bruce B\. Janz, 2009\./, '© Bruce B. Janz, 2009, 2026.').replace(/Edition: (\d+ \w+ 2009)/, 'Edition: December 2026 (first compiled to $1)');
  if (!dated.includes('2009, 2026.') || !dated.includes('Edition: December 2026')) throw new Error('edition or copyright line not found in ' + s);
  return `<details class="about"><summary>About this bibliography</summary>${dated}</details>\n${tools}\n${html.slice(at)}`;
};
for (const [s, p] of Object.entries(pages)) {
  const letters = s === 'boehmebibsingle';
  const jump = p.jump.length > 5 ? `<nav class="jump${letters ? '' : ' long'}" aria-label="Jump to">${p.jump.map(([i, n]) => `<a href="#${i}">${esc(n)}</a>`).join(' ')}</nav>` : '';
  const j = s === 'related-thinkers' ? `<details class="jumpbox"><summary>Jump to a name or movement</summary>${jump}</details>` : jump;
  const bib = /^boehmebib/.test(s);
  const filter = bib ? '<div class="filter"><label for="f">Show only entries with</label><input id="f" type="search" autocomplete="off" placeholder="A name, word or year"><p id="fc" aria-live="polite"></p></div>' : '';
  fs.writeFileSync(path.join(OUT, `${s}.html`), shell(p.title, `<div class="wrap cols"><main id="main" class="content p-${s}${bib ? ' bib' : ''}"><h1>${esc(p.title)}</h1>
${NOTES[s] ? `<p class="note">${NOTES[s]}</p>` : ''}${bib ? '' : j}
${bib ? about(p.html, filter + j, s) : p.html}</main>${nav(s)}</div>${bib ? '<script src="assets/filter.js"></script>' : ''}`));
}
const paras = intro('p').toArray().map((e) => sq(intro(e).text()));
const lead = paras.find((t) => /^This page collects/.test(t)) ?? sq(intro('body').text()).match(/This page collects.*?email address below\./)[0];
const german = sq(intro('body').text()).match(/Falls Sie mehr.*?Deutsch\."/)[0];
fs.writeFileSync(path.join(OUT, 'index.html'), shell('', `<main id="main" class="wrap">
<div class="intro"><div class="words"><p>${esc(lead)}</p><p lang="de">${esc(german)}</p><p class="by">Bruce B. Janz. Last updated 24 October 2016.</p></div>
<div class="note"><h2>This site is an archive</h2>
<p>Bruce Janz began these pages at Augustana and moved them with him to the University of Central Florida. The guide to the web was last revised in 2016 and is kept as a record. The bibliography was compiled to 2009, with additions made in December 2026.</p>
<p>The outside links were checked in December 2026. Where a page has gone, its title now opens a copy saved by the Internet Archive and is marked <span class="saved"></span>. Beside the other links, the <span class="arch demo" role="img" aria-label="archive"></span> looks for an archived copy.</p></div></div>
<form id="search" class="search" role="search" onsubmit="return false"><label for="q">Search all the pages</label><input id="q" type="search" autocomplete="off" placeholder="A name, title or subject"><div id="results" aria-live="polite"></div></form>
${nav('')}</main>
<script src="assets/search-data.js"></script><script src="assets/search.js"></script>`, true));
const labels = Object.fromEntries(GROUPS.flatMap((g) => Object.entries(g.pages)));
labels.boehmebib = 'Bibliography';
fs.writeFileSync(path.join(OUT, 'assets/search-data.js'), `window.SITE_INDEX=${JSON.stringify({ labels, entries: index })};`);
for (const f of fs.readdirSync(path.join(ROOT, 'assets'))) fs.copyFileSync(path.join(ROOT, 'assets', f), path.join(OUT, 'assets', f));
fs.writeFileSync(path.join(OUT, '.nojekyll'), '');
for (const u of Object.keys(LINKS)) if (!seen.has(u)) console.warn('links.json entry not used:', u);
console.table(report);
