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
    gsap.to(root, { '--accent': FLAVORS[i].bg, '--accent-ink': FLAVORS[i].ink, duration: instant ? 0 : .8, ease: 'power2.out', overwrite: true });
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
    if (o.clip) img.style.clipPath = o.clip;          // ex. demi-rondelle
    if (o.flip) gsap.set(img, { scaleX: -1 });        // le même fruit, vu de l'autre côté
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
    if (window.Mouille) {   // pastilles et boutons mouillés comme la canette
      Mouille.wet($$('.hero__tags li'));
      Mouille.wet($$('.hero__btns .btn--glass, #stickyAdd'), { seed: 20 });
      Mouille.wet($$('.hero__btns .btn--line'), { seed: 40, light: true });
    }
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
    const onUpd = [];
    tl.eventCallback('onUpdate', () => { const p = tl.progress(); onUpd.forEach(f => f(p)); });
    // les mots en avant : un trait de surligneur se tire sous eux quand ils arrivent, se retire quand ils partent
    const ems = $$('.pain__line em');
    gsap.set(ems, { '--mk': 0 });
    const mkIn = (i, at) => tl.to(ems[i], { '--mk': 1, duration: .045, ease: 'power2.out' }, at);
    const mkOut = (i, at) => tl.to(ems[i], { '--mk': 0, duration: .025, ease: 'power2.in' }, at);
    mkIn(0, .075); mkOut(0, .185);
    mkIn(1, .305); mkOut(1, .485);
    mkIn(2, .605);
    // l'heure en roulette : « 09 h. » tourne jusqu'à « 15 h. » quand la phrase est là (chaque chiffre est une bande)
    const hrWord = lines[0].find(sp => sp.textContent.trim() === '15');
    if (hrWord) {
      const strip = () => `<span class="odo"><span class="odo__s">${Array.from({ length: 11 }, (_, i) => `<i class="odo__d">${i % 10}</i>`).join('')}</span></span>`;
      hrWord.setAttribute('aria-label', '15');
      hrWord.innerHTML = `<span class="odo-h" aria-hidden="true">${strip()}${strip()}</span>`;
      const od = $$('.odo', hrWord), ods = od.map(o => $('.odo__s', o));
      // largeur propre de chaque chiffre (en em) : la bande prend la largeur du chiffre affiché, « 15 » reste serré
      let dw = [];
      const measure = () => {
        const fs = parseFloat(getComputedStyle(hrWord).fontSize), t = document.createElement('span');
        t.style.cssText = 'position:absolute;visibility:hidden;white-space:pre';
        hrWord.appendChild(t);
        dw = Array.from({ length: 10 }, (_, d) => { t.textContent = String(d); return t.getBoundingClientRect().width / fs; });
        t.remove();
      };
      const hr = { v: 9 };
      const draw = () => {
        if (!dw.length) measure();
        const v = hr.v, u = v - 10 * Math.floor(v / 10);                     // unités : 9 → 0 → 5
        const tens = Math.floor(v / 10) + Math.min(1, Math.max(0, u - 9));   // la dizaine bascule pendant que 9 passe à 0
        [tens, v].forEach((pos, i) => {
          const off = ((pos % 10) + 10) % 10, a = Math.floor(off), f = off - a;
          ods[i].style.transform = `translate3d(0, ${(-off * .98).toFixed(4)}em, 0)`;
          od[i].style.width = `${(dw[a % 10] + (dw[(a + 1) % 10] - dw[a % 10]) * f).toFixed(4)}em`;
        });
      };
      addEventListener('resize', () => { dw = []; draw(); });
      draw();
      let hrOn = false, hrTw = null;
      onUpd.push(p => {
        const want = p > .07 && p < .2;
        if (want === hrOn) return;
        hrOn = want;
        if (hrTw) hrTw.kill();
        if (want && !reduceMotion) hrTw = gsap.to(hr, { v: 15, duration: 1.7, ease: 'power2.inOut', onUpdate: draw });
        else { hr.v = want ? 15 : 9; draw(); }
      });
      if (document.fonts) document.fonts.ready.then(() => { dw = []; draw(); });
    }
    const wIn = (w, at) => tl.fromTo(w, { yPercent: 115 }, { yPercent: 0, duration: .06, stagger: .01, ease: 'power3.out' }, at);
    const wOut = (w, at) => tl.to(w, { yPercent: -115, duration: .05, stagger: .007, ease: 'power3.in' }, at);
    wIn(lines[0], .02); wOut(lines[0], .19);
    wIn(lines[1], .25);
    const sugar3d = can && can.sugar;
    if (sugar3d) {
      // les 13 sucres en vrai 3D (can3d.js) : la grille .cubes (invisible) ne sert plus qu'à donner leurs places ;
      // ils tombent quand la phrase arrive, le sol s'ouvre quand elle repart
      const layout = () => {
        const rs = cubes.map(c => c.getBoundingClientRect()), floor = Math.max(...rs.map(r => r.bottom));
        const tops = [...new Set(rs.map(r => Math.round(r.top)))].sort((a, b) => b - a);   // rangée du bas d'abord
        return rs.map(r => ({ x: r.left + r.width / 2, floor, size: r.width, z: -1.25 * tops.indexOf(Math.round(r.top)) }));
      };
      let sState = 'off';
      onUpd.push(p => {
        const want = p < .285 ? 'off' : p < .49 ? 'drop' : 'gone';
        if (want === sState) return;
        // un saut (lien du menu, rechargement) traverse la section sans la montrer : rien ne tombe
        const st = ScrollTrigger.getById('pain'), y = lenis.scroll, here = st && y > st.start - 2 && y < st.end + 2;
        if (want === 'drop' && here) can.sugar.drop(layout());
        else if (want === 'gone' && here && sState === 'drop') can.sugar.release();
        else can.sugar.clear();
        sState = want;
      });
    } else {
      tl.fromTo(cubes, { y: () => -vh(75), rotation: () => gsap.utils.random(-140, 140), opacity: 0 },
        { y: 0, rotation: () => gsap.utils.random(-14, 14), opacity: 1, duration: .09, stagger: .007, ease: 'bounce.out' }, .29);
      tl.to(cubes, { y: () => vh(60), rotation: '+=120', opacity: 0, duration: .06, stagger: .004, ease: 'power2.in' }, .49);
    }
    wOut(lines[1], .49);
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
     4. LA COURBE — deux canettes-fusées dessinent leur ligne
     La Yuzu, propulsée par son jet, tient 4 h et se vide à la fin. L'energy drink sucré file au
     pic, s'y vide, tombe en chute libre et rebondit (vraies paraboles, la ligne est sa trajectoire).
     ========================================================================== */
  // étiquette de la canette concurrente : générique, aucune vraie marque
  function rivalLabel() {
    const W = 2048, H = 1240, c = document.createElement('canvas');
    c.width = W; c.height = H;
    const g = c.getContext('2d');
    g.fillStyle = '#1b1e27'; g.fillRect(0, 0, W, H);
    const sh = g.createLinearGradient(0, 0, 0, H);
    sh.addColorStop(0, 'rgba(255,255,255,.07)'); sh.addColorStop(.5, 'rgba(255,255,255,0)'); sh.addColorStop(1, 'rgba(0,0,0,.25)');
    g.fillStyle = sh; g.fillRect(0, 0, W, H);
    g.fillStyle = '#ff5a36'; g.fillRect(W * .36, 0, W * .28, H);           // bande orange (face avant)
    g.fillStyle = '#ffb21f'; g.fillRect(W * .335, 0, W * .014, H); g.fillRect(W * .651, 0, W * .014, H);
    g.save(); g.translate(W * .5, H * .5); g.rotate(-Math.PI / 2);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '700 100px "Clash Display", sans-serif';
    const fs = 100 * (H * .78) / g.measureText('RUSH').width;
    g.font = `700 ${fs}px "Clash Display", sans-serif`;
    g.fillStyle = '#15171e'; g.fillText('RUSH', 0, fs * .05);
    g.fillStyle = '#fff'; g.font = '700 58px "Satoshi", sans-serif';
    g.fillText('ENERGY DRINK', 0, -fs * .36 - 46);
    g.fillText('27 g DE SUCRE', 0, fs * .36 + 52);
    g.restore();
    g.fillStyle = '#ff5a36'; g.fillRect(0, 0, W, 22); g.fillRect(0, H - 22, W, 22);
    return c;
  }

  function initCurve() {
    // repères du graphique (unités du viewBox) : 0 h → x 30, 4 h → x 610, énergie 0 → y 300, 100 % → y 50
    const X0 = 30, X1 = 610, Y0 = 300, Y100 = 50;
    const M = mobile();
    const f2 = v => v.toFixed(2);
    const sample = p => {   // x → y le long d'une courbe
      const L = p.getTotalLength(), xs = [], ys = [];
      for (let i = 0; i <= 600; i++) { const pt = p.getPointAtLength(L * i / 600); xs.push(pt.x); ys.push(pt.y); }
      return x => { let lo = 0, hi = xs.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (xs[m] < x) lo = m; else hi = m; } const t = (x - xs[lo]) / ((xs[hi] - xs[lo]) || 1); return ys[lo] + (ys[hi] - ys[lo]) * clamp(t, 0, 1); };
    };
    const cub = (a, b, c, d, t) => { const u = 1 - t; return u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d; };
    const dcub = (a, b, c, d, t) => { const u = 1 - t; return 3 * u * u * (b - a) + 6 * u * t * (c - b) + 3 * t * t * (d - c); };
    const onCubic = (P, x) => {
      let lo = 0, hi = 1;
      for (let i = 0; i < 28; i++) { const m = (lo + hi) / 2; if (cub(P[0], P[2], P[4], P[6], m) < x) lo = m; else hi = m; }
      const t = (lo + hi) / 2;
      return { y: cub(P[1], P[3], P[5], P[7], t), dx: dcub(P[0], P[2], P[4], P[6], t), dy: dcub(P[1], P[3], P[5], P[7], t) };
    };

    // --- la canette sucrée : la physique de sa chute écrit sa ligne ---
    const LEN = M ? 56 : 40;                       // longueur d'une canette (unités du graphique)
    const SPR_H = LEN / .86, SPR_W = SPR_H * 110 / 240;
    const HALF = LEN * .226;                       // demi-épaisseur : couchée, son centre est à FLOOR
    const FLOOR = Y0 - HALF;
    const RISE = [30, 280, 60, 275, 76, 62, 102, 58];
    const LUMA = [[30, 280, 82, 276, 112, 134, 176, 127], [176, 127, 262, 119, 468, 117, 540, 123], [540, 123, 576, 127, 596, 139, 610, 150]];
    const PX = 102, PY = 58, S0 = (58 - 62) / (102 - 76), XC = 200;
    const B = (FLOOR - PY - S0 * (XC - PX)) / (XC - PX) ** 2;   // gravité (en unités de la courbe)
    const arcs = [{ x0: PX, y0: PY, s: S0, L: XC - PX, hit: 1 }];
    {
      const s1 = S0 + 2 * B * (XC - PX);
      let x = XC, sImp = s1, e = .42;                // 1er choc : la canette s'écrase, puis rebonds plus vifs
      for (let k = 0; k < 12; k++) {
        const s = -e * sImp, L = -s / B;
        if (s * s / (4 * B) < .4) break;
        arcs.push({ x0: x, y0: FLOOR, s, L, hit: -s / s1 });
        x += L; sImp = -s; e = .5;
      }
    }
    let rr = Math.atan2(S0, 1) - Math.PI / 2;      // au pic : couchée, le fond devant
    arcs.forEach((a, k) => {
      a.r0 = rr;
      if (k === 0) rr = Math.PI / 2 + Math.ceil((rr + 2.6 - Math.PI / 2) / Math.PI) * Math.PI;   // un demi-tour en tombant, à plat au choc
      else if (k === 1) rr += Math.PI;
      a.r1 = rr; a.wob = k >= 2 ? .3 * a.hit : 0;
      a.xe = a.x0 + a.L;
    });
    const XR = arcs[arcs.length - 1].xe, RR = rr;
    const pathO = $('.chart__other');
    let d = 'M30,280 C60,275 76,62 102,58';
    arcs.forEach(a => { d += ` Q${f2(a.x0 + a.L / 2)},${f2(a.y0 + a.s * a.L / 2)} ${f2(a.xe)},${f2(FLOOR)}`; });
    pathO.setAttribute('d', `${d} L${X1},${f2(FLOOR)}`);
    const crashTag = $('.chart__tag--crash');
    $('circle', crashTag).setAttribute('cx', XC); $('circle', crashTag).setAttribute('cy', f2(Y0 - 2));
    $('text', crashTag).setAttribute('x', XC + 16); $('text', crashTag).setAttribute('y', f2(Y0 - 16));

    function lumaAt(x) {
      x = clamp(x, X0, X1);
      const seg = LUMA.find(s => x <= s[6]) || LUMA[2], c = onCubic(seg, x);
      return { x, y: c.y, rot: Math.atan2(c.dy, c.dx) - Math.PI / 2, jet: clamp((X1 - x) / 75, 0, 1), sq: 0 };
    }
    function rivalAt(x) {
      x = clamp(x, X0, X1);
      if (x <= PX) { const c = onCubic(RISE, x); return { x, y: c.y, rot: Math.atan2(c.dy, c.dx) - Math.PI / 2, jet: clamp((PX - x) / 12, 0, 1), sq: 0 }; }
      let sq = 0;
      for (const a of arcs) { const dd = Math.abs(x - a.xe); if (dd < 7) sq = Math.max(sq, .22 * a.hit * Math.exp(-dd / 1.7)); }
      for (const a of arcs) {
        if (x < a.xe) {
          const u = x - a.x0, q = u / a.L;
          return { x, y: a.y0 + a.s * u + B * u * u, rot: a.r0 + (a.r1 - a.r0) * q + a.wob * Math.sin(Math.PI * q), jet: 0, sq };
        }
      }
      return { x: XR, y: FLOOR, rot: RR, jet: 0, sq };
    }

    const yL = sample($('.chart__luma')), yO = sample(pathO);
    const clip = $('#chartClipRect'), cur = $('#chartCursor'), dL = $('#dotLuma'), dO = $('#dotOther');
    const tip = $('#chartTip'), box = $('.chart__box'), svg = $('#chart');
    const tags = [[$('.chart__tag--peak'), PX], [crashTag, XC]];
    const pct = y => `${Math.round(clamp((Y0 - y) / (Y0 - Y100), 0, 1) * 100)} %`;

    // --- l'heure en roulette : chaque chiffre est une bande qui tourne jusqu'au bon chiffre ---
    const tipT = $('#tipT');
    const strip = n => `<span class="odo"><span class="odo__s">${Array.from({ length: n + 1 }, (_, i) => `<i class="odo__d">${i % n}</i>`).join('')}</span></span>`;
    tipT.innerHTML = `${strip(5)}<span class="odo__h">h</span>${strip(6)}${strip(10)}`;
    tipT.setAttribute('aria-label', '0 h 00');
    const odo = $$('.odo__s', tipT).map((el, i) => ({ el, n: [5, 6, 10][i], p: 0, shown: -1 }));
    function setTime(min, dt) {
      const tg = [Math.floor(min / 60), Math.floor(min / 10), min];
      const k = dt == null ? 1 : 1 - Math.exp(-dt * 13);
      odo.forEach((o, i) => {
        o.p += (tg[i] - o.p) * k;
        if (Math.abs(tg[i] - o.p) < .002) o.p = tg[i];
        const off = ((o.p % o.n) + o.n) % o.n;
        if (off !== o.shown) { o.shown = off; o.el.style.transform = `translate3d(0, ${(-off * 1.25).toFixed(4)}em, 0)`; }
      });
      tipT.setAttribute('aria-label', `${tg[0]} h ${String(min % 60).padStart(2, '0')}`);
    }

    // --- les canettes : sprites de la vraie canette 3D, sur un canvas posé sur le graphique ---
    let cans = null;
    if (can && can.bake) {
      try {
        cans = { luma: can.bake({ flavor: 0, ry: -.12, rx: .12, frame: 5.2 }), rival: can.bake({ label: rivalLabel(), ry: -.06, rx: .12, frame: 5.2 }) };
      } catch (e) { cans = null; }
    }
    const cv = document.createElement('canvas');
    cv.className = 'chart__cans';
    cv.setAttribute('aria-hidden', 'true');
    box.insertBefore(cv, tip);
    const ctx = cv.getContext('2d');
    if (cans) box.classList.add('has-cans');
    let k = 1, dpr = 1, sprL = null, sprR = null;
    const fit = (src, hpx) => {   // réduit par moitiés pour un sprite net
      let c = src;
      while (c.height > hpx * 2.2) {
        const n = document.createElement('canvas');
        n.width = Math.max(1, Math.round(c.width / 2)); n.height = Math.max(1, Math.round(c.height / 2));
        const g = n.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, n.width, n.height);
        c = n;
      }
      return c;
    };
    const dropSpr = col => {
      const c = document.createElement('canvas'); c.width = c.height = 32;
      const g = c.getContext('2d'), gr = g.createRadialGradient(12, 11, 1, 16, 16, 15);
      gr.addColorStop(0, 'rgba(255,255,255,.95)'); gr.addColorStop(.32, col); gr.addColorStop(.75, col.replace(/[\d.]+\)$/, '.55)')); gr.addColorStop(1, col.replace(/[\d.]+\)$/, '0)'));
      g.fillStyle = gr; g.beginPath(); g.arc(16, 16, 16, 0, Math.PI * 2); g.fill();
      return c;
    };
    const accent = getComputedStyle(svg).color.replace('rgb(', 'rgba(').replace(')', ', 1)');
    const DROP = { luma: dropSpr(accent), rival: dropSpr('rgba(236, 230, 218, 1)'), grain: dropSpr('rgba(255, 255, 255, 1)') };
    function sizeCanvas() {
      const r = svg.getBoundingClientRect();
      dpr = Math.min(devicePixelRatio || 1, 2);
      k = r.width / 640;
      cv.style.width = `${r.width}px`; cv.style.height = `${r.height}px`;
      cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
      if (cans) { sprL = fit(cans.luma, SPR_H * k * dpr); sprR = fit(cans.rival, SPR_H * k * dpr); }
    }

    // particules : jet (gouttes), mousse au départ, grains de sucre au choc
    const P = [];
    let acc = { luma: 0, rival: 0 };
    const top = st => ({ x: st.x + Math.sin(st.rot) * LEN * .47, y: st.y - Math.cos(st.rot) * LEN * .47, dx: Math.sin(st.rot), dy: -Math.cos(st.rot) });
    function spray(kind, st, n, sp0, sp1, cone, size, life, spr, mist) {
      const o = top(st);
      for (let i = 0; i < n; i++) {
        const a = Math.atan2(o.dy, o.dx) + (Math.random() - .5) * 2 * cone, v = sp0 + Math.random() * (sp1 - sp0);
        P.push({ x: o.x + (Math.random() - .5) * 2, y: o.y + (Math.random() - .5) * 2, vx: Math.cos(a) * v, vy: Math.sin(a) * v, age: 0, life: life * (.6 + Math.random() * .7), s: size * (.55 + Math.random() * .8), spr, g: 260, al: .92 });
      }
      if (mist) {   // brume douce à la sortie du jet
        const a = Math.atan2(o.dy, o.dx) + (Math.random() - .5) * .5, v = 30 + Math.random() * 40;
        P.push({ x: o.x, y: o.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, age: 0, life: .32 + Math.random() * .2, s: size * (2.6 + Math.random() * 1.6), spr, g: -20, al: .2, grow: 1.6 });
      }
      if (P.length > 520) P.splice(0, P.length - 520);
    }
    function grains(x, hit) {
      const n = Math.round(8 + 16 * hit);
      for (let i = 0; i < n; i++) {
        const a = -Math.PI / 2 + (Math.random() - .5) * 2.4, v = (40 + Math.random() * 110) * (.5 + hit * .7);
        P.push({ x: x + (Math.random() - .5) * LEN * .7, y: Y0 - 1, vx: Math.cos(a) * v, vy: Math.sin(a) * v, age: 0, life: .5 + Math.random() * .5, s: .9 + Math.random() * 1.1, spr: DROP.grain, g: 420, floor: true });
      }
    }

    let reveal = X0, hover = null, disp = X0, prevX = X0, live = false, picDone = false, crashDone = false, preAmt = 0;
    function drawCan(spr, st, t, amp) {
      if (!spr) return;
      let { x, y, rot } = st;
      if (amp > 0) {   // secouée avant le départ
        rot += (Math.sin(t * 43) * .13 + Math.sin(t * 71) * .05) * amp;
        x += Math.sin(t * 57) * .9 * amp; y += Math.cos(t * 49) * .7 * amp;
      }
      ctx.save();
      ctx.translate(x, y + st.sq * HALF);
      if (st.sq) ctx.scale(1 + st.sq * .55, 1 - st.sq);
      ctx.rotate(rot);
      ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowBlur = 10 * dpr; ctx.shadowOffsetY = 4 * dpr;
      ctx.drawImage(spr, -SPR_W / 2, -SPR_H / 2, SPR_W, SPR_H);
      ctx.restore();
    }

    function frame(time, dt) {
      dt = Math.min(.05, dt || 0);
      const target = hover == null ? reveal : Math.min(hover, reveal);
      disp += (target - disp) * (dt ? 1 - Math.exp(-dt * 14) : 1);
      if (Math.abs(target - disp) < .01) disp = target;
      const x = disp;
      const L = lumaAt(x), R = rivalAt(x);
      // la ligne se dessine derrière la canette, révélée jusqu'où elle est allée
      clip.setAttribute('width', reveal);
      cur.setAttribute('x1', x); cur.setAttribute('x2', x);
      dL.setAttribute('cx', x); dL.setAttribute('cy', L.y);
      dO.setAttribute('cx', x); dO.setAttribute('cy', yO(x));
      tags.forEach(([el, at]) => el.classList.toggle('is-on', reveal >= at));
      setTime(Math.round((x - X0) / (X1 - X0) * 240), dt || null);
      $('#tipY').textContent = pct(yL(x)); $('#tipO').textContent = pct(yO(x));
      // la bulle : à côté des canettes, au-dessus de la plus haute, sans sortir du cadre
      const bw = box.clientWidth, tw = tip.offsetWidth, th = tip.offsetHeight, side = (LEN * .55) * k + 10;
      let tx = x * k + side;
      if (tx + tw > bw) tx = x * k - side - tw;
      const hi = Math.min(L.y, R.y);
      let ty = (hi - LEN * .38) * k - th - 6;
      if (ty < 0) ty = (hi + LEN * .42) * k + 8;      // pas la place au-dessus : sous la canette la plus haute
      tip.style.transform = `translate3d(${clamp(tx, 0, bw - tw).toFixed(1)}px, ${clamp(ty, 0, box.clientHeight - th).toFixed(1)}px, 0)`;

      // les lettres réagissent quand la courbe passe le pic, puis le crash
      if (reveal < X0 + 8) { picDone = crashDone = false; }
      if (!picDone && reveal >= PX) { picDone = true; playPic(); }
      if (!crashDone && reveal >= XC) { crashDone = true; playCrash(); }

      if (!cans) { prevX = x; return; }
      const pre = x <= X0 + .5;
      // départ : le jet s'ouvre d'un coup (mousse)
      if (prevX <= X0 + .5 && !pre) { spray('luma', L, 22, 40, 110, .9, 2.4, .55, DROP.luma); spray('rival', R, 22, 40, 110, .9, 2.4, .55, DROP.rival); }
      // chocs au sol : grains de sucre
      arcs.forEach(a => { if (prevX < a.xe && x >= a.xe) grains(a.xe, a.hit); });
      prevX = x;
      if (dt) {
        if (!pre) {
          [['luma', L, 130], ['rival', R, 240]].forEach(([kd, st, rate]) => {
            if (st.jet <= 0) return;
            const sput = st.jet < 1 ? (Math.random() < st.jet ? 1 : 0) : 1;   // à vide, ça crachote
            acc[kd] += rate * st.jet * sput * dt;
            const n = Math.floor(acc[kd]); acc[kd] -= n;
            if (n) spray(kd, st, n, 95 * (.5 + st.jet * .5), 215 * (.5 + st.jet * .5), .22, kd === 'luma' ? 2.5 : 2.3, .7, DROP[kd], true);
          });
        }
        for (let i = P.length - 1; i >= 0; i--) {
          const p = P[i];
          p.age += dt;
          if (p.age >= p.life) { P.splice(i, 1); continue; }
          const dr = Math.exp(-dt * 1.6);
          p.vx *= dr; p.vy = p.vy * dr + p.g * dt;
          p.x += p.vx * dt; p.y += p.vy * dt;
          if (p.y > Y0) { if (p.floor && p.vy > 0) { p.y = Y0; p.vy *= -.28; p.vx *= .6; } else if (!p.floor) { p.age = Math.max(p.age, p.life * .85); } }
        }
      }
      ctx.setTransform(k * dpr, 0, 0, k * dpr, 0, 0);
      ctx.clearRect(-20, -40, 700, 420);
      P.forEach(p => {
        const q = p.age / p.life, s = p.s * (p.grow ? 1 + q * p.grow : 1 - q * .45);
        ctx.globalAlpha = Math.pow(1 - q, .8) * (p.al || .92);
        ctx.drawImage(p.spr, p.x - s, p.y - s, s * 2, s * 2);
      });
      ctx.globalAlpha = 1;
      preAmt += ((pre ? 1 : 0) - preAmt) * (dt ? 1 - Math.exp(-dt * 10) : 1);
      drawCan(sprR, R, time, preAmt);
      drawCan(sprL, L, time + 1.7, preAmt);
    }

    /* --- les lettres réagissent à leur sens --- */
    const h2 = $('.curve__copy h2');
    const chars = (txt, cls = '') => [...txt].map(c => (c === ' ' ? '<span class="ch ch--sp"> </span>' : `<span class="ch${cls}">${c}</span>`)).join('');
    h2.setAttribute('aria-label', 'Pas de pic. Pas de crash.');
    h2.innerHTML = `<span class="kl kl--pic" aria-hidden="true">${chars('Pas de pic.')}</span><span class="kl kl--crash" aria-hidden="true">${chars('Pas de ')}<em>${chars('crash.')}</em><i class="kl__cube"></i></span>`;
    const picCh = $$('.kl--pic .ch:not(.ch--sp)'), crashCh = $$('.kl--crash .ch:not(.ch--sp)'), cube = $('.kl__cube');
    const prog = { v: 0 };
    gsap.to(prog, {
      v: 1, ease: 'none',
      scrollTrigger: M
        ? { id: 'curve', trigger: '.curve__card', start: 'top 72%', end: 'top 20%', scrub: .6 }
        : { id: 'curve', trigger: '.curve', start: 'top top', end: '+=110%', pin: true, scrub: .6, anticipatePin: 1 },
      onUpdate: () => { reveal = X0 + (X1 - X0) * clamp((prog.v - (M ? 0 : .06)) / (M ? 1 : .84), 0, 1); if (!live) frame(0, 0); },
    });
    if (!isTouch) {
      box.addEventListener('pointermove', e => { const r = box.getBoundingClientRect(); hover = clamp((e.clientX - r.left) / r.width * 640, X0, X1); });
      box.addEventListener('pointerleave', () => { hover = null; });
    }
    new IntersectionObserver(es => { live = es[0].isIntersecting; }, { rootMargin: '10% 0px' }).observe($('.curve'));
    gsap.ticker.add((time, dms) => { if (live) frame(time, dms / 1000); });
    addEventListener('resize', () => { sizeCanvas(); frame(0, 0); });
    sizeCanvas();

    gsap.from('.curve__copy > *', { y: 50, opacity: 0, duration: 1, ease: 'power3.out', stagger: .08, scrollTrigger: { trigger: '.curve', start: 'top 70%' } });
    gsap.from('.curve__card', { y: 60, opacity: 0, duration: 1.1, ease: 'power3.out', scrollTrigger: { trigger: '.curve', start: 'top 65%' } });

    let picTl = null, crashTl = null;
    // « Pas de pic » : les lettres veulent monter en pic, un fil à leurs pieds les retient et les ramène
    function playPic() {
      if (reduceMotion || (picTl && picTl.isActive())) return;
      const fs = parseFloat(getComputedStyle(h2).fontSize), c = picCh.length - 3;   // le « i » de « pic »
      const sh = i => Math.exp(-(((i - c) / 2.4) ** 2)), A = fs * .55;
      picTl = gsap.timeline()
        .to(picCh, { y: fs * .03, scaleY: .94, duration: .16, ease: 'power2.out' })
        .to(picCh, { y: i => -A * sh(i), scaleY: 1, '--rise': i => `${(A * sh(i)).toFixed(1)}px`, '--tie': 1, duration: .5, ease: 'power3.out', stagger: { each: .025, from: c } })
        .to(picCh, { y: i => -A * sh(i) * .9, '--rise': i => `${(A * sh(i) * .9).toFixed(1)}px`, duration: .13, ease: 'sine.inOut', yoyo: true, repeat: 1 })
        .to(picCh, { y: 0, '--rise': '0px', duration: 1.05, ease: 'elastic.out(1, .42)', stagger: { each: .02, from: c } })
        .to(picCh, { '--tie': 0, duration: .35 }, '-=.6');
    }
    // « Pas de crash » : un sucre fonce de droite à gauche à leurs pieds, chacune saute par-dessus
    function playCrash() {
      if (reduceMotion || (crashTl && crashTl.isActive())) return;
      const line = $('.kl--crash'), fs = parseFloat(getComputedStyle(line).fontSize);
      const W = line.getBoundingClientRect().width, x0 = W + fs * .5, x1 = -fs * .8, speed = fs * 8.5, dur = (x0 - x1) / speed;
      const lr = line.getBoundingClientRect();
      crashTl = gsap.timeline();
      crashTl.fromTo(cube, { x: x0, rotation: 0, opacity: 0 }, { x: x1, rotation: -540, duration: dur, ease: 'none' }, 0)
        .to(cube, { opacity: 1, duration: .12 }, 0)
        .to(cube, { opacity: 0, duration: .15 }, dur - .15);
      crashCh.forEach(ch => {
        const r = ch.getBoundingClientRect(), cx = r.left - lr.left + r.width / 2;
        const at = Math.max(0, (x0 - cx - fs * .15) / speed - .15);
        crashTl.to(ch, { y: -fs * .3, rotation: -5, duration: .14, ease: 'power2.out' }, at)
          .to(ch, { y: 0, rotation: 0, duration: .16, ease: 'power2.in' }, at + .14)
          .fromTo(ch, { scaleY: .9, scaleX: 1.06 }, { scaleY: 1, scaleX: 1, duration: .22, ease: 'power2.out', immediateRender: false }, at + .3);
      });
    }
    if (!isTouch) {
      $('.kl--pic').addEventListener('pointerenter', playPic);
      $('.kl--crash').addEventListener('pointerenter', playCrash);
    }

    /* --- les chiffres aussi : 4 h se remplit et reste stable, 0 g flotte, le coup de barre rebondit sur le 0 --- */
    const st = $$('.curve__stats li');
    const [b4, b0g, b0] = st.map(li => $('b', li));
    b4.classList.add('st-fill');
    b0g.innerHTML = '<span class="st-ch">0</span><span class="st-ch st-sp"> </span><span class="st-ch">g</span>';
    b0.innerHTML = '<span class="st-ch st-zero">0</span><i class="st-bar" aria-hidden="true"></i>';
    gsap.set(b4, { '--f': '22%' });
    const busy = new Set();
    const once = (key, make) => { if (reduceMotion || busy.has(key)) return; busy.add(key); make().eventCallback('onComplete', () => busy.delete(key)); };
    const fill = () => once('4h', () => gsap.fromTo(b4, { '--f': '22%' }, { '--f': '80%', duration: 1.7, ease: 'sine.inOut' }));
    const float = () => once('0g', () => {
      const [z, , g] = $$('.st-ch', b0g);
      return gsap.timeline()
        .to(z, { y: -9, rotation: -8, duration: 1.4, ease: 'sine.inOut' }, 0)
        .to(g, { y: -14, x: 2, rotation: 11, duration: 1.7, ease: 'sine.inOut' }, .1)
        .to([z, g], { y: 0, x: 0, rotation: 0, duration: 1.3, ease: 'sine.inOut' }, 1.9);
    });
    const bar = () => once('0', () => {
      const z = $('.st-zero', b0), br = $('.st-bar', b0);
      return gsap.timeline()
        .fromTo(br, { y: -46, x: 0, rotation: -6, opacity: 0 }, { y: 0, rotation: 0, opacity: 1, duration: .42, ease: 'power2.in' }, 0)
        .to(z, { scaleY: .84, scaleX: 1.1, duration: .09, ease: 'power2.out' }, .42)
        .to(z, { scaleY: 1, scaleX: 1, duration: .8, ease: 'elastic.out(1, .35)' }, .51)
        .to(br, { keyframes: [{ y: -26, x: 22, rotation: 60, duration: .3, ease: 'power2.out' }, { y: 40, x: 40, rotation: 170, opacity: 0, duration: .45, ease: 'power2.in' }] }, .44);
    });
    const plays = [fill, float, bar];
    ScrollTrigger.create({ trigger: '.curve__stats', start: 'top 82%', once: true, onEnter: () => plays.forEach((f, i) => gsap.delayedCall(.7 + i * .35, f)) });
    if (!isTouch) st.forEach((li, i) => li.addEventListener('pointerenter', plays[i]));
    frame(0, 0);
  }

  /* ==========================================================================
     5. GOÛTS — fond, mot géant, fruits et étiquette changent ensemble
     ========================================================================== */
  const FSET = k => [
    { L: 'f', src: `${k}-slice`, w: 16, x: -24, y: 20, r: -25 },
    { L: 'f', src: `${k}-slice2`, w: 10, x: 22, y: -25, r: 30 },
    { L: 'b', src: `${k}-fruit`, w: 23, x: 27, y: 14, r: 10, blur: 2 },
    { L: 'b', src: k === 'yuzu' ? 'leaf' : `${k}-slice`, w: 11, x: -27, y: -21, r: 60, blur: 4 },
    // deux de plus : une demi-rondelle sur la gauche, et le fruit en gros plan flou devant, en bas
    { L: 'b', src: `${k}-slice`, w: 9.5, x: -38, y: -3, r: 35, blur: 1.2, clip: 'inset(0 50% 0 0)' },
    { L: 'f', src: `${k}-fruit`, w: 15, x: 11, y: 37, r: -18, blur: 6, flip: true },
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
    // les jauges des goûts sont de petites canettes qui se remplissent
    const CAN_D = 'M5.2 1.2h9.6l1.5 3.1c1.5 1 2.1 1.9 2.1 3.5v24.5c0 1.9-1.4 3.3-3.2 3.3H4.8c-1.8 0-3.2-1.4-3.2-3.3V7.8c0-1.6.6-2.5 2.1-3.5z';
    dots.forEach((d, i) => {
      d.innerHTML = `<svg viewBox="0 0 20 36" aria-hidden="true"><defs><clipPath id="fdc${i}"><path d="${CAN_D}"/></clipPath></defs>
        <path class="fd__in" d="${CAN_D}"/>
        <g clip-path="url(#fdc${i})"><g class="fd__liq"><rect x="-1" y="4.4" width="22" height="32"/><path class="fd__men" d="M0 4.9Q10 6.1 20 4.9"/>
          <circle class="fd__b" cx="6.5" cy="33" r=".9"/><circle class="fd__b" cx="12.5" cy="34" r=".7"/><circle class="fd__b" cx="9.5" cy="35" r="1"/></g></g>
        <path class="fd__out" d="${CAN_D}"/><path class="fd__lid" d="M5.6 4.2h8.8"/></svg>`;
      tl.fromTo(d, { '--p': 0 }, { '--p': 1, duration: .32 }, i * .33);
    });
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
  /* Canette debout (repère du modèle 3D) : étiquette de −2 à 1,82, dessus jusqu'à ~2,45 avec
     l'inclinaison, dessous ~−2,37. Demi-hauteur visible à sa profondeur : can3d (DIST 15,5, FOV 26). */
  const HALF_H = 15.5 * Math.tan(13 * Math.PI / 180);
  const LAB_B = -2.0, LAB_T = 1.82, CAN_T = 2.45, CAN_B = -2.37, LAB_C = (LAB_B + LAB_T) / 2;
  const sm01 = v => { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); };
  /* Roll : géométrie (px CSS), repères de défilement (posés par buildKeys), mise à jour à chaque image */
  const Roll = { geo: {}, k: null, update() {}, preRender() {}, glue: () => 0 };

  function initProof() {
    const sec = $('#avis'), row = $('#roll'), band = $('#rollBand'), track = $('#rollTrack'), num = $('#proofNum');
    const fmt = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
    $('.rv__write').addEventListener('click', () => toast("Démo : le formulaire d'avis se branche sur Judge.me ou Trustpilot"));

    // --- la bande : les avis puis le logo, deux fois (boucle sans couture). En row-reverse, le
    //     premier avis est au bout libre de la bande.
    const card = (v, hid) => `<article class="rv-card"${hid ? ' aria-hidden="true"' : ''}>
        <div class="rv-card__top"><span class="rv-card__stars" aria-label="${v.r} sur 5"><b>${'★'.repeat(v.r)}</b>${'★'.repeat(5 - v.r)}</span><time>${v.date}</time></div>
        <h4>${v.t}</h4>
        <p>${v.b}</p>
        <div class="rv-card__who"><b>${v.name}</b><span>${v.city} · ✓ Achat vérifié</span><em><i style="background:${FLAVORS[v.f].bg}"></i>${FLAVORS[v.f].name} · ${v.pack}</em></div>
      </article>`;
    const brand = '<div class="rv-brand" aria-hidden="true"><b>YUZU</b><span>ÉNERGIE ZÉRO SUCRE · 330 ML</span></div>';
    track.innerHTML = REVIEWS.map(v => card(v, false)).join('') + brand + REVIEWS.map(v => card(v, true)).join('') + brand;

    // --- compteur (au défilement) : il nourrit la pluie
    const o = { v: 0 };
    let rain = null;
    gsap.to(o, {
      v: 12400, ease: 'power1.out',
      scrollTrigger: { id: 'proof', trigger: '.proof__head', start: 'top 85%', end: 'top 25%', scrub: 1 },
      onUpdate: () => { num.textContent = fmt(Math.round(o.v)); if (rain) rain.feed(o.v); },
    });

    // --- géométrie : la canette a la même taille sur tout l'écran, la bande la hauteur de l'étiquette
    const geo = Roll.geo;
    function layout() {
      const W = innerWidth, H = innerHeight, M = mobile();
      const s = M ? .46 : .72, pxu = H / (2 * HALF_H), R = s * pxu, pad = clamp(W * .04, 20, 64);
      const lh = (LAB_T - LAB_B) * s * pxu;
      Object.assign(geo, { W, H, M, s, pxu, R, lh, cx: pad + R + (M ? 2 : 10), top: (CAN_T - LAB_T) * s * pxu, rowH: (CAN_T - CAN_B) * s * pxu });
      geo.x = (geo.cx - W / 2) / (W / 2);
      row.style.setProperty('--roll-h', `${geo.rowH.toFixed(1)}px`);
      band.style.setProperty('--lh', `${lh.toFixed(1)}px`);
      band.style.setProperty('--filet', `${Math.max(3, lh * .0194).toFixed(1)}px`);   // filets d'encre de l'étiquette (24 px sur 1 240)
      band.style.setProperty('--sil', `${(R * .4).toFixed(1)}px`);                      // bord de la canette, depuis le début de la bande
      band.style.setProperty('--fs', `${M ? 12.5 : clamp(lh / 17.5, 13, 16).toFixed(1)}px`);
      band.style.setProperty('--cw', `${Math.round(M ? 232 : lh * 1.3)}px`);
      band.style.setProperty('--bw', `${Math.round(lh * .5)}px`);
      sec.style.setProperty('--sum-x', `${Math.round(M ? pad : geo.cx + R + 26)}px`);
    }
    layout();
    ScrollTrigger.addEventListener('refreshInit', layout);
    const measure = () => { geo.L = track.scrollWidth / 2; };
    ScrollTrigger.addEventListener('refresh', measure);
    measure();

    // sans WebGL : la bande est posée à plat, on la fait défiler au doigt
    if (!can) { row.classList.add('roll--flat'); return; }

    // --- la bande suit la canette ; l'étiquette tourne autour du corps à la vitesse de la bande
    let D = 0, speed = 0, hold = false, lastLen = -1, lastOn = null, lastTr = '';
    band.addEventListener('pointerenter', () => { hold = true; });
    band.addEventListener('pointerleave', () => { hold = false; });
    band.addEventListener('focus', () => { hold = true; });
    band.addEventListener('blur', () => { hold = false; });
    Roll.glue = y => {
      const K = Roll.k;
      if (!K || y < K.pJ || y > K.pR) return 0;
      return 1 - sm01((y - K.pE) / (K.pR - K.pE));
    };
    Roll.update = (j, y, dt) => {
      const K = Roll.k;
      if (!K || !geo.L) return;
      const rev = sm01((y - K.Sa) / (K.Sb - K.Sa));            // l'étiquette se déroule en arrivant…
      const rw = sm01((y - K.pE) / (K.pR - K.pE));             // …et s'enroule en repartant vers la fiche produit
      const k = j.s / geo.s, C = 2 * Math.PI * geo.R;
      const cx = geo.W / 2 * (1 + j.x), cy = geo.H / 2 * (1 - j.y - LAB_C * j.s / HALF_H);
      const left = cx + geo.R * .6 * k, top = cy - geo.lh * k / 2;
      const len = y < K.pJ ? 0 : Math.max(0, (geo.W - left) / k + 30) * rev * (1 - rw);
      const on = len > .5 && top < geo.H && top + geo.lh * k > 0;
      if (on !== lastOn) { band.classList.toggle('is-on', on); lastOn = on; }
      // défilement continu une fois sortie : lent, plus vite quand on défile, arrêt au survol
      const target = reduceMotion || hold ? 0 : (geo.M ? 22 : 30) + Math.min(80, Math.abs(lenis.velocity || 0) * 2);
      speed += (target - speed) * Math.min(1, dt * 4);
      if (on && rev > .999 && rw < .001) D = (D + speed * dt) % (geo.L * 64);
      const Pn = len + D, phase = D / C - Math.round(D / C);
      if (on) {
        const tr = `translate3d(${left.toFixed(2)}px,${top.toFixed(2)}px,0) scale(${k.toFixed(4)})`;
        if (tr !== lastTr) { band.style.transform = tr; lastTr = tr; }
        const lr = Math.round(len);
        if (lr !== lastLen) { band.style.setProperty('--len', `${lr}px`); lastLen = lr; }
        const m = ((Pn % geo.L) + geo.L) % geo.L;
        track.style.transform = `translate3d(${(m - geo.L).toFixed(2)}px,0,0)`;
      }
      // hors des avis, l'étiquette revient pile de face (un nombre entier de tours)
      can.setRoll(Pn / C - phase * (y < K.pJ ? 1 : rw));
      if (rain) rain.update(dt, y, on && rw < .4, o.v > 12390);
    };

    // --- la pluie de mini canettes : cuites depuis le modèle 3D (3 goûts × 8 vues), dessinées en 2D
    //     sur deux calques (derrière les chiffres du compteur, devant tout)
    if (reduceMotion) return;
    rain = (() => {
      const FR = 8;
      const mk = z => { const c = document.createElement('canvas'); c.className = 'rain'; c.style.zIndex = z; c.setAttribute('aria-hidden', 'true'); return c; };
      const back = mk(2), front = mk(4);
      $('#fxBack').after(back);
      $('#fxFront').after(front);
      const gb = back.getContext('2d'), gf = front.getContext('2d');
      let dpr = 1, cw = 0, ch = 0;
      const size = () => {
        dpr = Math.min(devicePixelRatio || 1, 2); cw = innerWidth; ch = innerHeight;
        [back, front].forEach(c => { c.width = Math.round(cw * dpr); c.height = Math.round(ch * dpr); });
      };
      size();
      addEventListener('resize', size);
      // cuisson : au plus 3 vues par image, juste avant le rendu de la canette (le coin du canvas
      // où l'on cuit est redessiné aussitôt)
      let sprites = null, jobs = null;
      new IntersectionObserver(es => { if (es[0].isIntersecting && !sprites) { sprites = [[], [], []]; jobs = []; for (let f = 0; f < 3; f++) for (let i = 0; i < FR; i++) jobs.push([f, i]); } },
        { rootMargin: '150% 0px' }).observe(sec);
      const variant = (src, blur, dark) => {
        const c = document.createElement('canvas');
        c.width = src.width; c.height = src.height;
        const g = c.getContext('2d');
        g.filter = blur ? `blur(${blur}px)` : 'none';
        g.drawImage(src, 0, 0);
        g.filter = 'none';
        if (dark) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = `rgba(255,255,255,${(dark * .7).toFixed(3)})`; g.fillRect(0, 0, c.width, c.height); }
        return c;
      };
      Roll.preRender = () => {
        for (let n = 0; n < 3 && jobs && jobs.length; n++) {
          const [f, i] = jobs.shift();
          const mid = can.bake({ flavor: f, ry: i / FR + .03, rx: .26, w: 60, h: 128, frame: 4.9 });
          const kb = mid.width / 60;
          sprites[f][i] = { mid, far: variant(mid, 1.2 * kb, .5), near: variant(mid, 1.5 * kb, 0) };
        }
        if (jobs && !jobs.length) jobs = null;
      };
      const ready = () => sprites && !jobs;

      const live = [], drops = [];
      let queue = 0, last = 0, wait = 0, trickle = 2.5, dirty = false;
      const feed = v => {
        if (v > last) queue = Math.min(36, queue + Math.floor(v / 240) - Math.floor(last / 240));
        last = v;
      };
      const R = (a, b) => a + Math.random() * (b - a);
      function spawn(layer) {
        const ref = geo.M ? 44 : 70, r = Math.random();
        const L = layer || (r < .4 ? 'far' : r < .74 ? 'mid' : 'near');
        const h0 = ref * (L === 'far' ? R(.42, .55) : L === 'mid' ? R(.62, .8) : R(1, 1.3));
        live.push({
          L, f: Math.floor(Math.random() * 3), h0, t: 0,
          T: L === 'far' ? R(2.5, 3) : L === 'mid' ? R(2, 2.4) : R(1.55, 1.9),
          x0: cw * R(.1, 1.02), y0: -h0 * 1.2 - R(0, 30), wob: R(-30, 30),
          th0: R(0, Math.PI * 2), om: (Math.random() < .5 ? -1 : 1) * (L === 'far' ? .9 : 1.5) * R(.8, 1.6),
          ph: Math.random(), sp: (Math.random() < .5 ? -1 : 1) * (L === 'far' ? .5 : .9) * R(.7, 1.4), in: false,
        });
      }
      function splash(mo) {
        for (let i = 0, n = 3 + Math.floor(Math.random() * 3); i < n; i++) {
          drops.push({ x: mo.x + R(-.15, .15) * mo.r, y: mo.y, vx: R(-70, 70), vy: -R(90, 210), r: R(1.1, 2.4), t: 0, life: R(.45, .7) });
        }
      }
      const bez = (a, b, c, d, u) => { const v = 1 - u; return v * v * v * a + 3 * v * v * u * b + 3 * v * u * u * c + u * u * u * d; };
      function update(dt, y, act, done) {
        const K = Roll.k;
        const near = K && y > K.Sa - geo.H * 1.4 && y < K.pR;
        if (ready() && near) {
          wait -= dt;
          if (queue > 0 && wait <= 0) { spawn(); queue--; wait = .07; }
          if (done && act) { trickle -= dt; if (trickle <= 0) { spawn(Math.random() < .55 ? 'far' : 'mid'); trickle = R(2.2, 3.8); } }
        } else if (!near) queue = 0;
        if (!live.length && !drops.length) {
          if (dirty) { [gb, gf].forEach(g => { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, back.width, back.height); }); dirty = false; }
          return;
        }
        const mo = can.mouth(), endH = mo.r * .55, onScreen = mo.y > -20 && mo.y < ch + 20;
        const tx = mo.x, ty = mo.y + endH * .95;                 // la mini canette s'enfonce sous l'ouverture
        // la pluie appartient à la section : elle sort de derrière le bord de la section précédente
        const top = K ? Math.max(-40, K.sec - y) : -40;
        [gb, gf].forEach(g => { g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, cw, ch); g.save(); g.beginPath(); g.rect(-40, top, cw + 80, ch - top + 40); g.clip(); });
        dirty = true;
        for (let i = live.length - 1; i >= 0; i--) {
          const c = live[i];
          c.t += dt;
          const tau = Math.min(1, c.t / c.T), u = Math.pow(tau, 1.35);
          // chute verticale au départ, attirée vers l'ouverture, elle y entre par le haut
          const drop = Math.max(90, (ty - c.y0) * .38);
          const x = bez(c.x0, c.x0 + c.wob, tx, tx, u), yy = bez(c.y0, c.y0 + (ty - c.y0) * .42, ty - drop, ty, u);
          const h = c.h0 + (endH - c.h0) * sm01((tau - .45) / .55);
          let th = c.th0 + c.om * c.t;
          const up = Math.round(th / Math.PI) * Math.PI;
          th += (up - th) * sm01((tau - .68) / .26);
          if (!c.in && tau > .86) { c.in = true; if (onScreen) { can.gulp(c.L === 'near' ? 1 : .7); splash(mo); } }
          if (tau >= 1) { live.splice(i, 1); continue; }
          const fi = ((Math.floor((c.ph + c.sp * c.t) * FR) % FR) + FR) % FR;
          const spr = sprites[c.f][fi][c.L], dh = h / .91, dw = dh * spr.width / spr.height;
          const g = c.L === 'near' ? gf : gb;
          g.save();
          if (c.L === 'near' && tau > .7) { g.beginPath(); g.rect(-20, -20, cw + 40, mo.y + 22); g.clip(); }
          g.translate(x, yy);
          g.rotate(th);
          g.drawImage(spr, -dw / 2, -dh / 2, dw, dh);
          g.restore();
        }
        // gouttes de jus qui sautent de l'ouverture
        const col = FLAVORS[theme].bg;
        for (let i = drops.length - 1; i >= 0; i--) {
          const d = drops[i];
          d.t += dt;
          if (d.t >= d.life) { drops.splice(i, 1); continue; }
          d.vy += 900 * dt; d.x += d.vx * dt; d.y += d.vy * dt;
          gf.globalAlpha = 1 - d.t / d.life;
          gf.fillStyle = col;
          gf.beginPath(); gf.arc(d.x, d.y, d.r, 0, Math.PI * 2); gf.fill();
          gf.fillStyle = 'rgba(255,255,255,.85)';
          gf.beginPath(); gf.arc(d.x - d.r * .3, d.y - d.r * .3, d.r * .35, 0, Math.PI * 2); gf.fill();
        }
        gf.globalAlpha = 1;
        gb.restore(); gf.restore();
      }
      return { feed, update };
    })();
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
     PIED DE PAGE — la canette déroule son étiquette : le pied de page est imprimé dessus.
     L'étiquette fait plus d'un tour (un rouleau) ; pendant le dernier tour, l'alu nu apparaît
     (uPeel) : à la fin, la canette est nue. Ordinateur : debout à gauche, la bande part vers la
     droite. Téléphone : couchée en haut (couvercle à droite), la bande descend.
     ========================================================================== */
  const Foot = { geo: {}, k: null, glue: () => 0, update() {} };
  function initFoot() {
    const ft = $('#pied'), band = $('#ftBand'), geo = Foot.geo;
    const set = (k, v) => band.style.setProperty(k, v);
    function layout() {
      const W = innerWidth, H = innerHeight, M = mobile(), pxu = H / (2 * HALF_H), pad = clamp(W * .04, 20, 64);
      const R = M ? (W - 30) / (CAN_T - CAN_B)                      // couchée, elle tient toute la largeur
        : Math.min(H * .158, (W - 2 * pad - 10) / (2 * Math.PI + 1.6) * .999);   // debout ; au moins un tour d'étiquette
      const lh = (LAB_T - LAB_B) * R;
      let cx, cy, fx, fy, fw, fh;
      if (M) {
        cx = W / 2 - (CAN_T + CAN_B) / 2 * R;                    // centre du modèle (corps centré)
        cy = Math.round(clamp(H * .2, 120, 190));                // axe de la canette
        fx = cx + LAB_C * R - lh / 2; fy = cy + R * .6; fw = lh; fh = H - 14 - fy;
      } else {
        cx = pad + R + 10; cy = Math.round(H * .53);              // centre de l'étiquette
        fx = cx + R * .6; fy = cy - lh / 2; fw = W - pad - fx; fh = lh;
      }
      Object.assign(geo, { W, H, M, R, s: R / pxu, lh, cy, C: 2 * Math.PI * R, L: M ? fh : fw });
      geo.x = (cx - W / 2) / (W / 2);
      geo.top = M ? cy - R : cy - (CAN_T - LAB_C) * R;            // haut de la canette, depuis le haut de l'écran
      ft.style.setProperty('--fth', `${H}px`);
      set('--fx', `${fx.toFixed(1)}px`); set('--fy', `${fy.toFixed(1)}px`);
      set('--fw', `${fw.toFixed(1)}px`); set('--fh', `${fh.toFixed(1)}px`);
      set('--filet', `${Math.max(3, lh * .0194).toFixed(1)}px`);   // filets d'encre de l'étiquette (24 px sur 1 240)
      set('--sil', `${can ? (R * .4).toFixed(1) : 0}px`);          // bord de la canette, depuis le début de la bande
      set('--ffs', `${M ? 13 : clamp(lh / 28, 13, 17).toFixed(1)}px`);
      set('--fbw', `${Math.round(lh * .4)}px`);
      set('--fbs', `${Math.round(lh * (M ? .24 : .27))}px`);
      band.classList.toggle('is-v', M);
    }
    layout();
    ScrollTrigger.addEventListener('refreshInit', layout);
    // sans WebGL : l'étiquette est posée à plat, déjà déroulée
    if (!can) { ft.classList.add('is-flat'); return; }
    ScrollTrigger.create({ id: 'foot', trigger: ft, start: 'top top', end: () => `+=${Math.round(innerHeight * .9)}`, pin: true, anticipatePin: 1 });
    let lastLen = -1, lastOn = null, lastPeel = -1;
    Foot.glue = y => (Foot.k && y >= Foot.k.g0 ? 1 : 0);
    Foot.update = y => {
      const K = Foot.k;
      if (!K) return;
      const t = clamp((y - K.u0) / (K.u1 - K.u0), 0, 1);
      const len = geo.L * (t * .4 + t * t * (3 - 2 * t) * .6);    // démarre et se pose en douceur
      const on = y >= K.u0 && len > .5;
      if (on !== lastOn) { band.classList.toggle('is-on', on); lastOn = on; }
      if (y < K.u0) { if (lastPeel !== 0) { can.setPeel(0); lastPeel = 0; } return; }   // l'étiquette est aux avis (Roll)
      const lr = Math.round(len * 2) / 2;
      if (lr !== lastLen) { set('--len', `${lr}px`); lastLen = lr; }
      can.setRoll(len / geo.C);                                    // l'étiquette tourne à la vitesse de la bande
      const pe = clamp((len - (geo.L - geo.C)) / geo.C, 0, 1);    // dernier tour : l'alu apparaît
      if (pe !== lastPeel) { can.setPeel(pe); lastPeel = pe; }
    };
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
    // début du site en noir (hero + 2e section) : en-tête en clair tant qu'il est au-dessus
    const onHero = st => nav.classList.toggle('on-dark', st.isActive);
    const painEl = $('#pain'), painTrig = painEl.parentElement.classList.contains('pin-spacer') ? painEl.parentElement : painEl;
    ScrollTrigger.create({ trigger: '#top', start: 'top bottom', endTrigger: painTrig, end: 'bottom 70px', onToggle: onHero, onRefresh: onHero });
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
    // avis : la canette suit la bande (centre de l'étiquette = centre de la bande) ; elle saute
    // pendant qu'elle est hors de l'écran
    const RG = Roll.geo, R0 = docTop('#roll'), cDoc = R0 + RG.top + RG.lh / 2;
    const glued = S => ({ x: RG.x, y: 1 - 2 * (cDoc - S) / H - LAB_C * RG.s / HALF_H, s: RG.s, rx: .1, ry: 6, rz: 0 });
    const pJ = Math.max(fl.end + H * .3, Math.min(fl.end + H * .8, R0 - H - 12));
    const pE = cDoc - H * .35;
    Roll.k = { pJ, pE, pR: pE + (offerTop - pE) * .72, Sa: R0 - H * .92, Sb: cDoc - H * .6, sec: docTop('#avis') };
    // pied de page : la canette quitte la fiche produit par le haut, saute pendant qu'elle est hors de
    // l'écran, remonte avec le pied de page et s'y arrête (épinglé) pour dérouler son étiquette
    const FG = Foot.geo, fst = st('foot');
    const fTop = fst ? fst.start : limit;
    const fKey = S => {
      const c = FG.cy + Math.max(0, fTop - S);   // centre de l'étiquette (debout) ou axe (couchée), à l'écran
      return FG.M
        ? { x: FG.x, y: 1 - 2 * c / H, s: FG.s, rx: 0, ry: 7, rz: -Math.PI / 2 }
        : { x: FG.x, y: 1 - 2 * c / H - LAB_C * FG.s / HALF_H, s: FG.s, rx: .08, ry: 7, rz: 0 };
    };
    const enter = fTop + FG.top - H;                          // au pied de page, son haut touche le bas de l'écran
    const goneY = 1.05 + CAN_T * off.s / HALF_H * 1.12;       // tout juste sortie par le haut
    // elle part avec la fiche produit ; si le pied de page arrive déjà (écran haut), un peu plus vite que la page
    const gone = Math.min(holdEnd + (goneY - off.y) * H / 2, enter - 2);
    Foot.k = { u0: Math.max(gone, fTop - H * .45), u1: Math.max(limit, fTop + 1), g0: gone, enter };
    keys = [
      K(0, { ...hero, rx: .06, ry: 0, rz: -.1 }),
      K(pain.start, { y: -1.95, s: hero.s * .9, rx: .4, ry: .5, rz: .3 }),
      K(P(.63), { y: -1.95, s: openS.s * .9, rx: .2, ry: .55, rz: .25 }),
      K(P(.78), { ...openS, rx: .44, ry: 1, rz: -.04 }),
      K(pain.end, { ...openS, y: openS.y + .04, rx: .4, ry: 1.04, rz: -.02, lin: true }),
      K(ins.start, { ...inS, rx: .2, ry: 1.2, rz: .04 }),   // un peu plongée : on voit la surface du jus frémir
      K(ins.end, { ...inS, rx: .17, ry: 2, rz: -.04, lin: true }),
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
      K(pJ, { x: -.25, y: 1.95, s: .85, rx: .3, ry: 5.5, rz: .3 }),
      // avis : debout à gauche, collée à la bande (elle défile avec la page), puis elle rejoint la fiche produit
      K(pJ, glued(pJ)),
      K(pE, { ...glued(pE), lin: true }),
      K(offerTop, { ...off, rx: .08, ry: 6, rz: -.12 }),
      K(holdEnd, { ...off, rx: .08, ry: 6.12, rz: -.12, lin: true }),
      K(gone, { ...off, y: goneY, rx: .08, ry: 6.2, rz: -.12, lin: true }),
      // pied de page (elle y saute hors de l'écran) : elle remonte avec lui, puis reste en place pendant qu'elle se déroule
      K(gone, fKey(gone)),
      K(fTop, { ...fKey(fTop), lin: true }),
      K(Math.max(limit, fTop + 1), { ...fKey(fTop), lin: true }),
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
    const glue = Math.max(Roll.glue(y), Foot.glue(y)), free = 1 - glue;   // collée à sa bande (avis, pied de page) : ni flottement ni roulis
    can.setState({
      x: j.x,
      y: j.y + intro.y + Math.sin(time * 1.3) * .012 * free,
      s: j.s * intro.s,
      rx: j.rx + mSm.y * .12 * (1 - glue * .6),
      ry: j.ry + intro.ry + spinVel * free + mSm.x * .05,
      rz: j.rz + Math.sin(time * .9) * .025 * free,
    });
    if (!can.opened && y >= openY) { can.open(); popIn(); }
    else if (can.opened && y < closeY) { can.close(); popReset(); }
    const fl = ScrollTrigger.getById('flavors');
    const bubbles = y < keys[1].p * .6 || (fl && y > fl.start - innerHeight * .3 && y < fl.end) ? 1 : 0;
    can.setBubbles(bubbles);
    // gouttes d'eau autour de la canette froide : au hero, puis à l'ouverture
    const pn = ScrollTrigger.getById('pain'), ins = ScrollTrigger.getById('inside');
    const wet = y < keys[1].p * .6 || (pn && ins && y > pn.start + (pn.end - pn.start) * .58 && y < ins.start + innerHeight * .2) ? 1 : 0;
    if (can.setDrops) can.setDrops(wet);
    Roll.update(j, y, Math.min(.05, (dtMs || 16.7) / 1000));
    Foot.update(y);   // après Roll : au pied de page, c'est lui qui fait tourner l'étiquette
    Roll.preRender();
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
        { y: Roll.k ? (Roll.k.Sb + Roll.k.pE) / 2 : docTop('#roll') - H * .3, dur: 2.2, hold: 1.4 },   // les avis
        { y: docTop('#offre'), dur: 3, hold: 0, fn: shopDemo, wait: true },
        { y: Foot.k ? Foot.k.u0 : lenis.limit, dur: 2.6, hold: 0 },
        { y: lenis.limit, dur: 4.4, hold: 2 },   // la canette déroule son étiquette jusqu'à l'alu nu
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
  window.SITE = window.LUMA = { lenis, reel: Reel, setTheme, cart: Cart, roll: Roll, foot: Foot, get can() { return can; }, debug: () => ({ spinVel, mouse: { ...mSm }, j: { ...journey(lenis.scroll) }, vel: lenis.velocity }) };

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
    initFoot();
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
