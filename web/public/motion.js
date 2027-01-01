/* The All tools menu closes on a tap anywhere outside it, on Escape, and when you come back to the page. On its own, so nothing below can stop it. */
(function () {
  function shut(e, all) { [].forEach.call(document.querySelectorAll('details.menu[open]'), function (m) { if (all || !(e.target.closest && m.contains(e.target) && e.target !== m)) m.open = false }) }
  document.addEventListener('click', function (e) { shut(e) }, true);
  document.addEventListener('keydown', function (e) { var m = e.key === 'Escape' && document.querySelector('details.menu[open]'); if (m) { m.open = false; m.querySelector('summary').focus() } });
  window.addEventListener('pageshow', function (e) { if (e.persisted) shut(e, true) });
})();

/* The 3D objects move when you point at them: drawn live by /assets/act.js (source: shared/3d/live.js). On its own, so nothing else waits on it.
   A mouse plays them and they turn towards it; a tool page's object also plays once when it comes into view, and on a tap. */
(function () {
  var d = document, still = matchMedia('(prefers-reduced-motion:reduce)'), mouse = matchMedia('(hover:hover) and (pointer:fine)'), HOST = 'a.tool,.feat,.pad a,.nn-pad a,.model,.nn-model,.nn-obj', live = null, over = null, at = [0, 0], loaded = false, engine = null;
  var hub = /(^|\.)(nycnow\.app|localhost)$|^127\./.test(location.hostname) ? '' : 'https://nycnow.app';
  function load() { return engine || (engine = new Promise(function (ok, no) { var s = d.createElement('script'); s.src = hub + '/assets/act.js?v=2'; s.async = true; s.onload = function () { window.nnAct ? ok(window.nnAct) : no() }; s.onerror = function () { s.remove(); engine = null; no() }; d.head.appendChild(s) })) }
  function picture(host) { var l = host.querySelectorAll('img'), i, m; for (i = 0; i < l.length; i++) if ((m = /caps\/(\w+)-free/.exec(l[i].currentSrc || l[i].src))) return { img: l[i], slug: m[1] }; return null }
  /* where the object is really drawn: inside padding, and inside any empty bars */
  function inner(b, ratio, low) { var w = Math.min(b.w, b.h * ratio), h = w / ratio; return { x: b.x + (b.w - w) / 2, y: b.y + (b.h - h) * (low ? 1 : .5), w: w, h: h } }
  function area(img, ratio) {
    var s = getComputedStyle(img), n = function (k) { return parseFloat(s[k]) || 0 }, r = img.getBoundingClientRect();
    var b = { x: r.left + n('paddingLeft'), y: r.top + n('paddingTop'), w: r.width - n('paddingLeft') - n('paddingRight'), h: r.height - n('paddingTop') - n('paddingBottom') };
    if (s.objectFit === 'contain') b = inner(b, img.naturalWidth / img.naturalHeight, / 100%$/.test(s.objectPosition)); return inner(b, ratio);
  }
  function stop() { live = null; if (window.nnAct) nnAct.stop() }
  function play(host, first) {
    if (still.matches || !loaded || live === host) return; var p = picture(host); if (!p) return; if (!p.img.naturalWidth) return void p.img.addEventListener('load', function () { if (over === host || first && !live) play(host) }, { once: true }); live = host;
    load().then(function (A) {
      if (live !== host || !p.img.isConnected || !A.has(p.slug)) return; var img = p.img, b = area(img, A.ratio(p.slug)), was = img.style.objectPosition, box = null;
      if (b.w < 8) return void (live = null);
      A.start({
        slug: p.slug, w: b.w, h: b.h,
        look: function () { if (over !== host) return null; var r = img.getBoundingClientRect(); return [Math.max(-1, Math.min(1, (at[0] - r.left - r.width / 2) / r.width * 1.6)), Math.max(-1, Math.min(1, (at[1] - r.top - r.height / 2) / r.height * 1.6))] },
        shown: function (c, off) {
          c.setAttribute('aria-hidden', 'true'); c.setAttribute('data-m-act', p.slug); c.style.position = 'absolute'; c.style.pointerEvents = 'none'; c.style.maxWidth = 'none'; c.style.margin = c.style.padding = 0; c.style.filter = getComputedStyle(img).filter;
          /* a frame that ends at the screen's edge, so the page never gets wider */
          box = d.createElement('div'); box.setAttribute('aria-hidden', 'true'); box.style.cssText = 'position:absolute;overflow:hidden;pointer-events:none;margin:0;padding:0;left:0;top:0'; box.appendChild(c); img.parentNode.appendChild(box);
          var o = box.offsetParent || d.body, q = o.getBoundingClientRect(); b = area(img, A.ratio(p.slug)); var x = b.x + off.x, w = parseFloat(c.style.width), l = Math.max(0, x), e = Math.min(d.documentElement.clientWidth, x + w);
          c.style.left = x - l + 'px'; c.style.top = 0; box.style.width = Math.max(0, e - l) + 'px'; box.style.height = c.style.height; box.style.left = l - q.left - o.clientLeft + o.scrollLeft + 'px'; box.style.top = b.y + off.y - q.top - o.clientTop + o.scrollTop + 'px';
          img.style.objectPosition = '-9999px 0';
        },
        done: function () { if (box) { img.style.objectPosition = was; box.remove() } if (live === host) live = null; if (over && over !== host) play(over) }
      });
    }, function () { live = null });
  }
  d.addEventListener('pointermove', function (e) { at = [e.clientX, e.clientY] }, { passive: true });
  d.addEventListener('pointerover', function (e) {
    if (e.pointerType === 'touch') return; at = [e.clientX, e.clientY]; var h = e.target.closest && e.target.closest(HOST); if (h === over) return; over = h;
    if (h) setTimeout(function () { if (over === h) play(h) }, 30);
  });
  d.documentElement.addEventListener('pointerleave', function () { over = null });
  d.addEventListener('focusin', function (e) { var h = e.target.closest && e.target.closest('a.tool,.pad a,.nn-pad a'); if (h && e.target.matches(':focus-visible')) play(h) });
  d.addEventListener('click', function (e) { var h = e.target.closest && e.target.closest('.model,.nn-model,.nn-obj'); if (h) play(h) });
  /* the still picture must be back before the page changes, because it travels to the next one */
  addEventListener('pageswap', stop); addEventListener('pagehide', stop); addEventListener('resize', function () { if (mouse.matches) stop() });
  /* with a mouse, objects on screen are made ready one at a time while the page is idle */
  function ready() {
    var line = [], busy = false, idle = window.requestIdleCallback || function (f) { setTimeout(f, 120) };
    function next() { if (busy || !line.length) return; busy = true; idle(function () { var s = line.shift(); load().then(function (A) { return A.has(s) && A.prep(s) }).catch(function () {}).then(function () { busy = false; next() }) }) }
    var o = new IntersectionObserver(function (l) { l.forEach(function (x) { if (!x.isIntersecting) return; o.unobserve(x.target); var p = picture(x.target); if (p) line.push(p.slug) }); next() }, { rootMargin: '300px' });
    var seen = [], n = 0; (function look() { [].forEach.call(d.querySelectorAll('.feat,a.tool,.model,.nn-model,.nn-obj'), function (h) { if (seen.indexOf(h) < 0) { seen.push(h); o.observe(h) } }); if (n++ < 10) setTimeout(look, 1500) })();
  }
  /* starts once the page can be used, not once every picture is in: on a slow connection that can be ten seconds later */
  function settled() {
    loaded = true; if (over) play(over); var c = navigator.connection; if (still.matches || c && c.saveData || !window.IntersectionObserver) return;
    if (mouse.matches) load().then(ready, function () {});
    /* some pages draw their object late, so look again for a while */
    var tries = 0; (function find() {
      var h = d.querySelector('.model,.nn-model,.nn-obj,.feat'); if (!h) return void (tries++ < 40 && setTimeout(find, 500));
      new IntersectionObserver(function (l, o) { if (!l[l.length - 1].isIntersecting) return; o.disconnect(); if (!live) play(h, true) }, { threshold: .6 }).observe(h);
    })();
  }
  function soon() { var gone = false, go = function () { if (!gone) { gone = true; settled() } }; if (d.readyState === 'complete') return void setTimeout(go, 700); addEventListener('load', function () { setTimeout(go, 700) }); setTimeout(go, 2000) }
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', soon); else soon();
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
