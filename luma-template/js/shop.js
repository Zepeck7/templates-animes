/* ==========================================================================
   Yuzu — shop.js
   Page boutique : grille de produits, filtres, tri, choix du format, ajout au panier
   (le panier est celui de js/cart.js, partagé avec l'accueil).
   URL : boutique.html?filtre=single | mix | sub
   ========================================================================== */
(() => {
  'use strict';
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
  const { PACKS, FLAVORS, MIX, UNIT_PRICE, eur, unitPrice } = YuzuShop;
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* --- le catalogue affiché (les avis s'additionnent : 2 318 au total) --- */
  const PRODUCTS = [
    { id: 'decouverte', type: 'mix', f: MIX, plan: 0, name: 'Pack découverte', desc: 'Les 3 goûts dans le même carton', rating: 4.8, reviews: 1204, badge: 'Best-seller' },
    { id: 'yuzu', type: 'single', f: 0, plan: 0, name: 'Yuzu', desc: 'Acidulé, un peu amer', rating: 4.8, reviews: 612 },
    { id: 'pamplemousse', type: 'single', f: 1, plan: 0, name: 'Pamplemousse rose', desc: 'Rose et bien juteux', rating: 4.7, reviews: 318 },
    { id: 'citron', type: 'single', f: 2, plan: 0, name: 'Citron vert', desc: 'Frais, très citronné', rating: 4.9, reviews: 184 },
    { id: 'abonnement', type: 'sub', f: MIX, plan: 1, name: 'Abonnement', desc: 'Livré toutes les 4 semaines, sans engagement', choose: [MIX, 0, 1, 2] },
  ];
  const state = Object.fromEntries(PRODUCTS.map(p => [p.id, { pack: 1, f: p.f }]));
  const order = PRODUCTS.map(p => p.id);
  let filter = 'all', sort = 'pop';

  const stars = r => `<span class="pcard__stars" aria-hidden="true">★★★★★</span><b>${String(r).replace('.', ',')}</b>`;
  const fmtN = n => n.toLocaleString('fr-FR');
  const mixNote = pack => `${PACKS[pack].n / 3} canettes de chaque goût`;
  const chooseName = f => (f === MIX ? '3 goûts' : FLAVORS[f].name);
  // la fiche produit détaillée est sur l'accueil (#offre), réglée sur le bon goût et le bon format
  const pdpLink = (p, s) => (s.f === MIX ? 'index.html#offre' : `index.html?gout=${s.f}&format=${s.pack}#offre`);
  const priceOf = p => unitPrice(state[p.id].pack, p.plan);

  function media(p, s) {
    const f = FLAVORS[s.f], single = s.f !== MIX;
    return `<a class="pcard__media${single ? '' : ' pcard__media--mix'}" href="${pdpLink(p, s)}" style="--bg:${single ? f.bg : 'var(--paper)'}" aria-label="${p.name}, voir la fiche produit">
        ${p.badge ? `<span class="pcard__badge">${p.badge}</span>` : ''}
        ${p.plan ? `<span class="pcard__badge pcard__badge--alt">−${Math.round(PACKS[s.pack].price - PACKS[s.pack].sub)} €</span>` : ''}
        ${single ? `<img class="pcard__fruit" src="img/${f.key}-slice.webp" alt="" loading="lazy">` : ''}
        <img class="pcard__img" src="${f.img}" alt="${single ? `Canette Yuzu ${f.name}, 330 ml` : 'Canettes Yuzu : pamplemousse rose, yuzu et citron vert'}" loading="lazy">
      </a>`;
  }
  function card(p) {
    const s = state[p.id], pk = PACKS[s.pack], now = unitPrice(s.pack, p.plan);
    const was = p.plan ? pk.price : pk.n * UNIT_PRICE;
    return `<li class="pcard" data-id="${p.id}" data-type="${p.type}">
      ${media(p, s)}
      <div class="pcard__body">
        <div class="pcard__top">
          <h3><a href="${pdpLink(p, s)}">${p.name}</a></h3>
          <p class="pcard__price"><b>${eur(now)}</b><s>${eur(was)}</s></p>
        </div>
        <p class="pcard__desc">${p.desc}${p.type === 'mix' ? ` · ${mixNote(s.pack)}` : ''}</p>
        ${p.reviews ? `<p class="pcard__rating">${stars(p.rating)}<span>(${fmtN(p.reviews)} avis)</span></p>` : `<p class="pcard__rating pcard__rating--sub">Tu changes de goût, décales ou annules en un clic</p>`}
        ${p.choose ? `<div class="pcard__flavors" role="radiogroup" aria-label="Goût">${p.choose.map(f => `<button type="button" role="radio" class="fchip${f === s.f ? ' is-on' : ''}" aria-checked="${f === s.f}" data-f="${f}"><i style="background:${FLAVORS[f].bg}"></i>${chooseName(f)}</button>`).join('')}</div>` : ''}
        <div class="pcard__packs" role="radiogroup" aria-label="Format">${PACKS.map((k, i) => `<button type="button" role="radio" class="pchip${i === s.pack ? ' is-on' : ''}" aria-checked="${i === s.pack}" data-pack="${i}"><b>${k.n}</b> canettes</button>`).join('')}</div>
        <p class="pcard__unit">Soit ${eur(now / pk.n)} la canette${p.plan ? ' · toutes les 4 semaines' : ''}</p>
        <button class="btn btn--buy btn--full pcard__add" type="button"><svg class="btn__ico"><use href="#i-bag"/></svg><span>${p.plan ? "S'abonner" : 'Ajouter au panier'}</span><span class="pcard__addp">${eur(now)}</span></button>
      </div>
    </li>`;
  }
  const tile = () => `<li class="ptile" data-type="tile">
      <p class="ptile__kicker">Pas sûr du goût ?</p>
      <h3>30 jours pour changer d'avis.</h3>
      <p>Même si les canettes sont ouvertes, on te rembourse. Sans question.</p>
      <a class="btn btn--line" href="index.html#faq">Lire la FAQ</a>
    </li>`;

  const grid = $('#grid');
  function visible() {
    let list = PRODUCTS.filter(p => filter === 'all' || p.type === filter);
    if (sort !== 'pop') list = [...list].sort((a, b) => (priceOf(a) - priceOf(b)) * (sort === 'asc' ? 1 : -1));
    else list.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
    return list;
  }
  function render(animate) {
    const list = visible();
    grid.innerHTML = list.map(card).join('') + (filter === 'all' ? tile() : '');
    $('#shopCount').textContent = `${list.length} produit${list.length > 1 ? 's' : ''}`;
    if (animate && window.gsap && !reduceMotion) gsap.fromTo('#grid > li', { y: 36, opacity: 0 }, { y: 0, opacity: 1, duration: .8, ease: 'expo.out', stagger: .06, clearProps: 'transform,opacity' });
  }
  function update(id) {   // re-rendu d'une seule carte (garde la grille en place)
    const li = $(`.pcard[data-id="${id}"]`);
    if (!li) return;
    const tmp = document.createElement('div');
    tmp.innerHTML = card(PRODUCTS.find(p => p.id === id)).trim();
    li.replaceWith(tmp.firstChild);
  }

  /* --- interactions --- */
  grid.addEventListener('click', e => {
    const li = e.target.closest('.pcard');
    if (!li) return;
    const id = li.dataset.id, p = PRODUCTS.find(x => x.id === id), s = state[id];
    const pc = e.target.closest('.pchip'), fc = e.target.closest('.fchip'), add = e.target.closest('.pcard__add');
    if (pc) { s.pack = +pc.dataset.pack; update(id); }
    else if (fc) { s.f = +fc.dataset.f; update(id); }
    else if (add) {
      cart.add(s.f, s.pack, p.plan, 1);
      add.classList.add('is-added');
      $('span', add).textContent = 'Ajouté';
      if (window.gsap) gsap.fromTo(add, { scale: .96 }, { scale: 1, duration: .8, ease: 'elastic.out(1, .45)' });
      setTimeout(() => cart.open(), 280);
      setTimeout(() => { if (add.isConnected) { add.classList.remove('is-added'); $('span', add).textContent = p.plan ? "S'abonner" : 'Ajouter au panier'; } }, 1800);
    }
  });
  function setFilter(v, animate = true) {
    filter = ['all', 'single', 'mix', 'sub'].includes(v) ? v : 'all';
    $$('.chip').forEach(c => { const on = c.dataset.filter === filter; c.classList.toggle('is-on', on); c.setAttribute('aria-selected', on); });
    render(animate);
  }
  $$('.chip').forEach(c => c.addEventListener('click', () => setFilter(c.dataset.filter)));
  $('#sort').addEventListener('change', e => { sort = e.target.value; render(true); });

  /* --- en-tête : menu mobile --- */
  const nav = $('#nav'), menuBtn = $('#menuBtn');
  const setMenu = on => { nav.classList.toggle('menu-open', on); menuBtn.setAttribute('aria-expanded', on); };
  menuBtn.addEventListener('click', () => setMenu(!nav.classList.contains('menu-open')));

  /* --- panier partagé + petit message --- */
  let toastT = 0;
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('is-on');
    clearTimeout(toastT);
    toastT = setTimeout(() => t.classList.remove('is-on'), 2600);
  }
  const cart = YuzuShop.createCart({
    onOpen: () => { document.documentElement.style.overflow = 'hidden'; },
    onClose: () => { document.documentElement.style.overflow = ''; },
    toast,
  });

  setFilter(new URLSearchParams(location.search).get('filtre') || 'all', false);
  if (window.gsap && !reduceMotion) {
    gsap.from('.shop__head > *', { y: 30, opacity: 0, duration: .9, ease: 'expo.out', stagger: .08, clearProps: 'transform,opacity' });
    gsap.fromTo('#grid > li', { y: 46, opacity: 0 }, { y: 0, opacity: 1, duration: 1, ease: 'expo.out', stagger: .07, delay: .15, clearProps: 'transform,opacity' });
  }
})();
