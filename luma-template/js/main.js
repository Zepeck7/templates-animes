/* ==========================================================================
   Yuzu — main.js
   GSAP + ScrollTrigger + Lenis + canette 3D (can3d.js) + boutique (fiche produit, panier).
   Raccourcis :  R = mode reel (pilote automatique)   H = masquer l'UI   Échap = stop
   URL :  ?reel        → lance le mode reel après le chargement
          ?speed=1.4   → accélère (ou ralentit, ex. 0.8) le mode reel
   ========================================================================== */
(() => {
  'use strict';

  gsap.registerPlugin(ScrollTrigger);
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const root = document.documentElement;
  const isTouch = matchMedia('(hover: none), (pointer: coarse)').matches;
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const params = new URLSearchParams(location.search);
  if (params.has('demo')) root.classList.add('is-demo');
  const SPEED = clamp(parseFloat(params.get('speed')) || 1, .3, 4);
  const mobile = () => innerWidth <= 760;
  const vw = v => v * innerWidth / 100;
  const vh = v => v * innerHeight / 100;
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  ScrollTrigger.clearScrollMemory('manual');
  window.scrollTo(0, 0);

  /* ---------- Smooth scroll ---------- */
  const lenis = new Lenis({
    duration: 1.15,
    easing: t => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
    smoothWheel: !reduceMotion,
    wheelMultiplier: .9,
    touchMultiplier: 1.4,
  });
  lenis.on('scroll', ScrollTrigger.update);
  ScrollTrigger.addEventListener('refresh', () => lenis.resize());
  gsap.ticker.add(t => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  lenis.stop();

  const docTop = sel => $(sel).getBoundingClientRect().top + lenis.scroll;
  $$('[data-scroll]').forEach(a => a.addEventListener('click', e => {
    const id = a.getAttribute('href');
    if (!id || id.charAt(0) !== '#') return;
    e.preventDefault();
    lenis.scrollTo(id === '#top' ? 0 : id, { duration: 1.8 });
  }));

  /* ---------- Goûts ---------- */
  const IMG = k => ({ slice: `img/${k}-slice.webp`, slice2: `img/${k}-slice2.webp`, leaf: 'img/leaf.webp' });
  const FLAVORS = [
    { key: 'yuzu', name: 'Yuzu', label: 'ORIGINAL', bg: '#e4ef3d', ink: '#13301b', rim: '#f4ff6a', img: IMG('yuzu') },
    { key: 'pamplemousse', name: 'Pamplemousse', label: 'PAMPLEMOUSSE ROSE', bg: '#ff5d8f', ink: '#3a0919', rim: '#ff7aa5', img: IMG('pamplemousse') },
    { key: 'citron', name: 'Citron vert', label: 'CITRON VERT', bg: '#79e05a', ink: '#0e2b13', rim: '#9bff7a', img: IMG('citron') },
  ];
  let can = null;
  let theme = 0;
  function setTheme(i, instant) {
    if (i === theme && !instant) return;
    theme = i;
    gsap.to(root, { '--accent': FLAVORS[i].bg, duration: instant ? 0 : .8, ease: 'power2.out', overwrite: true });
    if (can) can.setFlavor(i, instant);
    $$('.swatch').forEach(c => { const on = +c.dataset.f === i; c.classList.toggle('is-on', on); c.setAttribute('aria-checked', on); });
    const fn = $('#flavorName');
    if (fn) fn.textContent = FLAVORS[i].name;
  }

  /* ---------- Découpage de texte ---------- */
  function splitWords(el) {
    const walk = node => {
      Array.from(node.childNodes).forEach(n => {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment();
          n.textContent.split(/([ \t\n\r]+)/).forEach(p => {
            if (!p) return;
            if (/^[ \t\n\r]+$/.test(p)) { frag.appendChild(document.createTextNode(' ')); return; }
            const w = document.createElement('span'), i = document.createElement('span');
            w.className = 'w'; i.textContent = p; w.appendChild(i); frag.appendChild(w);
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1) walk(n);
      });
    };
    walk(el);
    return $$('.w > span', el);
  }
  function splitChars(el) {
    const txt = el.textContent;
    el.textContent = '';
    for (const ch of txt) {
      const s = document.createElement('span');
      s.className = 'ch';
      s.textContent = ch === ' ' ? ' ' : ch;
      el.appendChild(s);
    }
    return $$('.ch', el);
  }

  /* ---------- Sprites (fruits IA) ----------
     .spr (scroll : échelle/rotation autour du centre) > .spr__in (position) > img (flottement) */
  const fxFront = $('#fxFront'), fxBack = $('#fxBack');
  const SPRITES = [];
  function sprite(o) {
    const el = document.createElement('div');
    el.className = 'spr';
    const inner = document.createElement('div');
    inner.className = 'spr__in';
    const img = new Image();
    img.src = `img/${o.src}.webp`;
    img.alt = '';
    img.draggable = false;
    inner.appendChild(img);
    el.appendChild(inner);
    if (o.blur) inner.style.filter = `blur(${o.blur}px)`;
    (o.L === 'f' ? fxFront : fxBack).appendChild(el);
    Object.assign(o, { el, inner, img });
    SPRITES.push(o);
    if (!reduceMotion) {
      gsap.to(img, {
        y: gsap.utils.random(-14, 14), rotation: gsap.utils.random(-9, 9),
        duration: gsap.utils.random(2.6, 4.4), ease: 'sine.inOut', yoyo: true, repeat: -1, delay: Math.random() * 2,
      });
    }
    return o;
  }
  const sx = o => vw(mobile() ? clamp(o.x * 1.7, -44, 44) : o.x);
  const sy = o => vh(mobile() ? o.y * .62 - 8 : o.y);   // mobile : fruits resserrés autour de la canette (plus haute)
  const sw = o => vh(o.w) * (mobile() ? .72 : 1);
  function layoutSprites() {
    SPRITES.forEach(o => {
      gsap.set(o.el, { width: sw(o), xPercent: -50, yPercent: -50 });
      if (!o.intro) gsap.set(o.inner, { x: sx(o), y: sy(o), rotation: o.r });
    });
  }
  const preload = srcs => Promise.all(srcs.map(src => new Promise(r => { const i = new Image(); i.onload = i.onerror = r; i.src = src; })));

  /* ==========================================================================
     LOADER
     ========================================================================== */
  function runLoader(ready) {
    const fill = $('#loaderFill'), num = $('#loaderNum'), o = { v: 0 };
    const upd = () => { num.textContent = Math.round(o.v); fill.style.clipPath = `inset(${(100 - o.v).toFixed(2)}% 0 0 0)`; };
    return new Promise(res => {
      const t0 = performance.now();
      gsap.to(o, { v: 82, duration: 1.5, ease: 'power2.out', onUpdate: upd });
      ready.then(() => {
        const wait = Math.max(0, 1.5 - (performance.now() - t0) / 1000);
        gsap.to(o, { v: 100, duration: .55, delay: wait, ease: 'power2.inOut', overwrite: true, onUpdate: upd, onComplete: res });
      });
    });
  }
  function loaderOut() {
    return gsap.timeline()
      .to('.loader__word, .loader__count', { yPercent: -35, opacity: 0, duration: .55, ease: 'power3.in' })
      .to('#loader', { yPercent: -100, duration: 1, ease: 'expo.inOut' }, '-=.2')
      .set('#loader', { display: 'none' });
  }

  /* ==========================================================================
     1. HERO
     ========================================================================== */
  const intro = { y: 2.3, ry: -1.4, s: .55 };
  const HERO = [
    { L: 'f', src: 'yuzu-slice', w: 17, x: -25, y: 21, r: -22 },
    { L: 'f', src: 'leaf', w: 13, x: 21, y: -22, r: 24 },
    { L: 'f', src: 'yuzu-slice2', w: 9, x: 15, y: 27, r: 40 },
    { L: 'b', src: 'yuzu-fruit', w: 25, x: 29, y: 9, r: 12, blur: 2 },
    { L: 'b', src: 'yuzu-slice', w: 11, x: -31, y: -23, r: 70, blur: 4 },
    { L: 'b', src: 'yuzu-slice2', w: 7, x: -11, y: -32, r: -30, blur: 6 },
  ];
  let heroTl;
  function initHero() {
    const sprs = HERO.map(o => sprite(Object.assign(o, { intro: true })));
    sprs.forEach(o => gsap.set(o.inner, { opacity: 0, scale: 0 }));
    heroTl = gsap.timeline({ paused: true });
    heroTl
      .fromTo('.hero__word span', { yPercent: 75, opacity: 0, rotate: 7 }, { yPercent: 0, opacity: 1, rotate: 0, duration: 1.4, ease: 'expo.out', stagger: .07 }, 0)
      .fromTo(intro, { y: 2.3, ry: -1.4, s: .55 }, { y: 0, ry: 0, s: 1, duration: 2, ease: 'expo.out' }, .1)
      .fromTo(sprs.map(o => o.inner), { x: 0, y: 0, scale: 0, opacity: 0, rotation: i => HERO[i].r - 120 },
        { x: i => sx(HERO[i]), y: i => sy(HERO[i]), scale: 1, opacity: 1, rotation: i => HERO[i].r, duration: 1.6, ease: 'expo.out', stagger: .05 }, .45)
      .fromTo('.hero__title .line > span', { yPercent: 110 }, { yPercent: 0, duration: 1.1, ease: 'expo.out', stagger: .08 }, .55)
      .fromTo('.hero__rating, .hero__cta > *, .hero__tags li', { y: 24, opacity: 0 }, { y: 0, opacity: 1, duration: .9, ease: 'power3.out', stagger: .06 }, .8)
      .fromTo('.site-header', { y: -30, opacity: 0 }, { y: 0, opacity: 1, duration: .9, ease: 'power3.out' }, .8)
      .add(() => sprs.forEach(o => { o.intro = false; }));
    heroTl.progress(0);

    // sortie au scroll
    const st = { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: 1 };
    const letters = $$('.hero__word span');
    const spread = [-16, -5, 5, 16];
    gsap.timeline({ scrollTrigger: st })
      .fromTo(letters, { x: 0, y: 0, opacity: 1 }, { x: i => vw(spread[i]), y: i => vh(i === 1 || i === 2 ? -14 : -4), opacity: 0, ease: 'none', immediateRender: false }, 0)
      .fromTo('.hero__bottom, .hero__tags', { y: 0, opacity: 1 }, { y: () => -vh(14), opacity: 0, ease: 'none', immediateRender: false }, 0)
      .fromTo('.hero__glow', { scale: 1, opacity: 1 }, { scale: 1.6, opacity: 0, ease: 'none', immediateRender: false }, 0)
      .fromTo(sprs.map(o => o.el), { scale: 1, y: 0, opacity: 1 }, { scale: i => HERO[i].L === 'f' ? 2.1 : 1.5, y: () => -vh(18), opacity: 0, ease: 'power1.in', immediateRender: false }, 0);
  }

  /* ==========================================================================
     2. LE PROBLÈME
     ========================================================================== */
  // fin de la section : la canette monte, la languette saute, "PSCHHHT"
  const OPEN_AT = .8, CLOSE_AT = .74;
  let popChars = [];
  function popIn() {
    gsap.fromTo(popChars, { yPercent: 70, scale: .2, rotation: () => gsap.utils.random(-35, 35), opacity: 0 },
      { yPercent: 0, scale: 1, rotation: () => gsap.utils.random(-5, 5), opacity: 1, duration: .75, ease: 'back.out(2.6)', stagger: .03, overwrite: true });
  }
  function popReset() { gsap.set(popChars, { opacity: 0, overwrite: true }); }
  function initPain() {
    const lines = $$('.pain__line').map(l => splitWords(l));
    popChars = splitChars($('.pain__pop span'));
    gsap.set(popChars, { opacity: 0 });
    const box = $('#cubes');
    for (let i = 0; i < 13; i++) box.insertAdjacentHTML('beforeend', '<i class="cube"></i>');
    const cubes = $$('.cube');
    lines.forEach(w => gsap.set(w, { yPercent: 115 }));
    const tl = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: { id: 'pain', trigger: '#pain', start: 'top top', end: '+=380%', pin: true, scrub: 1, anticipatePin: 1 },
    });
    const wIn = (w, at) => tl.fromTo(w, { yPercent: 115 }, { yPercent: 0, duration: .06, stagger: .01, ease: 'power3.out' }, at);
    const wOut = (w, at) => tl.to(w, { yPercent: -115, duration: .05, stagger: .007, ease: 'power3.in' }, at);
    wIn(lines[0], .02); wOut(lines[0], .19);
    wIn(lines[1], .25);
    tl.fromTo(cubes, { y: () => -vh(75), rotation: () => gsap.utils.random(-140, 140), opacity: 0 },
      { y: 0, rotation: () => gsap.utils.random(-14, 14), opacity: 1, duration: .09, stagger: .007, ease: 'bounce.out' }, .29);
    wOut(lines[1], .49);
    tl.to(cubes, { y: () => vh(60), rotation: '+=120', opacity: 0, duration: .06, stagger: .004, ease: 'power2.in' }, .49);
    wIn(lines[2], .55);
    // la canette arrive par en bas et pousse la phrase vers le haut
    tl.to('.pain__line[data-line="2"]', { y: () => -vh(34), scale: .62, opacity: 0, duration: .12, ease: 'power2.in' }, .65);
    tl.fromTo('.pain__pop', { opacity: 1, scale: 1 }, { opacity: 0, scale: 1.12, duration: .07, ease: 'power2.in' }, .93);
    tl.set({}, {}, 1);
  }

  /* ==========================================================================
     3. DEDANS — les fruits explosent hors de la canette
     ========================================================================== */
  const INSIDE = [
    { L: 'f', src: 'yuzu-slice', w: 15, x: -19, y: -17, r: -30 },
    { L: 'f', src: 'leaf', w: 12, x: 17, y: 23, r: 150 },
    { L: 'f', src: 'yuzu-slice2', w: 8, x: 12, y: -28, r: 20 },
    { L: 'f', src: 'yuzu-slice', w: 9, x: -9, y: 30, r: 80 },
    { L: 'b', src: 'yuzu-fruit', w: 19, x: 26, y: -7, r: -15, blur: 2 },
    { L: 'b', src: 'leaf', w: 10, x: -27, y: 12, r: -40, blur: 3 },
    { L: 'b', src: 'yuzu-slice2', w: 10, x: -15, y: 3, r: 60, blur: 4 },
    { L: 'b', src: 'yuzu-slice', w: 7, x: 7, y: -12, r: 10, blur: 6 },
  ];
  function initInside() {
    const sprs = INSIDE.map(sprite);
    const tl = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: { id: 'inside', trigger: '#dedans', start: 'top top', end: '+=320%', pin: true, scrub: 1, anticipatePin: 1 },
    });
    tl.fromTo('.inside__title', { y: 50, opacity: 0 }, { y: 0, opacity: 1, duration: .08, ease: 'power3.out' }, 0);
    // rayons X : l'étiquette devient du verre, on voit le liquide pétiller
    const xr = { v: 0 }, setX = () => { if (can) can.setXray(xr.v); };
    tl.fromTo(xr, { v: 0 }, { v: 1, duration: .26, ease: 'power1.inOut', onUpdate: setX }, .08)
      .to(xr, { v: 0, duration: .1, ease: 'power1.in', onUpdate: setX }, .86);
    sprs.forEach((o, i) => {
      const a = .02 + i * .014, b = a + .26;
      tl.fromTo(o.el, { scale: .04, rotation: -150, opacity: 0 }, { scale: 1, rotation: 0, opacity: 1, duration: .26, ease: 'power3.out' }, a)
        .to(o.el, { scale: 1.12, rotation: 14, duration: .9 - b }, b)
        .to(o.el, { scale: 2.5, opacity: 0, duration: .1, ease: 'power2.in' }, .9);
    });
    $$('.stat').forEach((s, i) => {
      const t = .2 + i * .16, b = $('b', s), o = { v: 0 }, to = +b.dataset.to;
      tl.fromTo(s, { y: 40, opacity: 0 }, { y: 0, opacity: 1, duration: .07, ease: 'power3.out' }, t)
        .to(o, { v: to, duration: .1, ease: 'power1.out', onUpdate: () => { b.textContent = Math.round(o.v); } }, t);
    });
    tl.set({}, {}, 1);
  }

  /* ==========================================================================
     4. LA COURBE
     ========================================================================== */
  function initCurve() {
    // repères du graphique (unités du viewBox) : 0 h → x 30, 4 h → x 610, énergie 0 → y 300, 100 % → y 50
    const X0 = 30, X1 = 610, Y0 = 300, Y100 = 50;
    const sample = p => {   // x → y le long d'une courbe
      const L = p.getTotalLength(), xs = [], ys = [];
      for (let i = 0; i <= 300; i++) { const pt = p.getPointAtLength(L * i / 300); xs.push(pt.x); ys.push(pt.y); }
      return x => { let lo = 0, hi = xs.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (xs[m] < x) lo = m; else hi = m; } const t = (x - xs[lo]) / ((xs[hi] - xs[lo]) || 1); return ys[lo] + (ys[hi] - ys[lo]) * clamp(t, 0, 1); };
    };
    const yL = sample($('.chart__luma')), yO = sample($('.chart__other'));
    const clip = $('#chartClipRect'), cur = $('#chartCursor'), dL = $('#dotLuma'), dO = $('#dotOther');
    const tip = $('#chartTip'), box = $('.chart__box'), tags = [[$('.chart__tag--peak'), 102], [$('.chart__tag--crash'), 200]];
    const pct = y => `${Math.round(clamp((Y0 - y) / (Y0 - Y100), 0, 1) * 100)} %`;
    let reveal = X0, hover = null;
    function draw() {
      const x = hover == null ? reveal : Math.min(hover, reveal);
      const ly = yL(x), oy = yO(x);
      clip.setAttribute('width', reveal);
      cur.setAttribute('x1', x); cur.setAttribute('x2', x);
      dL.setAttribute('cx', x); dL.setAttribute('cy', ly);
      dO.setAttribute('cx', x); dO.setAttribute('cy', oy);
      tags.forEach(([el, at]) => el.classList.toggle('is-on', reveal >= at));
      const h = (x - X0) / (X1 - X0) * 4, hh = Math.floor(h), mm = Math.round((h - hh) * 60 / 5) * 5;
      $('#tipT').textContent = `${hh + (mm === 60 ? 1 : 0)} h ${String(mm === 60 ? 0 : mm).padStart(2, '0')}`;
      $('#tipY').textContent = pct(ly); $('#tipO').textContent = pct(oy);
      // la bulle suit le curseur, au-dessus de la courbe Yuzu, sans sortir du cadre
      const k = box.clientWidth / 640, tw = tip.offsetWidth, th = tip.offsetHeight;
      const tx = clamp(x * k + 16, 0, box.clientWidth - tw), tx2 = x * k + 16 + tw > box.clientWidth ? x * k - 16 - tw : tx;
      tip.style.transform = `translate3d(${clamp(tx2, 0, box.clientWidth - tw).toFixed(1)}px, ${clamp(Math.min(ly, oy) * k - th - 14, 0, 9999).toFixed(1)}px, 0)`;
    }
    const prog = { v: 0 };
    const M = mobile();
    gsap.to(prog, {
      v: 1, ease: 'none',
      scrollTrigger: M
        ? { id: 'curve', trigger: '.curve__card', start: 'top 78%', end: 'bottom 72%', scrub: .6 }
        : { id: 'curve', trigger: '.curve', start: 'top top', end: '+=110%', pin: true, scrub: .6, anticipatePin: 1 },
      onUpdate: () => { reveal = X0 + (X1 - X0) * clamp((prog.v - (M ? 0 : .06)) / (M ? 1 : .84), 0, 1); draw(); },
    });
    if (!isTouch) {
      box.addEventListener('pointermove', e => { const r = box.getBoundingClientRect(); hover = clamp((e.clientX - r.left) / r.width * 640, X0, X1); draw(); });
      box.addEventListener('pointerleave', () => { hover = null; draw(); });
    }
    addEventListener('resize', draw);
    gsap.from('.curve__copy > *', { y: 50, opacity: 0, duration: 1, ease: 'power3.out', stagger: .08, scrollTrigger: { trigger: '.curve', start: 'top 70%' } });
    gsap.from('.curve__card', { y: 60, opacity: 0, duration: 1.1, ease: 'power3.out', scrollTrigger: { trigger: '.curve', start: 'top 65%' } });
    draw();
  }

  /* ==========================================================================
     5. GOÛTS — fond, mot géant, fruits et étiquette changent ensemble
     ========================================================================== */
  const FSET = k => [
    { L: 'f', src: `${k}-slice`, w: 16, x: -24, y: 20, r: -25 },
    { L: 'f', src: `${k}-slice2`, w: 10, x: 22, y: -25, r: 30 },
    { L: 'b', src: `${k}-fruit`, w: 23, x: 27, y: 14, r: 10, blur: 2 },
    { L: 'b', src: k === 'yuzu' ? 'leaf' : `${k}-slice`, w: 11, x: -27, y: -21, r: 60, blur: 4 },
  ];
  function fitWords() {
    $$('.fword').forEach(el => {
      el.style.fontSize = '100px';
      const r = document.createRange();
      r.selectNodeContents(el);
      const w = r.getBoundingClientRect().width || 1;
      el.style.fontSize = Math.min(100 * innerWidth * .93 / w, vh(mobile() ? 30 : 52)) + 'px';
    });
  }
  /* Vague plein écran : la nouvelle couleur monte comme un liquide (canvas 2D derrière le texte) */
  function makeFlood(host) {
    const c = document.createElement('canvas');
    c.className = 'flood';
    c.setAttribute('aria-hidden', 'true');
    host.prepend(c);
    const g = c.getContext('2d');
    let W = 0, H = 0, dpr = 1, st = null, drawn = false;
    const size = () => {
      dpr = Math.min(devicePixelRatio || 1, 1.5);
      W = c.width = Math.round(host.clientWidth * dpr);
      H = c.height = Math.round(host.clientHeight * dpr);
      drawn = true;
    };
    size();
    addEventListener('resize', size);
    const bub = Array.from({ length: 30 }, () => ({ x: Math.random(), d: Math.random(), r: 3 + Math.random() * 11, s: .4 + Math.random() * .9 }));
    const pts = [];
    function paint(time) {
      if (!st || st.lv <= 0 || st.lv >= 1) { if (drawn) { g.clearRect(0, 0, W, H); drawn = false; } return; }
      drawn = true;
      const { lv, from, to } = st;
      const env = Math.sin(Math.PI * lv);
      const base = H * (1.1 - lv * 1.2);
      const amp = H * .05 * env + 5 * dpr;
      g.fillStyle = from;
      g.fillRect(0, 0, W, H);
      pts.length = 0;
      for (let x = 0; x <= W + 16 * dpr; x += 14 * dpr) {
        const u = x / W;
        pts.push(x, base + Math.sin(u * 6.3 + time * 3 + lv * 8) * amp + Math.sin(u * 15.7 - time * 2.3) * amp * .32 + (u - .5) * H * .12 * env);
      }
      g.beginPath();
      g.moveTo(0, H);
      for (let i = 0; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
      g.lineTo(W, H);
      g.closePath();
      g.fillStyle = to;
      g.fill();
      // écume
      g.beginPath();
      for (let i = 0; i < pts.length; i += 2) i ? g.lineTo(pts[i], pts[i + 1] + 4 * dpr) : g.moveTo(pts[i], pts[i + 1] + 4 * dpr);
      g.strokeStyle = 'rgba(255,255,255,.55)';
      g.lineWidth = 3.5 * dpr;
      g.stroke();
      // bulles qui remontent sous la surface
      g.strokeStyle = 'rgba(255,255,255,.5)';
      g.lineWidth = 2 * dpr;
      for (const b of bub) {
        const y = base + amp * 1.6 + ((1 - ((b.d + time * b.s * .35) % 1)) * H * .32);
        if (y > H + 20) continue;
        g.beginPath();
        g.arc(b.x * W, y, b.r * dpr, 0, Math.PI * 2);
        g.stroke();
      }
    }
    gsap.ticker.add(paint);
    return { set: (lv, from, to) => { st = { lv, from, to }; } };
  }

  function initFlavors() {
    const sec = $('#gouts');
    const flood = makeFlood($('.flavors__stage'));
    const words = $$('.fword');
    fitWords();
    const chars = words.map(splitChars);
    ScrollTrigger.addEventListener('refreshInit', fitWords);
    const descs = $$('.flavors__desc p'), dots = $$('.flavors__dots i'), num = $('#fNum');
    const sets = FLAVORS.map(f => FSET(f.key).map(sprite));
    gsap.set(chars.slice(1), { yPercent: 110 });
    gsap.set(descs.slice(1), { yPercent: 100, opacity: 0 });
    let shown = 0;
    const tl = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: {
        id: 'flavors', trigger: sec, start: 'top top', end: '+=320%', pin: true, scrub: 1, anticipatePin: 1,
        onUpdate: self => {
          const i = self.progress < .32 ? 0 : self.progress < .65 ? 1 : 2;
          if (i !== shown) { shown = i; num.textContent = '0' + (i + 1); setTheme(i); }
        },
      },
    });
    const sIn = (set, at) => set.forEach((o, k) => tl.fromTo(o.el, { scale: .15, rotation: -80, opacity: 0 }, { scale: 1, rotation: 0, opacity: 1, duration: .1, ease: 'power3.out' }, at + k * .012));
    const sOut = (set, at) => set.forEach((o, k) => tl.to(o.el, { scale: 2.2, rotation: 45, opacity: 0, duration: .08, ease: 'power2.in' }, at + k * .006));
    const wOut = (c, at) => tl.to(c, { yPercent: -110, duration: .06, stagger: .004, ease: 'power3.in' }, at);
    const wIn = (c, at) => tl.fromTo(c, { yPercent: 110 }, { yPercent: 0, duration: .07, stagger: .004, ease: 'power3.out' }, at);
    const dSwap = (a, b, at) => tl.to(descs[a], { yPercent: -100, opacity: 0, duration: .05 }, at).fromTo(descs[b], { yPercent: 100, opacity: 0 }, { yPercent: 0, opacity: 1, duration: .06 }, at + .04);
    sIn(sets[0], 0);
    wIn(chars[0], 0);
    [[0, 1, .29], [1, 2, .62]].forEach(([a, b, t]) => {
      sOut(sets[a], t); wOut(chars[a], t);
      const fp = { v: 0 };
      tl.fromTo(fp, { v: 0 }, { v: 1, duration: .1, onUpdate: () => flood.set(fp.v, FLAVORS[a].bg, FLAVORS[b].bg) }, t - .005)
        .set(sec, { backgroundColor: FLAVORS[b].bg }, t + .094);
      dSwap(a, b, t + .01);
      wIn(chars[b], t + .05); sIn(sets[b], t + .05);
    });
    sOut(sets[2], .93);
    dots.forEach((d, i) => tl.fromTo(d, { '--p': 0 }, { '--p': 1, duration: .32 }, i * .33));
    tl.set({}, {}, 1);
  }

  /* ==========================================================================
     BANDEAU — mots géants qui défilent et penchent avec la vitesse de scroll
     ========================================================================== */
  function initBand() {
    const rows = $$('.band__row');
    if (!rows.length) return;
    let skew = 0, active = false;
    ScrollTrigger.create({ trigger: '.band', start: 'top bottom', end: 'bottom top', onToggle: s => { active = s.isActive; } });
    const items = rows.map(r => {
      const track = $('.band__track', r), base = track.innerHTML;
      while (track.scrollWidth < innerWidth * 2.4) track.innerHTML += base;
      track.innerHTML += track.innerHTML;
      return { track, dir: r.classList.contains('band__row--b') ? 1 : -1, x: 0, half: track.scrollWidth / 2 };
    });
    ScrollTrigger.addEventListener('refresh', () => items.forEach(o => { o.half = o.track.scrollWidth / 2; }));
    gsap.ticker.add((t, dt) => {
      if (!active) return;
      const v = lenis.velocity || 0, k = dt / 16.7;
      skew += (clamp(v * -.35, -14, 14) - skew) * Math.min(1, .12 * k);
      items.forEach(o => {
        o.x += o.dir * (1.1 + Math.abs(v) * .45) * k;
        if (o.x <= -o.half) o.x += o.half;
        if (o.x > 0) o.x -= o.half;
        o.track.style.transform = `translate3d(${o.x.toFixed(1)}px,0,0) skewX(${skew.toFixed(2)}deg)`;
      });
    });
  }

  /* ==========================================================================
     6. AVIS
     ========================================================================== */
  /* contenu de démonstration : à remplacer par les vrais avis du client (ou un widget Judge.me / Trustpilot) */
  const REVIEWS = [
    { r: 5, f: 0, pack: 'Pack 12', date: '28/11/2026', name: 'Inès B.', city: 'Lyon', up: 21,
      t: 'Remplace mon café de 15 h', b: "J'en prends une après la pause déj. Pas de pic bizarre ni de coup de barre une heure après. Le goût est vraiment acidulé, pas sirupeux comme les energy drinks classiques." },
    { r: 4, f: 2, pack: 'Pack 6', date: '25/11/2026', name: 'Hugo M.', city: 'Nantes', up: 9,
      t: 'Très bon, un peu trop pétillant pour moi', b: "Le citron vert est super frais et on ne sent pas du tout l'absence de sucre. 4 étoiles parce que je la trouve un peu trop gazeuse, mais je recommande.",
      reply: "Merci Hugo ! Astuce : servie bien fraîche dans un verre, elle pétille un peu moins." },
    { r: 5, f: 1, pack: 'Pack 24', date: '21/11/2026', name: 'Thomas R.', city: 'Paris', up: 17,
      t: 'Mon équipe est devenue accro', b: "Commandé pour le bureau, le pack de 24 est parti en une semaine. Le pamplemousse fait l'unanimité. Livré en 2 jours, carton impeccable." },
    { r: 5, f: 0, pack: 'Abonnement', date: '16/11/2026', name: 'Camille D.', city: 'Bordeaux', up: 32,
      t: 'Enfin sans la descente', b: "Je buvais deux energy drinks par jour pendant mes révisions, avec le crash qui va avec. Là je tiens l'après-midi sans trembler. Passée à l'abonnement : −15 % et je décale une livraison en un clic." },
    { r: 4, f: 1, pack: 'Pack 12', date: '12/11/2026', name: 'Sarah L.', city: 'Lille', up: 6,
      t: 'Bon goût, livraison rapide', b: "Le pamplemousse est très réussi, légèrement amer comme le vrai fruit. Un peu cher à l'unité, d'où le pack de 12 qui revient bien moins cher." },
    { r: 5, f: 2, pack: 'Pack 12', date: '08/11/2026', name: 'Yanis K.', city: 'Marseille', up: 11,
      t: 'La meilleure des trois', b: "J'ai pris le pack découverte avant de choisir : le citron vert est le plus rafraîchissant après le sport. 30 kcal, plus d'excuse." },
    { r: 5, f: 0, pack: 'Pack 6', date: '03/11/2026', name: 'Nora A.', city: 'Toulouse', up: 4,
      t: 'Offert, puis recommandé', b: "Offert à mon frère qui ne jurait que par les sodas. Il a recommandé un pack derrière. Et la canette est vraiment belle." },
    { r: 5, f: 1, pack: 'Pack 6', date: '29/10/2026', name: 'Léa F.', city: 'Rennes', up: 8,
      t: 'Parfait avant la salle', b: "Une canette 30 minutes avant la séance, énergie stable du début à la fin. Le pamplemousse est mon préféré." },
    { r: 3, f: 2, pack: 'Pack 6', date: '24/10/2026', name: 'Julien P.', city: 'Strasbourg', up: 3,
      t: 'Bien fait, mais pas pour moi', b: "Produit de qualité et la caféine du thé vert est plus douce. Je préfère simplement les boissons plus sucrées. Rien à redire sur le service.",
      reply: "Merci Julien pour ton retour honnête ! Le pamplemousse est le plus rond des trois, si tu veux retenter." },
  ];
  const FIRST = 6;
  function initReviews() {
    const grid = $('#rvGrid'), more = $('#rvMore');
    const ini = n => n.split(' ').map(w => w[0]).join('').replace('.', '');
    grid.innerHTML = REVIEWS.map((v, i) => `<article class="rcard" data-f="${v.f}" data-i="${i}">
        <div class="rcard__top"><span class="rcard__stars" aria-label="${v.r} sur 5"><b>${'★'.repeat(v.r)}</b>${'★'.repeat(5 - v.r)}</span><time>${v.date}</time></div>
        <h4>${v.t}</h4>
        <p>${v.b}</p>
        ${v.reply ? `<div class="rcard__reply"><b>Réponse de Yuzu</b>${v.reply}</div>` : ''}
        <div class="rcard__who"><i>${ini(v.name)}</i><div><b>${v.name}</b><span>${v.city} · <em>✓ Achat vérifié</em></span></div><span class="rcard__tag">${FLAVORS[v.f].name} · ${v.pack}</span></div>
        <div class="rcard__foot">Utile ? <button class="rcard__help" type="button" data-up="${v.up}">Oui (${v.up})</button></div>
      </article>`).join('');
    let filter = 'all', all = false;
    const show = () => {
      $$('.rcard', grid).forEach(c => {
        const i = +c.dataset.i, f = c.dataset.f;
        c.hidden = filter === 'all' ? (!all && i >= FIRST) : f !== filter;
      });
      more.hidden = filter !== 'all' || all;
      clearTimeout(show.t); show.t = setTimeout(() => ScrollTrigger.refresh(), 60);
    };
    $$('.rv__chip').forEach(ch => ch.addEventListener('click', () => {
      filter = ch.dataset.rf;
      $$('.rv__chip').forEach(c => c.classList.toggle('is-on', c === ch));
      show();
      gsap.fromTo($$('.rcard:not([hidden])', grid), { y: 18, opacity: 0 }, { y: 0, opacity: 1, duration: .5, stagger: .05, ease: 'power3.out' });
    }));
    more.addEventListener('click', () => { all = true; show(); });
    grid.addEventListener('click', e => {
      const b = e.target.closest('.rcard__help');
      if (!b) return;
      const on = b.classList.toggle('is-on');
      b.textContent = `Oui (${+b.dataset.up + (on ? 1 : 0)})`;
    });
    $('.rv__write').addEventListener('click', () => toast("Démo : le formulaire d'avis se branche sur Judge.me ou Trustpilot"));
    show();
    gsap.from('.rv__sum, .rcard:not([hidden])', { y: 40, opacity: 0, duration: .9, ease: 'power3.out', stagger: .06, scrollTrigger: { trigger: '.rv', start: 'top 80%' } });
  }

  function initProof() {
    const num = $('#proofNum'), o = { v: 0 };
    const fmt = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
    gsap.to(o, {
      v: 12400, ease: 'power1.out',
      scrollTrigger: { id: 'proof', trigger: '.proof__head', start: 'top 85%', end: 'top 25%', scrub: 1 },
      onUpdate: () => { num.textContent = fmt(Math.round(o.v)); },
    });
    initReviews();
  }

  /* ==========================================================================
     7. OFFRE
     ========================================================================== */
  /* --- prix (à adapter au catalogue du client) --- */
  const UNIT_PRICE = 2.99, SUB_OFF = .15, FREE_SHIP = 30;
  const PACKS = [{ n: 6, price: 14.9 }, { n: 12, price: 24.9 }, { n: 24, price: 44.9 }];
  const eur = v => v.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' });
  const sel = { pack: 1, plan: 0, qty: 1 };                       // le goût = theme
  const unitPrice = (pack, plan) => PACKS[pack].price * (plan ? 1 - SUB_OFF : 1);

  function renderPdp() {
    const p = PACKS[sel.pack], now = unitPrice(sel.pack, sel.plan), was = p.n * UNIT_PRICE;
    $('#pdpNow').textContent = eur(now);
    $('#pdpWas').textContent = eur(was);
    $('#pdpSave').textContent = `−${Math.round((1 - now / was) * 100)} %`;
    $('#pdpUnit').textContent = `Soit ${eur(now / p.n)} la canette · TVA incluse`;
    $('#planOnce').textContent = eur(p.price);
    $('#planSub').textContent = eur(p.price * (1 - SUB_OFF));
    $('#qty').textContent = sel.qty;
    $('#buyPrice').textContent = eur(now * sel.qty);
    $('#stickyInfo').textContent = `${p.n} canettes · ${eur(now)}`;
    $$('.pack').forEach(b => { const on = +b.dataset.pack === sel.pack; b.classList.toggle('is-on', on); b.setAttribute('aria-checked', on); });
    $$('.plan').forEach(b => { const on = +b.dataset.plan === sel.plan; b.classList.toggle('is-on', on); b.setAttribute('aria-checked', on); });
  }

  function initOffer() {
    $$('.swatch').forEach(c => c.addEventListener('click', () => setTheme(+c.dataset.f)));
    $$('.pack').forEach(b => b.addEventListener('click', () => { sel.pack = +b.dataset.pack; renderPdp(); }));
    $$('.plan').forEach(b => b.addEventListener('click', () => { sel.plan = +b.dataset.plan; renderPdp(); }));
    $$('#pdp .qty button').forEach(b => b.addEventListener('click', () => { sel.qty = clamp(sel.qty + +b.dataset.q, 1, 20); renderPdp(); }));
    renderPdp();
    gsap.fromTo('.pdp', { y: 70, opacity: 0 }, { y: 0, opacity: 1, ease: 'none', scrollTrigger: { trigger: '#offre', start: 'top 85%', end: 'top 30%', scrub: 1 } });
    // heure limite d'expédition (17 h)
    const now = new Date(), cut = new Date(now);
    cut.setHours(17, 0, 0, 0);
    const m = Math.round((cut - now) / 60000);
    $('#shipTxt').textContent = m > 0 ? `expédié aujourd'hui (encore ${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')})` : 'expédié demain matin';
    $('#buyBtn').addEventListener('click', e => {
      gsap.fromTo(e.currentTarget, { scale: .96 }, { scale: 1, duration: .8, ease: 'elastic.out(1, .45)' });
      Cart.add(theme, sel.pack, sel.plan, sel.qty);
      Cart.open();
    });
    $('#stickyAdd').addEventListener('click', () => { Cart.add(theme, sel.pack, sel.plan, 1); Cart.open(); });
  }

  /* ==========================================================================
     PANIER — tiroir latéral (démo : branche le bouton de paiement sur Shopify / Stripe)
     ========================================================================== */
  const Cart = (() => {
    const items = [];
    const el = $('#cart'), list = $('#cartItems'), btn = $('#cartBtn'), count = $('#cartCount');
    let isOpen = false;
    const total = () => items.reduce((s, it) => s + unitPrice(it.pack, it.plan) * it.qty, 0);
    const n = () => items.reduce((s, it) => s + it.qty, 0);
    function render() {
      list.innerHTML = items.map((it, i) => {
        const f = FLAVORS[it.f], p = PACKS[it.pack];
        return `<li class="cart-item">
          <div class="cart-item__img" style="background:${f.bg}"><img src="img/${f.key}-slice.webp" alt=""></div>
          <div><h4>Pack ${p.n} canettes · ${f.name}</h4><p>${it.plan ? 'Abonnement −15 % · toutes les 4 semaines' : 'Achat unique'}</p>
            <div class="cart-item__row"><div class="qty"><button type="button" data-i="${i}" data-d="-1" aria-label="Retirer un"><svg><use href="#i-minus"/></svg></button><span>${it.qty}</span><button type="button" data-i="${i}" data-d="1" aria-label="Ajouter un"><svg><use href="#i-plus"/></svg></button></div>
            <button class="cart-item__rm" type="button" data-rm="${i}">Retirer</button></div></div>
          <span class="cart-item__price">${eur(unitPrice(it.pack, it.plan) * it.qty)}</span>
        </li>`;
      }).join('');
      const t = total(), left = FREE_SHIP - t;
      $('#cartTotal').textContent = eur(t);
      $('#cartN').textContent = `(${n()})`;
      $('#shipMsg').innerHTML = left > 0 ? `Plus que <b>${eur(left)}</b> pour la livraison offerte` : '<svg><use href="#i-check"/></svg><b>Livraison offerte débloquée</b>';
      $('#shipBar').style.width = `${Math.min(100, t / FREE_SHIP * 100)}%`;
      el.classList.toggle('is-free', left <= 0);
      el.classList.toggle('is-empty', !items.length);
      // suggestions : les goûts pas encore dans le panier, en pack de 6
      const inCart = new Set(items.map(it => it.f));
      const sug = FLAVORS.map((f, i) => i).filter(i => !inCart.has(i)).slice(0, items.length ? 2 : 3);
      $('#cartUpsell').innerHTML = sug.length ? `<h5>${items.length ? 'Complète ton panier' : 'Nos packs de 6'}</h5><div class="ups">${sug.map(i => {
        const f = FLAVORS[i];
        return `<div class="ups__item"><div class="ups__img" style="background:${f.bg}"><img src="img/${f.key}-slice.webp" alt=""></div>
          <div><b>Pack 6 · ${f.name}</b><span>${eur(PACKS[0].price)}</span></div>
          <button class="ups__add" type="button" data-add="${i}"><svg><use href="#i-plus"/></svg>Ajouter</button></div>`;
      }).join('')}</div>` : '';
      count.textContent = n();
      btn.classList.toggle('has-items', items.length > 0);
    }
    function add(f, pack, plan, qty) {
      const found = items.find(it => it.f === f && it.pack === pack && it.plan === plan);
      if (found) found.qty = Math.min(20, found.qty + qty); else items.push({ f, pack, plan, qty });
      render();
      gsap.fromTo(count, { scale: 1.6 }, { scale: 1, duration: .7, ease: 'elastic.out(1, .4)', clearProps: 'scale' });
    }
    function open() {
      if (isOpen) return;
      isOpen = true;
      el.classList.add('is-open');
      el.setAttribute('aria-hidden', 'false');
      if (!root.classList.contains('is-reel')) lenis.stop();
      if (items.length) gsap.fromTo('.cart-item', { x: 40, opacity: 0 }, { x: 0, opacity: 1, duration: .7, ease: 'expo.out', stagger: .06, delay: .25 });
    }
    function close() {
      if (!isOpen) return;
      isOpen = false;
      el.classList.remove('is-open');
      el.setAttribute('aria-hidden', 'true');
      if (!root.classList.contains('is-reel')) lenis.start();
    }
    $('#cartUpsell').addEventListener('click', e => {
      const b = e.target.closest('[data-add]');
      if (!b) return;
      add(+b.dataset.add, 0, 0, 1);
      gsap.fromTo('.cart-item:last-child', { x: 40, opacity: 0 }, { x: 0, opacity: 1, duration: .7, ease: 'expo.out' });
    });
    list.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.rm != null) items.splice(+b.dataset.rm, 1);
      else if (b.dataset.d) { const it = items[+b.dataset.i]; it.qty += +b.dataset.d; if (it.qty < 1) items.splice(+b.dataset.i, 1); }
      render();
    });
    $$('[data-close]', el).forEach(b => b.addEventListener('click', close));
    btn.addEventListener('click', () => (isOpen ? close() : open()));
    addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
    $('#checkoutBtn').addEventListener('click', e => {
      const b = e.currentTarget;
      if (b.classList.contains('is-loading') || !items.length) return;
      b.classList.add('is-loading');
      $('.btn__lbl', b).textContent = 'Redirection vers le paiement…';
      setTimeout(() => {
        b.classList.remove('is-loading');
        $('.btn__lbl', b).textContent = 'Paiement sécurisé';
        toast('Démo : le paiement se branche sur Shopify ou Stripe');
      }, 1500);
    });
    render();
    return { add, open, close, get isOpen() { return isOpen; }, clear: () => { items.length = 0; render(); } };
  })();

  let toastT = 0;
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('is-on');
    clearTimeout(toastT);
    toastT = setTimeout(() => t.classList.remove('is-on'), 2600);
  }

  /* ==========================================================================
     EN-TÊTE, barre d'achat flottante, accordéons, newsletter, reflets du verre
     ========================================================================== */
  function initChrome() {
    const nav = $('#nav'), cta = $('#stickyCta');
    let hidden = false;
    lenis.on('scroll', l => {
      const h = l.direction === 1 && l.scroll > innerHeight * .6 && !nav.classList.contains('menu-open');
      if (h !== hidden) { hidden = h; gsap.to(nav, { yPercent: h ? -130 : 0, duration: .7, ease: 'expo.out' }); }
      nav.classList.toggle('is-scrolled', l.scroll > 20);
    });
    const dark = {};
    ['#gouts', '#offre', '#faq'].forEach(s => {
      const el = $(s), trig = el.parentElement.classList.contains('pin-spacer') ? el.parentElement : el;
      ScrollTrigger.create({
        trigger: trig, start: 'top 70px', end: 'bottom 70px',
        onToggle: st => { dark[s] = st.isActive; nav.classList.toggle('is-dark', Object.values(dark).some(Boolean)); },
      });
    });
    // menu mobile
    const menuBtn = $('#menuBtn');
    const setMenu = on => { nav.classList.toggle('menu-open', on); menuBtn.setAttribute('aria-expanded', on); };
    menuBtn.addEventListener('click', () => setMenu(!nav.classList.contains('menu-open')));
    $$('#menu a').forEach(a => a.addEventListener('click', () => setMenu(false)));

    gsap.set(cta, { xPercent: () => (mobile() ? 0 : -50), yPercent: 180 });
    ScrollTrigger.addEventListener('refresh', () => gsap.set(cta, { xPercent: mobile() ? 0 : -50 }));
    const hud = $('#reelBtn');
    let ctaOn = false;
    lenis.on('scroll', l => {
      const y = l.scroll, H = innerHeight;
      // la barre reste discrète : jamais pendant les grandes animations ni sur la fiche produit
      const inPin = ['pain', 'inside', 'curve', 'flavors'].some(id => { const t = ScrollTrigger.getById(id); return t && y > t.start - H * .45 && y < t.end + H * .2; });
      const on = y > H * .5 && !inPin && y < offerTopCache - H * .8;
      if (on !== ctaOn) { ctaOn = on; gsap.to(cta, { yPercent: on ? 0 : 180, duration: .8, ease: 'expo.out', overwrite: 'auto' }); }
      hud.classList.toggle('is-away', y > H * .35);
    });

    // accordéons : la page change de hauteur → on recalcule les positions
    let rf = 0;
    $$('details').forEach(d => d.addEventListener('toggle', () => { clearTimeout(rf); rf = setTimeout(() => ScrollTrigger.refresh(), 120); }));

    // newsletter (démo : rien n'est envoyé)
    $('#newsForm').addEventListener('submit', e => {
      e.preventDefault();
      const v = e.currentTarget.email.value.trim(), ok = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
      $('#newsOk').textContent = ok ? 'Merci ! Ton code −10 % arrive dans ta boîte mail.' : 'Vérifie ton adresse e-mail.';
      $('#newsOk').style.color = ok ? '' : '#ff8a8a';
    });

    // verre liquide : le reflet suit la souris
    if (!isTouch) {
      $$('.btn--glass').forEach(b => b.addEventListener('pointermove', e => {
        const r = b.getBoundingClientRect();
        b.style.setProperty('--mx', `${((e.clientX - r.left) / r.width * 100).toFixed(1)}%`);
        b.style.setProperty('--my', `${((e.clientY - r.top) / r.height * 100).toFixed(1)}%`);
      }));
    }
  }

  /* ==========================================================================
     TRAJET DE LA CANETTE — une position par moment de la page
     x, y : fraction de l'écran (-1 → 1)   s : échelle   ry : tours sur elle-même
     ========================================================================== */
  let keys = [], offerTopCache = Infinity, openY = Infinity, closeY = Infinity;
  function buildKeys() {
    const st = id => ScrollTrigger.getById(id);
    const pain = st('pain'), ins = st('inside'), fl = st('flavors');
    if (!pain || !ins || !fl) return;
    const H = innerHeight, M = mobile();
    const offerTop = docTop('#offre');
    offerTopCache = offerTop;
    const limit = ScrollTrigger.maxScroll(window);
    // ordi : la canette reste à côté de la fiche produit jusqu'à la fin de la section
    const holdEnd = M ? offerTop : Math.max(offerTop, offerTop + $('#offre').offsetHeight - H);
    const hero = M ? { y: .36, s: .56 } : { y: -.02, s: 1 };
    const inS = M ? { y: .2, s: .62 } : { y: -.02, s: 1.04 };
    const flS = M ? { y: .1, s: .82 } : { y: -.02, s: 1 };
    const off = M ? { x: 0, y: .5, s: .5 } : { x: -.5, y: -.02, s: .95 };
    const K = (p, o) => Object.assign({ p, x: 0, y: 0, s: 1, rx: .08, ry: 0, rz: 0 }, o);
    const F = q => fl.start + (fl.end - fl.start) * q;
    const P = q => pain.start + (pain.end - pain.start) * q;
    // ouverture : canette inclinée vers nous pour voir le dessus
    const openS = M ? { y: -.04, s: .7 } : { y: -.27, s: 1.04 };
    openY = P(OPEN_AT); closeY = P(CLOSE_AT);
    keys = [
      K(0, { ...hero, rx: .06, ry: 0, rz: -.1 }),
      K(pain.start, { y: -1.95, s: hero.s * .9, rx: .4, ry: .5, rz: .3 }),
      K(P(.63), { y: -1.95, s: openS.s * .9, rx: .2, ry: .55, rz: .25 }),
      K(P(.78), { ...openS, rx: .44, ry: 1, rz: -.04 }),
      K(pain.end, { ...openS, y: openS.y + .04, rx: .4, ry: 1.04, rz: -.02, lin: true }),
      K(ins.start, { ...inS, rx: .12, ry: 1.2, rz: .04 }),
      K(ins.end, { ...inS, rx: .1, ry: 2, rz: -.04, lin: true }),
      K(ins.end + H * .8, { x: .7, y: 1.95, s: .8, rx: .3, ry: 2.5, rz: .4 }),
      K(ins.end + H * .8, { y: -1.95, s: flS.s, rx: .3, ry: 2.5, rz: .2 }),
      K(fl.start - H * .9, { y: -1.95, s: flS.s, rx: .3, ry: 2.6, rz: .2 }),
      // goûts : logo de face pendant chaque goût, un tour complet à chaque changement
      K(fl.start, { ...flS, rx: .08, ry: 3, rz: -.06 }),
      K(F(.26), { ...flS, rx: .08, ry: 3, rz: -.06 }),
      K(F(.38), { ...flS, rx: .08, ry: 4, rz: -.06 }),
      K(F(.59), { ...flS, rx: .08, ry: 4, rz: -.06 }),
      K(F(.71), { ...flS, rx: .08, ry: 5, rz: -.06 }),
      K(fl.end, { ...flS, rx: .08, ry: 5, rz: -.06 }),
      K(fl.end + H * .8, { x: -.25, y: 1.95, s: .85, rx: .3, ry: 5.5, rz: .3 }),
      K(fl.end + H * .8, { x: off.x, y: -1.95, s: off.s, rx: .3, ry: 5.5, rz: -.2 }),
      K(offerTop - H * .95, { x: off.x, y: -1.95, s: off.s, rx: .3, ry: 5.5, rz: -.2 }),
      K(offerTop, { ...off, rx: .08, ry: 6, rz: -.12 }),
      K(holdEnd, { ...off, rx: .08, ry: 6.12, rz: -.12, lin: true }),
      K(Math.max(limit, holdEnd + 1), { ...off, y: off.y + 2 * (limit - holdEnd) / H, rx: .08, ry: 6.25, rz: -.12, lin: true }),
    ];
    for (let i = 1; i < keys.length; i++) if (keys[i].p < keys[i - 1].p) keys[i].p = keys[i - 1].p;
  }
  const smooth = t => t * t * (3 - 2 * t);
  const PROPS = ['x', 'y', 's', 'rx', 'ry', 'rz'];
  const out = {};
  function journey(y) {
    if (!keys.length) return null;
    if (y <= keys[0].p) return keys[0];
    for (let i = 0; i < keys.length - 1; i++) {
      const a = keys[i], b = keys[i + 1];
      if (y < b.p) {
        const span = b.p - a.p, t = span > 0 ? (y - a.p) / span : 1, e = b.lin ? t : smooth(t);
        PROPS.forEach(k => { out[k] = a[k] + (b[k] - a[k]) * e; });
        return out;
      }
    }
    return keys[keys.length - 1];
  }

  const mouse = { x: 0, y: 0 }, mSm = { x: 0, y: 0 };
  if (!isTouch) addEventListener('mousemove', e => { mouse.x = e.clientX / innerWidth * 2 - 1; mouse.y = e.clientY / innerHeight * 2 - 1; }, { passive: true });
  let spinVel = 0;
  function frame(time, dtMs) {
    const k = clamp((dtMs || 16.7) / 16.7, .2, 4);
    if (!can || !keys.length) return;
    const y = lenis.scroll;
    const j = journey(y);
    spinVel = clamp(spinVel * Math.pow(.93, k) + (lenis.velocity || 0) * .0004 * k, -.5, .5);
    mSm.x += (mouse.x - mSm.x) * Math.min(1, .05 * k);
    mSm.y += (mouse.y - mSm.y) * Math.min(1, .05 * k);
    can.setState({
      x: j.x,
      y: j.y + intro.y + Math.sin(time * 1.3) * .012,
      s: j.s * intro.s,
      rx: j.rx + mSm.y * .12,
      ry: j.ry + intro.ry + spinVel + mSm.x * .05,
      rz: j.rz + Math.sin(time * .9) * .025,
    });
    if (!can.opened && y >= openY) { can.open(); popIn(); }
    else if (can.opened && y < closeY) { can.close(); popReset(); }
    const fl = ScrollTrigger.getById('flavors');
    const bubbles = y < keys[1].p * .6 || (fl && y > fl.start - innerHeight * .3 && y < fl.end) ? 1 : 0;
    can.setBubbles(bubbles);
    can.render(time);
    // légère parallaxe des couches de fruits
    gsap.set(fxFront, { x: mSm.x * -22, y: mSm.y * -14 });
    gsap.set(fxBack, { x: mSm.x * 10, y: mSm.y * 7 });
  }

  /* ==========================================================================
     MODE REEL — pilote automatique pour filmer / enregistrer l'écran
     ========================================================================== */
  const Reel = (() => {
    let running = false, token = 0;
    const cd = $('#countdown');
    const ease = t => -(Math.cos(Math.PI * t) - 1) / 2;
    const go = (y, dur) => new Promise(res => lenis.scrollTo(y, { duration: dur, easing: ease, lock: true, force: true, onComplete: res }));
    // à la boutique : on passe les 3 goûts, on ajoute au panier, le tiroir s'ouvre puis se referme
    async function shopDemo(me) {
      for (const i of [1, 2, 0]) {
        await sleep(1000 / SPEED);
        if (me !== token) return;
        setTheme(i);
      }
      await sleep(900 / SPEED);
      if (me !== token) return;
      const b = $('#buyBtn'), r = b.getBoundingClientRect();
      if (r.bottom > innerHeight - 20) await go(lenis.scroll + r.bottom - innerHeight + innerHeight * .12, .9 / SPEED);
      if (me !== token) return;
      await sleep(250 / SPEED);
      b.click();
      await sleep(1700 / SPEED);
      if (me !== token) return;
      // on prend la suggestion : la barre de livraison offerte se remplit et passe au vert
      const up = $('#cartUpsell .ups__add');
      if (up) { up.classList.add('is-press'); await sleep(260 / SPEED); if (me !== token) return; up.click(); }
      await sleep(2200 / SPEED);
      if (me !== token) return;
      Cart.close();
      await sleep(500 / SPEED);
    }
    function waypoints() {
      const st = id => ScrollTrigger.getById(id);
      const H = innerHeight;
      const pain = st('pain'), P = q => pain.start + (pain.end - pain.start) * q;
      return [
        { y: pain.start, dur: 1.6, hold: .15 },
        { y: P(OPEN_AT + .025), dur: 5.4, hold: .9 },   // pause sur le "pschhht"
        { y: pain.end, dur: 1.5, hold: .1 },
        { y: st('inside').end, dur: 6.5, hold: .7 },
        { y: st('curve').start, dur: 2, hold: .1 },
        { y: st('curve').end, dur: 4.6, hold: .9 },   // le curseur balaie les 4 heures
        { y: st('flavors').start, dur: 1.8, hold: .2 },
        { y: st('flavors').end, dur: 7.5, hold: .3 },
        { y: docTop('.proof__head') - H * .14, dur: 2.6, hold: .9 },
        { y: docTop('.rv') - H * .1, dur: 2.2, hold: 1.4 },   // les avis
        { y: docTop('#offre'), dur: 3, hold: 0, fn: shopDemo, wait: true },
        { y: lenis.limit, dur: 3.2, hold: 1.6 },
      ];
    }
    async function start() {
      if (running) return;
      running = true;
      const me = ++token;
      root.classList.add('is-reel');
      Cart.close();
      Cart.clear();
      lenis.start();
      lenis.scrollTo(0, { immediate: true, force: true });
      setTheme(0, true);
      heroTl.pause(0);
      await sleep(250);
      for (const n of ['3', '2', '1']) {
        cd.textContent = n;
        gsap.fromTo(cd, { autoAlpha: 1, scale: 1.3 }, { autoAlpha: 0, scale: .85, duration: .85, ease: 'power2.in' });
        await sleep(900);
        if (me !== token) return;
      }
      cd.textContent = '';
      heroTl.timeScale(Math.max(1, SPEED * .9)).restart();
      await sleep(3400 / SPEED);
      for (const wp of waypoints()) {
        if (me !== token) return;
        if (Math.abs(wp.y - lenis.scroll) > 2) await go(wp.y, wp.dur / SPEED);
        if (me !== token) return;
        if (wp.fn) { const p = wp.fn(me); if (wp.wait) await p; }
        await sleep(wp.hold * 1000 / SPEED);
      }
      stop();
    }
    function stop() {
      token++;
      running = false;
      Cart.close();
      root.classList.remove('is-reel');
      gsap.set(cd, { autoAlpha: 0 });
      heroTl.timeScale(1).progress(1);
      lenis.scrollTo(lenis.scroll, { immediate: true, force: true });
    }
    addEventListener('keydown', e => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;   // laisse passer Ctrl+R, Ctrl+Maj+R, Ctrl+H… (raccourcis du navigateur)
      if (e.target.closest && e.target.closest('input, textarea, select')) return;
      const k = e.key.toLowerCase();
      if (k === 'r') { e.preventDefault(); running ? stop() : start(); }
      else if (k === 'escape' && running) stop();
      else if (k === 'h') root.classList.toggle('is-clean');
    });
    $('#reelBtn').addEventListener('click', start);
    return { start, stop };
  })();
  window.SITE = window.LUMA = { lenis, reel: Reel, setTheme, cart: Cart, get can() { return can; }, debug: () => ({ spinVel, mouse: { ...mSm }, j: { ...journey(lenis.scroll) }, vel: lenis.velocity }) };

  /* ==========================================================================
     BOOT
     ========================================================================== */
  async function boot() {
    const assets = (async () => {
      try {
        await Promise.race([
          Promise.all([document.fonts.load('700 100px "Clash Display"'), document.fonts.load('600 100px "Clash Display"'), document.fonts.load('500 20px "Satoshi"')]),
          sleep(3000),
        ]);
      } catch (e) { /* polices de secours */ }
      const imgs = ['yuzu', 'pamplemousse', 'citron'].flatMap(k => ['slice', 'slice2', 'fruit'].map(s => `img/${k}-${s}.webp`)).concat('img/leaf.webp');
      await Promise.race([preload(imgs), sleep(6000)]);
      try {
        can = await Can3D.init($('#can3d'), { flavors: FLAVORS });
      } catch (e) {
        console.warn('WebGL indisponible :', e);
        $('#can3d').style.display = 'none';
      }
    })();
    const loading = runLoader(assets);
    await assets;
    // toujours repartir du hero (certains navigateurs restaurent le scroll au rechargement)
    window.scrollTo(0, 0);
    lenis.scrollTo(0, { immediate: true, force: true });

    // Sections, dans l'ordre de la page (important pour les pins)
    initHero();
    initPain();
    initInside();
    initCurve();
    initBand();
    initFlavors();
    initProof();
    initOffer();
    initChrome();
    layoutSprites();
    ScrollTrigger.addEventListener('refreshInit', () => { if (can) can.resize(); });
    ScrollTrigger.addEventListener('refresh', () => { layoutSprites(); buildKeys(); });
    ScrollTrigger.refresh();
    buildKeys();
    gsap.ticker.add(frame);

    await loading;
    if (lenis.scroll > 2) { window.scrollTo(0, 0); lenis.scrollTo(0, { immediate: true, force: true }); ScrollTrigger.update(); }
    loaderOut();
    gsap.delayedCall(.55, () => heroTl.play());
    lenis.start();
    $('#reelBtn').classList.add('is-ready');
    if (params.has('reel')) setTimeout(Reel.start, 900);
  }

  addEventListener('load', () => ScrollTrigger.refresh());
  boot();
})();
