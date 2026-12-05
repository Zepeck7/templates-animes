# Templates animés — LUMA

Site vitrine ultra animé, pensé pour être filmé en reel (TikTok, Instagram).
HTML / CSS / JS natif : aucun build, aucune installation.

| Template | Sujet | Effets phares | Dossier |
|---|---|---|---|
| **LUMA** | Boisson pétillante | Canette 3D avec condensation, ouverture « PSCHHHT » avec jet de mousse, vue rayons X du liquide, vague de couleur à chaque goût | [`luma-template/`](luma-template/) |

## Lancer en local

```powershell
python -m http.server 4818 --directory luma-template
```

Puis ouvre http://127.0.0.1:4818

Le [README de LUMA](luma-template/README.md) détaille les sections, le mode reel (touche **R**), les conseils de tournage et la personnalisation.

## Technique

- [GSAP 3.13](https://gsap.com) + ScrollTrigger, [Lenis](https://lenis.darkroom.engineering) (smooth scroll), [Three.js r149](https://threejs.org) pour la canette 3D
- Bibliothèques et polices chargées depuis des CDN : il faut une connexion internet
