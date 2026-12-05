/* ==========================================================================
   Yuzu — cart.js
   Catalogue (prix) + panier partagé par toutes les pages (accueil, boutique).
   Le panier est gardé dans le navigateur (localStorage) : il suit d'une page à l'autre
   et entre deux onglets. Paiement : à brancher sur Shopify ou Stripe.
   API : YuzuShop.createCart({ onOpen, onClose, toast }) → { add, open, close, clear, isOpen }
   ========================================================================== */
window.YuzuShop = (() => {
  'use strict';
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));

  /* --- catalogue (à adapter au client) --- */
  const UNIT_PRICE = 2.99, FREE_SHIP = 30;
  // sub : prix en abonnement (toutes les 4 semaines), arrondi comme un vrai catalogue
  const PACKS = [{ n: 6, price: 14.9, sub: 12.9 }, { n: 12, price: 24.9, sub: 21.9 }, { n: 24, price: 44.9, sub: 38.9 }];
  const MIX = 3;   // le pack découverte : les 3 goûts dans le même carton
  const FLAVORS = [
    { key: 'yuzu', name: 'Yuzu', bg: '#e4ef3d', img: 'img/shop/can-yuzu.webp' },
    { key: 'pamplemousse', name: 'Pamplemousse rose', bg: '#ff5d8f', img: 'img/shop/can-pamplemousse.webp' },
    { key: 'citron', name: 'Citron vert', bg: '#79e05a', img: 'img/shop/can-citron.webp' },
    { key: 'mix', name: '3 goûts', bg: 'linear-gradient(120deg, #ff5d8f 0 33%, #e4ef3d 33% 67%, #79e05a 67%)', img: 'img/shop/trio.webp' },
  ];
  const eur = v => v.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' });
  const unitPrice = (pack, plan) => (plan ? PACKS[pack].sub : PACKS[pack].price);
  const itemName = it => (it.f === MIX ? `Pack découverte · ${PACKS[it.pack].n} canettes` : `${FLAVORS[it.f].name} · ${PACKS[it.pack].n} canettes`);
  const itemSub = it => [it.f === MIX ? 'Yuzu, pamplemousse, citron vert' : '', it.plan ? 'Abonnement · toutes les 4 semaines' : 'Achat unique'].filter(Boolean).join(' · ');

  const KEY = 'yuzu-cart';
  const valid = it => it && [0, 1, 2, 3].includes(it.f) && [0, 1, 2].includes(it.pack) && [0, 1].includes(it.plan) && it.qty >= 1 && it.qty <= 20;
  function load() {
    try { const a = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(a) ? a.filter(valid) : []; } catch (e) { return []; }
  }
  function save(items) { try { localStorage.setItem(KEY, JSON.stringify(items)); } catch (e) { /* navigation privée */ } }

  function createCart({ onOpen = () => {}, onClose = () => {}, toast = () => {} } = {}) {
    const items = load();
    const el = $('#cart'), list = $('#cartItems'), btn = $('#cartBtn'), count = $('#cartCount');
    let isOpen = false;
    const total = () => items.reduce((s, it) => s + unitPrice(it.pack, it.plan) * it.qty, 0);
    const n = () => items.reduce((s, it) => s + it.qty, 0);
    const thumb = (f, cls) => `<div class="${cls}" style="background:${FLAVORS[f].bg}"><img src="${FLAVORS[f].img}" alt=""></div>`;

    function render(persist = true) {
      list.innerHTML = items.map((it, i) => `<li class="cart-item">
          ${thumb(it.f, 'cart-item__img')}
          <div><h4>${itemName(it)}</h4><p>${itemSub(it)}</p>
            <div class="cart-item__row"><div class="qty"><button type="button" data-i="${i}" data-d="-1" aria-label="Retirer un"><svg><use href="#i-minus"/></svg></button><span>${it.qty}</span><button type="button" data-i="${i}" data-d="1" aria-label="Ajouter un"><svg><use href="#i-plus"/></svg></button></div>
            <button class="cart-item__rm" type="button" data-rm="${i}">Retirer</button></div></div>
          <span class="cart-item__price">${eur(unitPrice(it.pack, it.plan) * it.qty)}</span>
        </li>`).join('');
      const t = total(), left = FREE_SHIP - t;
      $('#cartTotal').textContent = eur(t);
      $('#cartN').textContent = `(${n()})`;
      $('#shipMsg').innerHTML = left > 0 ? `Plus que <b>${eur(left)}</b> pour la livraison offerte` : '<svg><use href="#i-check"/></svg><b>Livraison offerte débloquée</b>';
      $('#shipBar').style.width = `${Math.min(100, t / FREE_SHIP * 100)}%`;
      el.classList.toggle('is-free', left <= 0);
      el.classList.toggle('is-empty', !items.length);
      // suggestions : les goûts pas encore dans le panier, en pack de 6
      const inCart = new Set(items.map(it => it.f));
      const sug = [0, 1, 2].filter(i => !inCart.has(i)).slice(0, items.length ? 2 : 3);
      $('#cartUpsell').innerHTML = sug.length ? `<h5>${items.length ? 'Complète ton panier' : 'Nos packs de 6'}</h5><div class="ups">${sug.map(i => `<div class="ups__item">${thumb(i, 'ups__img')}
          <div><b>${FLAVORS[i].name} · 6</b><span>${eur(PACKS[0].price)}</span></div>
          <button class="ups__add" type="button" data-add="${i}"><svg><use href="#i-plus"/></svg>Ajouter</button></div>`).join('')}</div>` : '';
      count.textContent = n();
      btn.classList.toggle('has-items', items.length > 0);
      if (persist) save(items);
    }
    function bump() {
      if (window.gsap) gsap.fromTo(count, { scale: 1.6 }, { scale: 1, duration: .7, ease: 'elastic.out(1, .4)', clearProps: 'scale' });
    }
    function add(f, pack, plan, qty = 1) {
      const found = items.find(it => it.f === f && it.pack === pack && it.plan === plan);
      if (found) found.qty = Math.min(20, found.qty + qty); else items.push({ f, pack, plan, qty });
      render();
      bump();
    }
    function open() {
      if (isOpen) return;
      isOpen = true;
      el.classList.add('is-open');
      el.setAttribute('aria-hidden', 'false');
      onOpen();
      if (items.length && window.gsap) gsap.fromTo('.cart-item', { x: 40, opacity: 0 }, { x: 0, opacity: 1, duration: .7, ease: 'expo.out', stagger: .06, delay: .25 });
    }
    function close() {
      if (!isOpen) return;
      isOpen = false;
      el.classList.remove('is-open');
      el.setAttribute('aria-hidden', 'true');
      onClose();
    }
    $('#cartUpsell').addEventListener('click', e => {
      const b = e.target.closest('[data-add]');
      if (!b) return;
      add(+b.dataset.add, 0, 0, 1);
      if (window.gsap) gsap.fromTo('.cart-item:last-child', { x: 40, opacity: 0 }, { x: 0, opacity: 1, duration: .7, ease: 'expo.out' });
    });
    list.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.rm != null) items.splice(+b.dataset.rm, 1);
      else if (b.dataset.d) { const it = items[+b.dataset.i]; it.qty = Math.min(20, it.qty + +b.dataset.d); if (it.qty < 1) items.splice(+b.dataset.i, 1); }
      render();
    });
    $$('[data-close]', el).forEach(b => b.addEventListener('click', close));
    btn.addEventListener('click', () => (isOpen ? close() : open()));
    addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
    // un autre onglet a changé le panier : on se met à jour
    addEventListener('storage', e => { if (e.key === KEY) { items.splice(0, items.length, ...load()); render(false); } });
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
    render(false);
    return { add, open, close, get isOpen() { return isOpen; }, clear: () => { items.length = 0; render(); } };
  }

  return { UNIT_PRICE, FREE_SHIP, PACKS, MIX, FLAVORS, eur, unitPrice, itemName, createCart };
})();
