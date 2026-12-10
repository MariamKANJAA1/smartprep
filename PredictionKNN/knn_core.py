"""Fonctions communes du projet KNN.

Les caracteristiques sont volontairement limitees a des nombres et la cible a
des etiquettes de classes. Cela rend les calculs faciles a lire et a verifier.
"""

from __future__ import annotations

import csv
import math
from collections import Counter
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from sklearn.neighbors import KNeighborsClassifier
from sklearn.preprocessing import StandardScaler


DEMO_FEATURES = ["poids", "taille"]
DEMO_X = [[51, 167], [62, 182], [69, 176], [64, 173], [65, 172],
          [56, 174], [58, 169], [57, 173], [55, 170]]
DEMO_Y = ["Underweight", "Normal", "Normal", "Normal", "Normal",
          "Underweight", "Normal", "Normal", "Normal"]


class KNNValidationError(ValueError):
    """Erreur lisible affichee a l'utilisateur au lieu d'un traceback."""


SUPPORTED_METRICS = ("euclidean", "manhattan")


@dataclass
class PreparedData:
    feature_names: list[str]
    target_name: str
    X: list[list[float]]
    y: list[str]


def demo_data() -> PreparedData:
    """Retourne une copie du jeu poids-taille pedagogique."""
    return PreparedData(DEMO_FEATURES.copy(), "classe", [row.copy() for row in DEMO_X], DEMO_Y.copy())


def load_csv_file(path: str | Path) -> tuple[list[str], list[dict[str, str]]]:
    """Lit un CSV/TSV avec en-tete sans deviner la cible ni supprimer de lignes."""
    try:
        with open(path, "r", encoding="utf-8-sig", newline="") as file:
            sample = file.read(4096)
            file.seek(0)
            # csv.Sniffer peut echouer sur un collage avec beaucoup de tabulations vides.
            # Choisir le separateur le plus present reste suffisant pour ce lecteur simple.
            delimiter = max((",", ";", "\t"), key=sample.count)
            reader = csv.reader(file, delimiter=delimiter)
            raw_header = next(reader, None)
            if raw_header is None:
                raise KNNValidationError("Le fichier CSV doit contenir une ligne d'en-tetes.")
            # Les exports de tableur contiennent parfois des dizaines de colonnes vides finales.
            # Elles sont acceptees seulement si elles ne contiennent aucune donnee.
            named_indexes = [index for index, name in enumerate(raw_header) if name.strip()]
            columns = [raw_header[index].strip() for index in named_indexes]
            if not all(columns) or len(set(columns)) != len(columns):
                raise KNNValidationError("Les noms de colonnes doivent etre uniques et non vides.")
            rows = []
            for line_number, raw_row in enumerate(reader, start=2):
                if not any(cell.strip() for cell in raw_row):
                    continue
                for index, value in enumerate(raw_row):
                    if index not in named_indexes and value.strip():
                        raise KNNValidationError(f"Ligne {line_number} : une valeur se trouve sous une colonne sans nom.")
                rows.append({name: (raw_row[index] if index < len(raw_row) else "").strip()
                             for name, index in zip(columns, named_indexes)})
    except UnicodeDecodeError as error:
        raise KNNValidationError("Le CSV doit etre encode en UTF-8.") from error
    except OSError as error:
        raise KNNValidationError(f"Impossible de lire le fichier : {error}") from error
    if not rows:
        raise KNNValidationError("Le dataset ne contient aucune observation.")
    return columns, rows


def _as_finite_number(value: Any, label: str) -> float:
    try:
        number = float(value)
    except (TypeError, ValueError) as error:
        raise KNNValidationError(f"La valeur de '{label}' doit etre numerique.") from error
    if not math.isfinite(number):
        raise KNNValidationError(f"La valeur de '{label}' doit etre un nombre fini.")
    return number


def numeric_columns(columns: list[str], rows: list[dict[str, str]]) -> list[str]:
    """Retourne les colonnes dont toutes les valeurs sont des nombres finis."""
    result = []
    for column in columns:
        try:
            for row in rows:
                _as_finite_number(row.get(column, ""), column)
            result.append(column)
        except KNNValidationError:
            pass
    return result


