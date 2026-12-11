from __future__ import annotations

import io
from pathlib import Path
import pandas as pd
from fastapi import APIRouter, File, HTTPException, UploadFile

from ..contracts.models import PublishRequest
from ..core.profiling import profile_dataframe
from ..core.storage import create_dataset, load_dataset, publish_version

router = APIRouter(prefix="/api/smartprep", tags=["SmartPrep AI"])
ALLOWED_EXTENSIONS = {".csv", ".xls", ".xlsx"}
MAX_UPLOAD_BYTES = 50 * 1024 * 1024


@router.post("/datasets")
async def import_dataset(file: UploadFile = File(...)):
    suffix = Path(file.filename or "").suffix.lower()
    if suffix not in ALLOWED_EXTENSIONS:
        raise HTTPException(415, "Format invalide : CSV, XLS et XLSX sont acceptés.")
    content = await file.read()
    if not content or len(content) > MAX_UPLOAD_BYTES:
        raise HTTPException(413, "Fichier vide ou supérieur à 50 Mo.")
    try:
        if suffix == ".csv":
            dataframe = pd.read_csv(io.BytesIO(content), sep=None, engine="python")
        else:
            dataframe = pd.read_excel(io.BytesIO(content))
    except Exception as exc:
        raise HTTPException(422, f"Dataset illisible : {exc}") from exc
    if dataframe.empty or not len(dataframe.columns):
        raise HTTPException(422, "Le dataset doit contenir au moins une ligne et une colonne.")
    if dataframe.columns.duplicated().any():
        raise HTTPException(422, "Les noms de colonnes doivent être uniques.")
    manifest = create_dataset(file.filename or "dataset", dataframe, "smartprep_import")
    return {**manifest, "profile": profile_dataframe(dataframe)}


@router.get("/datasets/{dataset_id}/versions/{version}")
def get_dataset(dataset_id: str, version: int):
    dataframe, manifest = load_dataset(dataset_id, version)
    return {**manifest, "profile": profile_dataframe(dataframe)}


@router.post("/datasets/{dataset_id}/versions/{version}/publish")
def publish_dataset(dataset_id: str, version: int, request: PublishRequest):
    dataframe, _ = load_dataset(dataset_id, version)
    columns = set(map(str, dataframe.columns))
    if request.config.learning_mode != "supervised":
        raise HTTPException(422, "ML Studio ne prend actuellement en charge que les publications supervisées.")
    if not request.config.target_column or request.config.target_column not in columns:
        raise HTTPException(422, "Une variable cible valide est requise pour le mode supervisé.")
    if not request.config.task_type:
        raise HTTPException(422, "Le type de tâche est requis pour le mode supervisé.")
    invalid_identifiers = set(request.config.identifier_columns) - columns
    if invalid_identifiers:
        raise HTTPException(422, f"Colonnes identifiantes inconnues : {sorted(invalid_identifiers)}")
    profile = profile_dataframe(dataframe)
    feature_metadata = [f for f in profile["features"] if f["name"] not in request.config.identifier_columns and f["name"] != request.config.target_column]
    validation = {"status": "ready_for_ml", "errors": [], "warnings": []}
    if len(feature_metadata) == 0:
        validation = {"status": "invalid", "errors": ["Aucune feature disponible après exclusion."], "warnings": []}
    supported = {"drop_column", "median_imputation", "mean_imputation", "mode_imputation", "constant_imputation", "standard_scaler", "minmax_scaler", "robust_scaler", "one_hot_encode", "frequency_encode", "ordinal_encode", "binary_encode"}
    invalid_operations = [op.operation for op in request.recipe.operations if op.status in {"accepted", "applied"} and op.operation not in supported]
    if invalid_operations:
        raise HTTPException(422, f"Opérations de recette non prises en charge : {sorted(set(invalid_operations))}")
    manifest = publish_version(dataset_id, version, {
        "published": validation["status"] == "ready_for_ml", "config": request.config.model_dump(),
        "preparation_recipe": request.recipe.model_dump(), "split_config": request.split_config.model_dump(),
        "feature_metadata": feature_metadata, "validation": validation,
    })
    return manifest
