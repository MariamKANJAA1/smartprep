# PredictionKNN

Application desktop pedagogique de classification KNN (K-Nearest Neighbors). **PredictionKNN Pro** compare une implementation manuelle, lisible et detaillee, a `scikit-learn`, avec le meme jeu de donnees, le meme ordre de features, le meme `k`, la meme metrique et le meme pretraitement.

> Le jeu poids-taille est une demonstration d'algorithme, pas un outil de diagnostic medical.

## Fichiers

```text
PredictionKNN/
├── prediction_knn.ipynb       # cours executable pas a pas
├── knn_core.py                # moteur partage (CSV, validation, KNN)
├── application_tkinter.py     # interface graphique generique
├── api_knn.py                 # API HTTP locale
├── tester_api.py              # client HTTP de demonstration
├── requirements.txt
├── README.md
└── examples/
    ├── poids_taille.csv
    └── fleurs.csv
```

## Installation sous Windows

Dans PowerShell, placez-vous dans le dossier du projet puis creez un environnement virtuel :

```powershell
cd PredictionKNN
py -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
```

Si PowerShell bloque l'activation, utilisez temporairement `Set-ExecutionPolicy -Scope Process Bypass`, puis relancez la commande d'activation. Tkinter fait partie de Python pour Windows : il ne s'installe pas avec `pip`.

## Notebook pedagogique

```powershell
jupyter notebook prediction_knn.ipynb
```

Executez les cellules dans l'ordre. Avec `poids=57`, `taille=170` et `k=3`, les voisins sont `(58, 169)` a environ `1.414`, `(55, 170)` a `2`, `(57, 173)` a `3`. Les deux implementations retournent `Normal`.

Le graphique SVG garde la meme echelle sur les deux axes ; modifiez `poids`, `taille` ou `k`, puis reexecutez les cellules de calcul et de visualisation.

## Application graphique

```powershell
python application_tkinter.py
```

L'application est organisee autour d'une sidebar fixe et de dix pages :
**Dashboard**, **Import Dataset**, **Data Explorer**, **Configuration**, **KNN
Manual**, **KNN Visualization**, **Scikit-learn**, **Model Comparison**, **API**
et **About Project**. Chaque page de contenu utilise un defilement vertical ;
les tableaux ont leurs propres scrollbars horizontale et verticale.

La configuration desktop exige exactement cinq features numeriques. Leur ordre
est visible et modifiable, puis est reutilise a l'identique par les deux
implementations. Les metriques `euclidean` et `manhattan` sont disponibles. La
page **KNN Manual** expose les distances, le classement, les voisins et le vote
en cinq etapes. **Data Explorer** fournit un apercu, les statistiques, les
distributions de classes et une detection informative des valeurs atypiques
(IQR), sans supprimer de donnees.

### Mode cinq features et standardisation

Le logiciel demande un dataset ayant au moins cinq colonnes numeriques en plus
de la cible. Il preselectionne les cinq premieres puis permet de les retirer,
ajouter et reordonner. Une classification reste desactivee tant que les cinq
features ne sont pas selectionnees.

L'option **Standardiser les features** est desactivee par defaut. Lorsqu'elle
est cochee, `StandardScaler` apprend moyenne et ecart-type sur les observations
d'entrainement puis applique la meme transformation au nouvel individu, dans le
KNN manuel comme dans Scikit-learn. Le graphique reste affiche en valeurs brutes.
Essayez `examples/sante_5_features.csv` avec : `Age=30`, `Weight=70`,
`Height=173`, `BloodPressure=119`, `Glucose=93` et `k=3`.

1. Cliquez sur **Charger un fichier CSV** (essayez `examples/poids_taille.csv`).
2. Choisissez la colonne cible. L'application suggere les colonnes ayant au moins deux valeurs distinctes, mais vous gardez le choix final.
3. Cochez une ou plusieurs caracteristiques numeriques puis cliquez sur **Mettre a jour les champs**.
4. Saisissez `k`, les valeurs de la nouvelle observation et cliquez sur **Predire**.

Les champs sont generes d'apres les caracteristiques choisies : aucun nom de colonne n'est impose. Les caracteristiques doivent etre numeriques, finies et sans valeur manquante. La cible doit etre une classe textuelle ou numerique representee comme etiquette et contenir au moins deux classes.

Essayez aussi `examples/fleurs.csv`, choisissez `classe`, conservez les trois caracteristiques, puis saisissez par exemple `5.2`, `2.0`, `6.4`.

## API locale

L'API utilise par defaut le jeu pedagogique, sur `127.0.0.1:8000` :

```powershell
python api_knn.py
```

Deux routes `POST` sont disponibles :

```text
/api/predire/manuelle
/api/predire/sklearn
```

Exemple de corps JSON :

```json
{"poids": 57, "taille": 170}
```

Reponse :

```json
{"classe": "Normal"}
```

Pour configurer une autre base (le chemin est choisi seulement au demarrage, jamais par un client HTTP) :

```powershell
python api_knn.py --csv examples/sante_5_features.csv --target Class --features Age,Weight,Height,BloodPressure,Glucose --k 3 --metric euclidean --standardize --port 8001
```

Les champs JSON doivent alors correspondre exactement aux caracteristiques configurees. Ajoutez `--standardize` pour appliquer `StandardScaler` aux observations configurees et aux requetes, de facon identique dans les deux routes. `--metric` accepte `euclidean` ou `manhattan`. Une entree invalide retourne HTTP 400 et un objet JSON `{"erreur": "..."}` ; aucune trace interne n'est exposee.

## Tests

Depuis `PredictionKNN/` :

```powershell
python -m unittest -v test_knn_core.py
```

Les tests couvrent notamment l'import, le contrat de cinq features, les
distances, le tri, K invalide, la standardisation, les deux metriques et la
concordance entre l'implementation manuelle et scikit-learn.

## Client de test API

Dans un autre terminal, apres le lancement du serveur :

```powershell
python tester_api.py
python tester_api.py --poids 57 --taille 170 --port 8000
```

Pour une API configuree avec un CSV generique :

```powershell
python tester_api.py --port 8001 --values '{"longueur_petale": 5.2, "largeur_petale": 2.0, "longueur_sepale": 6.4}'
```

## Limites et bonnes pratiques

KNN depend fortement de l'echelle des variables : une variable mesuree en milliers peut dominer la distance. Cette premiere version conserve volontairement les valeurs brutes, sans standardisation cachee, afin de rendre le calcul explicable. Pour un vrai projet, il faudrait choisir un pretraitement explicite, avoir davantage de donnees de qualite, separer entrainement/test et mesurer les performances. Cette application ne gere pas encore les caracteristiques categorielle ni les valeurs manquantes.
