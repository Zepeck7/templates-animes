/* ==========================================================================
   LUMA — main.js
   GSAP + ScrollTrigger + Lenis + canette 3D (can3d.js).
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
    { key: 'yuzu', label: 'YUZU', bg: '#e4ef3d', ink: '#13301b', rim: '#f4ff6a', img: IMG('yuzu') },
    { key: 'pamplemousse', label: 'PAMPLEMOUSSE ROSE', bg: '#ff5d8f', ink: '#3a0919', rim: '#ff7aa5', img: IMG('pamplemousse') },
    { key: 'citron', label: 'CITRON VERT', bg: '#79e05a', ink: '#0e2b13', rim: '#9bff7a', img: IMG('citron') },
  ];
  let can = null;
  let theme = 0;
  function setTheme(i, instant) {
    if (i === theme && !instant) return;
    theme = i;
    gsap.to(root, { '--accent': FLAVORS[i].bg, duration: instant ? 0 : .8, ease: 'power2.out', overwrite: true });
    if (can) can.setFlavor(i, instant);
    $$('.chip').forEach(c => c.classList.toggle('is-on', +c.dataset.f === i));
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
      .fromTo('.hero__cta > *, .hero__tags li', { y: 24, opacity: 0 }, { y: 0, opacity: 1, duration: .9, ease: 'power3.out', stagger: .06 }, .8)
      .fromTo('.nav', { y: -30, opacity: 0 }, { y: 0, opacity: 1, duration: .9, ease: 'power3.out' }, .8)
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
    const other = $('.chart__other'), luma = $('.chart__luma');
    [other, luma].forEach(p => { const L = p.getTotalLength(); gsap.set(p, { strokeDasharray: L, strokeDashoffset: L }); });
    gsap.fromTo('.curve__head h2', { y: 70, opacity: 0 }, { y: 0, opacity: 1, ease: 'none', scrollTrigger: { trigger: '.curve', start: 'top 80%', end: 'top 30%', scrub: 1 } });
    gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { id: 'curve', trigger: '.curve__chart', start: 'top 85%', end: 'bottom 50%', scrub: 1 } })
      .to(other, { strokeDashoffset: 0, duration: 1 }, 0)
      .to(luma, { strokeDashoffset: 0, duration: 1 }, .12)
      .from('.chart__tag--peak', { opacity: 0, scale: .4, transformOrigin: '50% 50%', duration: .12 }, .22)
      .from('.chart__tag--crash', { opacity: 0, scale: .4, transformOrigin: '50% 50%', duration: .12 }, .46)
      .from('.chart__tag--luma', { opacity: 0, scale: .4, transformOrigin: '50% 50%', duration: .14 }, .7);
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
  function initProof() {
    const num = $('#proofNum'), o = { v: 0 };
    const fmt = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
    gsap.to(o, {
      v: 12400, ease: 'power1.out',
      scrollTrigger: { id: 'proof', trigger: '.proof__head', start: 'top 85%', end: 'top 25%', scrub: 1 },
      onUpdate: () => { num.textContent = fmt(Math.round(o.v)); },
    });
    $$('.marquee').forEach(m => {
      const track = $('.marquee__track', m), dir = +m.dataset.dir;
      track.innerHTML += track.innerHTML;
      let x = 0, half = track.scrollWidth / 2, active = false;
      ScrollTrigger.create({ trigger: m, start: 'top bottom', end: 'bottom top', onToggle: s => { active = s.isActive; } });
      ScrollTrigger.addEventListener('refresh', () => { half = track.scrollWidth / 2; });
      gsap.ticker.add((t, dt) => {
        if (!active) return;
        const v = Math.abs(lenis.velocity || 0);
        x -= dir * (0.9 + v * .35) * (dt / 16.7);
        if (x <= -half) x += half;
        if (x > 0) x -= half;
        track.style.transform = `translate3d(${x.toFixed(2)}px,0,0)`;
      });
    });
  }

  /* ==========================================================================
     7. OFFRE
     ========================================================================== */
  function initOffer() {
    $$('.chip').forEach(c => c.addEventListener('click', () => setTheme(+c.dataset.f)));
    gsap.fromTo('.offer__card', { y: 90, opacity: 0 }, { y: 0, opacity: 1, ease: 'none', scrollTrigger: { trigger: '#offre', start: 'top 85%', end: 'top 25%', scrub: 1 } });
    gsap.to('#stockBar', { scaleX: 1, duration: 1.8, ease: 'expo.out', scrollTrigger: { trigger: '.stock', start: 'top 95%', toggleActions: 'play none none reverse' } });
    // urgence réelle : heure limite d'expédition (17 h)
    const now = new Date(), cut = new Date(now);
    cut.setHours(17, 0, 0, 0);
    const m = Math.round((cut - now) / 60000);
    $('#shipTxt').textContent = m > 0 ? `expédié aujourd'hui (encore ${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')})` : 'expédié demain matin';
    $('#buyBtn').addEventListener('click', e => {
      e.preventDefault();   // démo : branche ici ton panier Shopify / Stripe
      gsap.fromTo(e.currentTarget, { scale: .95 }, { scale: 1, duration: .9, ease: 'elastic.out(1, .4)' });
    });
  }

  /* ==========================================================================
     CHROME : nav, CTA flottant, curseur, boutons magnétiques
     ========================================================================== */
  function initChrome() {
    const nav = $('#nav'), cta = $('#stickyCta');
    let hidden = false;
    lenis.on('scroll', l => {
      const h = l.direction === 1 && l.scroll > innerHeight * .6;
      if (h !== hidden) { hidden = h; gsap.to(nav, { yPercent: h ? -130 : 0, duration: .7, ease: 'expo.out' }); }
    });
    const dark = {};
    ['#gouts', '#offre'].forEach(sel => {
      const el = $(sel), trig = el.parentElement.classList.contains('pin-spacer') ? el.parentElement : el;
      ScrollTrigger.create({
        trigger: trig, start: 'top 40px', end: 'bottom 40px',
        onToggle: s => { dark[sel] = s.isActive; nav.classList.toggle('is-dark', Object.values(dark).some(Boolean)); },
      });
    });
    gsap.set(cta, { xPercent: -50, yPercent: 180 });
    const hud = $('#reelBtn');
    let ctaOn = false;
    lenis.on('scroll', l => {
      const y = l.scroll, H = innerHeight, fl = ScrollTrigger.getById('flavors');
      const inFlavors = fl && y > fl.start - H * .45 && y < fl.end + H * .2;
      const on = y > H * .5 && !inFlavors && y < offerTopCache - H * .2;
      if (on !== ctaOn) { ctaOn = on; gsap.to(cta, { yPercent: on ? 0 : 180, duration: .8, ease: 'expo.out', overwrite: true }); }
      hud.classList.toggle('is-away', y > H * .35);
    });
  }
  function initCursor() {
    if (isTouch) return;
    root.classList.add('has-cursor');
    const c = $('.cursor');
    const x = gsap.quickTo(c, 'x', { duration: .35, ease: 'power3' }), y = gsap.quickTo(c, 'y', { duration: .35, ease: 'power3' });
    addEventListener('mousemove', e => { x(e.clientX); y(e.clientY); c.classList.add('is-visible'); }, { passive: true });
    document.addEventListener('mouseleave', () => c.classList.remove('is-visible'));
    document.addEventListener('mouseover', e => c.classList.toggle('is-link', !!e.target.closest('a, button')));
  }
  function initMagnetic() {
    if (isTouch) return;
    $$('.magnetic').forEach(el => {
      const xTo = gsap.quickTo(el, 'x', { duration: .6, ease: 'power3' }), yTo = gsap.quickTo(el, 'y', { duration: .6, ease: 'power3' });
      el.addEventListener('mousemove', e => {
        const r = el.getBoundingClientRect();
        xTo((e.clientX - r.left - r.width / 2) * .3);
        yTo((e.clientY - r.top - r.height / 2) * .3);
      });
      el.addEventListener('mouseleave', () => { xTo(0); yTo(0); });
    });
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
      K(Math.max(limit, offerTop + 1), { ...off, y: off.y + 2 * (limit - offerTop) / H, rx: .08, ry: 6.25, rz: -.12, lin: true }),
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
    async function cycleChips(me) {
      for (const i of [1, 2, 0]) {
        await sleep(1100 / SPEED);
        if (me !== token) return;
        setTheme(i);
      }
    }
    function waypoints() {
      const st = id => ScrollTrigger.getById(id);
      const H = innerHeight;
      const chart = $('.curve__chart');
      const pain = st('pain'), P = q => pain.start + (pain.end - pain.start) * q;
      return [
        { y: pain.start, dur: 1.6, hold: .15 },
        { y: P(OPEN_AT + .025), dur: 5.4, hold: .9 },   // pause sur le "pschhht"
        { y: pain.end, dur: 1.5, hold: .1 },
        { y: st('inside').end, dur: 6.5, hold: .7 },
        { y: docTop('.curve__chart') + chart.offsetHeight - H * .78, dur: 3.6, hold: .8 },
        { y: st('flavors').start, dur: 1.8, hold: .2 },
        { y: st('flavors').end, dur: 7.5, hold: .3 },
        { y: docTop('.proof__head') - H * .14, dur: 2.6, hold: .9 },
        { y: docTop('#offre'), dur: 3, hold: 3.8, fn: cycleChips },
        { y: lenis.limit, dur: 2.4, hold: 1.6 },
      ];
    }
    async function start() {
      if (running) return;
      running = true;
      const me = ++token;
      root.classList.add('is-reel');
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
        if (wp.fn) wp.fn(me);
        await sleep(wp.hold * 1000 / SPEED);
      }
      stop();
    }
    function stop() {
      token++;
      running = false;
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
  window.LUMA = { lenis, reel: Reel, setTheme, get can() { return can; }, debug: () => ({ spinVel, mouse: { ...mSm }, j: { ...journey(lenis.scroll) }, vel: lenis.velocity }) };

  /* ==========================================================================
     BOOT
     ========================================================================== */
  async function boot() {
    initCursor();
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
    initMagnetic();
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
