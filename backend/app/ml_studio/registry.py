"""Extensible algorithm registry. New estimators only add a registry entry."""
from __future__ import annotations

from typing import Any
from fastapi import HTTPException
from sklearn.neighbors import KNeighborsClassifier, KNeighborsRegressor
from sklearn.tree import DecisionTreeClassifier, DecisionTreeRegressor


def algorithm_catalog() -> list[dict[str, Any]]:
    return [
        {"id": "knn", "name": "K-Nearest Neighbors", "tasks": ["classification", "regression"], "hyperparameters": ["n_neighbors", "weights", "metric", "algorithm"]},
        {"id": "decision_tree", "name": "Decision Tree", "tasks": ["classification", "regression"], "hyperparameters": ["criterion", "max_depth", "min_samples_split", "min_samples_leaf", "random_state"]},
    ]


def build_estimator(algorithm: str, task: str, params: dict[str, Any], train_rows: int):
    if algorithm == "knn":
        allowed = {"n_neighbors", "weights", "metric", "algorithm", "p", "leaf_size"}
        unknown = set(params) - allowed
        if unknown: raise HTTPException(422, f"Hyperparamètres KNN inconnus : {sorted(unknown)}")
        clean = dict(params)
        neighbors = int(clean.get("n_neighbors", 5))
        if neighbors < 1 or neighbors > train_rows:
            raise HTTPException(422, f"n_neighbors doit être compris entre 1 et {train_rows}.")
        clean["n_neighbors"] = neighbors
        return KNeighborsClassifier(**clean) if task == "classification" else KNeighborsRegressor(**clean)
    if algorithm == "decision_tree":
        allowed = {"criterion", "max_depth", "min_samples_split", "min_samples_leaf", "random_state", "max_features"}
        unknown = set(params) - allowed
        if unknown: raise HTTPException(422, f"Hyperparamètres arbre inconnus : {sorted(unknown)}")
        clean = dict(params)
        if clean.get("max_depth") is not None and (not isinstance(clean["max_depth"], int) or clean["max_depth"] < 1):
            raise HTTPException(422, "max_depth doit être un entier positif.")
        for key in ("min_samples_split", "min_samples_leaf"):
            if key in clean and isinstance(clean[key], int) and clean[key] < (2 if key == "min_samples_split" else 1):
                raise HTTPException(422, f"{key} est invalide.")
        return DecisionTreeClassifier(**clean) if task == "classification" else DecisionTreeRegressor(**clean)
    raise HTTPException(422, "Algorithme non disponible dans cette version.")
