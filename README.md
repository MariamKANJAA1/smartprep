# SmartPrep AI — Data Science Studio

Plateforme web de préparation de données pour le Machine Learning : profilage statistique,
recommandations explicables par variable, pipeline anti-fuite (SMOTE sur TRAIN uniquement),
entraînement et évaluation de modèles, simulation d'API de prédiction et exports.

![Accueil](docs/screenshots/landing_page.png)

## Démarrage rapide

Prérequis : **Node.js 20+** (testé avec Node 24).

```bash
npm install
cp .env.example .env      # optionnel : renseigner GEMINI_API_KEY pour le Mentor IA
npm run dev               # http://localhost:3000
```

Sans clé Gemini, l'application fonctionne entièrement ; seul le Mentor IA répond en mode hors-ligne.

## Scripts

| Commande | Rôle |
|---|---|
| `npm run dev` | Serveur Express + Vite (rechargement à chaud) |
| `npm run build` | Build de production dans `dist/` (pages chargées à la demande) |
| `npm start` | Sert le build de production (`dist/`) |
| `npm run preview` | `build` puis `start` |
| `npm run typecheck` | Vérification TypeScript (`tsc --noEmit`) — alias `npm run lint` |
| `npm test` | Tests unitaires et d'intégration (moteur, store, serveur) |
| `npm run test:e2e` | Tests navigateur Playwright sur le build de production |
| `npm run test:all` | Typecheck + tests unitaires + e2e |
| `npm run test:py` | Tests du moteur Python, venv activé (voir `python/README.md`) |

Les tests e2e utilisent le **Google Chrome installé** sur la machine. Pour utiliser le Chromium
de Playwright à la place : `npx playwright install chromium` puis `PW_CHANNEL= npm run test:e2e`.

## Structure du projet

```
├── server.ts                 Point d'entrée : API + Vite (dev) ou dist/ (production)
├── server/
│   ├── app.ts                Application Express (health, predict, proxy Gemini) — testable
│   ├── predict.ts            Scoring de l'endpoint /api/predict
│   └── app.test.ts
├── src/
│   ├── App.tsx               Coquille : barre latérale, en-tête, pages chargées à la demande
│   ├── pages/                Un fichier par atelier (Accueil, Profilage, Recommandations, ML…)
│   ├── components/
│   │   ├── ui/               Primitives : PageHeader, StatCard, SegmentedControl, ProgressMeter…
│   │   ├── workspace/        Composants métier : FeatureTable, RecommendationCard…
│   │   └── charts/           Graphiques (Recharts / SVG)
│   ├── engine/               Moteur TypeScript : parsing, profilage, règles, SMOTE, modèles ML
│   ├── store/                État global Zustand (+ tests du parcours complet)
│   └── types/
├── tests/e2e/                Tests Playwright (parcours, toutes les pages, responsive)
├── python/                   Moteur Python historique (FastAPI + scikit-learn), indépendant
├── docs/                     SECURITY.md, captures d'écran
└── public/assets/            Logos et médias
```

## Parcours dans l'application

1. **Import** — CSV, TSV, TXT, Excel ou JSON (≤ 50 Mo), ou l'un des 7 datasets de démonstration.
2. **Profilage & qualité** — types détectés (corrigeables), distributions, outliers IQR, corrélations.
3. **Recommandations** — une règle explicable par variable, avec alternatives et aperçu avant/après.
4. **Préparation** — imputation, encodage, scaling, ingénierie de variables, ajustés sur TRAIN seul.
5. **Split & SMOTE** — rééquilibrage appliqué au jeu d'entraînement uniquement.
6. **Entraînement & évaluation** — 7 modèles comparés, matrice de confusion, ROC / PR, importances.
7. **Livrables** — rapports, exports CSV/XLSX assainis, script `predict.py`, registre de modèles.

> Les datasets de démonstration sont synthétiques et volontairement très séparables (ex. fraude :
> montants > 12 000 contre < 2 850). Des scores parfaits sur ces données sont attendus et ne
> traduisent pas une fuite de données.

## Variables d'environnement

| Variable | Rôle | Défaut |
|---|---|---|
| `GEMINI_API_KEY` | Active le Mentor IA (côté serveur uniquement) | — |
| `PORT` | Port HTTP | `3000` |
| `NODE_ENV` | `production` équivaut à `npm start` | `development` |

## Sécurité

Voir [`docs/SECURITY.md`](docs/SECURITY.md) : liste blanche des formats, anti path-traversal,
neutralisation des injections de formules CSV/Excel, en-têtes HTTP, isolation de la clé Gemini.
La page **Système → Sécurité** de l'application exécute ces protections en direct.
# smartprep