def dataset_profile(columns: list[str], rows: list[dict[str, str]]) -> dict[str, Any]:
    """Produit un bilan non destructif du jeu de donnees pour l'interface."""
    numeric = numeric_columns(columns, rows)
    missing = {name: sum(not row.get(name, "").strip() for row in rows) for name in columns}
    statistics: dict[str, dict[str, float]] = {}
    outliers: dict[str, int] = {}
    for name in numeric:
        values = sorted(_as_finite_number(row[name], name) for row in rows)
        size = len(values)
        mean = sum(values) / size
        median = (values[(size - 1) // 2] + values[size // 2]) / 2
        q1 = values[int((size - 1) * .25)]
        q3 = values[int((size - 1) * .75)]
        iqr = q3 - q1
        lower, upper = q1 - 1.5 * iqr, q3 + 1.5 * iqr
        statistics[name] = {"min": values[0], "max": values[-1], "mean": mean, "median": median, "q1": q1, "q3": q3}
        outliers[name] = sum(value < lower or value > upper for value in values)
    return {
        "rows": len(rows), "columns": len(columns), "numeric_columns": numeric,
        "categorical_columns": [name for name in columns if name not in numeric],
        "missing": missing, "statistics": statistics, "outliers": outliers,
    }


def target_candidates(columns: list[str], rows: list[dict[str, str]]) -> list[str]:
    """Suggere d'abord les colonnes categorielle, puis une cible numerique en recours."""
    numeric = set(numeric_columns(columns, rows))
    usable = [column for column in columns
              if len({row.get(column, "") for row in rows if row.get(column, "")}) >= 2]
    categorical = [column for column in usable if column not in numeric]
    # Une cible de classification est en general categorielle (ex. Class),
    # contrairement a Weight ou Height. Une cible numerique reste possible
    # seulement si le fichier ne contient aucune colonne categorielle.
    return categorical or usable


def class_counts(rows: list[dict[str, str]], target_name: str) -> Counter[str]:
    if not target_name:
        raise KNNValidationError("Veuillez selectionner une colonne cible.")
    labels = [row.get(target_name, "").strip() for row in rows]
    if any(not label for label in labels):
        raise KNNValidationError(f"La cible '{target_name}' contient une valeur manquante.")
    return Counter(labels)


def prepare_data(rows: list[dict[str, str]], columns: list[str], target_name: str,
                 feature_names: list[str], required_feature_count: int | None = None) -> PreparedData:
    """Valide puis transforme les lignes CSV en X (nombres) et y (classes)."""
    if not rows:
        raise KNNValidationError("Le dataset ne contient aucune observation.")
    if target_name not in columns:
        raise KNNValidationError("La colonne cible selectionnee n'existe pas dans le dataset.")
    if not feature_names:
        raise KNNValidationError("Selectionnez au moins une caracteristique numerique.")
    if required_feature_count is not None and len(feature_names) != required_feature_count:
        raise KNNValidationError(
            f"Cette classification exige exactement {required_feature_count} caracteristiques numeriques."
        )
    if len(feature_names) != len(set(feature_names)) or any(name not in columns for name in feature_names):
        raise KNNValidationError("Les caracteristiques selectionnees sont invalides.")
    if target_name in feature_names:
        raise KNNValidationError("La colonne cible ne peut pas etre une caracteristique.")
    counts = class_counts(rows, target_name)
    if len(counts) < 2:
        raise KNNValidationError("La cible doit contenir au moins deux classes.")
    X = []
    y = []
    for line_number, row in enumerate(rows, start=2):
        try:
            X.append([_as_finite_number(row[name], name) for name in feature_names])
        except KNNValidationError as error:
            raise KNNValidationError(f"Ligne {line_number} : {error}") from error
        y.append(row[target_name].strip())
    return PreparedData(feature_names.copy(), target_name, X, y)


def validate_k(k: int, observation_count: int) -> int:
    if isinstance(k, bool) or not isinstance(k, int) or k < 1:
        raise KNNValidationError("k doit etre un entier positif.")
    if k > observation_count:
        raise KNNValidationError("k ne peut pas depasser le nombre d'observations.")
    return k


def validate_metric(metric: str) -> str:
    if metric not in SUPPORTED_METRICS:
        raise KNNValidationError("Metrique invalide. Choisissez euclidean ou manhattan.")
    return metric


def distance_euclidienne(point1: list[float], point2: list[float]) -> float:
    if len(point1) != len(point2) or not point1:
        raise KNNValidationError("Les deux points doivent avoir le meme nombre de caracteristiques.")
    return math.sqrt(sum((a - b) ** 2 for a, b in zip(point1, point2)))


def distance(point1: list[float], point2: list[float], metric: str = "euclidean") -> float:
    """Distance partagee par l'implementation pedagogique et scikit-learn."""
    validate_metric(metric)
    if len(point1) != len(point2) or not point1:
        raise KNNValidationError("Les deux points doivent avoir le meme nombre de caracteristiques.")
    if metric == "manhattan":
        return sum(abs(a - b) for a, b in zip(point1, point2))
    return distance_euclidienne(point1, point2)


def validate_observation(values: list[Any], expected_size: int) -> list[float]:
    if len(values) != expected_size:
        raise KNNValidationError("Le nombre de valeurs ne correspond pas aux caracteristiques selectionnees.")
    return [_as_finite_number(value, f"caracteristique {index + 1}") for index, value in enumerate(values)]


def standardize_data(data: PreparedData, values: list[Any]) -> tuple[PreparedData, list[float], StandardScaler]:
    """Apprend une standardisation sur X puis applique la meme transformation au point."""
    point = validate_observation(values, len(data.feature_names))
    scaler = StandardScaler()
    scaled_X = scaler.fit_transform(data.X).tolist()
    scaled_point = scaler.transform([point])[0].tolist()
    scaled_data = PreparedData(data.feature_names.copy(), data.target_name, scaled_X, data.y.copy())
    return scaled_data, scaled_point, scaler


def rank_observations(data: PreparedData, values: list[Any], metric: str = "euclidean") -> list[dict[str, Any]]:
    """Calcule puis classe toutes les distances, pour expliquer chaque etape du KNN."""
    point = validate_observation(values, len(data.feature_names))
    ranked = []
    for index, (row, label) in enumerate(zip(data.X, data.y)):
        differences = [value - reference for value, reference in zip(point, row)]
        ranked.append({"index": index, "values": row, "label": label,
                       "differences": differences,
                       "distance": distance(point, row, metric)})
    return sorted(ranked, key=lambda item: (item["distance"], item["index"]))


def predict_manual(data: PreparedData, values: list[Any], k: int,
                   metric: str = "euclidean") -> tuple[str, list[dict[str, Any]], Counter[str]]:
    """KNN explicite : classement, voisins, vote. Egalite : voisin le plus proche."""
    k = validate_k(k, len(data.X))
    neighbors = rank_observations(data, values, metric)[:k]
    votes = Counter(item["label"] for item in neighbors)
    # Deterministe : plus de votes, puis premiere apparition parmi les voisins tries.
    prediction = min(votes, key=lambda label: (-votes[label], next(i for i, n in enumerate(neighbors) if n["label"] == label)))
    return prediction, neighbors, votes


def build_sklearn_model(data: PreparedData, k: int, metric: str = "euclidean") -> KNeighborsClassifier:
    validate_k(k, len(data.X))
    model = KNeighborsClassifier(n_neighbors=k, metric=validate_metric(metric))
    model.fit(data.X, data.y)
    return model


def predict_sklearn(data: PreparedData, values: list[Any], k: int,
                    model: KNeighborsClassifier | None = None, metric: str = "euclidean") -> str:
    point = validate_observation(values, len(data.feature_names))
    model = model or build_sklearn_model(data, k, metric)
    return str(model.predict([point])[0])
