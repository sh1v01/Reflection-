/* Steam: the shared fog. Stillness fogs the glass; the replay wipes it clear; the first screen is fogged glass you wipe to enter.
   Nothing here touches the camera or sends anything anywhere: it only draws. */
(function () {
  'use strict';
  var DROPS = [];
  for (var i = 0; i < 30; i++) { var r = function (n) { var x = Math.sin(i * 91.7 + n * 13.3) * 43758.5453; return x - Math.floor(x); }; DROPS.push({ x: r(1), y: r(2), r: 0.004 + r(3) * 0.012, t: 0.15 + r(4) * 0.7 }); }

  /* Paint fog at level 0..1: it creeps in from the edges, leaving a clear patch in the middle that closes as the level rises. */
  function fogPaint(ctx, w, h, level) {
    ctx.globalCompositeOperation = 'source-over'; ctx.clearRect(0, 0, w, h); if (level < 0.005) return;
    ctx.fillStyle = 'rgba(228,235,226,' + (0.84 * Math.min(1, level * 1.2)) + ')'; ctx.fillRect(0, 0, w, h);
    var maxR = Math.hypot(w, h) * 0.6, rad = maxR * Math.pow(1 - Math.min(1, level), 1.15);
    if (rad > 2) {
      var g = ctx.createRadialGradient(w / 2, h * 0.5, rad * 0.45, w / 2, h * 0.5, rad); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalCompositeOperation = 'destination-out'; ctx.fillStyle = g; ctx.fillRect(0, 0, w, h); ctx.globalCompositeOperation = 'source-over';
    }
    for (var k = 0; k < DROPS.length; k++) {
      var d = DROPS[k], a = Math.min(1, Math.max(0, (level - d.t) * 3)); if (a <= 0) continue;
      ctx.fillStyle = 'rgba(255,255,255,' + 0.28 * a + ')'; ctx.beginPath(); ctx.arc(d.x * w, d.y * h, d.r * h, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,' + 0.6 * a + ')'; ctx.beginPath(); ctx.arc(d.x * w - d.r * h * 0.3, d.y * h - d.r * h * 0.3, d.r * h * 0.3, 0, 7); ctx.fill();
    }
  }

  /* Keep a canvas fogged to match getTarget() (0..1). Smooth, cheap when clear. Returns {level(), stop()}. */
  function fogLayer(canvas, getTarget) {
    var cur = 0, painted = 0, last = performance.now(), raf = 0, stopped = false, ctx = canvas.getContext('2d');
    function tick(now) {
      if (stopped) return;
      var dt = Math.min(0.05, (now - last) / 1000); last = now;
      var tgt = Math.max(0, Math.min(1, +getTarget() || 0));
      cur += (tgt - cur) * Math.min(1, dt * (tgt > cur ? 10 : 5)); if (Math.abs(tgt - cur) < 0.002) cur = tgt;
      if (cur > 0.003 || painted > 0.003) {
        var dpr = Math.min(2, window.devicePixelRatio || 1), w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr);
        if (w && h) { if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } fogPaint(ctx, w, h, cur); painted = cur; }
      }
      raf = requestAnimationFrame(tick);
    }
    raf = requestAnimationFrame(tick);
    return { level: function () { return cur; }, stop: function () { stopped = true; cancelAnimationFrame(raf); } };
  }

  /* The opening: the whole screen is fogged glass with the name written in the condensation and drops running down it.
     Wipe it with a finger to enter. The page underneath fades in as you clear the glass. Skip, Enter and Escape also work. */
  function intro(opts) {
    opts = opts || {};
    var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    var st = document.createElement('style');
    st.textContent = '#steamIntro{position:fixed;inset:0;z-index:60;transition:opacity 1.1s cubic-bezier(.22,1,.36,1);touch-action:none;cursor:grab}#steamIntro.out{opacity:0;pointer-events:none}#steamIntro canvas{position:absolute;inset:0;width:100%;height:100%;display:block}#steamSkip{position:absolute;left:50%;bottom:max(26px,env(safe-area-inset-bottom,0px));transform:translateX(-50%);min-height:44px;padding:0 22px;border-radius:99px;border:1px solid rgba(14,26,25,.35);background:rgba(14,26,25,.12);color:#0E1A19;font:700 14px/1 system-ui,sans-serif;cursor:pointer}#steamSkip:focus-visible{outline:3px solid #0E1A19;outline-offset:3px}';
    document.head.appendChild(st);
    var root = document.createElement('div'); root.id = 'steamIntro'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', 'Welcome to Reflection');
    var fogC = document.createElement('canvas'), beadC = document.createElement('canvas'), skip = document.createElement('button');
    fogC.setAttribute('aria-hidden', 'true'); beadC.setAttribute('aria-hidden', 'true'); beadC.style.pointerEvents = 'none'; skip.id = 'steamSkip'; skip.type = 'button'; skip.textContent = 'Skip';
    root.appendChild(fogC); root.appendChild(beadC); root.appendChild(skip); document.body.appendChild(root);
    var els = (opts.hide || []).filter(Boolean);
    function setApp(o) { els.forEach(function (el) { el.style.transition = 'opacity .6s ease'; el.style.opacity = o; }); }
    setApp(0);
    var fx, bx, W = 0, H = 0, dpr = 1, done = false, drops = [], last = null, hapAt = 0, box = null;
    var FONT = '"Bricolage Grotesque", ui-sans-serif, system-ui, sans-serif';
    function hap(p) { try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) {} }
    function rnd(a, b) { return a + Math.random() * (b - a); }
    function paint() {
      fx.globalCompositeOperation = 'source-over'; fx.clearRect(0, 0, W, H);
      var g = fx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(232,238,229,0.97)'); g.addColorStop(1, 'rgba(214,224,217,0.97)'); fx.fillStyle = g; fx.fillRect(0, 0, W, H);
      var i; for (i = 0; i < 2600; i++) { fx.fillStyle = 'rgba(255,255,255,' + rnd(0.05, 0.22) + ')'; fx.beginPath(); fx.arc(rnd(0, W), rnd(0, H), rnd(0.6, 2.4) * dpr, 0, 7); fx.fill(); }
      for (i = 0; i < 900; i++) { fx.fillStyle = 'rgba(120,140,135,' + rnd(0.03, 0.1) + ')'; fx.beginPath(); fx.arc(rnd(0, W), rnd(0, H), rnd(0.6, 2) * dpr, 0, 7); fx.fill(); }
      var fs = Math.min(W * 0.14, H * 0.14, 200 * dpr), text = opts.text || 'Reflection';
      fx.globalCompositeOperation = 'destination-out'; fx.textAlign = 'center'; fx.textBaseline = 'middle'; fx.font = '800 ' + fs + 'px ' + FONT;
      var cy = H * 0.44, m = fx.measureText(text);
      if (m.width > W * 0.82) { fs = fs * (W * 0.82) / m.width; fx.font = '800 ' + fs + 'px ' + FONT; m = fx.measureText(text); }
      fx.shadowColor = '#000'; fx.shadowBlur = fs * 0.04; fx.fillStyle = 'rgba(0,0,0,0.96)'; fx.fillText(text, W / 2, cy);
      box = { x0: W / 2 - m.width / 2, x1: W / 2 + m.width / 2, y0: cy - fs * 0.35, y1: cy + fs * 0.38 };
      fx.shadowBlur = 0; fx.font = '600 ' + Math.max(15 * dpr, fs * 0.15) + 'px ' + FONT; fx.fillStyle = 'rgba(0,0,0,0.7)'; fx.fillText(opts.hint || 'Wipe the glass to begin', W / 2, cy + fs * 0.98);
      fx.globalCompositeOperation = 'source-over';
    }
    function seed() {
      drops = [];
      var i; for (i = 0; i < 9; i++) drops.push({ x: rnd(box.x0, box.x1), y: rnd(box.y0, box.y1), r: rnd(2.6, 5) * dpr, vy: 0, wait: rnd(1.2, 9), run: false });
      for (i = 0; i < 14; i++) drops.push({ x: rnd(0, W), y: rnd(0, H * 0.8), r: rnd(1.4, 3) * dpr, vy: 0, wait: rnd(4, 30), run: false });
    }
    function size() { dpr = Math.min(2, window.devicePixelRatio || 1); W = fogC.width = beadC.width = Math.round(innerWidth * dpr); H = fogC.height = beadC.height = Math.round(innerHeight * dpr); fx = fogC.getContext('2d'); bx = beadC.getContext('2d'); paint(); seed(); }
    function erase(x0, y0, x1, y1) { fx.globalCompositeOperation = 'destination-out'; fx.lineCap = 'round'; fx.lineJoin = 'round'; fx.lineWidth = 74 * dpr; fx.strokeStyle = '#000'; fx.shadowColor = '#000'; fx.shadowBlur = 10 * dpr; fx.beginPath(); fx.moveTo(x0, y0); fx.lineTo(x1, y1); fx.stroke(); fx.shadowBlur = 0; fx.globalCompositeOperation = 'source-over'; }
    function coverage() { var c = document.createElement('canvas'); c.width = 36; c.height = 64; var x = c.getContext('2d'); x.drawImage(fogC, 0, 0, 36, 64); var d = x.getImageData(0, 0, 36, 64).data, n = 0; for (var q = 3; q < d.length; q += 4) if (d[q] < 90) n++; return n / (36 * 64); }
    function finish() { if (done) return; done = true; setApp(1); root.classList.add('out'); hap([10, 40, 22]); try { sessionStorage.setItem('steamSeen', '1'); localStorage.setItem('steamSeenEver', '1'); } catch (e) {} setTimeout(function () { root.remove(); st.remove(); if (opts.onDone) opts.onDone(); }, 1200); }
    root.addEventListener('pointerdown', function (e) { if (e.target === skip) return; if (root.setPointerCapture) root.setPointerCapture(e.pointerId); last = [e.clientX * dpr, e.clientY * dpr]; });
    root.addEventListener('pointermove', function (e) { if (!last || done) return; var x = e.clientX * dpr, y = e.clientY * dpr; erase(last[0], last[1], x, y); last = [x, y]; var n = performance.now(); if (n - hapAt > 70) { hap(3); hapAt = n; } });
    ['pointerup', 'pointercancel'].forEach(function (t) { root.addEventListener(t, function () { last = null; }); });
    skip.addEventListener('click', finish);
    addEventListener('keydown', function (e) { if (!done && (e.key === 'Enter' || e.key === 'Escape')) finish(); });
    addEventListener('resize', function () { if (!done) size(); });
    var prev = performance.now(), chk = 0;
    function tick(now) {
      if (done && !document.body.contains(root)) return;
      var dt = Math.min(0.05, (now - prev) / 1000); prev = now; bx.clearRect(0, 0, W, H);
      for (var q = 0; q < drops.length; q++) {
        var d = drops[q];
        if (!d.run && !reduce) { d.wait -= dt; if (d.wait <= 0) { d.run = true; d.vy = 8 * dpr; } }
        if (d.run) {
          d.vy = Math.min(260 * dpr, d.vy + 210 * dpr * dt); var ny = d.y + d.vy * dt, nx = d.x + Math.sin(ny / (38 * dpr)) * 0.35 * dpr;
          fx.globalCompositeOperation = 'destination-out'; fx.lineCap = 'round'; fx.lineWidth = d.r * 0.8; fx.strokeStyle = 'rgba(0,0,0,0.55)'; fx.beginPath(); fx.moveTo(d.x, d.y); fx.lineTo(nx, ny); fx.stroke(); fx.globalCompositeOperation = 'source-over';
          d.x = nx; d.y = ny; if (d.y > H + 20) { d.y = rnd(0, H * 0.3); d.x = rnd(0, W); d.run = false; d.wait = rnd(14, 40); d.vy = 0; }
        }
        var g = bx.createRadialGradient(d.x - d.r * 0.3, d.y - d.r * 0.35, 0, d.x, d.y, d.r * 1.15); g.addColorStop(0, 'rgba(255,255,255,0.95)'); g.addColorStop(0.45, 'rgba(210,235,240,0.5)'); g.addColorStop(1, 'rgba(60,90,95,0.32)');
        bx.fillStyle = g; bx.beginPath(); bx.ellipse(d.x, d.y, d.r, d.r * (d.run ? 1.35 : 1.05), 0, 0, 7); bx.fill();
      }
      chk += dt; if (chk > 0.4 && !done) { chk = 0; var cv = coverage(); setApp(Math.min(1, cv * 2.2)); if (cv > 0.5) finish(); }
      requestAnimationFrame(tick);
    }
    var fontReady = (document.fonts && document.fonts.load) ? Promise.race([document.fonts.load('800 80px "Bricolage Grotesque"'), new Promise(function (r) { setTimeout(r, 900); })]) : Promise.resolve();
    fontReady.catch(function () {}).then(function () { size(); fogC.style.opacity = 0; fogC.style.transition = 'opacity 1.2s ease'; requestAnimationFrame(function () { fogC.style.opacity = 1; }); requestAnimationFrame(tick); skip.focus({ preventScroll: true }); });
    return { finish: finish };
  }

  window.Steam = { fogPaint: fogPaint, fogLayer: fogLayer, intro: intro };
})();
