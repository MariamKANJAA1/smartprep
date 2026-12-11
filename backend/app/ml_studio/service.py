from __future__ import annotations
from typing import Any
import numpy as np
import pandas as pd
from fastapi import HTTPException
from imblearn.over_sampling import SMOTE
from imblearn.pipeline import Pipeline as ImbPipeline
from sklearn.base import BaseEstimator, TransformerMixin
from sklearn.compose import ColumnTransformer
from sklearn.impute import SimpleImputer
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix, f1_score, mean_absolute_error, mean_squared_error, precision_score, r2_score, recall_score, roc_auc_score
from sklearn.model_selection import GroupShuffleSplit, KFold, StratifiedKFold, cross_validate, train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, RobustScaler, StandardScaler, MinMaxScaler
from ..contracts.models import ExperimentRequest, PreparationRecipe
from .registry import build_estimator

class FiniteValues(BaseEstimator, TransformerMixin):
    def fit(self, X, y=None): return self
    def transform(self, X): return np.where(np.isfinite(np.asarray(X, dtype=float)), X, np.nan)

def _split(X, y, request):
    c = request.split_config
    if c.strategy == "random": return train_test_split(X, y, train_size=c.train_size, random_state=c.random_state)
    if c.strategy == "stratified":
        if request.config.task_type != "classification" or y.value_counts().min() < 2: raise HTTPException(422, "Split stratifié impossible pour cette cible.")
        return train_test_split(X, y, train_size=c.train_size, random_state=c.random_state, stratify=y)
    if c.strategy == "chronological":
        if not c.chronological_column or c.chronological_column not in X: raise HTTPException(422, "chronological_column valide requise.")
        dates = pd.to_datetime(X[c.chronological_column], errors="coerce")
        if dates.isna().any(): raise HTTPException(422, "La colonne chronologique contient des dates invalides.")
        idx, cut = dates.sort_values(kind="stable").index, int(len(X) * c.train_size)
        return X.loc[idx[:cut]], X.loc[idx[cut:]], y.loc[idx[:cut]], y.loc[idx[cut:]]
    if c.strategy == "group":
        if not c.group_column or c.group_column not in X or X[c.group_column].nunique() < 2: raise HTTPException(422, "group_column avec au moins deux groupes requise.")
        a, b = next(GroupShuffleSplit(n_splits=1, train_size=c.train_size, random_state=c.random_state).split(X, y, X[c.group_column]))
        return X.iloc[a], X.iloc[b], y.iloc[a], y.iloc[b]
    raise HTTPException(422, f"Stratégie de split non prise en charge : {c.strategy}")

def _preprocessor(X, recipe, scale_default):
    ops = [o for o in (recipe.operations if recipe else []) if o.status in {"accepted", "applied"}]
    known = {"drop_column", "median_imputation", "mean_imputation", "mode_imputation", "constant_imputation", "standard_scaler", "minmax_scaler", "robust_scaler", "one_hot_encode", "frequency_encode", "ordinal_encode", "binary_encode"}
    unknown = [o.operation for o in ops if o.operation not in known]
    if unknown: raise HTTPException(422, f"Opérations de recette non prises en charge : {sorted(set(unknown))}")
    dropped = {o.feature for o in ops if o.operation == "drop_column"}
    features = [c for c in X.columns if c not in dropped]
    by_col = {o.feature: o for o in ops if o.operation != "drop_column"}
    transforms = []
    for col in features:
        op = by_col.get(col); numeric = pd.api.types.is_numeric_dtype(X[col])
        if numeric:
            strategy = {"mean_imputation":"mean", "median_imputation":"median", "constant_imputation":"constant"}.get(op.operation if op else "", "median")
            kw = {"fill_value": op.parameters.get("value", 0)} if strategy == "constant" else {}
            steps = [("finite", FiniteValues()), ("imputer", SimpleImputer(strategy=strategy, **kw))]
            scaler = {"standard_scaler":StandardScaler(), "minmax_scaler":MinMaxScaler(), "robust_scaler":RobustScaler()}.get(op.operation if op else "")
            if scaler or (scale_default and not op): steps.append(("scaler", scaler or StandardScaler()))
            transforms.append((f"n_{col}", Pipeline(steps), [col]))
        else:
            if op and op.operation not in {"mode_imputation", "constant_imputation", "one_hot_encode", "frequency_encode", "ordinal_encode", "binary_encode"}: raise HTTPException(422, f"{op.operation} incompatible avec {col}.")
            constant = bool(op and op.operation == "constant_imputation")
            kw = {"fill_value": op.parameters.get("value", "__missing__")} if constant else {}
            transforms.append((f"c_{col}", Pipeline([("imputer", SimpleImputer(strategy="constant" if constant else "most_frequent", **kw)), ("encoder", OneHotEncoder(handle_unknown="ignore"))]), [col]))
    return ColumnTransformer(transforms, remainder="drop"), features

