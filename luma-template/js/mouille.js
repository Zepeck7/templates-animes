/* ==========================================================================
   Yuzu — mouille.js
   Condensation sur des éléments de l'interface, comme sur la canette froide : voile de buée,
   brume fine, gouttes (reflet net, croissant lumineux en bas, ombre en haut) ; de temps en temps
   une goutte grossit, glisse lentement en avalant les petites, et laisse une trace claire qui se
   rembue. Le reflet des gouttes suit la souris (la lumière bouge, comme sur la canette 3D).
   API : Mouille.wet(éléments, { light, seed }) — light : surface claire (gouttes vues par leur ombre)
   ========================================================================== */
window.Mouille = (() => {
  'use strict';
  const TAU = Math.PI * 2;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const rng = seed => { let s = (seed * 2654435761) >>> 0 || 1; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; };
  const light = { x: -.35, y: -.4, tx: -.35, ty: -.4 };   // position du reflet dans la goutte (fraction du rayon)
  const pills = [];
  let raf = 0, last = 0;

  function drop(g, d, lt) {
    const { x, y, r } = d, a = d.a ?? 1;
    if (lt) {   // surface claire : la goutte se voit par son ombre portée, son bord sombre et ses reflets
      if (r > 1.4) {
        g.fillStyle = `rgba(0,0,0,${.07 * a})`;
        g.beginPath(); g.ellipse(x + r * .12, y + r * .38, r * 1.02, r * .9, 0, 0, TAU); g.fill();
      }
      const bl = g.createRadialGradient(x, y - r * .1, r * .1, x, y, r);
      bl.addColorStop(0, `rgba(255,255,255,${.5 * a})`);
      bl.addColorStop(.6, `rgba(225,228,232,${.28 * a})`);
      bl.addColorStop(.86, `rgba(0,0,0,${.1 * a})`);
      bl.addColorStop(1, `rgba(0,0,0,${.3 * a})`);
      g.fillStyle = bl;
      g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
      g.lineCap = 'round';
      if (r > 1.6) {
        g.strokeStyle = `rgba(0,0,0,${.26 * a})`;
        g.lineWidth = r * .26;
        g.beginPath(); g.arc(x, y, r * .82, Math.PI * 1.1, Math.PI * 1.9); g.stroke();
      }
      g.strokeStyle = `rgba(255,255,255,${.95 * a})`;
      g.lineWidth = Math.max(.5, r * .24);
      g.beginPath(); g.arc(x, y, r * .66, Math.PI * .22, Math.PI * .78); g.stroke();
      g.fillStyle = `rgba(255,255,255,${a})`;
      g.beginPath(); g.arc(x + r * light.x, y + r * light.y, Math.max(.55, r * .24), 0, TAU); g.fill();
      return;
    }
    // corps : une lentille posée sur la surface sombre, un peu plus claire au centre, bord sombre
    const body = g.createRadialGradient(x, y + r * .2, r * .1, x, y, r);
    body.addColorStop(0, `rgba(255,255,255,${.16 * a})`);
    body.addColorStop(.62, `rgba(255,255,255,${.06 * a})`);
    body.addColorStop(.86, `rgba(0,0,0,${.18 * a})`);
    body.addColorStop(1, `rgba(0,0,0,${.42 * a})`);
    g.fillStyle = body;
    g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
    g.lineCap = 'round';
    if (r > 1.6) {
      g.strokeStyle = `rgba(0,0,0,${.38 * a})`;                         // ombre sur le haut du bord
      g.lineWidth = r * .3;
      g.beginPath(); g.arc(x, y, r * .82, Math.PI * 1.1, Math.PI * 1.9); g.stroke();
    }
    g.strokeStyle = `rgba(255,255,255,${(r > 1.6 ? .62 : .35) * a})`;    // la lumière du haut se concentre en bas
    g.lineWidth = Math.max(.5, r * .26);
    g.beginPath(); g.arc(x, y, r * .66, Math.PI * .22, Math.PI * .78); g.stroke();
    g.fillStyle = `rgba(255,255,255,${.95 * a})`;                        // reflet net, qui suit la lumière
    g.beginPath(); g.arc(x + r * light.x, y + r * light.y, Math.max(.5, r * .22), 0, TAU); g.fill();
  }

  function mist(g, w, h, n, rnd, box, lt) {
    for (let i = 0; i < n; i++) {
      const x = box ? box.x + rnd() * box.w : rnd() * w, y = box ? box.y + rnd() * box.h : rnd() * h, r = .35 + rnd() * .55;
      g.fillStyle = lt ? (rnd() < .5 ? `rgba(255,255,255,${.3 + rnd() * .3})` : `rgba(0,0,0,${.05 + rnd() * .06})`)
        : rnd() < .62 ? `rgba(255,255,255,${.07 + rnd() * .1})` : `rgba(0,0,0,${.08 + rnd() * .1})`;
      g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
    }
  }

  function build(el, i, lt) {
    const old = el.querySelector('canvas.wet');
    if (old) old.remove();
    const w = el.clientWidth, h = el.clientHeight, k = Math.min(devicePixelRatio || 1, 2);
    if (!w || !h) return null;
    const c = document.createElement('canvas');
    c.className = 'wet';
    c.width = Math.round(w * k); c.height = Math.round(h * k);
    c.setAttribute('aria-hidden', 'true');
    el.appendChild(c);
    const base = document.createElement('canvas');
    base.width = c.width; base.height = c.height;
    const gb = base.getContext('2d');
    gb.scale(k, k);
    gb.fillStyle = lt ? 'rgba(255,255,255,.18)' : 'rgba(255,255,255,.045)';   // voile de buée
    gb.fillRect(0, 0, w, h);
    const rnd = rng(i + 7);
    mist(gb, w, h, Math.round(w * h / 34), rnd, null, lt);
    const drops = [];
    const free = (x, y, r) => drops.every(d => Math.hypot(d.x - x, d.y - y) > d.r + r + .7);   // deux gouttes qui se touchent fusionnent : jamais l'une sur l'autre
    const add = (n, r0, r1, bias) => {
      for (let j = 0; j < n; j++) {
        for (let t = 0; t < 12; t++) {
          const r = r0 + rnd() * (r1 - r0);
          const x = r + rnd() * (w - 2 * r);
          const y = bias ? h * (.45 + rnd() * .3) : r + rnd() * (h - 2 * r);
          if (free(x, y, r)) { drops.push({ x, y, r }); break; }
        }
      }
    };
    add(2 + Math.round(rnd()), 3.4, 4.8, true);                           // les plus grosses d'abord (tirées vers le bas)
    add(Math.round(w * h / 430), 2.1, 3.2);
    add(Math.round(w * h / 150), 1.1, 1.9);
    // autour de chaque goutte, la buée a été bue : un petit halo plus net
    gb.save();
    gb.globalCompositeOperation = 'destination-out';
    drops.forEach(d => {
      if (d.r < 1.9) return;
      const hg = gb.createRadialGradient(d.x, d.y, d.r, d.x, d.y, d.r * 1.9);
      hg.addColorStop(0, 'rgba(0,0,0,.75)'); hg.addColorStop(1, 'rgba(0,0,0,0)');
      gb.fillStyle = hg; gb.beginPath(); gb.arc(d.x, d.y, d.r * 1.9, 0, TAU); gb.fill();
    });
    gb.restore();
    const p = { el, c, g: c.getContext('2d'), base, gb, k, w, h, drops, rnd, lt, run: null, next: 4 + rnd() * 8, heal: [] };
    paint(p);
    return p;
  }

  function paint(p) {
    const { g, k } = p;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, p.c.width, p.c.height);
    g.drawImage(p.base, 0, 0);
    g.setTransform(k, 0, 0, k, 0, 0);
    p.drops.forEach(d => drop(g, d, p.lt));
    if (p.run) drop(g, p.run, p.lt);
  }

  function step(p, dt) {
    // une goutte se décroche de temps en temps et glisse
    if (!p.run && !reduce) {
      p.next -= dt;
      if (p.next <= 0) {
        const big = p.drops.filter(d => d.r > 2.4);
        const d = big.length ? big[Math.floor(p.rnd() * big.length)] : null;
        if (d) {
          p.drops.splice(p.drops.indexOf(d), 1);
          p.run = { x: d.x, y: d.y, r: d.r, x0: d.x, v: 0, ph: p.rnd() * TAU };
        }
        p.next = 9 + p.rnd() * 10;
      }
    }
    const R = p.run;
    if (R) {
      R.v = Math.min(9, R.v + dt * 4);                                     // lente, elle accélère à peine
      R.y += R.v * dt;
      R.x = R.x0 + Math.sin(R.y * .35 + R.ph) * .8;
      // trace claire : la buée est essuyée sur le passage
      p.gb.save();
      p.gb.globalCompositeOperation = 'destination-out';
      p.gb.fillStyle = 'rgba(0,0,0,.85)';
      p.gb.beginPath(); p.gb.ellipse(R.x, R.y - R.r * .4, R.r * .7, R.r * .9, 0, 0, TAU); p.gb.fill();
      p.gb.restore();
      // elle avale les petites gouttes qu'elle touche
      for (let i = p.drops.length - 1; i >= 0; i--) {
        const d = p.drops[i];
        if (Math.hypot(d.x - R.x, d.y - R.y) < R.r + d.r * .8) { R.r = Math.min(4.8, Math.hypot(R.r, d.r * .6)); p.drops.splice(i, 1); }
      }
      if (R.y - R.r > p.h) {
        p.heal.push({ x: R.x0 - 6, w: 12, t: 0 });
        p.run = null;
      }
    }
    // la trace se rembue doucement
    for (let i = p.heal.length - 1; i >= 0; i--) {
      const H = p.heal[i];
      H.t += dt;
      if (p.rnd() < dt * 9) mist(p.gb, p.w, p.h, 1, p.rnd, { x: H.x, y: 0, w: H.w, h: p.h }, p.lt);
      if (p.rnd() < dt * .5) p.drops.push({ x: H.x + p.rnd() * H.w, y: 2 + p.rnd() * (p.h - 4), r: .9 + p.rnd() * .8 });
      if (H.t > 16) p.heal.splice(i, 1);
    }
  }

  function loop(t) {
    raf = requestAnimationFrame(loop);
    const dt = Math.min(.05, (t - (last || t)) / 1000);
    last = t;
    light.x += (light.tx - light.x) * Math.min(1, dt * 5);
    light.y += (light.ty - light.y) * Math.min(1, dt * 5);
    pills.forEach(p => {
      const r = p.el.getBoundingClientRect();
      if (r.bottom < 0 || r.top > innerHeight || getComputedStyle(p.el).opacity === '0') return;   // hors écran : rien
      step(p, dt);
      paint(p);
    });
  }

  let lit = false;
  function wet(els, opt = {}) {
    const list = Array.from(els || []), mine = [];
    const make = () => {
      mine.forEach(p => { const j = pills.indexOf(p); if (j >= 0) pills.splice(j, 1); });
      mine.length = 0;
      list.forEach((el, i) => { el.classList.add('is-wet'); const p = build(el, i + (opt.seed || 0), !!opt.light); if (p) { mine.push(p); pills.push(p); } });
    };
    make();
    let rt = 0;
    addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(make, 200); });
    if (!lit && matchMedia('(hover: hover)').matches) {
      lit = true;
      addEventListener('mousemove', e => {   // la lumière vient d'en haut, du côté opposé à la souris
        light.tx = -.35 - (e.clientX / innerWidth - .5) * .3;
        light.ty = -.4 - (e.clientY / innerHeight - .5) * .2;
      }, { passive: true });
    }
    if (!raf) raf = requestAnimationFrame(loop);
  }

  return { wet };
})();
