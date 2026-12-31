/* The All tools menu closes on a tap anywhere outside it, on Escape, and when you come back to the page. On its own, so nothing below can stop it. */
(function () {
  function shut(e, all) { [].forEach.call(document.querySelectorAll('details.menu[open]'), function (m) { if (all || !(e.target.closest && m.contains(e.target) && e.target !== m)) m.open = false }) }
  document.addEventListener('click', function (e) { shut(e) }, true);
  document.addEventListener('keydown', function (e) { var m = e.key === 'Escape' && document.querySelector('details.menu[open]'); if (m) { m.open = false; m.querySelector('summary').focus() } });
  window.addEventListener('pageshow', function (e) { if (e.persisted) shut(e, true) });
})();

/* NYC Now motion. Optional: nothing waits on it. Load in <head>, without defer (pagereveal fires early). */
(function () {
  'use strict';
  var d = document, still = matchMedia('(prefers-reduced-motion:reduce)');
  var ROWS = '.keys,.nn-keys,[role=radiogroup],[data-motion-keys]', READ = '#read,.nn-lcd-v,[data-motion-read]';
  var seen = new WeakMap(), dragged = -1e9, queued = 0;
  function all(s, el) { return [].slice.call((el || d).querySelectorAll(s)) }
  function css(el, k) { return getComputedStyle(el).getPropertyValue(k) }
  function box(r) { var e = d.createElement('div'); e.setAttribute('aria-hidden', 'true'); e.setAttribute('data-m-ghost', ''); e.style.cssText = 'position:absolute;margin:0;pointer-events:none;z-index:40;overflow:hidden;left:' + (r.left + scrollX) + 'px;top:' + (r.top + scrollY) + 'px;width:' + r.width + 'px;height:' + r.height + 'px'; return e }
  function move(el, from, to, ms, o) { return el.animate([from, to], Object.assign({ duration: ms, easing: css(d.documentElement, '--m-ease').trim() || 'ease-out', fill: 'both' }, o)) }
  function ms(name, or) { return parseFloat(css(d.documentElement, name)) || or }
  function shift(x, y) { return { transform: 'translate(' + x + 'px,' + y + 'px)' } }

  /* ---------- the selection glides ---------- */
  function keysOf(row) { var l = all('label>input+*', row); return l.length ? l : all(':scope>button,:scope>a,:scope>[role=radio],:scope>.nn-k', row) }
  function on(k) { var i = k.previousElementSibling; return i && i.tagName === 'INPUT' ? i.checked : k.matches('.is-on,[aria-checked=true],[aria-selected=true],[aria-pressed=true]') }
  function id(k) { var i = k.previousElementSibling; return i && i.tagName === 'INPUT' ? i.value : k.textContent }
  function glide(row, was) {
    var keys = keysOf(row), to = keys.filter(on), from = keys.filter(function (k) { return id(k) === was })[0];
    if (row._end) row._end();
    if (to.length !== 1) return void seen.delete(row);
    to = to[0]; seen.set(row, id(to));
    if (still.matches || d.hidden || was === undefined || !from || from === to) return;
    var held = keys.map(function (k) { var s = k.getAttribute('style'); k.style.transition = 'none'; return s });
    var a = from.getBoundingClientRect(), b = to.getBoundingClientRect(), s = getComputedStyle(to), dx = a.left - b.left, dy = a.top - b.top;
    var mark = box(b), words = d.createElement('div'), t = ms('--m-mid', 200);
    mark.style.background = 'var(--mark-bg,' + s.background + ')'; mark.style.borderRadius = 'var(--mark-radius,' + s.borderRadius + ')'; mark.style.boxShadow = 'var(--mark-shadow,' + s.boxShadow + ')';
    keys.forEach(function (k) {
      var r = k.getBoundingClientRect(), w = d.createElement('div'), c = getComputedStyle(k);
      w.innerHTML = k.innerHTML;
      w.style.cssText = 'position:absolute;box-sizing:border-box;left:' + (r.left - b.left) + 'px;top:' + (r.top - b.top) + 'px;width:' + r.width + 'px;height:' + r.height + 'px';
      ['display', 'place-items', 'place-content', 'gap', 'padding', 'border-width', 'font', 'font-family', 'font-size', 'font-weight', 'font-style', 'font-stretch', 'line-height', 'letter-spacing', 'white-space', 'text-align'].forEach(function (p) { w.style.setProperty(p, c.getPropertyValue(p)) });
      w.style.borderStyle = 'solid'; w.style.borderColor = 'transparent'; w.style.color = 'var(--mark-ink,' + s.color + ')';
      words.appendChild(w);
    });
    /* until the marker lands, the new key still looks unchosen */
    var plain = keys.filter(function (k) { return k !== to && !on(k) })[0];
    if (plain) { var p = getComputedStyle(plain); ['background', 'color', 'box-shadow', 'border-color'].forEach(function (n) { to.style.setProperty(n, p.getPropertyValue(n), 'important') }) }
    mark.appendChild(words); d.body.appendChild(mark);
    var run = move(mark, shift(dx, dy), shift(0, 0), t); move(words, shift(-dx, -dy), shift(0, 0), t);
    row._end = function () {
      row._end = null; run.cancel(); mark.remove();
      keys.forEach(function (k, i) { if (held[i] === null) k.removeAttribute('style'); else k.setAttribute('style', held[i]); k.style.transition = 'none'; void k.offsetWidth; k.style.transition = ''; if (!k.getAttribute('style')) k.removeAttribute('style') });
    };
    run.onfinish = row._end;
  }

  /* ---------- the answer changes ---------- */
  var PROPS = 'display position box-sizing width height margin padding border border-radius background box-shadow color font font-family font-size font-weight font-style font-stretch font-variant-numeric letter-spacing line-height text-align text-transform text-wrap white-space text-overflow overflow text-decoration list-style vertical-align flex-direction flex-wrap flex align-items justify-content justify-items align-content grid-template-columns grid-column grid-row gap fill stroke'.split(' ');
  /* a lifeless copy with its styles written in, so it can sit anywhere without ids, classes or a tab stop */
  function freeze(el) {
    var c = el.cloneNode(true), from = [el].concat(all('*', el)), to = [c].concat(all('*', c));
    to.forEach(function (n, i) {
      var s = getComputedStyle(from[i]), t = '';
      PROPS.forEach(function (p) { t += p + ':' + s.getPropertyValue(p) + ';' });
      n.removeAttribute('id'); n.removeAttribute('class'); n.removeAttribute('role'); n.removeAttribute('aria-live'); n.setAttribute('style', t + (i ? '' : 'position:static;margin:0'));
    });
    return c;
  }
  function ghost(el, copy) { var r = el.getBoundingClientRect(), g = box(r); g.style.overflow = 'visible'; g.setAttribute('inert', ''); g.appendChild(copy); d.body.appendChild(g); return g }
  var NUM = /\d+(?:,\d{3})*(?:\.\d+)?/g;
  function texts(n) { var w = d.createTreeWalker(n, 4), o = [], x; while ((x = w.nextNode())) o.push(x); return o }
  /* counts the numbers in the copy; the real text is never touched. Clock times like 12:30 are left alone. */
  function count(copy, before, t) {
    var old = (before.match(NUM) || []), i = 0, jobs = [];
    var nodes = texts(copy), total = nodes.reduce(function (a, n) { return a + (n.data.match(NUM) || []).length }, 0);
    if (total !== old.length) return 0;
    nodes.forEach(function (n) {
      var end = n.data, parts = [], at = 0, m, moves = false; NUM.lastIndex = 0;
      while ((m = NUM.exec(end))) {
        var a = +old[i++].replace(/,/g, ''), b = +m[0].replace(/,/g, ''), clock = end[m.index - 1] === ':' || end[m.index + m[0].length] === ':';
        parts.push(end.slice(at, m.index), a === b || clock ? m[0] : [a, b, (m[0].split('.')[1] || '').length, m[0].indexOf(',') > -1]); at = m.index + m[0].length; if (a !== b && !clock) moves = true;
      }
      if (moves) jobs.push([n, parts.concat(end.slice(at))]);
    });
    if (!jobs.length) return 0;
    var start = performance.now();
    (function step(now) {
      var q = Math.max(0, Math.min(1, ((now || start) - start) / t)), e = 1 - Math.pow(1 - q, 3);
      jobs.forEach(function (j) { j[0].data = j[1].map(function (p) { if (typeof p === 'string') return p; var v = p[0] + (p[1] - p[0]) * e; return p[3] ? v.toLocaleString('en-US', { minimumFractionDigits: p[2], maximumFractionDigits: p[2] }) : v.toFixed(p[2]) }).join('') });
      if (q < 1 && copy.isConnected) requestAnimationFrame(step);
    })(start);
    return 1;
  }
  function answer(el, force) {
    var st = seen.get(el), text = el.textContent, now = performance.now(), r = el.getBoundingClientRect();
    if (st && st.text === text && !force) return;
    if (st && st.end) st.end();
    var visible = r.width && r.height && r.bottom > 0 && r.top < innerHeight;
    var next = { text: text, at: now, copy: still.matches ? null : freeze(el), h: r.height };
    seen.set(el, next);
    if (!st || !st.copy || st.text === text || still.matches || d.hidden || !visible || now - st.at < 220 || now - dragged < 300) return;
    var rise = ms('--m-rise', 8), fast = ms('--m-fast', 120), mid = ms('--m-mid', 200), wait = fast * .85;
    var out = ghost(el, st.copy.cloneNode(true)); out.style.height = Math.min(st.h, r.height + 2 * rise) + 'px'; out.style.overflow = 'hidden';
    move(out, { opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(' + -rise + 'px)' }, fast, { easing: 'ease-in' }).onfinish = function () { out.remove() };
    var copy = next.copy.cloneNode(true), box_ = ghost(el, copy), target = el, runs = [];
    if (count(copy, st.text, mid + wait)) runs.push(el.animate([{ opacity: 0 }, { opacity: 0 }], mid + fast)), target = box_; else box_.remove();
    var into = move(target, { opacity: 0, transform: 'translateY(' + rise + 'px)' }, { opacity: 1, transform: 'none' }, mid, { delay: wait, fill: 'backwards' });
    runs.push(into);
    if (target === box_) { into.effect.updateTiming({ fill: 'both' }); runs[0].onfinish = function () { box_.remove() } }
    next.end = function () { next.end = null; out.remove(); box_.remove(); runs.forEach(function (a) { a.cancel() }) };
  }

  /* ---------- page to page: the object travels with you ---------- */
  var tapped = null, named = null;
  function seenOn(el) { if (!el) return false; var r = el.getBoundingClientRect(); return r.width > 0 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth }
  function name(el) { unname(); if (seenOn(el)) { named = el; el.style.viewTransitionName = 'nn-obj' } }
  function unname() { if (named) named.style.viewTransitionName = ''; named = null }
  /* the object for a path: the tool page's own miniature, or on the homepage the picture inside the link to it */
  function object(url) {
    var path = new URL(url, location.href).pathname.replace(/\/$/, '') || '/', own = d.querySelector('[data-motion-object],.model>img,.nn-model');
    if (location.pathname !== '/') return path === '/' ? own : null;
    var links = all('a[href]').filter(function (a) { return a.origin === location.origin && a.pathname === path });
    if (tapped && links.indexOf(tapped) > -1) links.unshift(tapped);
    for (var i = 0; i < links.length; i++) { var img = links[i].querySelector('img'); if (seenOn(img)) return img }
    return null;
  }
  /* a skipped transition rejects these; that is normal and must not surface as a page error */
  function quiet(v) { [v.ready, v.finished, v.updateCallbackDone].forEach(function (q) { if (q) q.catch(function () {}) }) }
  function travel(e, url) {
    var v = e.viewTransition; if (!v) return;
    if (still.matches) return v.skipTransition();
    try { name(object(url)); v.finished.then(unname, unname) } catch (x) { unname() }
  }
  addEventListener('pageswap', function (e) { if (e.viewTransition) quiet(e.viewTransition); if (e.activation) travel(e, e.activation.entry.url) });
  addEventListener('pagereveal', function (e) { unname(); if (e.viewTransition) quiet(e.viewTransition); var a = window.navigation && navigation.activation; if (a && a.from) travel(e, a.from.url) });
  addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]'); if (a) tapped = a;
    /* menus and details open from what was pressed. Only a real press marks them, so repaints don't replay it. */
    var s = e.target.closest && e.target.closest('summary'); if (!s) return;
    var box_ = s.parentNode, b = s.getBoundingClientRect(); box_.setAttribute('data-m', '');
    requestAnimationFrame(function () { var p = s.nextElementSibling; if (!p || !box_.open) return; var r = p.getBoundingClientRect(); p.style.setProperty('--m-origin', Math.round(b.left + b.width / 2 - r.left) + 'px ' + (b.bottom > r.top + 4 ? 'bottom' : 'top')) });
  }, true);

  /* ---------- watching ---------- */
  var force = false;
  function sync() {
    queued = 0; var f = force; force = false;
    all(ROWS).forEach(function (row) { var was = seen.get(row), k = keysOf(row).filter(on); if (k.length === 1 && id(k[0]) !== was) glide(row, was) });
    all(READ).forEach(function (el) { answer(el, f) });
  }
  function soon() { if (!queued) queued = requestAnimationFrame(sync) }
  function start() {
    new MutationObserver(function (list) {
      if (list.some(function (m) { return m.attributeName === 'data-mode' })) force = true;
      soon();
    }).observe(d.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['class', 'data-mode', 'aria-checked', 'aria-selected', 'aria-pressed'] });
    d.addEventListener('change', soon, true);
    d.addEventListener('input', function (e) { if (e.target.type === 'range') dragged = performance.now() }, true);
    d.addEventListener('touchstart', function () {}, { passive: true }); /* lets :active work on iOS */
    addEventListener('resize', function () { all(ROWS).forEach(function (r) { if (r._end) r._end() }); force = true; soon() });
    soon();
  }
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', start); else start();
})();
