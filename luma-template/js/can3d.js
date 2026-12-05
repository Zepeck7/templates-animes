/* ==========================================================================
   Yuzu — can3d.js
   Canette 3D procédurale (Three.js r149, aucun modèle à télécharger).
   L'étiquette est dessinée en canvas : couleur du goût + images IA + typo.
   API : Can3D.init(canvas, { flavors }) → Promise<{ setState, setFlavor, setBubbles, render, resize }>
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

  function puffTexture() {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,255,255,.9)');
    gr.addColorStop(.35, 'rgba(255,255,255,.35)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c);
    t.encoding = THREE.sRGBEncoding;
    return t;
  }

  /* ========================================================================== */
  async function init(canvas, { flavors }) {
    THREE.ColorManagement.legacyMode = false;
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    const mobile = matchMedia('(max-width: 760px)').matches;
    // 1,5 max : net sur les écrans haute densité, et ~45 % de calcul en moins qu'en 2x
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setClearColor(0x000000, 0);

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
      t.anisotropy = maxAniso;
      textures.push(t);
    }
    textures.forEach(t => renderer.initTexture(t));

    /* matériaux */
    const accent = new THREE.Color(flavors[0].bg);
    const uni = { mapB: { value: textures[0] }, uMix: { value: 0 }, uTime: { value: 0 }, uX: { value: 0 }, uAccent: { value: accent } };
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
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform sampler2D mapB;\nuniform float uMix;\nuniform float uTime;\nuniform float uX;\nuniform vec3 uAccent;')
        // rayons X : une ligne de scan descend, au-dessus l'étiquette devient du verre et laisse voir le liquide
        .replace('#include <output_fragment>', `#include <output_fragment>
  if ( uX > .0001 ) {
    float lineY = 1.07 - uX * 1.14;
    float xr = smoothstep( lineY - .004, lineY + .004, vUv.y );
    float fres = pow( 1.0 - abs( dot( normalize( vViewPosition ), normalize( vNormal ) ) ), 2.4 );
    vec3 ghost = gl_FragColor.rgb * .1;
    vec3 glass = uAccent * ( .05 + fres * 1.35 ) + ghost + vec3( fres * .3 );
    float nx = normalize( vNormal ).x;
    float stripe = smoothstep( -.62, -.52, nx ) * ( 1.0 - smoothstep( -.44, -.3, nx ) ) + ( smoothstep( .66, .72, nx ) * ( 1.0 - smoothstep( .76, .84, nx ) ) ) * .5;
    glass += vec3( stripe * .55 );
    float ga = clamp( .08 + fres * .95 + stripe * .5, 0.0, 1.0 );
    gl_FragColor.rgb = mix( gl_FragColor.rgb, glass, xr );
    gl_FragColor.a = mix( gl_FragColor.a, ga, xr );
    float sl = ( 1.0 - smoothstep( 0.0, .012, abs( vUv.y - lineY ) ) ) * step( uX, .9999 );
    gl_FragColor.rgb += ( uAccent * 1.5 + .45 ) * sl;
    gl_FragColor.a = max( gl_FragColor.a, sl );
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

    /* géométrie : corps (étiquette) + haut + fond + languette */
    const root = new THREE.Group(), tilt = new THREE.Group(), spin = new THREE.Group();
    root.add(tilt); tilt.add(spin); scene.add(root);
    const LB = -2.0, LT = 1.82;
    const body = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, LT - LB, 160, 1, true, Math.PI, TAU), labelMat);
    body.position.y = (LT + LB) / 2;
    spin.add(body);
    const V = (r, y) => new THREE.Vector2(r, y);
    const top = new THREE.LatheGeometry([
      V(.999, 1.8), V(.998, 1.9), V(.985, 1.98), V(.955, 2.06), V(.915, 2.13), V(.877, 2.19), V(.856, 2.23),
      V(.852, 2.27), V(.866, 2.297), V(.879, 2.322), V(.873, 2.346), V(.853, 2.357), V(.829, 2.347), V(.815, 2.322),
      V(.808, 2.284), V(.8, 2.258), V(.74, 2.25), V(.4, 2.25), V(0, 2.25),
    ], 160);
    spin.add(new THREE.Mesh(top, alu));
    const bottom = new THREE.LatheGeometry([
      V(0, -2.12), V(.35, -2.15), V(.58, -2.22), V(.68, -2.283), V(.73, -2.3), V(.78, -2.29), V(.86, -2.24),
      V(.93, -2.16), V(.975, -2.08), V(.995, -2.03), V(.999, -1.98),
    ], 160);
    spin.add(new THREE.Mesh(bottom, aluDark));
    const tabShape = new THREE.Shape();
    roundedRect(tabShape, -.19, -.3, .38, .6, .17);
    const hole = new THREE.Path();
    roundedRect(hole, -.1, .04, .2, .17, .07);
    tabShape.holes.push(hole);
    const tab = new THREE.Mesh(new THREE.ExtrudeGeometry(tabShape, { depth: .02, bevelEnabled: true, bevelThickness: .008, bevelSize: .008, bevelSegments: 2, curveSegments: 14 }), alu);
    tab.rotation.x = -Math.PI / 2;
    const tabPivot = new THREE.Group();          // la languette pivote autour du rivet
    tabPivot.position.set(0, 2.27, 0);
    tab.position.set(0, -.008, .08);
    tabPivot.add(tab);
    spin.add(tabPivot);
    const holeShape = new THREE.Shape();
    holeShape.absellipse(0, 0, .2, .165, 0, TAU, false, 0);
    const opening = new THREE.Mesh(new THREE.ShapeGeometry(holeShape, 32), new THREE.MeshBasicMaterial({ color: 0x070707 }));
    opening.rotation.x = -Math.PI / 2;
    opening.position.set(0, 2.2525, .43);
    opening.scale.setScalar(.0001);
    spin.add(opening);
    const rivet = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, .03, 20), alu);
    rivet.position.set(0, 2.27, 0);
    spin.add(rivet);
    const score = new THREE.Mesh(new THREE.TorusGeometry(.22, .008, 6, 40, Math.PI * 1.15), aluDark);
    score.rotation.x = -Math.PI / 2;
    score.rotation.z = -Math.PI * .07;
    score.position.set(0, 2.254, .42);
    spin.add(score);

    /* bulles */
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

    /* liquide intérieur (visible aux rayons X) + ses bulles */
    const LIQ = 1.42;
    const liquidMat = new THREE.ShaderMaterial({
      uniforms: { uCol: uni.uAccent, uTime: uni.uTime },
      vertexShader: `
        varying vec3 vN; varying vec3 vV; varying vec3 vP; varying float vTop;
        void main() {
          vec4 mv = modelViewMatrix * vec4( position, 1.0 );
          vN = normalize( normalMatrix * normal ); vV = -mv.xyz; vP = position; vTop = step( .9, normal.y );
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform vec3 uCol; uniform float uTime;
        varying vec3 vN; varying vec3 vV; varying vec3 vP; varying float vTop;
        void main() {
          float ndv = abs( dot( normalize( vN ), normalize( vV ) ) );
          float f = pow( 1.0 - ndv, 2.0 );
          float y = vP.y;
          vec3 c = uCol * ( .3 + .95 * smoothstep( -2.0, 1.4, y ) );          // plus sombre au fond
          c *= .62 + .38 * ndv;                                                // volume : bords plus profonds
          float ang = atan( vP.z, vP.x );
          float ca = sin( y * 6.0 - uTime * 1.3 + sin( ang * 3.0 + uTime * .7 ) * 1.6 ) * .5 + .5;
          c += uCol * pow( ca, 3.0 ) * .22;                                    // reflets qui ondulent
          c += vec3( pow( f, 2.0 ) * .35 );
          float foam = smoothstep( ${(LIQ - .16).toFixed(2)}, ${(LIQ - .02).toFixed(2)}, y );
          c = mix( c, mix( uCol, vec3( 1.0 ), .55 ), foam * .75 );            // écume en surface
          c = mix( c, uCol * 1.2 + .15, vTop );
          gl_FragColor = vec4( c, 1.0 );
          #include <encodings_fragment>
        }`,
      depthWrite: false,
    });
    const liquid = new THREE.Mesh(new THREE.CylinderGeometry(.955, .955, LIQ + 1.98, 72, 1, false), liquidMat);
    liquid.position.y = (LIQ - 1.98) / 2;
    liquid.visible = false;
    liquid.renderOrder = 0;
    spin.add(liquid);
    const IBN = 170, ibPos = new Float32Array(IBN * 3), ibSpd = new Float32Array(IBN), ibPh = new Float32Array(IBN);
    for (let i = 0; i < IBN; i++) {
      const a = Math.random() * TAU, r = Math.sqrt(Math.random()) * .82;
      ibPos[i * 3] = Math.cos(a) * r; ibPos[i * 3 + 1] = -1.9 + Math.random() * (LIQ + 1.85); ibPos[i * 3 + 2] = Math.sin(a) * r;
      ibSpd[i] = .45 + Math.random() * 1.1; ibPh[i] = Math.random() * TAU;
    }
    const ibGeo = new THREE.BufferGeometry();
    ibGeo.setAttribute('position', new THREE.BufferAttribute(ibPos, 3));
    const ibMat = new THREE.PointsMaterial({ size: .13, map: bubbleTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 });
    const innerBubbles = new THREE.Points(ibGeo, ibMat);
    innerBubbles.visible = false;
    innerBubbles.renderOrder = 1;
    spin.add(innerBubbles);
    body.renderOrder = 2;
    bubbleSets.forEach(b => { b.pts.renderOrder = 3; });

    /* ouverture : jet de bulles (espace monde) + bouffée de gaz */
    const SPN = 560;
    const spPos = new Float32Array(SPN * 3), spCol = new Float32Array(SPN * 3), spVel = new Float32Array(SPN * 3);
    const spLife = new Float32Array(SPN), spMax = new Float32Array(SPN);
    const spGeo = new THREE.BufferGeometry();
    spGeo.setAttribute('position', new THREE.BufferAttribute(spPos, 3));
    spGeo.setAttribute('color', new THREE.BufferAttribute(spCol, 3));
    const spray = new THREE.Points(spGeo, new THREE.PointsMaterial({ size: .21, map: bubbleTex, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    spray.frustumCulled = false;
    spray.visible = false;
    spray.renderOrder = 4;
    scene.add(spray);
    const puff = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTexture(), transparent: true, depthWrite: false, opacity: 0, blending: THREE.AdditiveBlending }));
    puff.renderOrder = 5;
    scene.add(puff);
    const puffS = { v: .4 }, jolt = { y: 0, rz: 0 };
    const vA = new THREE.Vector3(), vUp = new THREE.Vector3(), qA = new THREE.Quaternion(), white = new THREE.Color(1, 1, 1), tmpC = new THREE.Color();
    let opened = false, sprayLeft = 0;

    function emitter() {
      root.updateMatrixWorld(true);
      opening.getWorldPosition(vA);
      spin.getWorldQuaternion(qA);
      vUp.set(0, 1, 0).applyQuaternion(qA);
    }
    function burst() {
      emitter();
      for (let i = 0; i < SPN; i++) {
        spLife[i] = -Math.pow(Math.random(), 1.5) * .5;           // départ échelonné : un jet, pas une explosion
        spMax[i] = .95 + Math.random() * 1.05;
      }
      sprayLeft = SPN;
      spray.visible = true;
    }
    function spawn(i, s) {
      const sp = (3.3 + Math.random() * 4.6) * s, lat = Math.pow(Math.random(), 1.25) * 3.4 * s, a = Math.random() * TAU;
      spPos[i * 3] = vA.x; spPos[i * 3 + 1] = vA.y; spPos[i * 3 + 2] = vA.z;
      spVel[i * 3] = vUp.x * sp + Math.cos(a) * lat;
      spVel[i * 3 + 1] = vUp.y * sp + Math.sin(a) * lat * .4;
      spVel[i * 3 + 2] = vUp.z * sp + Math.sin(a) * lat + .9 * s;
    }
    function updateSpray(dt) {
      if (!spray.visible) return;
      const s = root.scale.x;
      emitter();
      tmpC.copy(white).lerp(accent, .45);
      let alive = 0;
      for (let i = 0; i < SPN; i++) {
        let L = spLife[i];
        if (L >= spMax[i]) { spCol[i * 3] = spCol[i * 3 + 1] = spCol[i * 3 + 2] = 0; continue; }
        alive++;
        if (L < 0) {
          L += dt;
          if (L >= 0) spawn(i, s);
          else { spCol[i * 3] = spCol[i * 3 + 1] = spCol[i * 3 + 2] = 0; spLife[i] = L; continue; }
        } else L += dt;
        spLife[i] = L;
        const drag = 1 - 1.4 * dt;
        spVel[i * 3] *= drag; spVel[i * 3 + 2] *= drag;
        spVel[i * 3 + 1] = spVel[i * 3 + 1] * drag - 9.5 * s * dt;
        spPos[i * 3] += spVel[i * 3] * dt; spPos[i * 3 + 1] += spVel[i * 3 + 1] * dt; spPos[i * 3 + 2] += spVel[i * 3 + 2] * dt;
        const q = L / spMax[i], fade = (1 - q * q) * (q < .08 ? q / .08 : 1);
        spCol[i * 3] = tmpC.r * fade; spCol[i * 3 + 1] = tmpC.g * fade; spCol[i * 3 + 2] = tmpC.b * fade;
      }
      spGeo.attributes.position.needsUpdate = true;
      spGeo.attributes.color.needsUpdate = true;
      if (!alive) spray.visible = false;
      if (puff.material.opacity > .001) {
        puff.position.copy(vA).addScaledVector(vUp, .55 * s);
        puff.scale.setScalar(puffS.v * s);
      }
    }
    function open() {
      if (opened || !window.gsap) return;
      opened = true;
      gsap.killTweensOf([tabPivot.rotation, opening.scale, jolt, puff.material, puffS]);
      gsap.timeline()
        .to(tabPivot.rotation, { x: 1.2, duration: .24, ease: 'power3.out' }, 0)
        .to(tabPivot.rotation, { x: .16, duration: .75, ease: 'power2.inOut' }, .45)
        .to(opening.scale, { x: 1, y: 1, z: 1, duration: .22, ease: 'back.out(2.2)' }, .09)
        .add(burst, .1)
        .fromTo(jolt, { y: 0, rz: 0 }, { y: -.06, rz: .035, duration: .07, ease: 'power2.out', yoyo: true, repeat: 1 }, .09)
        .fromTo(puff.material, { opacity: 1 }, { opacity: 0, duration: 1.4, ease: 'power2.out' }, .1)
        .fromTo(puffS, { v: .5 }, { v: 4.6, duration: 1.4, ease: 'expo.out' }, .1);
    }
    function close() {
      if (!opened) return;
      opened = false;
      if (window.gsap) gsap.killTweensOf([tabPivot.rotation, opening.scale, jolt, puff.material, puffS]);
      tabPivot.rotation.x = 0;
      opening.scale.setScalar(.0001);
      puff.material.opacity = 0;
      jolt.y = jolt.rz = 0;
      spLife.fill(0); spMax.fill(0); spCol.fill(0);
      spray.visible = false;
    }
    function setXray(v) {
      uni.uX.value = v;
      liquid.visible = innerBubbles.visible = v > .001;
      ibMat.opacity = Math.min(1, v * 1.6);
    }

    /* état */
    const rimColor = new THREE.Color(flavors[0].rim || flavors[0].bg);
    rimL.color.copy(rimColor); rimR.color.copy(rimColor);
    let current = 0, mixTween = null, bubbleTarget = 0, bubbleNow = 0, last = 0;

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

    function setState(s) {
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
      const dt = Math.min(.05, Math.max(0, t - last));
      last = t;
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
      if (innerBubbles.visible) {
        for (let i = 0; i < IBN; i++) {
          let y = ibPos[i * 3 + 1] + ibSpd[i] * dt;
          if (y > LIQ - .04) y = -1.9;
          ibPos[i * 3 + 1] = y;
          ibPos[i * 3] += Math.sin(t * 3 + ibPh[i]) * .0018;
        }
        ibGeo.attributes.position.needsUpdate = true;
      }
      updateSpray(dt);
      renderer.render(scene, camera);
    }

    resize();
    // compile aussi les éléments cachés pour éviter un à-coup à la première apparition
    liquid.visible = innerBubbles.visible = spray.visible = true;
    renderer.compile(scene, camera);
    liquid.visible = innerBubbles.visible = spray.visible = false;
    return {
      setState, setFlavor, setBubbles: v => { bubbleTarget = v; }, setXray, open, close, render, resize,
      get flavor() { return current; }, get opened() { return opened; },
    };
  }

  return { init };
})();
