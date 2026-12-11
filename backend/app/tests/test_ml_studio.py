import pandas as pd
import pytest

from backend.app.contracts.models import DatasetConfig, ExperimentRequest, SplitConfig
from backend.app.ml_studio.service import train_experiment


def _classification_frame():
    return pd.DataFrame({
        "identifier": range(20), "amount": list(range(20)),
        "segment": ["a", "b"] * 10, "target": [0, 1] * 10,
    })


@pytest.mark.parametrize("algorithm", ["knn", "decision_tree"])
def test_general_algorithms_train_without_identifier_or_target(algorithm):
    request = ExperimentRequest(
        dataset_id="unused", dataset_version=1, algorithm=algorithm,
        config=DatasetConfig(target_column="target", task_type="classification", identifier_columns=["identifier"]),
        split_config=SplitConfig(train_size=.75), cv_folds=2,
    )
    result = train_experiment(_classification_frame(), request)
    assert result["target"] == "target"
    assert "identifier" not in result["features"]
    assert result["train_rows"] + result["test_rows"] == 20
    assert "accuracy" in result["metrics"]


def test_knn_validates_neighbors_against_training_rows():
    request = ExperimentRequest(
        dataset_id="unused", dataset_version=1, algorithm="knn",
        config=DatasetConfig(target_column="target", task_type="classification"),
        hyperparameters={"n_neighbors": 99},
    )
    with pytest.raises(Exception, match="n_neighbors"):
        train_experiment(_classification_frame(), request)