def train_experiment(frame: pd.DataFrame, request: ExperimentRequest, recipe: PreparationRecipe | None = None) -> dict[str, Any]:
    if request.config.learning_mode != "supervised": raise HTTPException(422, "ML Studio ne prend en charge que le mode supervisé.")
    target, task = request.config.target_column, request.config.task_type
    if not target or target not in frame or not task: raise HTTPException(422, "Target et type de tâche valides sont requis.")
    data = frame.dropna(subset=[target]); X = data.drop(columns=list(set(request.config.identifier_columns + [target])), errors="ignore"); y = data[target]
    if len(X) < 8 or X.shape[1] == 0: raise HTTPException(422, "Au moins 8 lignes et une feature sont nécessaires.")
    if task == "classification" and y.nunique() < 2: raise HTTPException(422, "La classification requiert au moins deux classes.")
    Xtr, Xte, ytr, yte = _split(X, y, request); prep, features = _preprocessor(Xtr, recipe, request.algorithm == "knn")
    estimator = build_estimator(request.algorithm, task, request.hyperparameters, len(Xtr))
    if request.use_smote:
        if task != "classification" or ytr.value_counts().min() < 2: raise HTTPException(422, "SMOTE requiert une classification avec deux exemples minimum par classe dans le train.")
        pipe: Any = ImbPipeline([("preprocessing", prep), ("smote", SMOTE(random_state=request.split_config.random_state, k_neighbors=min(5, int(ytr.value_counts().min())-1))), ("model", estimator)])
    else: pipe = Pipeline([("preprocessing", prep), ("model", estimator)])
    pipe.fit(Xtr[features], ytr); pred = pipe.predict(Xte[features]); result = _evaluate(task, yte, pred, pipe, Xte[features])
    result.update({"algorithm":request.algorithm, "task_type":task, "target":target, "train_rows":len(Xtr), "test_rows":len(Xte), "features":features, "split_strategy":request.split_config.strategy, "smote":{"enabled":request.use_smote, "applied_to":"training folds only" if request.use_smote else None}})
    if request.cv_folds >= 2:
        cv = StratifiedKFold(request.cv_folds, shuffle=True, random_state=request.split_config.random_state) if task == "classification" else KFold(request.cv_folds, shuffle=True, random_state=request.split_config.random_state)
        scores = cross_validate(pipe, Xtr[features], ytr, cv=cv, scoring="f1_weighted" if task == "classification" else "neg_mean_absolute_error")
        result["cross_validation"] = {"folds":request.cv_folds, "scores":[float(x) for x in scores["test_score"]], "mean":float(np.mean(scores["test_score"]))}
    result["_pipeline"] = pipe
    return result

def _evaluate(task, actual, predicted, pipe, X):
    if task == "regression": return {"metrics":{"mae":float(mean_absolute_error(actual,predicted)),"mse":float(mean_squared_error(actual,predicted)),"rmse":float(np.sqrt(mean_squared_error(actual,predicted))),"r2":float(r2_score(actual,predicted))}}
    labels = sorted(map(str, set(actual.astype(str)) | set(map(str,predicted))))
    m={"accuracy":float(accuracy_score(actual,predicted)),"precision":float(precision_score(actual,predicted,average="weighted",zero_division=0)),"recall":float(recall_score(actual,predicted,average="weighted",zero_division=0)),"f1":float(f1_score(actual,predicted,average="weighted",zero_division=0)),"confusion_matrix":confusion_matrix(actual.astype(str),pd.Series(predicted).astype(str),labels=labels).tolist(),"labels":labels,"classification_report":classification_report(actual,predicted,output_dict=True,zero_division=0)}
    if len(labels)==2 and hasattr(pipe,"predict_proba"):
        try: m["roc_auc"]=float(roc_auc_score(actual,pipe.predict_proba(X)[:,1]))
        except ValueError: m["roc_auc"]=None
    return {"metrics":m}
