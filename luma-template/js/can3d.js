/* ==========================================================================
   Yuzu — can3d.js
   Canette 3D procédurale (Three.js r149, aucun modèle à télécharger).
   L'étiquette est dessinée en canvas : couleur du goût + images IA + typo.
   API : Can3D.init(canvas, { flavors }) → Promise<{ setState, setFlavor, setBubbles, render, resize, bake… }>
         bake({ flavor | label, w, h, rx, ry, rz }) → canvas 2D : la canette en sprite (courbe, avis)
   ========================================================================== */
window.Can3D = (() => {
  'use strict';
  const TAU = Math.PI * 2;
  const FONT_D = '"Clash Display", "Arial Black", sans-serif';
  const FONT_B = '"Satoshi", system-ui, sans-serif';

  const loadImg = src => new Promise(res => {
    const i = new Image();
    i.onload = () => res(i);
    i.onerror = () => res(null);
    i.src = src;
  });

  /* ---------- Étiquette (canvas 2048 × 1240 = tour complet de la canette) ---------- */
  function drawLabel(f, img) {
    const W = 2048, H = 1240;
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const g = c.getContext('2d');

    g.fillStyle = f.bg;
    g.fillRect(0, 0, W, H);
    const shade = g.createLinearGradient(0, 0, 0, H);
    shade.addColorStop(0, 'rgba(255,255,255,.10)');
    shade.addColorStop(.55, 'rgba(255,255,255,0)');
    shade.addColorStop(1, 'rgba(0,0,0,.10)');
    g.fillStyle = shade;
    g.fillRect(0, 0, W, H);

    const put = (im, x, y, w, rot) => {
      if (!im) return;
      const h = w * im.height / im.width;
      g.save(); g.translate(x, y); g.rotate(rot);
      g.drawImage(im, -w / 2, -h / 2, w, h);
      g.restore();
    };
    // illustrations IA (u = 0.5 = face avant)
    put(img.slice, W * .29, H * .64, 760, .25);
    put(img.leaf, W * .33, H * .2, 400, -.45);
    put(img.slice2, W * .71, H * .27, 520, -.35);

    // filets haut / bas
    g.fillStyle = f.ink;
    g.fillRect(0, 0, W, 24);
    g.fillRect(0, H - 24, W, 24);

    // nom vertical, au centre
    g.save();
    g.translate(W * .5, H * .5);
    g.rotate(-Math.PI / 2);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = f.ink;
    g.font = `700 100px ${FONT_D}`;
    const fs = 100 * (H * .84) / g.measureText('YUZU').width;
    g.font = `700 ${fs}px ${FONT_D}`;
    g.fillText('YUZU', 0, fs * .05);
    const cap = fs * .72;
    // nom du goût (à gauche du logo)
    g.font = `600 64px ${FONT_D}`;
    g.fillText(f.label, 0, cap / 2 + 70);
    // mention (à droite du logo)
    g.font = `500 30px ${FONT_B}`;
    if ('letterSpacing' in g) g.letterSpacing = '8px';
    g.fillText('ÉNERGIE ZÉRO SUCRE · 330 ML', 0, -cap / 2 - 52);
    g.restore();
    if ('letterSpacing' in g) g.letterSpacing = '0px';

    // pastille 0 % sucre
    const bx = W * .68, by = H * .76, br = 108;
    g.fillStyle = f.ink;
    g.beginPath(); g.arc(bx, by, br, 0, TAU); g.fill();
    g.fillStyle = f.bg;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `700 76px ${FONT_D}`;
    g.fillText('0%', bx, by - 14);
    g.font = `700 24px ${FONT_B}`;
    if ('letterSpacing' in g) g.letterSpacing = '5px';
    g.fillText('SUCRE', bx + 3, by + 46);
    if ('letterSpacing' in g) g.letterSpacing = '0px';

    // dos : infos + code-barres (u ≈ 0.9)
    g.fillStyle = f.ink;
    g.textAlign = 'left';
    g.textBaseline = 'alphabetic';
    const ix = W * .835;
    g.font = `700 30px ${FONT_B}`;
    g.fillText('BOISSON ÉNERGISANTE', ix, H * .36);
    g.font = `500 26px ${FONT_B}`;
    ['0 g de sucre · 30 kcal', 'Caféine naturelle 80 mg', 'Thé vert · L-théanine', '330 ml'].forEach((t, i) => g.fillText(t, ix, H * .36 + 46 + i * 38));
    let x = ix;
    const bars = [3, 1, 2, 1, 1, 3, 1, 2, 2, 1, 3, 1, 1, 2, 1, 3, 2, 1, 1, 2, 3, 1, 2, 1, 1, 3];
    bars.forEach((w, i) => { if (i % 2 === 0) g.fillRect(x, H * .66, w * 5, 120); x += w * 5 + 4; });

    // grain d'impression
    const n = document.createElement('canvas');
    n.width = n.height = 256;
    const ng = n.getContext('2d');
    const d = ng.createImageData(256, 256);
    for (let i = 0; i < d.data.length; i += 4) {
      const v = Math.random() * 255;
      d.data[i] = d.data[i + 1] = d.data[i + 2] = v;
      d.data[i + 3] = 14;
    }
    ng.putImageData(d, 0, 0);
    g.fillStyle = g.createPattern(n, 'repeat');
    g.fillRect(0, 0, W, H);
    return c;
  }

  /* ---------- Environnement studio (reflets du métal) ---------- */
  function studioEnv(renderer) {
    const pm = new THREE.PMREMGenerator(renderer);
    const s = new THREE.Scene();
    s.add(new THREE.Mesh(new THREE.SphereGeometry(30, 32, 16), new THREE.MeshBasicMaterial({ color: 0x0a0a0a, side: THREE.BackSide })));
    const panel = (w, h, hex, k, x, y, z) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k), side: THREE.DoubleSide }));
      m.position.set(x, y, z);
      m.lookAt(0, 0, 0);
      s.add(m);
    };
    panel(14, 4, 0xffffff, 3.2, 0, 12, 3);     // softbox haut
    panel(2.6, 18, 0xffffff, 3.6, -10, 0, 4);  // strip gauche
    panel(2.6, 18, 0xfff2e2, 2.6, 10, 0, 3);   // strip droite
    panel(8, 8, 0xffffff, .55, 0, 0, 13);      // face
    panel(4, 18, 0xffffff, 1.6, 0, 0, -12);    // contre-jour
    const rt = pm.fromScene(s, .025);
    pm.dispose();
    return rt.texture;
  }

  function roundedRect(p, x, y, w, h, r) {
    p.moveTo(x + r, y); p.lineTo(x + w - r, y); p.quadraticCurveTo(x + w, y, x + w, y + r);
    p.lineTo(x + w, y + h - r); p.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    p.lineTo(x + r, y + h); p.quadraticCurveTo(x, y + h, x, y + h - r);
    p.lineTo(x, y + r); p.quadraticCurveTo(x, y, x + r, y);
  }

  function bubbleTexture() {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 31);
    gr.addColorStop(0, 'rgba(255,255,255,0.05)');
    gr.addColorStop(.62, 'rgba(255,255,255,0.12)');
    gr.addColorStop(.86, 'rgba(255,255,255,0.9)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
    g.fillStyle = 'rgba(255,255,255,.95)';
    g.beginPath(); g.arc(23, 22, 5, 0, TAU); g.fill();
    const t = new THREE.CanvasTexture(c);
    t.encoding = THREE.sRGBEncoding;
    return t;
  }

  /* Condensation : champ de hauteur (gouttes en calottes sphériques) → normal map + roughness map */
  function condensationMaps() {
    const W = 1024, H = 620, h = new Float32Array(W * H);
    const rnd = (a, b) => a + Math.random() * (b - a);
    const cap = (cx, cy, rx, ry, amp) => {
      const x0 = Math.floor(cx - rx - 1), x1 = Math.ceil(cx + rx + 1);
      const y0 = Math.max(0, Math.floor(cy - ry - 1)), y1 = Math.min(H - 1, Math.ceil(cy + ry + 1));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const dx = (x - cx) / rx, dy = (y - cy) / ry, d = dx * dx + dy * dy;
        if (d >= 1) continue;
        const v = Math.sqrt(1 - d) * amp, i = y * W + ((x % W) + W) % W;   // bord horizontal raccordé (tour complet)
        if (v > h[i]) h[i] = v;
      }
    };
    for (let i = 0; i < 2400; i++) { const r = rnd(1.5, 2.6); cap(rnd(0, W), rnd(0, H), r, r * rnd(.85, 1.1), r * .55); }   // brume fine
    for (let i = 0; i < 430; i++) { const r = rnd(3, 6.5); cap(rnd(0, W), rnd(0, H), r, r * rnd(.95, 1.25), r * .5); }
    for (let i = 0; i < 55; i++) { const r = rnd(7, 11.5); cap(rnd(0, W), rnd(0, H), r, r * rnd(1.05, 1.3), r * .45); }
    for (let i = 0; i < 8; i++) {   // coulures
      const x = rnd(0, W), y = rnd(30, H * .65), len = rnd(50, 160), r = rnd(3, 4.5);
      cap(x, y + len / 2, r * .75, len / 2, r * .4);
      cap(x, y + len, r * 1.5, r * 1.8, r * .55);
    }
    const mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; };
    const cn = mk(), cr = mk(), gn = cn.getContext('2d'), gr = cr.getContext('2d');
    const imN = gn.createImageData(W, H), imR = gr.createImageData(W, H), dn = imN.data, dr = imR.data, k = .8;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, j = i * 4;
      const hl = h[y * W + (x + W - 1) % W], hr = h[y * W + (x + 1) % W];
      const hu = h[Math.max(0, y - 1) * W + x], hd = h[Math.min(H - 1, y + 1) * W + x];
      let nx = -(hr - hl) * k, ny = (hd - hu) * k, nz = 1;
      const L = Math.hypot(nx, ny, nz);
      dn[j] = (nx / L * .5 + .5) * 255; dn[j + 1] = (ny / L * .5 + .5) * 255; dn[j + 2] = (nz / L * .5 + .5) * 255; dn[j + 3] = 255;
      const r = h[i] > .05 ? 60 : 255;   // l'eau est brillante
      dr[j] = dr[j + 1] = dr[j + 2] = r; dr[j + 3] = 255;
    }
    gn.putImageData(imN, 0, 0); gr.putImageData(imR, 0, 0);
    const tex = c => { const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; return t; };
    return { normal: tex(cn), rough: tex(cr) };
  }

  /* ---------- Brume de l'ouverture : bouffée douce au bord irrégulier (bruit fractal) ---------- */
  function fogTexture() {
    const S = 128, N = 16, G = Array.from({ length: N * N }, () => Math.random());
    const sm = t => t * t * (3 - 2 * t);
    const noise = (x, y) => {
      const xi = Math.floor(x), yi = Math.floor(y), xf = sm(x - xi), yf = sm(y - yi);
      const at = (i, j) => G[((j % N) + N) % N * N + ((i % N) + N) % N];
      const a = at(xi, yi), b = at(xi + 1, yi), c = at(xi, yi + 1), d = at(xi + 1, yi + 1);
      return a + (b - a) * xf + (c - a) * yf + (a - b - c + d) * xf * yf;
    };
    const c = document.createElement('canvas');
    c.width = c.height = S;
    const g = c.getContext('2d'), im = g.createImageData(S, S), d = im.data;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const u = x / S, v = y / S, r = Math.hypot(u - .5, v - .5) * 2;
      let f = 0, amp = .5, fr = 2;
      for (let o = 0; o < 4; o++) { f += amp * noise(u * fr * 4, v * fr * 4); amp *= .5; fr *= 2; }
      const a = Math.pow(Math.max(0, 1 - r), 1.7) * Math.max(0, .15 + 1.15 * f - .2 * r);
      const j = (y * S + x) * 4;
      d[j] = d[j + 1] = d[j + 2] = 255;
      d[j + 3] = Math.min(255, a * 300);
    }
    g.putImageData(im, 0, 0);
    return new THREE.CanvasTexture(c);
  }

  /* ---------- Couvercle (cotes en unités de la canette : rayon du corps = 1) ---------- */
  const LID = { R: .772, Y: 2.221 };              // panneau central : rayon, hauteur
  // ouverture (vue de dessus, x vers la droite, z vers l'avant) : étroite côté rivet (charnière), large côté bord
  const OPEN_PTS = [[0, .150], [.075, .158], [.135, .205], [.180, .290], [.204, .390], [.208, .490], [.193, .585], [.155, .655], [.085, .700], [0, .714],
    [-.085, .700], [-.155, .655], [-.193, .585], [-.208, .490], [-.204, .390], [-.180, .290], [-.135, .205], [-.075, .158]];
  // languette : bec au-dessus de l'opercule, anneau derrière le rivet
  const TAB_PTS = [[0, .332], [.065, .322], [.108, .292], [.132, .245], [.146, .18], [.155, .10], [.160, 0], [.166, -.10], [.174, -.21], [.176, -.30],
    [.166, -.38], [.140, -.445], [.092, -.488], [0, -.503], [-.092, -.488], [-.140, -.445], [-.166, -.38], [-.176, -.30], [-.174, -.21], [-.166, -.10],
    [-.160, 0], [-.155, .10], [-.146, .18], [-.132, .245], [-.108, .292], [-.065, .322]];
  const RING_PTS = [[0, -.118], [.072, -.128], [.108, -.165], [.124, -.23], [.124, -.30], [.110, -.365], [.078, -.408], [0, -.425],
    [-.078, -.408], [-.110, -.365], [-.124, -.30], [-.124, -.23], [-.108, -.165], [-.072, -.128]];
  const U_OUT = .085, U_IN = .064, U_BACK = -.072;   // fente en U autour du rivet ; la languette plie sur sa base
  const smoothLoop = (pts, n) => new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)), true, 'centripetal')
    .getSpacedPoints(n).slice(0, n).map(v => [v.x, v.z]);
  const v2 = pts => pts.map(([x, z]) => new THREE.Vector2(x, -z));   // (x, z) → coordonnées de forme (tournées ensuite de -90° autour de x)
  function offsetLoop(pts, d) {
    let cx = 0, cz = 0;
    pts.forEach(([x, z]) => { cx += x; cz += z; });
    cx /= pts.length; cz /= pts.length;
    return pts.map((p, i) => {
      const a = pts[(i - 1 + pts.length) % pts.length], b = pts[(i + 1) % pts.length];
      let nx = b[1] - a[1], nz = -(b[0] - a[0]);
      const L = Math.hypot(nx, nz) || 1;
      nx /= L; nz /= L;
      if (nx * (p[0] - cx) + nz * (p[1] - cz) < 0) { nx = -nx; nz = -nz; }
      return [p[0] + nx * d, p[1] + nz * d];
    });
  }
  function uPath(r, n) {   // demi-cercle côté bec + deux jambes vers l'arrière
    const pts = [];
    for (let i = 0; i <= n; i++) { const a = Math.PI * i / n; pts.push([Math.cos(a) * r, Math.sin(a) * r]); }
    pts.push([-r, U_BACK], [r, U_BACK]);
    return pts;
  }

  /* relief du panneau (bourrelets autour de l'ouverture et sur l'opercule, creux pour le doigt, bosse du rivet) */
  function lidMaps(openPts, flapPts) {
    const S = 512, R = LID.R, k = S / (2 * R);
    const X = x => (x + R) * k, Z = z => (z + R) * k;
    const c = document.createElement('canvas');
    c.width = c.height = S;
    const g = c.getContext('2d');
    g.fillStyle = 'rgb(128,128,128)';
    g.fillRect(0, 0, S, S);
    g.lineJoin = 'round';
    const loop = pts => { g.beginPath(); pts.forEach(([x, z], j) => (j ? g.lineTo(X(x), Z(z)) : g.moveTo(X(x), Z(z)))); g.closePath(); };
    const ridge = (pts, w, up, kk = 1) => {
      for (let i = 0; i < 8; i++) {
        loop(pts);
        g.lineWidth = Math.max(.8, w * k * (1 - i / 8));
        g.strokeStyle = up ? `rgba(255,255,255,${.07 * kk})` : `rgba(0,0,0,${.07 * kk})`;
        g.stroke();
      }
    };
    const blob = (x, z, rx, rz, up, a) => {
      g.save();
      g.translate(X(x), Z(z));
      g.scale(1, rz / rx);
      const gr = g.createRadialGradient(0, 0, 0, 0, 0, rx * k);
      gr.addColorStop(0, up ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a})`);
      gr.addColorStop(1, 'rgba(128,128,128,0)');
      g.fillStyle = gr;
      g.beginPath(); g.arc(0, 0, rx * k, 0, TAU); g.fill();
      g.restore();
    };
    blob(0, -.37, .23, .14, false, .5);            // creux pour glisser le doigt sous l'anneau
    blob(0, 0, .13, .13, true, .42);               // bosse du rivet
    ridge(offsetLoop(openPts, .044), .028, true);  // bourrelet autour de l'ouverture
    ridge(offsetLoop(flapPts, -.052), .024, true); // nervure de l'opercule
    ridge(offsetLoop(flapPts, -.004), .008, false, .8);   // bord du trait de découpe
    g.beginPath(); g.arc(X(0), Z(0), (R - .035) * k, 0, TAU);   // nervure du panneau
    for (let i = 0; i < 6; i++) { g.lineWidth = .02 * k * (1 - i / 6); g.strokeStyle = 'rgba(255,255,255,.06)'; g.stroke(); }
    const src = g.getImageData(0, 0, S, S).data, h = new Float32Array(S * S);
    for (let i = 0; i < S * S; i++) h[i] = src[i * 4] / 255 + (Math.random() - .5) * .004;
    const mk = () => { const e = document.createElement('canvas'); e.width = e.height = S; return e; };
    const cn = mk(), cr = mk(), gn = cn.getContext('2d'), gr = cr.getContext('2d');
    const imN = gn.createImageData(S, S), imR = gr.createImageData(S, S), dn = imN.data, dr = imR.data;
    const rings = Array.from({ length: S }, () => Math.random());
    for (let k2 = 0; k2 < 3; k2++) for (let i = 1; i < S; i++) rings[i] = rings[i - 1] * .6 + rings[i] * .4;   // stries concentriques du métal embouti, très douces
    const K = 9;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const i = y * S + x, j = i * 4;
      const hl = h[y * S + Math.max(0, x - 1)], hr = h[y * S + Math.min(S - 1, x + 1)];
      const hu = h[Math.max(0, y - 1) * S + x], hd = h[Math.min(S - 1, y + 1) * S + x];
      const nx = -(hr - hl) * K, ny = (hd - hu) * K, L = Math.hypot(nx, ny, 1);
      dn[j] = (nx / L * .5 + .5) * 255; dn[j + 1] = (ny / L * .5 + .5) * 255; dn[j + 2] = (1 / L * .5 + .5) * 255; dn[j + 3] = 255;
      const rr = Math.hypot(x - S / 2, y - S / 2);
      const ro = .36 + .05 * rings[Math.min(S - 1, Math.floor(rr * 1.2))] + Math.random() * .03;
      dr[j] = dr[j + 1] = dr[j + 2] = ro * 255; dr[j + 3] = 255;
    }
    gn.putImageData(imN, 0, 0);
    gr.putImageData(imR, 0, 0);
    return { normal: new THREE.CanvasTexture(cn), rough: new THREE.CanvasTexture(cr) };
  }
  function lidUV(geo) {   // UV = position sur le panneau (même carte pour le panneau et l'opercule)
    const p = geo.attributes.position, uv = geo.attributes.uv, R = LID.R;
    for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + R) / (2 * R), (p.getY(i) + R) / (2 * R));
    uv.needsUpdate = true;
    return geo;
  }

  /* ---------- Particules en panneaux tournés vers la caméra (une seule géométrie instanciée) ----------
     PUFF : brume · JUICE : gouttes de jus étirées par leur vitesse · FOAM : bulles de mousse · WATER : gouttes d'eau */
  const P_VERT = `
    attribute vec3 iPos; attribute vec3 iVel; attribute float iSize; attribute float iRot; attribute float iA; attribute vec3 iCol; attribute float iBlur;
    uniform float uScale; uniform float uStretch;
    varying vec2 vUv; varying float vA; varying vec3 vCol; varying float vBlur; varying float vDepth;
    void main() {
      vUv = uv; vA = iA; vCol = iCol; vBlur = iBlur;
      vec4 mv = modelViewMatrix * vec4( iPos, 1.0 );
      vDepth = 1.0;
      #ifdef BUBBLE
        vec4 ax = modelViewMatrix * vec4( 0.0, iPos.y, 0.0, 1.0 );        // l'axe de la canette à la même hauteur
        vDepth = mix( .3, 1.0, smoothstep( -.9, .5, ( mv.z - ax.z ) / uScale ) );   // au fond du jus : plus pâle
      #endif
      vec2 q = position.xy;
      float sz = iSize * uScale;
      #ifdef STREAK
        vec2 d = ( modelViewMatrix * vec4( iVel, 0.0 ) ).xy;
        float L = length( d );
        vec2 dir = L > 1e-5 ? d / L : vec2( 0.0, 1.0 );
        vec2 off = dir * q.y * ( sz + L * uStretch ) + vec2( dir.y, -dir.x ) * q.x * sz;   // (même sens de rotation que le carré d'origine, sinon il est vu de dos)
      #else
        float c = cos( iRot ), s = sin( iRot );
        vec2 off = vec2( c * q.x - s * q.y, s * q.x + c * q.y ) * sz;
      #endif
      mv.xy += off;
      gl_Position = projectionMatrix * mv;
    }`;
  const P_FRAG = `
    uniform sampler2D uTex;
    varying vec2 vUv; varying float vA; varying vec3 vCol; varying float vBlur; varying float vDepth;
    void main() {
      vec2 p = vUv * 2.0 - 1.0;
      float r = length( p );
      #if defined( PUFF )
        float a = texture2D( uTex, vUv ).a * vA;
        if ( a < .002 ) discard;
        gl_FragColor = vec4( vCol, a );
      #elif defined( BUBBLE )
        // bulle d'air dans le jus : bord lumineux (réflexion totale), reflet net, tache claire en bas
        float edge = 1.0 - smoothstep( .9, 1.0, r );
        if ( edge <= 0.0 ) discard;
        float rr = min( r, .999 );
        vec3 n = vec3( p, sqrt( 1.0 - rr * rr ) );
        float rim = smoothstep( .5, .96, rr );
        float spec = pow( max( dot( n, normalize( vec3( -.45, .55, .7 ) + vec3( 0.0, 0.0, 1.0 ) ) ), 0.0 ), 50.0 );
        float spot = 1.0 - smoothstep( 0.0, .32, length( p - vec2( .2, -.34 ) ) );
        vec3 c = mix( vCol, vec3( 1.0 ), .55 ) * ( .3 + rim * 1.3 ) + vec3( 1.0 ) * ( spec * 2.2 + spot * .4 );
        gl_FragColor = vec4( c, clamp( rim + spec + spot * .4 + .1, 0.0, 1.0 ) * edge * vA * vDepth );
      #elif defined( FOAM )
        float edge = 1.0 - smoothstep( .9, 1.0, r );
        if ( edge <= 0.0 ) discard;
        float ring = smoothstep( .6, .9, r );
        float spec = 1.0 - smoothstep( 0.0, .26, length( p - vec2( -.34, .36 ) ) );
        gl_FragColor = vec4( mix( vCol, vec3( 1.0 ), .55 ) * ( .45 + ring * .65 ) + spec, clamp( ring * .75 + spec + .06, 0.0, 1.0 ) * edge * vA );
      #else
        float soft = mix( .1, .62, vBlur );
        float edge = 1.0 - smoothstep( 1.0 - soft, 1.0, r );
        if ( edge <= .001 ) discard;
        float rr = min( r, .999 );
        vec3 n = vec3( p, sqrt( 1.0 - rr * rr ) );
        vec3 L = normalize( vec3( -.45, .55, .7 ) );
        float spec = pow( max( dot( n, normalize( L + vec3( 0.0, 0.0, 1.0 ) ) ), 0.0 ), mix( 150.0, 22.0, vBlur ) ) * mix( 2.2, .45, vBlur );
        float F = .04 + .96 * pow( 1.0 - n.z, 4.0 );
        // la goutte renverse le décor : la lumière du haut ressort en croissant en bas
        float caustic = smoothstep( .2, .8, rr ) * smoothstep( .15, -.7, p.y ) * ( 1.0 - smoothstep( .84, 1.0, rr ) );
        #ifdef JUICE
          vec3 c = vCol * ( .2 + .95 * pow( n.z, 1.6 ) ) + mix( vCol, vec3( 1.0 ), .45 ) * caustic * .9 + spec * 1.5;
          float a = clamp( .78 + .2 * ( 1.0 - n.z ) + spec, 0.0, 1.0 ) * edge * vA;
        #else
          vec3 refl = reflect( vec3( 0.0, 0.0, -1.0 ), n );
          float env = smoothstep( .3, .95, refl.y ) + smoothstep( .7, .98, -refl.x ) * .8 + smoothstep( .75, .98, refl.x ) * .5;
          vec3 c = vec3( .93, .96, 1.0 ) * ( env * F * 1.5 + caustic * .6 ) + spec;
          float a = clamp( env * F + caustic * .5 + spec + F * .3 + .09, 0.0, 1.0 ) * edge * vA;
        #endif
        gl_FragColor = vec4( c, a );
      #endif
      #include <encodings_fragment>
    }`;
  function particles(n, kinds, tex) {
    const base = new THREE.PlaneGeometry(1, 1);
    const g = new THREE.InstancedBufferGeometry();
    g.index = base.index;
    g.setAttribute('position', base.getAttribute('position'));
    g.setAttribute('uv', base.getAttribute('uv'));
    const at = {};
    const A = (name, k) => {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(n * k), k);
      a.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(name, a);
      at[name] = a;
      return a.array;
    };
    const sys = { n, P: A('iPos', 3), V: A('iVel', 3), S: A('iSize', 1), R: A('iRot', 1), A: A('iA', 1), C: A('iCol', 3), B: A('iBlur', 1) };
    g.instanceCount = n;
    const defines = {};
    kinds.split(' ').forEach(k => { defines[k] = ''; });
    sys.mat = new THREE.ShaderMaterial({
      defines, uniforms: { uTex: { value: tex || null }, uScale: { value: 1 }, uStretch: { value: .016 } },
      vertexShader: P_VERT, fragmentShader: P_FRAG, transparent: true, depthWrite: false,
    });
    sys.mesh = new THREE.Mesh(g, sys.mat);
    sys.mesh.frustumCulled = false;
    sys.flush = () => { for (const k in at) at[k].needsUpdate = true; };
    return sys;
  }

  /* ========================================================================== */
  /* sucre : relief cristallin (petites facettes), rugosité par cristal (éclats de lumière), teinte */
  function sugarMaps() {
    const S = 256, h = new Float32Array(S * S), ro = new Float32Array(S * S).fill(.6), sh = new Float32Array(S * S).fill(.9);
    const wrap = v => ((v % S) + S) % S;
    for (let i = 0; i < 3400; i++) {
      const cx = Math.random() * S, cy = Math.random() * S, r = 1.1 + Math.random() * 2.7;
      const a = Math.random() * TAU, sx = Math.cos(a), sy = Math.sin(a), tilt = (Math.random() - .5) * 1.5;
      const hv = Math.random() * 2, rv = .12 + Math.random() * .62, cv = .86 + Math.random() * .14;
      for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) {
        const dx = x - cx, dy = y - cy;
        if (dx * dx + dy * dy > r * r) continue;
        const j = wrap(y) * S + wrap(x);
        h[j] = hv + (dx * sx + dy * sy) * tilt * .5;   // une facette plane, inclinée
        ro[j] = rv; sh[j] = cv;
      }
    }
    const mk = () => { const c = document.createElement('canvas'); c.width = c.height = S; return c; };
    const cn = mk(), cr = mk(), cc = mk();
    const gn = cn.getContext('2d'), gr = cr.getContext('2d'), gc = cc.getContext('2d');
    const iN = gn.createImageData(S, S), iR = gr.createImageData(S, S), iC = gc.createImageData(S, S), k = .55;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const i = y * S + x, j = i * 4;
      const nx = -(h[y * S + wrap(x + 1)] - h[y * S + wrap(x - 1)]) * k, ny = (h[wrap(y + 1) * S + x] - h[wrap(y - 1) * S + x]) * k, L = Math.hypot(nx, ny, 1);
      iN.data[j] = (nx / L * .5 + .5) * 255; iN.data[j + 1] = (ny / L * .5 + .5) * 255; iN.data[j + 2] = (1 / L * .5 + .5) * 255; iN.data[j + 3] = 255;
      iR.data[j] = iR.data[j + 1] = iR.data[j + 2] = ro[i] * 255; iR.data[j + 3] = 255;
      const c = sh[i] * 255; iC.data[j] = c; iC.data[j + 1] = c * .995; iC.data[j + 2] = c * .975; iC.data[j + 3] = 255;
    }
    gn.putImageData(iN, 0, 0); gr.putImageData(iR, 0, 0); gc.putImageData(iC, 0, 0);
    const tex = c => { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
    const col = tex(cc); col.encoding = THREE.sRGBEncoding;
    return { normal: tex(cn), rough: tex(cr), color: col };
  }

  // cube de sucre : boîte arrondie, quelques éclats sur les arêtes, surface pas tout à fait plane
  function sugarGeometry(seed) {
    let s = (seed * 2654435761) >>> 0 || 7;
    const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
    const g = new THREE.BoxGeometry(1, 1, 1, 12, 12, 12);
    const p = g.attributes.position, v = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();
    const R = .085, E = .5 - R;
    const chips = Array.from({ length: 3 + Math.floor(rnd() * 3) }, () => {
      const ax = Math.floor(rnd() * 3), q = new THREE.Vector3((rnd() < .5 ? -1 : 1) * .5, (rnd() < .5 ? -1 : 1) * .5, (rnd() < .5 ? -1 : 1) * .5);
      q.setComponent(ax, (rnd() - .5) * .8);
      return { q, r: .1 + rnd() * .12, d: .035 + rnd() * .05 };
    });
    const hash = (x, y, z) => { const t = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + seed * 13.3) * 43758.5453; return t - Math.floor(t); };
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      c.set(Math.max(-E, Math.min(E, v.x)), Math.max(-E, Math.min(E, v.y)), Math.max(-E, Math.min(E, v.z)));
      n.subVectors(v, c);
      if (n.lengthSq() < 1e-10) n.copy(v).normalize(); else n.normalize();
      v.copy(c).addScaledVector(n, R);
      let dent = (hash(Math.round(v.x * 40), Math.round(v.y * 40), Math.round(v.z * 40)) - .5) * .008;
      for (const ch of chips) { const d = v.distanceTo(ch.q); if (d < ch.r) dent -= ch.d * (1 - d / ch.r) ** 1.6; }
      v.addScaledVector(n, dent);
      p.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals();
    // normales lissées sur les arêtes : les sommets doublés (une copie par face) prennent la même normale
    const nm = g.attributes.normal, acc = new Map(), key = i => `${Math.round(p.getX(i) * 1e4)},${Math.round(p.getY(i) * 1e4)},${Math.round(p.getZ(i) * 1e4)}`;
    for (let i = 0; i < p.count; i++) { const kk = key(i), a = acc.get(kk) || [0, 0, 0]; a[0] += nm.getX(i); a[1] += nm.getY(i); a[2] += nm.getZ(i); acc.set(kk, a); }
    for (let i = 0; i < p.count; i++) { const a = acc.get(key(i)), L = Math.hypot(a[0], a[1], a[2]) || 1; nm.setXYZ(i, a[0] / L, a[1] / L, a[2] / L); }
    return g;
  }

  async function init(canvas, { flavors }) {
    THREE.ColorManagement.legacyMode = false;
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    // 1,5 max : net sur les écrans haute densité, et ~45 % de calcul en moins qu'en 2x
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setClearColor(0x000000, 0);
    const mobile = matchMedia('(max-width: 760px)').matches;

    const scene = new THREE.Scene();
    scene.environment = studioEnv(renderer);
    const FOV = 26, DIST = 15.5;
    const camera = new THREE.PerspectiveCamera(FOV, 1, .1, 100);
    camera.position.set(0, 0, DIST);
    let halfH = DIST * Math.tan(FOV * Math.PI / 360), halfW = halfH;

    /* lumières */
    scene.add(new THREE.HemisphereLight(0xffffff, 0x1a1a1a, .38));
    const key = new THREE.DirectionalLight(0xffffff, 1.25);
    key.position.set(-5, 6, 9);
    scene.add(key);
    const rimL = new THREE.PointLight(0xffffff, 1.6, 0);
    rimL.position.set(-6, 3, -4);
    const rimR = new THREE.PointLight(0xffffff, 1.6, 0);
    rimR.position.set(6, -2, -4);
    scene.add(rimL, rimR);

    /* étiquettes */
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const textures = [];
    for (const f of flavors) {
      const [slice, slice2, leaf] = await Promise.all([loadImg(f.img.slice), loadImg(f.img.slice2), loadImg(f.img.leaf)]);
      const t = new THREE.CanvasTexture(drawLabel(f, { slice, slice2, leaf }));
      t.encoding = THREE.sRGBEncoding;
      t.wrapS = THREE.RepeatWrapping;   // l'étiquette peut tourner autour du corps (déroulé des avis, du pied de page)
      t.anisotropy = maxAniso;
      textures.push(t);
    }
    textures.forEach(t => renderer.initTexture(t));

    /* matériaux */
    const accent = new THREE.Color(flavors[0].bg);
    const uni = { mapB: { value: textures[0] }, uMix: { value: 0 }, uTime: { value: 0 }, uX: { value: 0 }, uRoll: { value: 0 }, uPeel: { value: 0 }, uAccent: { value: accent } };
    const drops = condensationMaps();
    const labelMat = new THREE.MeshPhysicalMaterial({
      map: textures[0], metalness: .06, roughness: .34, clearcoat: .8, clearcoatRoughness: .12, envMapIntensity: .6,
      normalMap: drops.normal, normalScale: new THREE.Vector2(.55, .55),
      clearcoatNormalMap: drops.normal, clearcoatNormalScale: new THREE.Vector2(.9, .9),
      roughnessMap: drops.rough, transparent: true,
    });
    labelMat.toneMapped = false;   // couleurs de marque fidèles (pas de délavage ACES)
    labelMat.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, uni);
      // rayons X en deux temps : l'étiquette glisse vers le bas (son bord se soulève), l'alu nu la suit ;
      // au-dessus de l'alu, la paroi devient du verre et laisse voir le jus
      const XR = `
float xrPL() { return clamp( uX * 1.25, 0.0, 1.0 ); }
float xrPA() { return clamp( uX * 1.25 - .25, 0.0, 1.0 ); }
float xrLine( float p ) { return mix( 1.012, -.012, p ); }`;
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', `#include <common>\nuniform float uX;\nuniform float uRoll;\nvarying float vYx;\nvarying float vUx;${XR}`)
        .replace('#include <uv_vertex>', `#include <uv_vertex>
  vYx = uv.y;
  vUx = uv.x;
  #ifdef USE_UV
    vUv.y += 1.012 - xrLine( xrPL() );          // l'étiquette (et ses gouttes) glisse vers le bas
    vUv.x += uRoll;                              // elle tourne autour du corps quand elle se déroule
  #endif`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
  {
    float pl = xrPL(), dd = xrLine( pl ) - uv.y;
    float on = step( .0005, pl ) * step( pl, .9995 ) * step( 0.0, dd );
    transformed += normalize( vec3( position.x, 0.0, position.z ) ) * on * exp( -dd * 55.0 ) * .045;   // bord qui se décolle
  }`);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>
uniform sampler2D mapB;
uniform float uMix;
uniform float uTime;
uniform float uX;
uniform float uPeel;
uniform vec3 uAccent;
varying float vYx;
varying float vUx;${XR}
vec3 xrRRT( vec3 v ) { vec3 a = v * ( v + .0245786 ) - .000090537; vec3 b = v * ( .983729 * v + .4329510 ) + .238081; return a / b; }
vec3 xrACES( vec3 c ) {   // même rendu que les autres métaux (l'étiquette, elle, n'est pas tonemappée)
  const mat3 I = mat3( vec3( .59719, .07600, .02840 ), vec3( .35458, .90834, .13383 ), vec3( .04823, .01566, .83777 ) );
  const mat3 O = mat3( vec3( 1.60475, -.10208, -.00327 ), vec3( -.53108, 1.10813, -.07276 ), vec3( -.07367, -.00605, 1.07602 ) );
  c *= 1.08 / .6;
  return clamp( O * xrRRT( I * c ), 0.0, 1.0 );
}`)
        .replace('#include <clearcoat_normal_fragment_maps>', `#include <clearcoat_normal_fragment_maps>
  float xrL = xrLine( xrPL() ), xrA = xrLine( xrPA() );
  float xrOff = uX > .0001 ? smoothstep( xrL - .0012, xrL + .0012, vYx ) : 0.0;   // plus d'étiquette ici
  float xrPe = uPeel > .0001 ? smoothstep( 1.0 - uPeel - .0015, 1.0 - uPeel + .0015, vUx ) : 0.0;   // pied de page : alu nu derrière la fin de l'étiquette
  xrOff = max( xrOff, xrPe );
  float xrGl = uX > .0001 ? smoothstep( xrA - .0012, xrA + .0012, vYx ) : 0.0;    // le métal devient verre
  float xrAlu = xrOff * ( 1.0 - xrGl );                                           // bande d'alu nu, sèche
  diffuseColor.rgb = mix( diffuseColor.rgb, vec3( .72, .725, .74 ), xrOff );
  metalnessFactor = mix( metalnessFactor, 1.0, xrOff );
  roughnessFactor = mix( roughnessFactor, .2, xrOff );
  normal = normalize( mix( normal, geometryNormal, xrAlu ) );`)
        .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
  #ifdef USE_CLEARCOAT
    material.clearcoat *= 1.0 - xrOff;
  #endif`)
        .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
  #if defined( RE_IndirectSpecular )
    radiance *= 1.0 + xrOff * 1.1;
  #endif`)
        .replace('#include <output_fragment>', `#include <output_fragment>
  if ( uPeel > .0001 && uX <= .0001 ) {
    gl_FragColor.rgb = mix( gl_FragColor.rgb, xrACES( gl_FragColor.rgb ), xrOff );
    float pEnd = 1.0 - uPeel;
    gl_FragColor.rgb = mix( gl_FragColor.rgb, vec3( .96, .95, .9 ), ( 1.0 - xrOff ) * exp( -max( pEnd - vUx, 0.0 ) * 520.0 ) * .75 );   // tranche de l'étiquette
    gl_FragColor.rgb *= 1.0 - xrOff * exp( -max( vUx - pEnd, 0.0 ) * 160.0 ) * .35;                                                    // son ombre sur l'alu
  }
  if ( uX > .0001 ) {
    float movL = step( .0005, xrPL() ) * step( xrPL(), .9995 ), movA = step( .0005, xrPA() ) * step( xrPA(), .9995 );
    gl_FragColor.rgb = mix( gl_FragColor.rgb, xrACES( gl_FragColor.rgb ), xrOff );
    gl_FragColor.rgb *= 1.0 - xrAlu * exp( -max( vYx - xrL, 0.0 ) * 140.0 ) * .5 * movL;          // ombre de la lèvre soulevée
    float paper = ( 1.0 - xrOff ) * exp( -max( xrL - vYx, 0.0 ) * 700.0 ) * movL;                 // tranche de l'étiquette
    gl_FragColor.rgb = mix( gl_FragColor.rgb, vec3( .96, .95, .9 ), paper * .8 );
    // verre : reflets du studio sur une paroi fine, la condensation accroche la lumière
    float fres = pow( 1.0 - abs( dot( normalize( vViewPosition ), normalize( mix( geometryNormal, normal, .45 ) ) ) ), 2.4 );
    float nx = normalize( vNormal ).x;
    float stripe = smoothstep( -.62, -.52, nx ) * ( 1.0 - smoothstep( -.44, -.3, nx ) ) + smoothstep( .66, .72, nx ) * ( 1.0 - smoothstep( .76, .84, nx ) ) * .5;
    vec3 glass = vec3( .93, .96, 1.0 ) * ( fres * 1.1 + stripe * .7 );
    gl_FragColor.rgb = mix( gl_FragColor.rgb, glass, xrGl );
    gl_FragColor.a = mix( gl_FragColor.a, clamp( .015 + fres * .7 + stripe * .28, 0.0, 1.0 ), xrGl );
    gl_FragColor.rgb += vec3( .9 ) * xrAlu * exp( -max( xrA - vYx, 0.0 ) * 600.0 ) * movA;         // tranche brillante de l'alu
  }`)
        .replace('#include <map_fragment>', `
#ifdef USE_MAP
  vec4 tA = texture2D( map, vUv );
  vec4 tB = texture2D( mapB, vUv );
  float wave = sin( vUv.x * 37.699 + uTime * 3.2 ) * .016 + sin( vUv.x * 12.566 - uTime * 2.1 ) * .022;
  float level = uMix * 1.24 - .12 + wave;
  float k = 1.0 - smoothstep( level - .008, level + .008, vUv.y );
  float foam = ( 1.0 - smoothstep( 0.0, .022, abs( vUv.y - level ) ) ) * step( .001, uMix ) * step( uMix, .999 );
  vec4 sampledDiffuseColor = mix( tA, tB, k );
  sampledDiffuseColor.rgb = mix( sampledDiffuseColor.rgb, vec3( 1.0 ), foam * .8 );
  diffuseColor *= sampledDiffuseColor;
#endif`);
    };
    const alu = new THREE.MeshStandardMaterial({ color: 0xdcdde0, metalness: 1, roughness: .2, envMapIntensity: 1.25, side: THREE.DoubleSide });
    const aluDark = new THREE.MeshStandardMaterial({ color: 0xb4b6ba, metalness: 1, roughness: .34, envMapIntensity: 1.1, side: THREE.DoubleSide });

    /* géométrie : corps (étiquette) + épaule + fond */
    const root = new THREE.Group(), tilt = new THREE.Group(), spin = new THREE.Group();
    root.add(tilt); tilt.add(spin); scene.add(root);
    const LB = -2.0, LT = 1.82;
    const body = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, LT - LB, 160, 140, true, Math.PI, TAU), labelMat);
    body.position.y = (LT + LB) / 2;
    spin.add(body);
    const V = (r, y) => new THREE.Vector2(r, y);
    // épaule à deux gradins → col → double sertissage (le point le plus haut) → paroi → cuvette → bord du panneau
    const top = new THREE.LatheGeometry([
      V(.999, 1.80), V(.999, 1.86), V(.994, 1.92), V(.981, 1.975), V(.960, 2.025), V(.936, 2.068), V(.916, 2.100), V(.909, 2.112),
      V(.904, 2.128), V(.893, 2.150), V(.884, 2.163), V(.879, 2.178), V(.871, 2.198), V(.866, 2.222), V(.864, 2.250), V(.866, 2.268),
      V(.874, 2.282), V(.882, 2.300), V(.885, 2.322), V(.882, 2.343), V(.872, 2.358), V(.857, 2.366), V(.842, 2.362), V(.832, 2.350),
      V(.826, 2.330), V(.818, 2.300), V(.809, 2.262), V(.801, 2.228), V(.796, 2.206), V(.790, 2.196), V(.782, 2.196), V(.777, 2.204),
      V(.774, 2.214), V(.771, LID.Y),
    ], 160);
    spin.add(new THREE.Mesh(top, alu));
    const bottom = new THREE.LatheGeometry([
      V(0, -2.12), V(.35, -2.15), V(.58, -2.22), V(.68, -2.283), V(.73, -2.3), V(.78, -2.29), V(.86, -2.24),
      V(.93, -2.16), V(.975, -2.08), V(.995, -2.03), V(.999, -1.98),
    ], 160);
    spin.add(new THREE.Mesh(bottom, aluDark));

    /* couvercle : panneau percé, opercule à charnière, languette à anneau, rivet */
    const openPts = smoothLoop(OPEN_PTS, 120);
    let ocz = 0;
    openPts.forEach(p => { ocz += p[1]; });
    ocz /= openPts.length;
    const flapPts = openPts.map(([x, z]) => [x * .952, ocz + (z - ocz) * .965]);   // l'opercule, un trait de découpe plus petit
    const Z_H = Math.min(...flapPts.map(p => p[1])) + .006;                            // charnière, côté rivet
    const lm = lidMaps(openPts, flapPts);
    const lidMat = new THREE.MeshStandardMaterial({
      color: 0xdcdde0, metalness: 1, roughness: 1, roughnessMap: lm.rough, normalMap: lm.normal, envMapIntensity: 1.45, side: THREE.DoubleSide,
    });
    const tabMat = new THREE.MeshStandardMaterial({ color: 0xd9dade, metalness: 1, roughness: .25, envMapIntensity: 1.25 });
    const panelShape = new THREE.Shape();
    panelShape.absarc(0, 0, LID.R, 0, TAU, false);
    panelShape.holes.push(new THREE.Path(v2(openPts)));
    const panel = new THREE.Mesh(lidUV(new THREE.ShapeGeometry(panelShape, 64)).rotateX(-Math.PI / 2), lidMat);
    panel.position.y = LID.Y;
    spin.add(panel);
    const flapPivot = new THREE.Group();
    flapPivot.position.set(0, LID.Y, Z_H);
    const flap = new THREE.Mesh(lidUV(new THREE.ShapeGeometry(new THREE.Shape(v2(flapPts)))).rotateX(-Math.PI / 2).translate(0, 0, -Z_H), lidMat);
    flapPivot.add(flap);
    spin.add(flapPivot);
    // intérieur sombre, visible par le trait de découpe puis par l'ouverture ; le jus tout en bas
    const CAV_B = 1.56;
    const cavGeo = new THREE.CylinderGeometry(.85, .85, LID.Y - CAV_B, 48, 1, true);
    const cavCol = new Float32Array(cavGeo.attributes.position.count * 3);
    for (let i = 0; i < cavGeo.attributes.position.count; i++) {
      const v = cavGeo.attributes.position.getY(i) > 0 ? .009 : .0015;
      cavCol[i * 3] = cavCol[i * 3 + 1] = cavCol[i * 3 + 2] = v;
    }
    cavGeo.setAttribute('color', new THREE.BufferAttribute(cavCol, 3));
    const cavity = new THREE.Mesh(cavGeo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide }));
    cavity.position.y = (LID.Y + CAV_B) / 2 - .003;
    const cavJuice = new THREE.Mesh(new THREE.CircleGeometry(.85, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x000000 }));
    cavJuice.position.y = CAV_B + .02;
    spin.add(cavity, cavJuice);
    // languette : corps (anneau + fente en U), langue rivetée, rivet
    const TAB_T = .016, TAB_B = .006, TAB_Y = LID.Y + .012, TAB_PZ = U_BACK, TAB_PY = TAB_Y + TAB_B + TAB_T / 2;
    const NOSE = TAB_PTS[0][1] - TAB_PZ;
    const ext = { depth: TAB_T, bevelEnabled: true, bevelThickness: TAB_B, bevelSize: .006, bevelOffset: -.006, bevelSegments: 2, curveSegments: 6 };
    const tabShape = new THREE.Shape(v2(smoothLoop(TAB_PTS, 110)));
    tabShape.holes.push(new THREE.Path(v2(smoothLoop(RING_PTS, 70))), new THREE.Path(v2(uPath(U_OUT, 18))));
    const tabGeo = new THREE.ExtrudeGeometry(tabShape, ext).rotateX(-Math.PI / 2).translate(0, -TAB_T / 2, -TAB_PZ);
    const tabPivot = new THREE.Group();
    tabPivot.position.set(0, TAB_PY, TAB_PZ);
    tabPivot.add(new THREE.Mesh(tabGeo, tabMat));
    spin.add(tabPivot);
    const tongue = new THREE.Mesh(new THREE.ExtrudeGeometry(new THREE.Shape(v2(uPath(U_IN, 14))), ext).rotateX(-Math.PI / 2), tabMat);
    tongue.position.y = TAB_Y + TAB_B;
    spin.add(tongue);
    const rivet = new THREE.Mesh(new THREE.LatheGeometry([V(0, .024), V(.02, .021), V(.034, .014), V(.043, .006), V(.046, 0)], 32), tabMat);
    rivet.position.y = TAB_Y + TAB_B * 2 + TAB_T - .002;
    spin.add(rivet);
    const mouth = new THREE.Object3D();          // centre de l'ouverture (émetteur du gaz et du jus)
    mouth.position.set(0, LID.Y + .03, ocz + .03);
    spin.add(mouth);

    /* bulles autour de la canette (hero, goûts) */
    const bubbleTex = bubbleTexture();
    const bubbleSets = [[120, .09], [40, .17]].map(([n, size]) => {
      const pos = new Float32Array(n * 3), spd = new Float32Array(n), ph = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        const a = Math.random() * TAU, r = 1.3 + Math.random() * 2.8;
        pos[i * 3] = Math.cos(a) * r;
        pos[i * 3 + 1] = -3.6 + Math.random() * 7.2;
        pos[i * 3 + 2] = Math.sin(a) * r * .7;
        spd[i] = .35 + Math.random() * .9;
        ph[i] = Math.random() * TAU;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const mat = new THREE.PointsMaterial({ size, map: bubbleTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 });
      const pts = new THREE.Points(geo, mat);
      root.add(pts);
      return { pts, pos, spd, ph, n, mat };
    });

    /* jus intérieur (visible aux rayons X) : paroi, surface qui frémit, bulles en 3D, gouttelettes */
    const LIQ = 1.42, LR = .955, LOFF = (LIQ - 1.98) / 2;
    const liquidMat = new THREE.ShaderMaterial({
      uniforms: { uCol: uni.uAccent, uTime: uni.uTime },
      vertexShader: `
        varying vec3 vN; varying vec3 vV; varying vec3 vP;
        void main() {
          vec4 mv = modelViewMatrix * vec4( position, 1.0 );
          vN = normalize( normalMatrix * normal ); vV = -mv.xyz; vP = position + vec3( 0.0, ${LOFF.toFixed(3)}, 0.0 );
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform vec3 uCol; uniform float uTime;
        varying vec3 vN; varying vec3 vV; varying vec3 vP;
        void main() {
          vec3 N = normalize( vN ), V = normalize( vV );
          float ndv = clamp( abs( dot( N, V ) ), 0.0, 1.0 );
          float y = vP.y;
          // la lumière traverse le centre ; vers les bords, plus d'épaisseur de jus : couleur plus dense
          vec3 deep = pow( uCol, vec3( 2.6 ) ) * .55;                               // épaisseur : couleur dense, presque ambrée
          vec3 core = pow( uCol, vec3( 1.5 ) ) * 1.22 + vec3( .03 );                 // traversé par la lumière : saturé, lumineux
          vec3 c = mix( deep, core, pow( ndv, 1.6 ) );
          c *= .42 + .58 * smoothstep( -2.0, 1.25, y );                              // plus sombre au fond
          c += pow( uCol, vec3( 1.5 ) ) * pow( ndv, 6.0 ) * .25;                     // cœur qui rayonne
          vec3 L = normalize( vec3( -.45, .55, .7 ) );
          c += vec3( pow( max( dot( N, normalize( L + V ) ), 0.0 ), 36.0 ) * .5 );    // reflet de la lampe
          c += vec3( .9, .95, 1.0 ) * pow( 1.0 - ndv, 4.0 ) * .3;                   // liseré
          // pulpe en suspension : de fines particules qui montent lentement
          float ang = atan( vP.z, vP.x );
          vec2 g = vec2( ang * 9.0, y * 6.0 - uTime * .3 );
          vec2 cell = floor( g ), f = fract( g ) - .5;
          float h = fract( sin( dot( cell, vec2( 127.1, 311.7 ) ) ) * 43758.5453 );
          vec2 o = vec2( fract( h * 7.31 ) - .5, fract( h * 3.17 ) - .5 ) * .6;
          c += core * ( 1.0 - smoothstep( .02, .07, length( f - o ) ) ) * step( .74, h ) * .45 * ndv;
          c = mix( c, mix( uCol, vec3( 1.0 ), .6 ), smoothstep( ${(LIQ - .07).toFixed(3)}, ${(LIQ - .005).toFixed(3)}, y ) * .7 );   // fine mousse sous la surface
          gl_FragColor = vec4( c, 1.0 );
          #include <encodings_fragment>
        }`,
      depthWrite: false,
    });
    const liquid = new THREE.Mesh(new THREE.CylinderGeometry(LR, LR, LIQ + 1.98, 96, 1, true), liquidMat);
    liquid.position.y = LOFF;
    liquid.renderOrder = 0;
    // surface : vaguelettes en anneaux là où les bulles crèvent
    const RIPN = 16, rip = Array.from({ length: RIPN }, () => new THREE.Vector4(0, 0, -99, 0));
    let ripI = 0;
    const surfMat = new THREE.ShaderMaterial({
      uniforms: { uCol: uni.uAccent, uTime: uni.uTime, uRip: { value: rip } },
      vertexShader: `
        uniform float uTime; uniform vec4 uRip[ ${RIPN} ];
        varying vec3 vN; varying vec3 vV;
        float hgt( vec2 p ) {
          float h = sin( p.x * 9.0 + uTime * 2.1 ) * sin( p.y * 8.0 - uTime * 1.7 ) * .0035;
          for ( int i = 0; i < ${RIPN}; i++ ) {
            vec4 r = uRip[ i ];
            float age = uTime - r.z;
            if ( age < 0.0 || age > 1.5 ) continue;
            float d = length( p - r.xy ) - age * .5;
            h += cos( d * 55.0 ) * exp( -d * d * 260.0 ) * exp( -age * 2.6 ) * r.w;
          }
          return h * ( 1.0 - pow( min( length( p ) / ${LR.toFixed(3)}, 1.0 ), 6.0 ) );
        }
        void main() {
          vec2 p = position.xz;
          float e = .015;
          float hx = hgt( p + vec2( e, 0.0 ) ) - hgt( p - vec2( e, 0.0 ) ), hz = hgt( p + vec2( 0.0, e ) ) - hgt( p - vec2( 0.0, e ) );
          vec3 n = normalize( vec3( -hx / ( 2.0 * e ), 1.0, -hz / ( 2.0 * e ) ) );
          vec4 mv = modelViewMatrix * vec4( position + vec3( 0.0, hgt( p ), 0.0 ), 1.0 );
          vN = normalize( normalMatrix * n ); vV = -mv.xyz;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform vec3 uCol;
        varying vec3 vN; varying vec3 vV;
        void main() {
          vec3 N = normalize( vN ), V = normalize( vV );
          float F = .03 + .97 * pow( 1.0 - clamp( dot( N, V ), 0.0, 1.0 ), 5.0 );
          float spec = pow( max( dot( N, normalize( normalize( vec3( -.45, .55, .7 ) ) + V ) ), 0.0 ), 110.0 ) * 1.5;
          vec3 c = mix( pow( uCol, vec3( 1.3 ) ) * 1.05, vec3( .95, .97, 1.0 ), F * .45 ) + spec;
          gl_FragColor = vec4( c, 1.0 );
          #include <encodings_fragment>
        }`,
      depthWrite: false,
    });
    const surface = new THREE.Mesh(new THREE.RingGeometry(.0005, LR + .003, 96, 32).rotateX(-Math.PI / 2), surfMat);
    surface.position.y = LIQ;
    surface.renderOrder = 0;
    // bulles 3D : des chapelets montent de quelques points du fond et de la paroi, grossissent, crèvent en surface
    const NBU = mobile ? 110 : 170, NWB = mobile ? 24 : 40;
    const bub = particles(NBU + NWB, 'BUBBLE');
    bub.mesh.renderOrder = 1;
    const SITES = Array.from({ length: 16 }, (_, k) => {
      const wall = k > 5, a = Math.random() * TAU, r = wall ? .9 : Math.sqrt(Math.random()) * .72;
      return { x: Math.cos(a) * r, z: Math.sin(a) * r, y: wall ? -1.7 + Math.random() * 2.3 : -1.93, rate: .09 + Math.random() * .2, next: Math.random() * .4 };
    });
    const bR0 = new Float32Array(NBU), bY0 = new Float32Array(NBU), bPh = new Float32Array(NBU), bOn = new Uint8Array(NBU);
    for (let i = 0; i < NWB; i++) {   // petites bulles collées à la paroi
      const j = NBU + i, a = Math.random() * TAU, rr = .006 + Math.pow(Math.random(), 2) * .016, R = LR - rr - .004;
      bub.P[j * 3] = Math.cos(a) * R; bub.P[j * 3 + 1] = -1.85 + Math.random() * (LIQ + 1.75); bub.P[j * 3 + 2] = Math.sin(a) * R;
      bub.S[j] = rr * 2;
    }
    const NSP = 30, spits = particles(NSP, 'JUICE'), spL = new Float32Array(NSP).fill(9), spM = new Float32Array(NSP);
    spits.mesh.renderOrder = 1;
    const xrayParts = [liquid, surface, bub.mesh, spits.mesh];
    xrayParts.forEach(o => { o.visible = false; spin.add(o); });
    let xrOn = false;
    function spit(x, z) {   // une gouttelette saute de la surface
      for (let i = 0; i < NSP; i++) {
        if (spL[i] < spM[i]) continue;
        spits.P[i * 3] = x; spits.P[i * 3 + 1] = LIQ + .01; spits.P[i * 3 + 2] = z;
        spits.V[i * 3] = (Math.random() - .5) * .25; spits.V[i * 3 + 1] = .45 + Math.random() * .55; spits.V[i * 3 + 2] = (Math.random() - .5) * .25;
        spits.S[i] = .012 + Math.random() * .012;
        spL[i] = 0; spM[i] = 1;
        return;
      }
    }
    function pop(x, z, r) {
      rip[ripI].set(x, z, clock, Math.min(.016, .004 + r * .35));
      ripI = (ripI + 1) % RIPN;
      if (Math.random() < .45) spit(x, z);
    }
    function updateBubbles(dt, t) {
      for (const st of SITES) {
        st.next -= dt;
        if (st.next > 0) continue;
        st.next = st.rate * (.6 + Math.random() * .8);
        for (let i = 0; i < NBU; i++) {
          if (bOn[i]) continue;
          bOn[i] = 1;
          bR0[i] = .01 + Math.random() * .011; bY0[i] = st.y; bPh[i] = Math.random() * TAU;
          bub.V[i * 3] = st.x + (Math.random() - .5) * .02; bub.V[i * 3 + 2] = st.z + (Math.random() - .5) * .02;
          bub.P[i * 3 + 1] = st.y;
          break;
        }
      }
      for (let i = 0; i < NBU + NWB; i++) { bub.C[i * 3] = accent.r; bub.C[i * 3 + 1] = accent.g; bub.C[i * 3 + 2] = accent.b; }
      for (let i = 0; i < NBU; i++) {
        if (!bOn[i]) { bub.A[i] = 0; bub.S[i] = 0; continue; }
        const j = i * 3, rise = bub.P[j + 1] - bY0[i], r = bR0[i] * (1 + rise * .24), w = .005 * (1 + rise * .35);
        bub.P[j + 1] += (.28 + r * 24) * dt;                       // plus grosse, elle monte plus vite
        bub.P[j] = bub.V[j] + Math.sin(t * 7 + bPh[i]) * w;
        bub.P[j + 2] = bub.V[j + 2] + Math.cos(t * 6 + bPh[i]) * w;
        bub.S[i] = r * 2;
        bub.A[i] = Math.min(1, rise / .06);
        if (bub.P[j + 1] > LIQ - r * .6) { pop(bub.P[j], bub.P[j + 2], r); bOn[i] = 0; bub.A[i] = 0; bub.S[i] = 0; }
      }
      for (let i = NBU; i < NBU + NWB; i++) bub.A[i] = 1;
      for (let i = 0; i < NSP; i++) {
        if (spL[i] >= spM[i]) { spits.A[i] = 0; continue; }
        const j = i * 3;
        spL[i] += dt;
        spits.V[j + 1] -= 5.5 * dt;
        spits.P[j] += spits.V[j] * dt; spits.P[j + 1] += spits.V[j + 1] * dt; spits.P[j + 2] += spits.V[j + 2] * dt;
        spits.C[j] = accent.r + (1 - accent.r) * .25; spits.C[j + 1] = accent.g + (1 - accent.g) * .25; spits.C[j + 2] = accent.b + (1 - accent.b) * .25;
        spits.A[i] = 1;
        if (spits.P[j + 1] < LIQ) { spL[i] = spM[i]; spits.A[i] = 0; rip[ripI].set(spits.P[j], spits.P[j + 2], clock, .004); ripI = (ripI + 1) % RIPN; }
      }
      bub.mat.uniforms.uScale.value = spits.mat.uniforms.uScale.value = root.scale.x;
      bub.flush(); spits.flush();
    }
    body.renderOrder = 2;
    bubbleSets.forEach(b => { b.pts.renderOrder = 3; });

    /* gouttes d'eau autour de la canette (la même eau que la condensation de l'étiquette) */
    const ND = mobile ? 44 : 70;
    const water = particles(ND, 'WATER');
    water.mesh.renderOrder = 3;
    root.add(water.mesh);
    const wHome = new Float32Array(ND * 3), wVel = new Float32Array(ND * 3), wPh = new Float32Array(ND), wA = new Float32Array(ND);
    for (let i = 0; i < ND; i++) {
      let x, y, z, tries = 0;
      do {
        const a = Math.random() * TAU, r = 1.32 + Math.pow(Math.random(), .75) * 1.65;
        x = Math.cos(a) * r; z = Math.sin(a) * r * .9; y = -2.7 + Math.random() * 5.6;
      } while (z > .1 && Math.abs(x) < 1.2 && Math.random() < .8 && ++tries < 20);   // peu de gouttes devant le logo
      wHome[i * 3] = x; wHome[i * 3 + 1] = y; wHome[i * 3 + 2] = z;
      water.P[i * 3] = x; water.P[i * 3 + 1] = y; water.P[i * 3 + 2] = z;
      const big = Math.random() < .12;
      water.S[i] = 2 * (big ? .075 + Math.random() * .05 : .02 + Math.pow(Math.random(), 2.2) * .06);
      water.B[i] = z > 1.5 ? Math.min(1, (z - 1.5) / 1.1) : z < -1.5 ? Math.min(.6, (-z - 1.5) / 1.6) : 0;   // flou de profondeur
      wA[i] = .75 + Math.random() * .25 - water.B[i] * .25;
      wPh[i] = Math.random() * TAU;
    }

    /* ouverture, comme une vraie canette (pas secouée) : un filet de brume de CO2 qui se dissipe vite,
       quelques micro-gouttes qui sautent à peine de l'ouverture, un peu de mousse pâle qui pétille */
    const JUSE = mobile ? 14 : 20;                 // gouttes réellement utilisées (le reste du tampon reste éteint)
    const fog = particles(44, 'PUFF', fogTexture());
    fog.mat.depthTest = false;
    const NJF = mobile ? 90 : 140, NJ = NJF + (mobile ? 18 : 28);
    const juice = particles(NJ, 'JUICE STREAK');
    const foam = particles(36, 'FOAM');
    juice.mesh.renderOrder = 4; foam.mesh.renderOrder = 5; fog.mesh.renderOrder = 6;
    [fog, juice, foam].forEach(p => { p.mesh.visible = false; scene.add(p.mesh); });
    const fL = new Float32Array(fog.n), fM = new Float32Array(fog.n), fS0 = new Float32Array(fog.n), fS1 = new Float32Array(fog.n), fRV = new Float32Array(fog.n);
    const jL = new Float32Array(NJ), jM = new Float32Array(NJ);
    const oL = new Float32Array(foam.n).fill(1), oM = new Float32Array(foam.n).fill(1), oS = new Float32Array(foam.n);
    const vM = new THREE.Vector3(), vU = new THREE.Vector3(), vO = new THREE.Vector3(), vS = new THREE.Vector3(), qS = new THREE.Quaternion(), vT = new THREE.Vector3();
    const vJ = new THREE.Vector3(), vJ1 = new THREE.Vector3(), vJ2 = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
    const jolt = { y: 0, rz: 0 };
    let opened = false, vented = false, flapAng = 0, fxOn = false, foamT = 9, foamAcc = 0;

    function frameVectors() {
      root.updateMatrixWorld(true);
      mouth.getWorldPosition(vM);
      spin.getWorldQuaternion(qS);
      vU.set(0, 1, 0).applyQuaternion(qS);           // axe de la canette
      vO.set(0, 0, 1).applyQuaternion(qS);           // vers le bord, côté ouverture
      vS.crossVectors(vU, vO).normalize();
      // axe du jet : celui de la canette, redressé vers le haut de l'écran (sinon il part vers la caméra quand elle penche)
      vJ.copy(vU).multiplyScalar(.5).addScaledVector(UP, .8).addScaledVector(vO, .08).normalize();
      vJ1.crossVectors(vJ, vS).normalize();
      vJ2.crossVectors(vJ, vJ1).normalize();
    }
    const dirIn = cone => {                          // direction tirée dans un cône autour de l'axe du jet
      const a = Math.random() * TAU, k = Math.pow(Math.random(), .8) * cone;
      return vT.copy(vJ).multiplyScalar(Math.cos(k)).addScaledVector(vJ1, Math.cos(a) * Math.sin(k)).addScaledVector(vJ2, Math.sin(a) * Math.sin(k)).normalize();
    };
    function spawnFog(i, s) {
      const d = dirIn(.18), sp = (.35 + Math.random() * .55) * s;
      fog.P[i * 3] = vM.x + (Math.random() - .5) * .08 * s; fog.P[i * 3 + 1] = vM.y + .04 * s; fog.P[i * 3 + 2] = vM.z + (Math.random() - .5) * .08 * s;
      fog.V[i * 3] = d.x * sp; fog.V[i * 3 + 1] = d.y * sp; fog.V[i * 3 + 2] = d.z * sp;
      fS0[i] = (.05 + Math.random() * .04); fS1[i] = (.2 + Math.random() * .18);
      fRV[i] = (Math.random() - .5) * .6;
      fog.R[i] = Math.random() * TAU;
      fog.C[i * 3] = .9; fog.C[i * 3 + 1] = .94; fog.C[i * 3 + 2] = 1;
    }
    function spawnJuice(i, s) {
      const big = false, d = dirIn(.35), sp = (.7 + Math.random() * 1.1) * s;
      juice.P[i * 3] = vM.x + (Math.random() - .5) * .08 * s; juice.P[i * 3 + 1] = vM.y; juice.P[i * 3 + 2] = vM.z + (Math.random() - .5) * .08 * s;
      juice.V[i * 3] = d.x * sp; juice.V[i * 3 + 1] = d.y * sp; juice.V[i * 3 + 2] = d.z * sp;
      juice.S[i] = (.006 + Math.random() * .008) * s;
      juice.B[i] = big ? 0 : .12;
      const w = .72;
      juice.C[i * 3] = accent.r + (1 - accent.r) * w; juice.C[i * 3 + 1] = accent.g + (1 - accent.g) * w; juice.C[i * 3 + 2] = accent.b + (1 - accent.b) * w;
    }
    function burst() {
      frameVectors();
      for (let i = 0; i < fog.n; i++) { fL[i] = -Math.pow(Math.random(), 1.5) * .12; fM[i] = .4 + Math.random() * .4; fog.S[i] = 0; fog.A[i] = 0; }
      for (let i = 0; i < NJ; i++) {
        jL[i] = i < JUSE ? -Math.pow(Math.random(), 1.6) * .1 : 9;
        jM[i] = i < JUSE ? .3 + Math.random() * .3 : 0;
        juice.S[i] = 0; juice.A[i] = 0;
      }
      foamT = 0; foamAcc = 0;
      fxOn = true;
      [fog, juice, foam].forEach(p => { p.mesh.visible = true; });
      if (window.gsap) gsap.fromTo(jolt, { y: 0, rz: 0 }, { y: -.012, rz: .006, duration: .06, ease: 'power2.out', yoyo: true, repeat: 1 });
    }
    function updateFx(dt) {
      if (!fxOn) return;
      const s = root.scale.x;
      frameVectors();
      let alive = 0;
      const drF = Math.exp(-3.4 * dt);
      for (let i = 0; i < fog.n; i++) {
        let L = fL[i];
        if (L >= fM[i]) { fog.A[i] = 0; fog.S[i] = 0; continue; }
        alive++;
        if (L < 0) { L += dt; if (L < 0) { fL[i] = L; continue; } spawnFog(i, s); } else L += dt;
        fL[i] = L;
        const q = L / fM[i], j = i * 3;
        fog.V[j] *= drF; fog.V[j + 1] = fog.V[j + 1] * drF + .12 * s * dt; fog.V[j + 2] *= drF;
        fog.P[j] += fog.V[j] * dt; fog.P[j + 1] += fog.V[j + 1] * dt; fog.P[j + 2] += fog.V[j + 2] * dt;
        fog.S[i] = (fS0[i] + (fS1[i] - fS0[i]) * (1 - Math.pow(1 - q, 2.4))) * s;
        fog.A[i] = Math.min(1, q / .2) * Math.pow(1 - q, 1.6) * .14;
        fog.R[i] += fRV[i] * dt;
      }
      for (let i = 0; i < NJ; i++) {
        let L = jL[i];
        if (L >= jM[i]) { juice.A[i] = 0; juice.S[i] = 0; continue; }
        alive++;
        if (L < 0) { L += dt; if (L < 0) { jL[i] = L; continue; } spawnJuice(i, s); } else L += dt;
        jL[i] = L;
        const q = L / jM[i], j = i * 3, dr = Math.exp(-(i >= NJF ? .2 : .65) * dt);
        juice.V[j] *= dr; juice.V[j + 1] = juice.V[j + 1] * dr - 9.8 * s * dt; juice.V[j + 2] *= dr;
        juice.P[j] += juice.V[j] * dt; juice.P[j + 1] += juice.V[j + 1] * dt; juice.P[j + 2] += juice.V[j + 2] * dt;
        juice.A[i] = q < .65 ? 1 : (1 - q) / .35;
      }
      // mousse : des petites bulles crèvent sur l'ouverture pendant ~2 s
      foamT += dt;
      if (foamT < 1.4) {
        foamAcc += dt * 14 * (1 - foamT / 1.4);
        for (let i = 0; i < foam.n && foamAcc >= 1; i++) {
          if (oL[i] < oM[i]) continue;
          foamAcc -= 1;
          vT.set((Math.random() - .5) * .16, LID.Y + .008, ocz + (Math.random() - .35) * .2);
          spin.localToWorld(vT);
          foam.P[i * 3] = vT.x; foam.P[i * 3 + 1] = vT.y; foam.P[i * 3 + 2] = vT.z;
          const up = (.04 + Math.random() * .1) * s;
          foam.V[i * 3] = vU.x * up; foam.V[i * 3 + 1] = vU.y * up; foam.V[i * 3 + 2] = vU.z * up;
          oS[i] = (.006 + Math.random() * .01) * s;
          foam.C[i * 3] = accent.r + (1 - accent.r) * .75; foam.C[i * 3 + 1] = accent.g + (1 - accent.g) * .75; foam.C[i * 3 + 2] = accent.b + (1 - accent.b) * .75;
          oL[i] = 0; oM[i] = .25 + Math.random() * .5;
        }
      }
      for (let i = 0; i < foam.n; i++) {
        if (oL[i] >= oM[i]) { foam.A[i] = 0; foam.S[i] = 0; continue; }
        alive++;
        oL[i] += dt;
        const q = Math.min(1, oL[i] / oM[i]), j = i * 3;
        foam.P[j] += foam.V[j] * dt; foam.P[j + 1] += foam.V[j + 1] * dt; foam.P[j + 2] += foam.V[j + 2] * dt;
        foam.S[i] = oS[i] * (q < .85 ? .6 + q * .5 : 1.1 + (q - .85) * 3);
        foam.A[i] = q < .85 ? Math.min(1, q / .1) * .9 : (1 - q) / .15 * .9;
      }
      fog.flush(); juice.flush(); foam.flush();
      if (!alive && foamT > 1.4) { fxOn = false; [fog, juice, foam].forEach(p => { p.mesh.visible = false; }); }
    }
    function clearFx() {
      fL.fill(9); fM.fill(0); jL.fill(9); jM.fill(0); oL.fill(1); oM.fill(1);
      fog.A.fill(0); juice.A.fill(0); foam.A.fill(0); fog.S.fill(0); juice.S.fill(0); foam.S.fill(0);
      fog.flush(); juice.flush(); foam.flush();
      foamT = 9; fxOn = false;
      [fog, juice, foam].forEach(p => { p.mesh.visible = false; });
    }

    /* gouttes : ressort vers leur place, soufflées par l'ouverture */
    let dropsTarget = 0, dropsNow = 0;
    function kickDrops() {
      const mL = root.worldToLocal(vT.copy(vM));
      const up = new THREE.Vector3(0, 1, 0).applyQuaternion(tilt.quaternion);   // axe de la canette (le tour sur elle-même ne le change pas)
      for (let i = 0; i < ND; i++) {
        const j = i * 3, dx = water.P[j] - mL.x, dy = water.P[j + 1] - mL.y, dz = water.P[j + 2] - mL.z;
        const d = Math.hypot(dx, dy, dz) || 1, f = (6.5 / (d * d * .35 + .5)) * (.7 + Math.random() * .6);   // souffle : fort près de l'ouverture
        wVel[j] += dx / d * f + up.x * f * .3 + (Math.random() - .5) * 1.2;
        wVel[j + 1] += dy / d * f + up.y * f * .3 - .8 + (Math.random() - .5) * 1.2;   // + la secousse de la canette
        wVel[j + 2] += dz / d * f + up.z * f * .3;
      }
    }
    function updateDrops(dt, t) {
      dropsNow += (dropsTarget * Math.max(0, 1 - uni.uX.value * 4) - dropsNow) * Math.min(1, dt * 3);
      water.mesh.visible = dropsNow > .01;
      if (!water.mesh.visible) return;
      water.mat.uniforms.uScale.value = root.scale.x;
      for (let i = 0; i < ND; i++) {
        const j = i * 3, ph = wPh[i];
        const hx = wHome[j] + Math.sin(t * .31 + ph) * .07, hy = wHome[j + 1] + Math.sin(t * .23 + ph * 1.7) * .1, hz = wHome[j + 2] + Math.cos(t * .27 + ph) * .06;
        wVel[j] += ((hx - water.P[j]) * 7 - wVel[j] * 2.3) * dt;
        wVel[j + 1] += ((hy - water.P[j + 1]) * 7 - wVel[j + 1] * 2.3) * dt;
        wVel[j + 2] += ((hz - water.P[j + 2]) * 7 - wVel[j + 2] * 2.3) * dt;
        water.P[j] += wVel[j] * dt; water.P[j + 1] += wVel[j + 1] * dt; water.P[j + 2] += wVel[j + 2] * dt;
        water.A[i] = wA[i] * dropsNow;
      }
      water.flush();
    }

    /* l'opercule suit le bec de la languette (contact), puis reste enfoncé */
    const FLAP_MAX = 1.62;
    function updateLid() {
      if (opened) {
        const th = tabPivot.rotation.x, c = Math.cos(th), s = Math.sin(th);
        const zn = TAB_PZ + NOSE * c + .012 * s, yn = TAB_PY - NOSE * s - (TAB_T / 2 + TAB_B) * c;   // dessous du bec
        const dz = zn - Z_H, dy = LID.Y - yn;
        const phi = dz > .015 ? Math.atan2(Math.max(0, dy), dz) : FLAP_MAX;
        flapAng = Math.min(FLAP_MAX, Math.max(flapAng, phi));
        if (!vented && flapAng > .07) { vented = true; burst(); }
      }
      flapPivot.rotation.x = flapAng;
    }
    function open() {
      if (opened || !window.gsap) return;
      opened = true;
      gsap.killTweensOf(tabPivot.rotation);
      gsap.timeline()
        .to(tabPivot.rotation, { x: 1.05, duration: .32, ease: 'power1.inOut' }, 0)
        .to(tabPivot.rotation, { x: .18, duration: .55, ease: 'power2.inOut' }, .55);
    }
    function close() {
      if (!opened) return;
      opened = false; vented = false; flapAng = 0;
      if (window.gsap) gsap.killTweensOf([tabPivot.rotation, jolt]);
      tabPivot.rotation.x = 0;
      flapPivot.rotation.x = 0;
      jolt.y = jolt.rz = 0;
      clearFx();
    }
    function setXray(v) {
      uni.uX.value = v;
      const on = v > .001;
      if (on && !xrOn) for (let k = 0; k < 90; k++) updateBubbles(.05, clock + k * .05);   // le jus pétille déjà
      xrOn = on;
      xrayParts.forEach(o => { o.visible = on; });
      cavity.visible = cavJuice.visible = !on;
    }

    /* sucres du « 13 sucres » : de vrais cubes 3D qui tombent, rebondissent, basculent et se posent
       sur une face ; à chaque choc, des grains se détachent et tombent. main.js donne leurs places
       (en pixels, depuis la grille .cubes) ; le sol s'ouvre quand la phrase s'en va. */
    const sm = sugarMaps();
    const sugarMat = new THREE.MeshPhysicalMaterial({
      color: 0xf7f5ef, map: sm.color, roughness: 1, roughnessMap: sm.rough, normalMap: sm.normal, normalScale: new THREE.Vector2(1.15, 1.15),
      metalness: 0, envMapIntensity: .9, emissive: 0x1d1a15, sheen: .35, sheenRoughness: .55, sheenColor: new THREE.Color(0xffffff),
    });
    const sugarGeos = [11, 23, 37, 51].map(sugarGeometry);
    const SG = new THREE.Group();
    SG.visible = false;
    scene.add(SG);
    const NS = 13, G_S = 26;
    const cubes = Array.from({ length: NS }, (_, i) => {
      const mesh = new THREE.Mesh(sugarGeos[i % sugarGeos.length], sugarMat);
      mesh.visible = false;
      SG.add(mesh);
      return { mesh, on: false, pos: new THREE.Vector3(), vel: new THREE.Vector3(), w: new THREE.Vector3(), q: new THREE.Quaternion(), s: .4, k: 1, x0: 0, z0: 0, floor: 0, e: .38, delay: 0, yaw: 0 };
    });
    const grainGeo = new THREE.IcosahedronGeometry(.5, 0);
    const grainMat = new THREE.MeshStandardMaterial({ color: 0xfbfaf6, roughness: .28, metalness: 0, envMapIntensity: 1.25, emissive: 0x24221d, flatShading: true });
    const NG = mobile ? 220 : 420;
    const grainMesh = new THREE.InstancedMesh(grainGeo, grainMat, NG);
    grainMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    grainMesh.count = 0;
    grainMesh.frustumCulled = false;
    SG.add(grainMesh);
    const grains = [];
    let floorOn = true, sugarFade = 0;
    const CORN = [-1, 1].flatMap(a => [-1, 1].flatMap(b => [-1, 1].map(c => new THREE.Vector3(a, b, c))));
    const AX = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, -1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 0, -1)];
    const DOWN = new THREE.Vector3(0, -1, 0), _v = new THREE.Vector3(), _low = new THREE.Vector3(), _t = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion();
    const _m = new THREE.Matrix4(), _e = new THREE.Euler(), _s = new THREE.Vector3();
    const pxW = () => 2 * halfH / (canvas.clientHeight || innerHeight);
    const toWorld = (px, py) => ({ x: (px / (canvas.clientWidth || innerWidth) - .5) * 2 * halfW, y: (.5 - py / (canvas.clientHeight || innerHeight)) * 2 * halfH });

    function grainsAt(x, y, z, vin, s, floor) {
      const n = Math.min(16, Math.round((vin - 2) * .9));
      for (let i = 0; i < n && grains.length < NG; i++) {
        grains.push({
          p: new THREE.Vector3(x + (Math.random() - .5) * s * .4, y + .01, z + (Math.random() - .5) * s * .4),
          v: new THREE.Vector3((Math.random() - .5) * 2.6, .7 + Math.random() * 2.2 * Math.min(1, vin / 14), (Math.random() - .5) * 1.6),
          r: new THREE.Vector3(Math.random() * TAU, Math.random() * TAU, Math.random() * TAU), w: new THREE.Vector3((Math.random() - .5) * 18, (Math.random() - .5) * 18, (Math.random() - .5) * 18),
          s: s * (.03 + Math.random() * .05), floor, rest: false,
        });
      }
    }
    // place les cubes au-dessus de l'écran ; ils tombent un à un vers leur place
    function sugarDrop(list) {
      floorOn = true; sugarFade = 0; grains.length = 0;
      const k = pxW(), order = list.map((_, i) => i).sort(() => Math.random() - .5);
      cubes.forEach((c, i) => {
        const L = list[i];
        c.on = !!L; c.mesh.visible = false;
        if (!L) return;
        const w = toWorld(L.x, L.floor);
        c.s = L.size * k * .8; c.k = 1; c.x0 = w.x; c.z0 = L.z || 0; c.floor = w.y; c.e = .36 + Math.random() * .06; c.yaw = (Math.random() - .5) * .5;
        c.pos.set(w.x + (Math.random() - .5) * .5, halfH + .8 + Math.random() * 1.6, c.z0);
        c.vel.set((Math.random() - .5) * .8, -1.5 - Math.random() * 2, 0);
        c.q.setFromEuler(_e.set(Math.random() * TAU, Math.random() * TAU, Math.random() * TAU));
        c.w.set((Math.random() - .5) * 9, (Math.random() - .5) * 9, (Math.random() - .5) * 9);
        c.delay = order.indexOf(i) * .055;
      });
      SG.visible = true;
    }
    function sugarRelease() {   // le sol s'ouvre : tout tombe hors de l'écran
      floorOn = false;
      cubes.forEach(c => { if (c.on) { c.vel.x += (Math.random() - .5) * 1.5; c.vel.y = Math.max(c.vel.y, 0) + Math.random() * 2; c.w.add(_v.set((Math.random() - .5) * 6, (Math.random() - .5) * 6, (Math.random() - .5) * 6)); } });
      grains.forEach(g => { g.rest = false; g.v.set((Math.random() - .5) * .8, Math.random() * 1.2, 0); });
    }
    function sugarClear() { sugarFade = 1e-4; }
    const FRONT = new THREE.Vector3(0, 0, 1), _f = new THREE.Vector3();
    function settle(c, dt) {   // couché sur la face la plus basse, une face à peu près vers nous
      let best = null, by = 1;
      for (const a of AX) { _v.copy(a).applyQuaternion(c.q); if (_v.y < by) { by = _v.y; best = a; } }
      _v.copy(best).applyQuaternion(c.q);
      _q.setFromUnitVectors(_v, DOWN).multiply(c.q);
      // puis le tour sur lui-même : la face horizontale la plus tournée vers nous, à un léger angle près
      let bf = null, bz = -2;
      for (const a of AX) { _f.copy(a).applyQuaternion(_q); if (Math.abs(_f.y) < .5 && _f.z > bz) { bz = _f.z; bf = _f.clone(); } }
      if (bf) {
        const cur = Math.atan2(bf.x, bf.z), want = c.yaw;
        _q2.setFromAxisAngle(_t.set(0, 1, 0), want - cur);
        _q.premultiply(_q2);
      }
      c.q.slerp(_q, 1 - Math.exp(-dt * 6));
    }
    function updateSugar(dt) {
      if (!SG.visible) return;
      let alive = 0;
      if (sugarFade > 0) sugarFade = Math.min(1, sugarFade + dt * 4);
      for (const c of cubes) {
        if (!c.on) continue;
        if (c.delay > 0) { c.delay -= dt; alive++; continue; }
        c.mesh.visible = true;
        c.vel.y -= G_S * dt;
        if (floorOn) { c.vel.x += (c.x0 - c.pos.x) * 5 * dt; c.vel.z += (c.z0 - c.pos.z) * 5 * dt; }
        c.pos.addScaledVector(c.vel, dt);
        const wl = c.w.length();
        if (wl > 1e-4) { _q2.setFromAxisAngle(_t.copy(c.w).divideScalar(wl), wl * dt); c.q.premultiply(_q2); }
        if (floorOn) {
          let minY = Infinity;
          for (const k of CORN) { _v.copy(k).multiplyScalar(c.s * .415).applyQuaternion(c.q); if (_v.y < minY) { minY = _v.y; _low.copy(_v); } }
          minY -= c.s * .085;
          const pen = c.floor - (c.pos.y + minY);
          if (pen > 0) {
            c.pos.y += pen;
            if (c.vel.y < -1.6) {   // choc : rebond, bascule, grains
              const vin = -c.vel.y;
              grainsAt(c.pos.x + _low.x, c.floor, c.pos.z + _low.z, vin, c.s, c.floor);
              c.vel.y = vin * c.e; c.e *= .8;
              c.vel.x *= .55; c.vel.z *= .55;
              _t.set(0, vin, 0);
              c.w.multiplyScalar(.4).add(_v.crossVectors(_low, _t).multiplyScalar(1.6 / Math.max(.2, c.s)));
            } else {
              c.vel.y = Math.max(0, c.vel.y);
              const f = Math.exp(-dt * 9);
              c.vel.x *= f; c.vel.z *= f; c.w.multiplyScalar(Math.exp(-dt * 7));
              settle(c, dt);
            }
          }
        }
        if (!floorOn && c.pos.y < -halfH - 2) { c.on = false; c.mesh.visible = false; continue; }
        alive++;
        const sc = c.s * (sugarFade > 0 ? 1 - sugarFade : 1);
        c.mesh.position.copy(c.pos); c.mesh.quaternion.copy(c.q); c.mesh.scale.setScalar(Math.max(1e-4, sc));
      }
      // grains
      let n = 0;
      for (let i = grains.length - 1; i >= 0; i--) {
        const g = grains[i];
        if (!g.rest) {
          g.v.y -= G_S * dt;
          g.p.addScaledVector(g.v, dt);
          g.r.x += g.w.x * dt; g.r.y += g.w.y * dt; g.r.z += g.w.z * dt;
          if (floorOn && g.p.y < g.floor + g.s * .4) {
            g.p.y = g.floor + g.s * .4;
            if (Math.abs(g.v.y) < .9) { g.rest = true; g.v.set(0, 0, 0); } else { g.v.y *= -.28; g.v.x *= .5; g.v.z *= .5; g.w.multiplyScalar(.5); }
          }
          if (g.p.y < -halfH - 2) { grains.splice(i, 1); continue; }
        }
      }
      for (const g of grains) {
        const sc = g.s * (sugarFade > 0 ? 1 - sugarFade : 1);
        _m.compose(g.p, _q.setFromEuler(_e.set(g.r.x, g.r.y, g.r.z)), _s.set(sc, sc * .8, sc));
        grainMesh.setMatrixAt(n++, _m);
      }
      grainMesh.count = n;
      grainMesh.instanceMatrix.needsUpdate = true;
      if (sugarFade >= 1 || (!alive && !grains.length)) {
        SG.visible = false; sugarFade = 0; grains.length = 0;
        cubes.forEach(c => { c.on = false; c.mesh.visible = false; });
      }
    }

    /* état */
    const rimColor = new THREE.Color(flavors[0].rim || flavors[0].bg);
    rimL.color.copy(rimColor); rimR.color.copy(rimColor);
    let current = 0, mixTween = null, bubbleTarget = 0, bubbleNow = 0, last = 0, tScale = 1, clock = 0;

    function setFlavor(i, instant) {
      if (mixTween) mixTween.progress(1);          // termine la vague en cours
      if (i === current) return;
      const to = new THREE.Color(flavors[i].rim || flavors[i].bg), toA = new THREE.Color(flavors[i].bg);
      if (instant || !window.gsap) {
        labelMat.map = textures[i]; uni.uMix.value = 0; current = i;
        rimL.color.copy(to); rimR.color.copy(to); accent.copy(toA);
        return;
      }
      labelMat.map = textures[current];             // ancien goût
      uni.mapB.value = textures[i];                 // nouveau goût qui "monte" comme un liquide
      uni.uMix.value = 0;
      const target = i, from = rimL.color.clone(), fromA = accent.clone(), o = { k: 0 };
      current = i;
      mixTween = gsap.to(o, {
        k: 1, duration: 1.1, ease: 'power2.inOut',
        onUpdate: () => { uni.uMix.value = o.k; rimL.color.copy(from).lerp(to, o.k); rimR.color.copy(rimL.color); accent.copy(fromA).lerp(toA, o.k); },
        onComplete: () => { labelMat.map = textures[target]; uni.uMix.value = 0; mixTween = null; },
      });
    }

    let held = null;                               // vue figée (réglages, captures)
    function setState(s) {
      if (held) s = held;
      root.position.set(s.x * halfW, s.y * halfH + jolt.y, 0);
      root.scale.setScalar(Math.max(s.s, .0001));
      tilt.rotation.set(s.rx || 0, 0, (s.rz || 0) + jolt.rz);
      spin.rotation.y = (s.ry || 0) * TAU;
    }

    function resize() {
      const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      halfH = DIST * Math.tan(FOV * Math.PI / 360);
      halfW = halfH * camera.aspect;
    }

    function render(t) {
      const dt = Math.min(.05, Math.max(0, t - last)) * tScale;   // tScale : ralenti pour régler / capturer
      last = t;
      clock += dt;
      t = clock;
      uni.uTime.value = t;
      bubbleNow += (bubbleTarget - bubbleNow) * Math.min(1, dt * 4);
      for (const b of bubbleSets) {
        b.mat.opacity = bubbleNow * (b.mat.size > .1 ? .55 : .8);
        b.pts.visible = bubbleNow > .01;
        if (!b.pts.visible) continue;
        for (let i = 0; i < b.n; i++) {
          let y = b.pos[i * 3 + 1] + b.spd[i] * dt;
          if (y > 3.6) y = -3.6;
          b.pos[i * 3 + 1] = y;
          b.pos[i * 3] += Math.sin(t * 2 + b.ph[i]) * .0025;
        }
        b.pts.geometry.attributes.position.needsUpdate = true;
      }
      if (xrOn) updateBubbles(dt, t);
      cavJuice.material.color.copy(accent).multiplyScalar(.16);
      updateLid();
      updateFx(dt);
      updateDrops(dt, t);
      updateSugar(dt);
      renderer.render(scene, camera);
    }

    /* sprites 2D cuits depuis le modèle : la vraie canette, en petit, pour les canettes-fusées de la
       courbe et la pluie des avis. Rendu dans le coin du canvas (même éclairage, même tone mapping),
       recopié tout de suite dans un canvas 2D, puis tout est remis comme avant. */
    const bakeCam = new THREE.PerspectiveCamera(9, 1, 1, 200);
    const labelCache = new Map();
    function bake({ flavor = 0, label = null, w = 110, h = 240, rx = .14, ry = 0, rz = 0, frame = 4.9, open: lidOpen = false } = {}) {
      const pr = renderer.getPixelRatio();
      const cw = canvas.width / pr, ch = canvas.height / pr;
      w = Math.max(8, Math.min(w, Math.floor(cw))); h = Math.max(8, Math.min(h, Math.floor(ch)));
      const off = [...bubbleSets.map(b => b.pts), water.mesh, fog.mesh, juice.mesh, foam.mesh, SG, ...xrayParts].map(o => [o, o.visible]);
      off.forEach(([o]) => { o.visible = false; });
      const sv = {
        p: root.position.clone(), s: root.scale.clone(), t: tilt.rotation.clone(), r: spin.rotation.y,
        map: labelMat.map, mix: uni.uMix.value, x: uni.uX.value, roll: uni.uRoll.value, peel: uni.uPeel.value, cL: rimL.color.clone(), cR: rimR.color.clone(),
        flap: flapPivot.rotation.x, tab: tabPivot.rotation.x, cav: cavity.visible, cj: cavJuice.visible,
      };
      let tex = textures[flavor] || textures[0];
      if (label) {
        tex = labelCache.get(label);
        if (!tex) { tex = new THREE.CanvasTexture(label); tex.encoding = THREE.sRGBEncoding; tex.wrapS = THREE.RepeatWrapping; tex.anisotropy = maxAniso; labelCache.set(label, tex); }
      }
      const f = flavors[flavor] || flavors[0];
      labelMat.map = tex; uni.uMix.value = 0; uni.uX.value = 0; uni.uRoll.value = 0; uni.uPeel.value = 0;
      const rc = new THREE.Color(label ? '#a7b0c2' : (f.rim || f.bg));
      rimL.color.copy(rc); rimR.color.copy(rc);
      flapPivot.rotation.x = lidOpen ? 1.62 : 0; tabPivot.rotation.x = lidOpen ? .2 : 0;
      cavity.visible = cavJuice.visible = true;
      root.position.set(0, 0, 0); root.scale.setScalar(1);
      tilt.rotation.set(rx, 0, rz); spin.rotation.y = ry * TAU;
      bakeCam.aspect = w / h;
      const d = (frame / 2) / Math.tan(bakeCam.fov * Math.PI / 360);
      bakeCam.position.set(0, .13, d); bakeCam.lookAt(0, .13, 0); bakeCam.updateProjectionMatrix();
      renderer.setScissorTest(true);
      renderer.setScissor(0, 0, w, h);
      renderer.setViewport(0, 0, w, h);
      renderer.clear();
      renderer.render(scene, bakeCam);
      const out = document.createElement('canvas');
      out.width = Math.round(w * pr); out.height = Math.round(h * pr);
      out.getContext('2d').drawImage(canvas, 0, canvas.height - out.height, out.width, out.height, 0, 0, out.width, out.height);
      renderer.setScissorTest(false);
      renderer.setViewport(0, 0, cw, ch);
      off.forEach(([o, v]) => { o.visible = v; });
      root.position.copy(sv.p); root.scale.copy(sv.s); tilt.rotation.copy(sv.t); spin.rotation.y = sv.r;
      labelMat.map = sv.map; uni.uMix.value = sv.mix; uni.uX.value = sv.x; uni.uRoll.value = sv.roll; uni.uPeel.value = sv.peel;
      rimL.color.copy(sv.cL); rimR.color.copy(sv.cR);
      flapPivot.rotation.x = sv.flap; tabPivot.rotation.x = sv.tab; cavity.visible = sv.cav; cavJuice.visible = sv.cj;
      return out;
    }

    /* déroulé de l'étiquette (en tours) ; ouverture à l'écran (px CSS) ; petit sursaut quand une mini
       canette tombe dedans */
    const vMo = new THREE.Vector3();
    function mouthScreen() {
      root.updateMatrixWorld(true);
      mouth.getWorldPosition(vMo).project(camera);
      const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
      return { x: (vMo.x + 1) / 2 * w, y: (1 - vMo.y) / 2 * h, r: root.scale.x * LID.R * h / (2 * halfH) };
    }
    let gulpT = null;
    function gulp(k = 1) {
      if (!window.gsap || (gulpT && gulpT.isActive())) return;
      gulpT = gsap.fromTo(jolt, { y: 0, rz: 0 }, { y: -.016 * k, rz: (Math.random() - .5) * .012 * k, duration: .07, ease: 'power2.out', yoyo: true, repeat: 1 });
    }

    resize();
    // compile aussi les éléments cachés pour éviter un à-coup à la première apparition
    const hidden = [...xrayParts, fog.mesh, juice.mesh, foam.mesh, water.mesh, SG, cubes[0].mesh];
    grainMesh.count = 1;
    hidden.forEach(o => { o.visible = true; });
    renderer.compile(scene, camera);
    hidden.forEach(o => { o.visible = false; });
    grainMesh.count = 0;
    return {
      setState, setFlavor, setBubbles: v => { bubbleTarget = v; }, setDrops: v => { dropsTarget = v; }, setXray, open, close, render, resize, bake,
      setRoll: v => { uni.uRoll.value = v; }, setPeel: v => { uni.uPeel.value = v; }, mouth: mouthScreen, gulp,
      sugar: { drop: sugarDrop, release: sugarRelease, clear: sugarClear, get busy() { return SG.visible; } },
      get flavor() { return current; }, get opened() { return opened; },
      _dbg: { tabPivot, flapPivot, root, spin, camera, juice, fog, water, renderer, setTab: th => { tabPivot.rotation.x = th; }, hold: st => { held = st || null; }, slow: k => { tScale = k; if (window.gsap) gsap.globalTimeline.timeScale(k); },
        fx: () => ({ fxOn, vented, flapAng, alive: Array.from(juice.A).filter(v => v > 0).length, S: Array.from(juice.S.slice(0, 4)), P: Array.from(juice.P.slice(0, 6)), vM: vM.toArray(), vis: juice.mesh.visible, L: Array.from(jL.slice(0, 4)) }) },
    };
  }

  return { init };
})();
