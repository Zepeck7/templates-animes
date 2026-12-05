# Templates animés — LUMA

Site vitrine ultra animé, pensé pour être filmé en reel (TikTok, Instagram).
HTML / CSS / JS natif : aucun build, aucune installation.

| Template | Sujet | Effets phares | Dossier |
|---|---|---|---|
| **Yuzu** (ex-LUMA) | Boisson pétillante | Canette 3D avec condensation, ouverture de la canette, vue rayons X du liquide, vague de couleur à chaque goût, pluie de canettes des avis, étiquette déroulée en pied de page | [`luma-template/`](luma-template/) |

## Lancer en local

```powershell
python -m http.server 4818 --directory luma-template
```

Puis ouvre http://127.0.0.1:4818

Le [README de LUMA](luma-template/README.md) détaille les sections, le mode reel (touche **R**), les conseils de tournage et la personnalisation.

## Travailler à deux : `npm run synchro`

Chacun lance la synchro sur son PC, et vos dossiers restent identiques tout seuls :

```powershell
npm run synchro
```

- **Tu enregistres un fichier** : 1,5 s plus tard il part sur GitHub (`↑ Envoyé : …`).
- **Ton collègue enregistre** : ses modifications arrivent dans ton dossier en 5 s environ (`↓ Reçu de … : …`). Appuie sur F5 dans le navigateur pour les voir.
- **Vous modifiez la même ligne au même moment** : la synchro le signale (`⚠ Conflit`) et met les deux versions dans le fichier, entre `<<<<<<<` et `>>>>>>>`. Garde la bonne, supprime les lignes de marqueurs, enregistre : ça repart tout seul.
- **Ctrl+C** pour arrêter. Tout l'historique reste sur GitHub : rien n'est perdu.

### Première fois sur un nouveau PC

1. Installer [Git](https://git-scm.com/downloads) et [Node.js](https://nodejs.org) (version 18 ou plus).
2. Accepter l'invitation au dépôt (reçue par e-mail ou sur github.com).
3. Récupérer le projet, puis lancer la synchro :
   ```powershell
   git clone https://github.com/Zepeck7/templates-animes.git
   ```
   ```powershell
   cd templates-animes
   ```
   ```powershell
   npm run synchro
   ```
4. Au premier envoi, Git ouvre une fenêtre de connexion à GitHub : connecte-toi une fois, c'est retenu. (Si [GitHub CLI](https://cli.github.com) est installé et connecté, la synchro l'utilise directement.)

Rien à installer avec `npm install` : le script n'a aucune dépendance. Réglage possible : `SYNCHRO_INTERVALLE` (secondes entre deux vérifications, 5 par défaut).

## Technique

- [GSAP 3.13](https://gsap.com) + ScrollTrigger, [Lenis](https://lenis.darkroom.engineering) (smooth scroll), [Three.js r149](https://threejs.org) pour la canette 3D
- Bibliothèques et polices chargées depuis des CDN : il faut une connexion internet
