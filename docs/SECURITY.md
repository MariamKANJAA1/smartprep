# Politique de Sécurité — SmartPrep AI (Exigence 18)

Ce document détaille les mesures et mécanismes de cybersécurité intégrés au sein de l'application **SmartPrep AI**.

---

## 1. Protections Implémentées

### 1.1 Sécurité de l'Ingestion des Fichiers
- **Whitelist Stricte des Extensions** : Seuls les formats tabulaires structurés sont autorisés (`.csv`, `.tsv`, `.txt`, `.xlsx`, `.xls`, `.json`). Tout format exécutable (`.exe`, `.sh`, `.bat`) ou non structuré (`.pdf`, `.png`, `.mp3`) est formellement bloqué dès l'entrée avec un message d'explication.
- **Vérification des Noms de Fichiers & Path Traversal** : Les caractères nuls (`\0`), séquences de remontée de répertoires (`../`, `..\\`) et caractères non alphanumériques sont rejetés ou assainis via `sanitizeFileName`.
- **Limitation de Taille de Fichier** : Plafond strict à 50 Mo par fichier afin d'éviter l'épuisement mémoire (Denial of Service - DoS).
- **Protection contre les Macros Excel** : Le parsing des fichiers `.xlsx` et `.xls` est effectué via `SheetJS` en mode données pures, interdisant toute exécution de macro Visual Basic (VBA).

### 1.2 Protection contre les Injections de Formules (CSV / DDE Injection)
- Lors de l'exportation vers CSV ou Excel, les cellules textuelles commençant par des caractères d'exécution de tableurs (`=`, `+`, `-`, `@`, `\t`, `\r`) sont automatiquement désarmées en préfixant une apostrophe `'`.
- Les valeurs numériques légitimes (comme les montants négatifs) sont préservées intactes sans altérer le pipeline ML.

### 1.3 Sécurité des Endpoints & de l'API REST
- **Validation Stricte des Schémas** : Les requêtes entrantes vers `/api/predict` sont validées : tableau `records` (ou objet `data` / `record`) non vide, chaque enregistrement doit être un objet JSON, lots plafonnés à 1000 enregistrements (HTTP 413 au-delà).
- **Erreurs JSON homogènes** : un corps JSON malformé renvoie `400 Corps JSON invalide.` et toute route `/api/*` inconnue renvoie un `404` JSON, sans fuite de pile d'exécution.
- **Proxy Gemini borné** : messages limités à 8000 caractères, historique de conversation filtré (rôles `user` / `model` uniquement, 10 derniers tours), erreurs amont renvoyées en `502`.
- **Headers de Sécurité HTTP** :
  - `X-Content-Type-Options: nosniff`
  - `X-Frame-Options: SAMEORIGIN`
  - `X-XSS-Protection: 1; mode=block`
  - `Referrer-Policy: strict-origin-when-cross-origin`
- **Isolation des Sessions** : Chaque projet ou dataset importé génère un identifiant sécurisé aléatoire (`proj_[16 chars]`) garantissant la non-collision et l'absence de fuite entre sessions.

### 1.4 Protection des Modèles et Fichiers Joblib (Section 18.5)
- Aucun fichier de modèle arbitraire fourni par un tiers non audité n'est exécuté sans contrôle.
- Les pipelines de prédiction générés par SmartPrep AI sont encapsulés avec métadonnées de version pour garantir une reproductibilité hermétique.

### 1.5 Masquage des Données Sensibles
- Les clés d'API et mots de passe sont automatiquement masqués dans les messages de diagnostic et logs système via `maskSensitiveData`.
- La clé Gemini API (`GEMINI_API_KEY`) réside exclusivement sur le serveur backend Express et n'est jamais transmise au navigateur ni injectée dans les bundles JavaScript client.

---

## 2. Variables d'Environnement Requises

| Variable | Description | Emplacement |
|---|---|---|
| `GEMINI_API_KEY` | Clé d'API Google AI Studio pour le Mentor Data Science | `.env` côté serveur (jamais exposé au client) |
| `PORT` | Port d'écoute du serveur Node/Express (défaut : 3000) | Environnement système |
| `NODE_ENV` | Mode d'exécution (`development` ou `production`) | Environnement système |

---

## 3. Bonnes Pratiques de Déploiement

1. **HTTPS Obligatoire en Production** : Déployer systématiquement l'application derrière un proxy inverse SSL (ex: Nginx, Cloudflare, ou Google Cloud Run) afin de chiffrer les données en transit.
2. **Exclusion des Secrets de Git** : S'assurer que le fichier `.env` figure dans `.gitignore` et que seules les variables modèles sans secrets soient documentées dans `.env.example`.
3. **Politique de Rétention des Données** : Les fichiers temporaires d'importation doivent être purgés automatiquement après 24 heures d'inactivité de session.
