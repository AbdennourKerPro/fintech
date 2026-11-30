# fintech

Outil personnel pour investir en bourse chaque mois et retirer ses gains au rythme choisi.
Publié sur [fin.abdennour.tech](https://fin.abdennour.tech).

- Conception (features et parcours) et plan technique : documents du projet.
- Mise en route : [docs/SETUP.md](docs/SETUP.md).

## Stack

React 18 + Vite + TypeScript, Tailwind CSS, PWA installable sur iPhone, Supabase (connexion par
code e-mail), publication GitHub Pages via GitHub Actions.

## Commandes

```bash
npm install
npm run dev     # développement
npm test        # tests (Vitest)
npm run build   # build de production dans dist/ (avec 404.html pour la navigation)
```

## Avancement

- [x] Phase 1 : socle (publication, domaine, connexion, accueil)
- [x] Phase 2 : profil, répartition et plateformes avec tarifs vérifiés
- [x] Phase 3 : ouverture des comptes (guides pas à pas et suivi)
- [x] Phase 4 : point du mois, premier achat guidé et rappel par e-mail
- [ ] Phase 5 : suivi et bilans
- [ ] Phase 6 : retraits
- [ ] Phase 7 : ajustement du profil

Aide personnelle à la décision, pas un conseil en investissement réglementé.
