/* ==========================================================================
   AmsterdamBliss.com — Coming Soon
   Three jobs, nothing more:
     1. hold the type back until the webfont is ready, then rack it into focus
     2. drift a handful of light motes across the canal
     3. shift the scene a few pixels toward the pointer
   All of it yields to prefers-reduced-motion and stops when the tab is hidden.
   ========================================================================== */

(function () {
  'use strict';

  var root = document.documentElement;
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  var fine = window.matchMedia('(hover: hover) and (pointer: fine)');


  /* 1 ── Entrance ─────────────────────────────────────────────────────────
     The inline script in <head> already guarantees the reveal after 2.2s.
     This just brings it forward to the moment the font can be trusted. */

  (function entrance() {
    var fired = false;

    function go() {
      if (fired) { return; }
      fired = true;
      requestAnimationFrame(function () {
        root.classList.add('is-ready');
        setTimeout(function () { root.classList.add('is-settled'); }, 3200);
      });
    }

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(go, go);
    }
    setTimeout(go, 900);
  }());


  /* 2 ── Light motes ──────────────────────────────────────────────────────
     Soft, sparse, slower than dust. One pre-rendered sprite keeps the loop
     to a few drawImage calls per frame. */

  var canvas = document.getElementById('motes');
  var ctx = canvas && canvas.getContext ? canvas.getContext('2d') : null;
  var motes = [];
  var view = { w: 0, h: 0, dpr: 1 };
  var sprite = null;

  function makeSprite() {
    var size = 64;
    var off = document.createElement('canvas');
    off.width = off.height = size;
    var c = off.getContext('2d');
    var g = c.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    g.addColorStop(0, 'rgba(255, 249, 234, 1)');
    g.addColorStop(0.35, 'rgba(255, 244, 220, 0.55)');
    g.addColorStop(1, 'rgba(255, 240, 210, 0)');
    c.fillStyle = g;
    c.fillRect(0, 0, size, size);
    return off;
  }

  function seed() {
    var count = Math.max(8, Math.min(26, Math.round(view.w * view.h / 52000)));
    motes = [];
    for (var i = 0; i < count; i++) {
      motes.push({
        x: Math.random() * view.w,
        y: Math.random() * view.h,
        r: 1 + Math.random() * 2.4,
        a: 0.08 + Math.random() * 0.24,
        vy: -(0.02 + Math.random() * 0.075),
        amp: 5 + Math.random() * 16,
        freq: 0.00013 + Math.random() * 0.00028,
        phase: Math.random() * Math.PI * 2
      });
    }
  }

  function resize() {
    if (!ctx) { return; }
    view.dpr = Math.min(window.devicePixelRatio || 1, 2);
    view.w = window.innerWidth;
    view.h = window.innerHeight;
    canvas.width = Math.round(view.w * view.dpr);
    canvas.height = Math.round(view.h * view.dpr);
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    seed();
  }

  function drawMotes(t, step) {
    ctx.clearRect(0, 0, view.w, view.h);
    for (var i = 0; i < motes.length; i++) {
      var m = motes[i];
      m.y += m.vy * step;
      if (m.y + m.r < -4) {
        m.y = view.h + m.r + 4;
        m.x = Math.random() * view.w;
      }
      var x = m.x + Math.sin(t * m.freq + m.phase) * m.amp;
      var d = m.r * 8;
      ctx.globalAlpha = m.a * (0.7 + 0.3 * Math.sin(t * m.freq * 2.3 + m.phase));
      ctx.drawImage(sprite, x - d / 2, m.y - d / 2, d, d);
    }
    ctx.globalAlpha = 1;
  }


  /* 3 ── Pointer parallax ─────────────────────────────────────────────── */

  var target = { x: 0, y: 0 };
  var current = { x: 0, y: 0 };
  var parallax = false;

  function onPointer(e) {
    target.x = (e.clientX / window.innerWidth - 0.5) * 2;
    target.y = (e.clientY / window.innerHeight - 0.5) * 2;
  }


  /* ── Frame loop ─────────────────────────────────────────────────────── */

  var raf = 0;
  var last = 0;

  function frame(now) {
    var step = last ? Math.min((now - last) / 16.667, 4) : 1;
    last = now;

    if (ctx && motes.length) { drawMotes(now, step); }

    if (parallax) {
      current.x += (target.x - current.x) * 0.045 * step;
      current.y += (target.y - current.y) * 0.045 * step;
      root.style.setProperty('--px', current.x.toFixed(4));
      root.style.setProperty('--py', current.y.toFixed(4));
    }

    raf = requestAnimationFrame(frame);
  }

  function play() {
    if (!raf) { last = 0; raf = requestAnimationFrame(frame); }
  }

  function pause() {
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
  }


  /* ── Wiring ─────────────────────────────────────────────────────────── */

  var resizeTimer = 0;

  function enable() {
    if (reduced.matches) {
      pause();
      if (ctx) { ctx.clearRect(0, 0, view.w, view.h); }
      parallax = false;
      window.removeEventListener('pointermove', onPointer);
      root.style.removeProperty('--px');
      root.style.removeProperty('--py');
      return;
    }

    if (ctx && !sprite) { sprite = makeSprite(); }
    resize();

    parallax = fine.matches;
    if (parallax) {
      window.addEventListener('pointermove', onPointer, { passive: true });
    }

    play();
  }

  window.addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () {
      if (!reduced.matches) { resize(); }
    }, 180);
  }, { passive: true });

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { pause(); } else if (!reduced.matches) { play(); }
  });

  if (reduced.addEventListener) { reduced.addEventListener('change', enable); }
  if (fine.addEventListener) { fine.addEventListener('change', enable); }

  enable();
}());
