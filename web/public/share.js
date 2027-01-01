/* NYC Now share card: turns one result into a picture (1080 x 1350) with a link that reopens it.
   Source of truth: nycnow/shared/share.js. shared/sync.sh copies it to the hub root (/share.js) and the landlord app.
   The picture is drawn in the browser and goes nowhere until the person shares or saves it.
   NYCShare.open({ slug, title, notes: [], q, and either answer (words) or big and unit (a number) })
   NYCShare.answer(card or null, element) keeps a Share button under an answer on the hub pages. No card, no button.
   Everything else is filled in from TOOLS. Never pass a plate, a rent, a home address the person didn't ask to share, or a GPS position. */
(function () {
  if (window.NYCShare) return;
  var W = 1080, H = 1350, PAD = 76, INK = '#0f1214', MUTE = '#545b61', GREEN = '#006c47',
    /* ground, text on it, and the dark version used on white */
    COLOR = { everyday: ['#45dca8', '#032a1c', '#096b48'], driving: ['#ffd60f', '#241b00', '#6b5600'], transit: ['#1747bd', '#fff', '#1747bd'], housing: ['#006c47', '#fff', '#006c47'], neighborhood: ['#94d4ff', '#052440', '#09578c'], going: ['#ff86c2', '#380220', '#a80f62'] },
    OD = 'NYC Open Data', TOOLS = {
      weather: ['What to Wear', 'everyday', 'National Weather Service'], today: ['Today in NYC', 'everyday', 'NYC 311'], trash: ['Trash Day', 'everyday', 'Sanitation Department, ' + OD], eat: ['Where to Eat', 'everyday', OD], cheapeats: ['Cheap Eats', 'everyday', OD],
      fairrent: ['Fair Rent', 'housing', 'StreetEasy market data'], bikes: ['Bike Finder', 'transit', 'Live dock counts'], taxi: ['Taxi Tracker', 'transit', 'NYC taxi trip records'],
      livemusic: ['Live Music', 'going', 'NYC Now venue list'], happyhour: ['Happy Hour', 'going', 'NYC Now bar list'], freeevents: ['Free Events', 'going', 'NYC Parks calendar'], busy: ['How Busy', 'going', 'MTA subway records'], museums: ['Free Museums', 'going', 'Museum websites'], markets: ['Markets', 'going', OD], courts: ['Open Courts', 'going', 'NYC Parks'],
      airport: ['Airport', 'transit', 'MTA and LIRR alerts', 1], crowd: ['Crowd', 'transit', 'City event permits', 1], night: ['Late Night', 'transit', 'Live MTA trains and alerts', 1], subway: ['NYC Subway', 'transit', 'MTA', 1],
      pitstop: ['PitStop', 'neighborhood', OD, 1], food: ['FoodSafe', 'neighborhood', 'Health Department, ' + OD, 1], blockwatch: ['Check My Block', 'neighborhood', OD, 1],
      park: ['ParkWatch', 'driving', OD, 1], towed: ['Towed or Stolen', 'driving', OD, 1], ticketfight: ['TicketFight', 'driving', 'City violation codes', 1], rent: ['RentCheck', 'housing', 'City building records', 1], farecheck: ['FareCheck', 'housing', 'City and state fee rules', 1]
    }, box, run = 0, card = null, made = null, pic = '', back = null;

  var CSS = '.nns-row{margin:12px 0 16px}.nns-row[hidden]{display:none}.nns-open{display:inline-flex;align-items:center;gap:9px;min-height:48px;padding:0 18px;border:0;border-radius:12px;background:var(--key,#0b7d55);color:var(--on,#fff);box-shadow:0 3px 0 var(--edge,#00432c);font:inherit;font-size:1rem;font-weight:750;cursor:pointer}.nns-open:active{transform:translateY(3px);box-shadow:none}'
    + '.nns{box-sizing:border-box;width:min(420px,calc(100vw - 32px));max-height:calc(100dvh - 72px);margin:auto;padding:16px;border:0;border-radius:18px;background:var(--paper,#fff);color:var(--ink,#0f1214);overflow:auto;overscroll-behavior:contain;font-family:inherit}'
    + '.nns::backdrop{background:rgba(0,0,0,.62)}.nns *{box-sizing:border-box}'
    + '.nns-top{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:0 0 12px}.nns h2{margin:0;font-size:1.375rem;line-height:1.1;font-weight:830;font-stretch:82%}'
    + '.nns-x{display:grid;place-items:center;width:44px;height:44px;margin:-6px -6px -6px 0;border:0;border-radius:12px;background:none;color:inherit;cursor:pointer}'
    + '.nns-pic{display:grid;place-items:center;width:min(100%,calc((100dvh - 330px)*.8));min-width:180px;aspect-ratio:4/5;margin:0 auto 16px;border-radius:12px;overflow:hidden;background:var(--c,' + GREEN + ');color:var(--on,#fff);text-align:center;box-shadow:0 0 0 1px var(--rule,#d9dee1)}.nns-pic:has(img){background:#fff}'
    + '.nns-pic img{display:block;width:100%;height:100%}.nns-pic span{padding:16px}'
    + '.nns-go{display:grid;grid-template-columns:1fr 1fr;gap:10px}.nns-b[hidden]~.nns-b{grid-column:1/-1}.nns-b{min-height:50px;padding:0 12px;border:2px solid var(--ink,#0f1214);border-radius:12px;background:none;color:inherit;font:inherit;font-weight:750;cursor:pointer}'
    + '.nns-b.is-main{grid-column:1/-1;border-color:var(--c,' + GREEN + ');background:var(--c,' + GREEN + ');color:var(--on,#fff)}[data-mode=dark] .nns-b.is-main{border-color:var(--sel,#7fe0b6);background:var(--sel,#7fe0b6);color:var(--selt,#022317)}'
    + '.nns-b:disabled{opacity:.5;cursor:default}.nns-b[hidden],.nns-url[hidden]{display:none}.nns :focus-visible{outline:3px solid var(--deep,' + GREEN + ');outline-offset:2px}'
    + '.nns-say{min-height:1.5em;margin:10px 0 0;font-size:.9375rem;text-align:center}.nns-url{width:100%;min-height:44px;margin-top:8px;padding:0 10px;border:2px solid var(--ink,#0f1214);border-radius:10px;background:none;color:inherit;font:inherit}';

  function el(s) { return box.querySelector(s) }
  function say(t) { el('.nns-say').textContent = t }

  function style() { if (style.on) return; style.on = true; var st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st) }
  function plain(h) { var d = new DOMParser().parseFromString(String(h), 'text/html').body; [].forEach.call(d.querySelectorAll('a,button,.sr'), function (x) { x.remove() }); return d.textContent.replace(/\s+/g, ' ').trim() }
  /* a picture is read by someone else, so "near you" becomes "near me" */
  function mine(s) { return s.replace(/\b(of|from|near) you\b/g, '$1 me') }
  function stamp() { var z = { timeZone: 'America/New_York' }, d = new Date(); return 'Checked ' + d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: z.timeZone }) + ', ' + d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: z.timeZone }) }
  /* fills in whatever a page left out */
  function whole(c) {
    var s = c.slug, t = TOOLS[s] || [c.tool, c.cat || 'housing', c.source], o = {}, k; for (k in c) o[k] = c[k];
    o.color = COLOR[t[1]] || COLOR.housing; o.tool = c.tool || t[0]; o.source = c.source || 'Source: ' + t[2]; o.title = mine(plain(c.title || '')); o.answer = mine(plain(c.answer || '')).replace(/([^.])\.$/, '$1');
    o.big = c.big == null ? '' : String(c.big); o.unit = c.unit || ''; o.notes = (c.notes || []).filter(Boolean).map(plain).map(mine).filter(Boolean); o.date = c.date || stamp();
    o.short = c.short || 'nycnow.app/' + s; o.url = c.url || 'https://nycnow.app/' + s + '?ref=share' + (c.q || ''); o.pic = c.pic || (t[3] ? '/' + s + '/caps/' + s + '-free.webp?v=2' : '/assets/caps/' + s + '-free.webp?v=2');
    o.head = c.head || 'Share this result'; o.text = c.text || (o.title ? o.title + (/\?$/.test(o.title) ? ' ' : ': ') : '') + (o.answer || o.big + ' ' + o.unit).replace(/[.]$/, '') + '.'; o.file = c.file || 'nyc-now-' + s + '.png'; return o;
  }
  function answer(c, el) {
    if (!el) return; var r = el._share;
    if (!r) { if (!c) return; style(); r = el._share = document.createElement('div'); r.className = 'nns-row'; r.innerHTML = '<button type="button" class="nns-open"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 11V2M5.5 5.2 9 1.8l3.5 3.4M3 9.5V16h12V9.5"/></svg>Share this</button>'; r.firstChild.addEventListener('click', function () { if (r._card) open(r._card) }); el.parentNode.insertBefore(r, el.nextSibling) }
    r._card = c; r.hidden = !c;
  }

  function build() {
    style();
    box = document.createElement('dialog'); box.className = 'nns'; box.setAttribute('aria-labelledby', 'nns-h');
    box.innerHTML = '<div class="nns-top"><h2 id="nns-h">Share this result</h2><button type="button" class="nns-x" aria-label="Close"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M3 3l12 12M15 3L3 15"/></svg></button></div>'
      + '<div class="nns-pic"></div><div class="nns-go"><button type="button" class="nns-b is-main" data-do="share">Share</button><button type="button" class="nns-b" data-do="save">Save picture</button><button type="button" class="nns-b" data-do="copy">Copy link</button></div>'
      + '<input class="nns-url" readonly hidden aria-label="Link to this result"><p class="nns-say" role="status"></p>';
    document.body.appendChild(box);
    box.addEventListener('click', function (e) {
      if (e.target === box) { var r = box.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) box.close(); return }
      if (e.target.closest('.nns-x')) return box.close();
      var b = e.target.closest('[data-do]'); if (b) ({ share: share, save: save, copy: copy })[b.dataset.do]();
    });
    box.addEventListener('close', function () { run++; if (pic) URL.revokeObjectURL(pic); pic = ''; made = null; el('.nns-pic').textContent = ''; if (back && back.isConnected) back.focus({ preventScroll: true }) });
  }

  function packed() { return { files: [made], text: card.text + '\n' + card.url } }
  function withPicture() { try { return !!(made && navigator.canShare && navigator.canShare(packed())) } catch (e) { return false } }
  function share() {
    say(''); var p;
    try { p = navigator.share(withPicture() ? packed() : { title: card.tool, text: card.text, url: card.url }) } catch (e) { p = Promise.reject(e) }
    p.catch(function (e) { if (!e || e.name !== 'AbortError') say('Sharing didn\'t open. Save the picture or copy the link instead.') });
  }
  function save() { var a = document.createElement('a'); a.href = pic; a.download = made.name; document.body.appendChild(a); a.click(); a.remove(); say('Picture saved.') }
  function copy() {
    function hand() { var i = el('.nns-url'); i.hidden = false; i.value = card.url; i.focus(); i.select(); say('Copy the link above.') }
    try { navigator.clipboard.writeText(card.url).then(function () { say('Link copied.') }, hand) } catch (e) { hand() }
  }

  /* ---------- the picture ---------- */
  function face() { return getComputedStyle(document.body).fontFamily || 'sans-serif' }
  function type(x, weight, size, narrow) { x.font = weight + ' ' + size + 'px ' + face(); if ('fontStretch' in x) x.fontStretch = narrow ? 'condensed' : 'normal' }
  function lines(x, t, wide) {
    var out = [], cur = ''; String(t).replace(/(\d) (AM|PM|min)\b/g, '$1\u00a0$2').split(/ +/).forEach(function (w) {
      while (x.measureText(w).width > wide && w.length > 1) { var n = w.length; while (n > 1 && x.measureText(w.slice(0, n)).width > wide) n--; if (cur) { out.push(cur); cur = '' } out.push(w.slice(0, n)); w = w.slice(n) }
      var next = cur ? cur + ' ' + w : w; if (cur && x.measureText(next).width > wide) { out.push(cur); cur = w } else cur = next;
    }); if (cur) out.push(cur); return out;
  }
  /* the largest size that fits in the lines allowed. Past the smallest size the text is cut with three dots. */
  function fit(x, t, weight, from, to, wide, most, narrow) {
    var s = from, L; for (; ; s -= 4) { type(x, weight, s, narrow); L = lines(x, t, wide); if (L.length <= most || s <= to) break }
    if (L.length > most) { L = L.slice(0, most); var z = L[most - 1]; while (z && x.measureText(z + '...').width > wide) z = z.slice(0, -1); L[most - 1] = z + '...' }
    return { s: s, L: L };
  }
  function image(src) { return new Promise(function (ok) { if (!src) return ok(null); var i = new Image(), t = setTimeout(function () { ok(null) }, 4000); i.onload = function () { clearTimeout(t); ok(i) }; i.onerror = function () { clearTimeout(t); ok(null) }; i.src = src }) }
  function fonts() { try { return Promise.race([Promise.all([document.fonts.load('850 100px ' + face()), document.fonts.load('500 30px ' + face())]), new Promise(function (r) { setTimeout(r, 2500) })]).catch(function () { }) } catch (e) { return Promise.resolve() } }

  function draw(c, obj) {
    var v = document.createElement('canvas'); v.width = W; v.height = H; var x = v.getContext('2d'), wide = W - PAD * 2, y, f;
    x.textBaseline = 'alphabetic';
    /* the white sheet is measured first, and the green takes what is left */
    type(x, 500, 32); var notes = []; c.notes.forEach(function (n) { notes = notes.concat(lines(x, n, wide)) });
    var sheet = 56 + notes.length * 43 + 30 + 40 + 76 + 48, top = H - sheet;
    x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); x.fillStyle = c.color[0]; x.fillRect(0, 0, W, top);

    x.fillStyle = c.color[1]; type(x, 850, 44, true); x.fillText('NYC Now', PAD, 112); x.textAlign = 'right'; x.fillText(c.tool, W - PAD, 112); x.textAlign = 'left';
    x.fillRect(PAD, 142, wide, 5);
    y = 160; f = c.title ? fit(x, c.title, 850, c.answer ? 64 : 84, 48, wide, 2, true) : { L: [] }; f.L.forEach(function (l) { y += f.s * 1.04; x.fillText(l, PAD, y) });

    if (c.answer) {
      var a = fit(x, c.answer, 870, 148, 60, wide, 4, true), ah = a.s * 1.02, at = top - 60 - (a.L.length - 1) * ah; a.L.forEach(function (l, i) { x.fillText(l, PAD, at + i * ah) });
      var gap = at - a.s * .8 - y - 70; if (obj && gap > 150) { var q = Math.min(460 / obj.naturalWidth, Math.min(gap, 440) / obj.naturalHeight); x.drawImage(obj, W - PAD - obj.naturalWidth * q, y + 35 + (gap - obj.naturalHeight * q) / 2, obj.naturalWidth * q, obj.naturalHeight * q) }
      return under();
    }
    var u = fit(x, c.unit, 800, 58, 40, wide, 2, true), ub = top - 52; u.L.slice().reverse().forEach(function (l, i) { x.fillText(l, PAD, ub - i * u.s * 1.08) });
    var floor = ub - (u.L.length - 1) * u.s * 1.08 - u.s - (/,/.test(c.big) ? 62 : 24), room = floor - y - 48, big = Math.min(430, room / .74);
    type(x, 880, big, true); while (big > 120 && x.measureText(c.big).width > wide * (obj ? .6 : 1)) { big -= 8; type(x, 880, big, true) }
    var bw = x.measureText(c.big).width; x.fillText(c.big, PAD - big * .03, floor);
    if (obj) { var ow = wide - bw - 50, k = Math.min(ow / obj.naturalWidth, (room + 20) / obj.naturalHeight), w = obj.naturalWidth * k, h = obj.naturalHeight * k; if (w > 120) x.drawImage(obj, W - PAD - w, floor + 10 - h, w, h) }

    return under();
    function under() {
    x.fillStyle = INK; type(x, 500, 32); y = top + 56 + 30; notes.forEach(function (l) { x.fillText(l, PAD, y); y += 43 });
    x.fillStyle = MUTE; f = fit(x, c.date + '. ' + c.source, 500, 27, 20, wide, 1); y = H - 48 - 76; x.fillText(f.L[0], PAD, y);
    x.fillStyle = c.color[2]; type(x, 850, 52, true); x.fillText(c.short, PAD, H - 52);
    return v;
    }
  }

  function open(c) {
    c = whole(c); if (!box) build(); var id = ++run; card = c; made = null; back = document.activeElement;
    var can = typeof navigator.share === 'function', s = el('[data-do=share]'), d = el('[data-do=save]'); s.hidden = !can; s.disabled = d.disabled = true; d.classList.toggle('is-main', !can);
    el('#nns-h').textContent = c.head; el('.nns-url').hidden = true; say(''); el('.nns-pic').innerHTML = '<span>Drawing the picture</span>';
    if (!box.open) box.showModal(); box.scrollTop = 0;
    Promise.all([image(c.pic), fonts()]).then(function (r) { return new Promise(function (ok, no) { draw(c, r[0]).toBlob(function (b) { if (b) ok(b); else no() }, 'image/png') }) }).then(function (b) {
      if (id !== run) return; made = new File([b], c.file, { type: 'image/png' }); pic = URL.createObjectURL(b);
      var i = new Image(); i.alt = [c.text].concat(c.notes, c.date + '.').join(' '); i.src = pic; el('.nns-pic').textContent = ''; el('.nns-pic').appendChild(i); s.disabled = d.disabled = false;
    }).catch(function () { if (id !== run) return; el('.nns-pic').innerHTML = '<span>The picture didn\'t draw. You can still share the link.</span>'; s.disabled = false });
  }
  window.NYCShare = { open: open, answer: answer };
})();
