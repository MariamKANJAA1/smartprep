"""Small filesystem repository for immutable dataset versions and experiments."""
from __future__ import annotations

import json
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import pandas as pd
from fastapi import HTTPException

ROOT = Path(__file__).resolve().parents[3] / "data" / "datasets"


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


def _version_dir(dataset_id: str, version: int) -> Path:
    return ROOT / dataset_id / "versions" / str(version)


def _read_manifest(dataset_id: str, version: int) -> dict[str, Any]:
    path = _version_dir(dataset_id, version) / "manifest.json"
    if not path.exists():
        raise HTTPException(404, "Version de dataset introuvable.")
    return json.loads(path.read_text(encoding="utf-8"))


def create_dataset(name: str, dataframe: pd.DataFrame, source: str) -> dict[str, Any]:
    dataset_id = f"ds_{uuid.uuid4().hex}"
    version = 1
    directory = _version_dir(dataset_id, version)
    directory.mkdir(parents=True, exist_ok=False)
    dataframe.to_pickle(directory / "data.pkl")
    manifest = {
        "dataset_id": dataset_id,
        "dataset_version": version,
        "name": name,
        "source": source,
        "created_at": _now(),
        "rows": int(len(dataframe)),
        "columns": [str(c) for c in dataframe.columns],
        "published": False,
    }
    (directory / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    return manifest


def load_dataset(dataset_id: str, version: int) -> tuple[pd.DataFrame, dict[str, Any]]:
    manifest = _read_manifest(dataset_id, version)
    path = _version_dir(dataset_id, version) / "data.pkl"
    if not path.exists():
        raise HTTPException(500, "Le contenu du dataset est indisponible.")
    return pd.read_pickle(path), manifest


def update_manifest(dataset_id: str, version: int, values: dict[str, Any]) -> dict[str, Any]:
    """Only an unpublished draft may be changed in place."""
    manifest = _read_manifest(dataset_id, version)
    if manifest.get("published"):
        raise HTTPException(409, "Une version publiée est immuable; créez une nouvelle publication.")
    manifest.update(values)
    path = _version_dir(dataset_id, version) / "manifest.json"
    path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    return manifest


def publish_version(dataset_id: str, source_version: int, values: dict[str, Any]) -> dict[str, Any]:
    """Create an immutable publication while retaining payload and source lineage."""
    frame, source = load_dataset(dataset_id, source_version)
    versions = _version_dir(dataset_id, source_version).parent
    numbers = [int(p.name) for p in versions.iterdir() if p.is_dir() and p.name.isdigit()]
    version = max(numbers, default=0) + 1
    directory = _version_dir(dataset_id, version)
    directory.mkdir(parents=True, exist_ok=False)
    frame.to_pickle(directory / "data.pkl")
    manifest = {**source, **values, "dataset_version": version, "published": True,
                "published_at": _now(), "parent_version": source_version}
    (directory / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    return manifest


def save_experiment(dataset_id: str, version: int, payload: dict[str, Any]) -> dict[str, Any]:
    experiment_id = f"exp_{uuid.uuid4().hex}"
    directory = _version_dir(dataset_id, version) / "experiments"
    directory.mkdir(parents=True, exist_ok=True)
    payload = {**payload, "experiment_id": experiment_id, "created_at": _now()}
    (directory / f"{experiment_id}.json").write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    return payload


def load_experiment(dataset_id: str, version: int, experiment_id: str) -> dict[str, Any]:
    path = _version_dir(dataset_id, version) / "experiments" / f"{experiment_id}.json"
    if not path.exists():
        raise HTTPException(404, "Expérience introuvable.")
    return json.loads(path.read_text(encoding="utf-8"))


def save_experiment_model(dataset_id: str, version: int, experiment_id: str, model: Any) -> None:
    import joblib
    directory = _version_dir(dataset_id, version) / "experiments"
    joblib.dump(model, directory / f"{experiment_id}.joblib")


def load_experiment_model(dataset_id: str, version: int, experiment_id: str) -> Any:
    import joblib
    path = _version_dir(dataset_id, version) / "experiments" / f"{experiment_id}.joblib"
    if not path.exists(): raise HTTPException(409, "Le modèle entraîné est indisponible.")
    return joblib.load(path)
