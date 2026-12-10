# SmartPrep — moteur Python (FastAPI + scikit-learn)

Ce dossier contient le moteur de prétraitement Python historique et son API REST.
Il est **indépendant** de l'application web principale (React + Express, à la racine du dépôt),
qui embarque son propre moteur TypeScript dans `src/engine/`.

```
python/
├── backend/api.py        API FastAPI : upload CSV → analyse → entraînement → rapport → export ZIP
├── preprocessing/        Détection de types, recommandations, transformateurs scikit-learn
├── reporting/            Génération des rapports JSON / CSV / HTML
├── tests/                Tests pytest (dont tests/test_api.py, bout-en-bout de l'API)
├── main.py               Lance l'API sur http://127.0.0.1:8000
├── pytest.ini
└── requirements.txt
```

## Installation (Windows / PowerShell)

Depuis la **racine du dépôt** :

```powershell
py -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r python\requirements.txt
```

## Lancer l'API

```powershell
cd python
..\.venv\Scripts\python.exe main.py
```

Documentation interactive : http://127.0.0.1:8000/docs

| Méthode | Route | Rôle |
|---|---|---|
| GET  | `/api/health` | Sonde de vie |
| POST | `/api/upload` | Import d'un CSV (≤ 30 Mo), profil par colonne |
| GET  | `/api/{sid}/analysis` | Profil + recommandations heuristiques |
| POST | `/api/{sid}/run` | Split train/test, pipeline, entraînement (RF / linéaire), tuning optionnel |
| GET  | `/api/{sid}/report` | Rapport HTML des transformations réellement appliquées |
| GET  | `/api/{sid}/export` | ZIP : rapport JSON, pipeline joblib, features transformées |

## Tests

```powershell
cd python
..\.venv\Scripts\python.exe -m pytest
```

## Limites et précautions

- Sessions stockées en mémoire, sans authentification ni persistance : usage local uniquement.
- Les transformations sont ajustées sur le jeu **train** uniquement ; le CSV de features exporté couvre toutes les lignes et sert à l'inspection, pas à l'évaluation.
- Les recommandations sont heuristiques ; vérifiez-les sur vos données réelles (dates notamment, parsées avec `dayfirst=True`).
- Ne chargez jamais un fichier `.joblib` provenant d'une source non fiable.
