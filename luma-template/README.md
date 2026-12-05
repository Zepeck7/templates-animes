# Yuzu (ex-LUMA) — Template « site produit » reel-ready

Boutique fictive d'une boisson pétillante (3 goûts d'agrumes), pensée pour **vendre** et pour être **filmée**.
La canette est en **3D temps réel** : elle tombe dans le hero, tourne au scroll, change d'étiquette comme un liquide qui monte, suit le visiteur jusqu'au bouton d'achat, puis déroule son étiquette pour former le pied de page.

> Projet de démonstration : marque, avis et chiffres sont inventés. Les fruits sont des **illustrations générées par IA** (FLUX), détourées puis déclinées en 3 couleurs.

---

## 1. Lancer le site

Il faut une connexion internet (GSAP, Lenis, Three.js et les polices viennent de CDN).

```powershell
cd luma-template
python -m http.server 4818
```
puis ouvre http://127.0.0.1:4818. Pour le mettre en ligne : glisse le dossier sur https://app.netlify.com/drop, ou lance `vercel` dans le dossier.

---

## 2. La structure (psychologie de conversion)

Chaque section a **un seul rôle** et très peu de texte :

| # | Section | Levier | L'effet « wow » |
|---|---------|--------|-----------------|
| 1 | Hero | Promesse en 4 mots + preuve sociale + 1 bouton | La canette 3D tombe en tournant, le mot YUZU géant se lève, les fruits jaillissent |
| 2 | Le problème | Douleur, aversion à la perte, puis la solution qui « éclate » | 3 phrases-choc, des sucres **en 3D** qui tombent et perdent des grains à chaque impact, puis la canette **s'ouvre** : languette à anneau, opercule qui bascule, un filet de brume et un peu de mousse, comme une vraie canette, puis « PSCHHHT » géant |
| 3 | Dedans | Transparence, chiffres concrets | **Rayons X** : l'étiquette glisse vers le bas, l'alu nu la suit, la paroi devient du verre ; jus qui frémit en surface, bulles 3D qui remontent |
| — | Bandeau | Répétition des promesses | Deux bandes de mots géants croisées qui défilent et **penchent selon la vitesse de scroll** |
| 4 | Goûts | Choix simple (3 options, pas plus) | La nouvelle couleur **monte comme un liquide sur tout l'écran** pendant que l'étiquette 3D change ; fruits du goût, jauges en forme de canette |
| 5 | Avis | Preuve sociale massive | Le compteur fait **pleuvoir des mini canettes** dans la canette, qui **déroule son étiquette** : les avis y sont imprimés et défilent en continu (arrêt au survol) |
| 6 | Offre | Ancrage de prix (~~35,88 €~~ 24,90 €), réversion du risque (30 jours), urgence réelle (heure limite d'expédition) | Pastilles de couleur qui changent la canette en direct, panier latéral, logos de paiement (CB, Visa, Mastercard, Apple Pay, PayPal) |
| — | Pied de page | Newsletter (−10 %), liens, mentions | La canette **déroule toute son étiquette** : le pied de page est imprimé dessus, et à la fin la canette est en alu nu (sur téléphone, elle est couchée et la bande descend) |

Toujours visible : une barre d'achat flottante « Pack découverte » (masquée là où elle gênerait).

**Page boutique** (`boutique.html`) : « Acheter maintenant » et « Boutique » y mènent. Grille de produits (pack découverte 3 goûts, yuzu, pamplemousse rose, citron vert, abonnement), filtres, tri par prix, choix du format (6 / 12 / 24) sur chaque carte, ajout direct au panier. Les photos produit (`img/shop/`) sont rendues depuis la vraie canette 3D. Cliquer une photo ouvre la fiche produit de l'accueil déjà réglée (`index.html?gout=1&format=2#offre`).

**Panier partagé** (`js/cart.js`) : le même panier sur l'accueil et la boutique, gardé dans le navigateur (il reste après un rechargement ou un changement de page).

---

## 3. Mode reel (pilote automatique)

| Touche / URL | Effet |
|---|---|
| **R** (ou bouton « Mode reel ») | Compte à rebours 3-2-1, l'intro de la canette se rejoue, puis défilement automatique de tout le site (≈ 75 s), jusqu'à l'étiquette déroulée du pied de page. À l'offre, les 3 goûts défilent tout seuls et le panier s'ouvre. |
| **Échap** | Arrête le mode reel |
| **H** | Masque l'interface (menu, CTA flottant, badge) |
| `?reel` | Lance le mode reel après le chargement |
| `?speed=1.5` | Accélère (≈ 50 s à 1.5, ≈ 25 s à 3) |

Exemple : `http://127.0.0.1:4818/?reel&speed=1.4`

---

## 4. Tourner un reel qui marche

1. **Setup** : écran plein (F11), luminosité à fond, téléphone sur trépied légèrement en contre-plongée, pièce sombre (le site est noir, l'écran « brille »).
2. **Prise** : `?reel&speed=1.4`, touche **H**, tu filmes. Aucune main sur la souris.
3. **Montage 15 à 20 s** : Hero (la canette tombe) → « PSCHHHT » (ouverture de la canette) → Rayons X → Vague de couleur jaune → rose → vert → pluie de canettes des avis → étiquette déroulée jusqu'à l'alu. Cut sur le beat à chaque moment, et ajoute un vrai bruit d'ouverture de canette au montage sur le « PSCHHHT ».
4. **Accroche** (2 premières secondes) :
   - « Le client voulait "juste une page produit". »
   - « Ta canette tourne quand tu scrolles ? Non ? »
   - « POV : ton site e-commerce vend pendant que tu dors »
   - « J'ai codé une canette 3D. Aucune photo. »
   - « Ma canette s'ouvre quand tu scrolles. »
5. **Version verticale** : DevTools (F12) → mode appareil → iPhone ou 1080 × 1920, `?reel`, puis enregistrement d'écran (OBS, ou Win + Alt + R).

---

## 5. Personnaliser pour un client

| Quoi | Où |
|---|---|
| Goûts (nom, couleurs, images) | Tableau `FLAVORS` en haut de `js/main.js` |
| Design de l'étiquette | Fonction `drawLabel()` dans `js/can3d.js` (canvas 2048 × 1240 = tour complet de la canette, le centre = face avant) |
| Forme de la canette | Profils `LatheGeometry` dans `js/can3d.js` (rayon, hauteur) |
| Trajet de la canette | Tableau `keys` dans `buildKeys()` (`js/main.js`) : position, taille et rotation pour chaque moment |
| Textes | Directement dans `index.html` et `boutique.html` |
| Prix, formats, abonnement | `PACKS` en haut de `js/cart.js` (partagé par toutes les pages) |
| Produits de la boutique | Tableau `PRODUCTS` en haut de `js/shop.js` (nom, description, note, badge) |
| Avis | Tableau `REVIEWS` dans `js/main.js` (imprimés sur la bande déroulée) |
| Pied de page | Bloc `#pied` dans `index.html` (newsletter, liens, mentions) ; le déroulé est dans `initFoot()` (`js/main.js`) |
| Couleurs, polices | Variables en haut de `css/style.css` (Clash Display + Satoshi, gratuites via Fontshare) |
| Fruits / illustrations | Dossier `img/` (WebP transparents) : remplace-les par les visuels du client en gardant les noms |
| Paiement | `#checkoutBtn` dans `js/cart.js` : branche Shopify, Stripe Checkout ou WooCommerce |
| Heure limite d'expédition | `cut.setHours(17, 0, 0, 0)` dans `initOffer()` |

**Régénérer les illustrations IA** : génère chaque fruit seul sur **fond noir pur** (FLUX, Midjourney, GPT Image…), puis détoure-le (fond noir → transparent) et exporte en WebP. Le fond noir permet un détourage propre et des reflets lumineux sur le fond sombre du site.

---

## 6. Technique

- HTML / CSS / JS natif, aucun build
- [GSAP 3.13](https://gsap.com) + ScrollTrigger, [Lenis](https://lenis.darkroom.engineering) (smooth scroll)
- [Three.js r149](https://threejs.org) : canette procédurale (aucun modèle 3D), environnement studio généré pour les reflets du métal, transition d'étiquette par shader (vague de liquide), bulles en particules
- Gouttes de condensation générées par code (normal map), languette animée + jet de bulles physique (gravité), rayons X par shader (verre + liquide intérieur)
- Étiquette qui tourne autour du corps et se décolle (shader) pour les avis et le pied de page ; mini canettes de la pluie cuites depuis le modèle 3D
- Vague plein écran entre les goûts dessinée en canvas 2D, synchronisée au scroll
- Une seule boucle d'animation (ticker GSAP) pour tout le site, rotation de la canette sensible à la vitesse de scroll et à la souris
- Responsive (trajet de la canette adapté au mobile), `prefers-reduced-motion` respecté pour le scroll
