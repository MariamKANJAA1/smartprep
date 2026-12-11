import io
from pathlib import Path
import pandas as pd
from fastapi import APIRouter, File, HTTPException, UploadFile

from ..contracts.models import ExperimentRequest
from ..core.storage import load_dataset, save_experiment, load_experiment, save_experiment_model, load_experiment_model
from pydantic import BaseModel
from ..core.storage import create_dataset
from .registry import algorithm_catalog
from .service import train_experiment

router = APIRouter(prefix="/api/ml", tags=["ML Studio"])


@router.post("/datasets")
async def import_standalone_dataset(file: UploadFile = File(...)):
    """ML Studio standalone import uses the exact same version store as SmartPrep."""
    suffix = Path(file.filename or "").suffix.lower()
    if suffix not in {".csv", ".xls", ".xlsx"}:
        raise HTTPException(415, "Format invalide : CSV, XLS et XLSX sont acceptés.")
    content = await file.read()
    if not content or len(content) > 50 * 1024 * 1024:
        raise HTTPException(413, "Fichier vide ou supérieur à 50 Mo.")
    try:
        frame = pd.read_csv(io.BytesIO(content), sep=None, engine="python") if suffix == ".csv" else pd.read_excel(io.BytesIO(content))
    except Exception as exc:
        raise HTTPException(422, f"Dataset illisible : {exc}") from exc
    if frame.empty or frame.columns.duplicated().any():
        raise HTTPException(422, "Le dataset est vide ou contient des colonnes dupliquées.")
    return create_dataset(file.filename or "dataset", frame, "ml_studio_import")


@router.get("/algorithms")
def get_algorithms():
    return {"algorithms": algorithm_catalog()}


@router.post("/experiments")
def create_experiment(request: ExperimentRequest):
    frame, manifest = load_dataset(request.dataset_id, request.dataset_version)
    if not manifest.get("published") and manifest.get("source") != "ml_studio_import":
        raise HTTPException(409, "La version SmartPrep doit être publiée avant utilisation dans ML Studio.")
    if manifest.get("source") == "smartprep_import":
        if manifest.get("config", {}).get("learning_mode") != "supervised":
            raise HTTPException(422, "La publication SmartPrep doit être supervisée.")
        request.config = request.config.model_validate(manifest["config"])
        request.split_config = request.split_config.model_validate(manifest.get("split_config", request.split_config.model_dump()))
        from ..contracts.models import PreparationRecipe
        recipe = PreparationRecipe.model_validate(manifest.get("preparation_recipe", {}))
    else:
        recipe = None
    result = train_experiment(frame, request, recipe)
    pipeline = result.pop("_pipeline")
    experiment = save_experiment(request.dataset_id, request.dataset_version, {"dataset_id": request.dataset_id, "dataset_version": request.dataset_version, "request": request.model_dump(), "status": "completed", "result": result})
    save_experiment_model(request.dataset_id, request.dataset_version, experiment["experiment_id"], pipeline)
    return experiment


@router.get("/experiments/{experiment_id}")
def get_experiment(experiment_id: str, dataset_id: str, dataset_version: int):
    return load_experiment(dataset_id, dataset_version, experiment_id)


@router.get("/experiments/{experiment_id}/results")
def get_results(experiment_id: str, dataset_id: str, dataset_version: int):
    return load_experiment(dataset_id, dataset_version, experiment_id)["result"]


@router.get("/experiments/{experiment_id}/exports")
def get_exports(experiment_id: str, dataset_id: str, dataset_version: int):
    experiment = load_experiment(dataset_id, dataset_version, experiment_id)
    return {"experiment_id": experiment_id, "format": "json", "result": experiment["result"], "immutable_dataset_version": dataset_version}


@router.post("/experiments/{experiment_id}/train")
def train_existing(experiment_id: str, dataset_id: str, dataset_version: int):
    # Creation currently executes training atomically; this route is intentionally idempotent.
    experiment = load_experiment(dataset_id, dataset_version, experiment_id)
    if experiment["status"] != "completed": raise HTTPException(409, "Expérience non entraînable dans son état actuel.")
    return experiment


class PredictRequest(BaseModel):
    dataset_id: str
    dataset_version: int
    records: list[dict]


@router.post("/experiments/{experiment_id}/predict")
def predict(experiment_id: str, request: PredictRequest):
    if not request.records: raise HTTPException(422, "Au moins un enregistrement est requis.")
    experiment = load_experiment(request.dataset_id, request.dataset_version, experiment_id)
    model = load_experiment_model(request.dataset_id, request.dataset_version, experiment_id)
    frame = pd.DataFrame(request.records)
    required = experiment["result"]["features"]
    missing = sorted(set(required) - set(frame.columns))
    if missing: raise HTTPException(422, f"Features manquantes : {missing}")
    values = model.predict(frame[required]).tolist()
    response = {"predictions": values}
    if experiment["result"]["task_type"] == "classification" and hasattr(model, "predict_proba"):
        response["probabilities"] = model.predict_proba(frame[required]).tolist()
    return response
