/* The All tools menu closes on a tap anywhere outside it, on Escape, and when you come back to the page. On its own, so nothing below can stop it. */
(function () {
  function shut(e, all) { [].forEach.call(document.querySelectorAll('details.menu[open]'), function (m) { if (all || !(e.target.closest && m.contains(e.target) && e.target !== m)) m.open = false }) }
  document.addEventListener('click', function (e) { shut(e) }, true);
  document.addEventListener('keydown', function (e) { var m = e.key === 'Escape' && document.querySelector('details.menu[open]'); if (m) { m.open = false; m.querySelector('summary').focus() } });
  window.addEventListener('pageshow', function (e) { if (e.persisted) shut(e, true) });
})();

/* The 3D objects move when you point at them (shared/3d/act.js draws the frames). On its own, so nothing else waits on it.
   A mouse plays them while it stays; a tool page's object also plays once when the page has settled, and on a tap. */
(function () {
  var FIT = {airport:[1.0195,-0.0156,-0.1051,1.0439,1.1105],bikes:[1.0657,-0.0864,-0.1034,1.1019,1.148],blockwatch:[1.1765,-0.0141,-0.1611,1.0471,1.1761],busy:[1.1639,0.0023,-0.0157,1.0193,1.0355],cheapeats:[0.9425,-0.1198,-0.2021,1.1828,1.2091],courts:[0.8983,-0.0026,-0.0016,1.0202,1.0096],crowd:[1.3201,0.0034,0.0006,1.0276,1.0259],eat:[1.3746,0.0409,-0.2879,0.9726,1.2887],fairrent:[1.2295,-0.0202,-0.0841,1.0216,1.0918],farecheck:[0.7508,-0.0035,-0.0009,1.0281,1.0093],food:[0.7142,-0.0427,-0.0104,1.2191,1.0132],freeevents:[1.1964,-0.0466,-0.0483,1.11,1.0498],happyhour:[0.6367,-0.0918,-0.0053,1.2457,1.0098],heat:[0.7542,-0.0416,-0.0099,1.0956,1.031],landlord:[0.93,-0.0118,-0.0013,1.0451,1.0041],livemusic:[0.6483,-0.076,-0.0014,1.1223,1.0087],markets:[0.975,-0.0076,-0.0046,1.0127,1.0228],museums:[1.0508,0.0296,-0.1554,0.9587,1.178],night:[0.7733,-0.0315,0.0009,1.1246,1.011],park:[0.6517,-0.027,-0.0577,1.0262,1.071],pitstop:[0.775,-0.0242,-0.0154,1.0416,1.0964],rent:[0.7533,0.0018,-0.0037,1.0254,1.027],subway:[1.0733,0.0334,0.0006,0.9449,1.0034],taxi:[1.444,-0.0732,-0.0697,1.2261,1.0645],ticketfight:[1.5132,-0.0116,-0.299,1.013,1.2976],today:[0.9917,0.001,-0.338,1.006,1.3388],towed:[0.8267,-0.0117,-0.0079,1.0609,1.0413],trash:[0.8492,-0.0066,-0.3182,1.0497,1.3335],weather:[1.0221,-0.0031,0.023,1.0205,1.0158]};
  var d = document, still = matchMedia('(prefers-reduced-motion:reduce)'), HOST = 'a.tool,.feat,.pad a,.nn-pad a,.model,.nn-model,.nn-obj', N = 36, MS = 1700, REST = 650, films = {}, live = null, over = null, loaded = d.readyState === 'complete';
  /* the apps' own addresses do not carry the frames */
  var hub = /(^|\.)(nycnow\.app|localhost)$|^127\./.test(location.hostname) ? '' : 'https://nycnow.app';
  function picture(host) { var l = host.querySelectorAll('img'), i, m; for (i = 0; i < l.length; i++) if ((m = /caps\/(\w+)-free/.exec(l[i].currentSrc || l[i].src)) && FIT[m[1]]) return { img: l[i], slug: m[1] }; return null }
  function film(slug, wide) {
    var u = hub + '/assets/caps/' + slug + '-act' + (wide < 110 ? '-s' : wide < 330 ? '-m' : '') + '.webp?v=1';
    return films[u] || (films[u] = new Promise(function (ok, no) { var im = new Image(); im.onload = function () { (im.decode ? im.decode() : Promise.resolve()).then(function () { ok(u) }, function () { ok(u) }) }; im.onerror = function () { delete films[u]; no() }; im.src = u }));
  }
  /* where the object is really drawn: inside padding, and inside any empty bars */
  function inner(b, ratio, low) { var w = Math.min(b.w, b.h * ratio), h = w / ratio; return { x: b.x + (b.w - w) / 2, y: b.y + (b.h - h) * (low ? 1 : .5), w: w, h: h } }
  function place(a) {
    var img = a.img, s = getComputedStyle(img), r = img.getBoundingClientRect(), p = a.el.offsetParent || d.body, q = p.getBoundingClientRect(), f = FIT[a.slug], n = function (k) { return parseFloat(s[k]) || 0 };
    var b = { x: r.left + n('paddingLeft'), y: r.top + n('paddingTop'), w: r.width - n('paddingLeft') - n('paddingRight'), h: r.height - n('paddingTop') - n('paddingBottom') };
    if (s.objectFit === 'contain') b = inner(b, img.naturalWidth / img.naturalHeight, a.low);
    b = inner(b, f[0]);
    a.el.style.cssText = 'position:absolute;pointer-events:none;margin:0;padding:0;background:url("' + a.url + '") 0 0/600% 600% no-repeat;filter:' + s.filter + ';left:' + (b.x + f[1] * b.w - q.left - p.clientLeft + p.scrollLeft) + 'px;top:' + (b.y + f[2] * b.h - q.top - p.clientTop + p.scrollTop) + 'px;width:' + f[3] * b.w + 'px;height:' + f[4] * b.h + 'px';
  }
  function stop() { var a = live; if (!a) return; live = null; cancelAnimationFrame(a.raf); clearTimeout(a.wait); if (a.el) { a.el.remove(); a.img.style.objectPosition = a.was } }
  function loop(a) {
    if (live !== a || !a.img.isConnected) return stop();
    a.el = d.createElement('div'); a.el.setAttribute('aria-hidden', 'true'); a.el.setAttribute('data-m-act', a.slug);
    a.low = / 100%$/.test(getComputedStyle(a.img).objectPosition); a.was = a.img.style.objectPosition;
    a.img.parentNode.appendChild(a.el); place(a); a.img.style.objectPosition = '-9999px 0';
    var t0 = 0, last = -1;
    a.raf = requestAnimationFrame(function step(now) {
      if (!t0) t0 = now; var i = Math.floor((now - t0) / MS * N);
      if (i >= N) { a.el.remove(); a.el = null; a.img.style.objectPosition = a.was; if (over !== a.host) return stop(); a.wait = setTimeout(function () { over === a.host ? loop(a) : stop() }, REST); return }
      if (i !== last) { last = i; a.el.style.backgroundPosition = i % 6 * 20 + '% ' + Math.floor(i / 6) * 20 + '%' }
      a.raf = requestAnimationFrame(step);
    });
  }
  function play(host) {
    if (still.matches || !loaded || live && live.host === host) return;
    var p = picture(host); if (!p || !p.img.naturalWidth) return; stop();
    var a = live = { host: host, img: p.img, slug: p.slug };
    film(p.slug, p.img.getBoundingClientRect().width).then(function (u) { if (live === a) { a.url = u; loop(a) } }, function () { if (live === a) live = null });
  }
  d.addEventListener('pointerover', function (e) {
    if (e.pointerType === 'touch') return; var h = e.target.closest && e.target.closest(HOST); if (h === over) return; over = h;
    if (h) setTimeout(function () { if (over === h) play(h) }, 60);
  });
  d.documentElement.addEventListener('pointerleave', function () { over = null });
  d.addEventListener('focusin', function (e) { var h = e.target.closest && e.target.closest('a.tool,.pad a,.nn-pad a'); if (h && e.target.matches(':focus-visible')) play(h) });
  d.addEventListener('click', function (e) { var h = e.target.closest && e.target.closest('.model,.nn-model,.nn-obj'); if (h) play(h) });
  /* the still picture must be back before the page changes, because it travels to the next one */
  addEventListener('pageswap', stop); addEventListener('pagehide', stop); addEventListener('resize', stop);
  function settled() {
    loaded = true; var c = navigator.connection; if (c && c.saveData || !window.IntersectionObserver) return;
    setTimeout(function () { var h = d.querySelector('.model,.nn-model,.nn-obj,.feat'); if (h) new IntersectionObserver(function (l, o) { if (!l[l.length - 1].isIntersecting) return; o.disconnect(); if (!live) play(h) }, { threshold: .6 }).observe(h) }, 1100);
  }
  if (loaded) settled(); else addEventListener('load', settled);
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
