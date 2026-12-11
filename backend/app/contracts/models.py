"""Stable, UI-agnostic API contracts shared by SmartPrep and ML Studio."""
from __future__ import annotations

from typing import Any, Literal
from pydantic import BaseModel, Field

TaskType = Literal["classification", "regression"]


class DatasetConfig(BaseModel):
    learning_mode: Literal["supervised", "unsupervised"] = "supervised"
    task_type: TaskType | None = None
    target_column: str | None = None
    identifier_columns: list[str] = Field(default_factory=list)


class PreparationOperation(BaseModel):
    feature: str
    operation: str
    status: Literal["detected", "recommended", "accepted", "ignored", "applied"] = "recommended"
    parameters: dict[str, Any] = Field(default_factory=dict)


class PreparationRecipe(BaseModel):
    version: int = 1
    operations: list[PreparationOperation] = Field(default_factory=list)


class SplitConfig(BaseModel):
    strategy: Literal["random", "stratified", "chronological", "group"] = "stratified"
    train_size: float = Field(default=0.8, gt=0.05, lt=0.95)
    random_state: int = 42
    group_column: str | None = None
    chronological_column: str | None = None


class PublishRequest(BaseModel):
    config: DatasetConfig
    recipe: PreparationRecipe = Field(default_factory=PreparationRecipe)
    split_config: SplitConfig = Field(default_factory=SplitConfig)


class ExperimentRequest(BaseModel):
    dataset_id: str
    dataset_version: int
    algorithm: Literal["knn", "decision_tree"]
    config: DatasetConfig
    split_config: SplitConfig = Field(default_factory=SplitConfig)
    hyperparameters: dict[str, Any] = Field(default_factory=dict)
    cv_folds: int = Field(default=0, ge=0, le=10)
    use_smote: bool = False
