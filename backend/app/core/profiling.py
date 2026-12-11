from __future__ import annotations

from typing import Any
import numpy as np
import pandas as pd


def profile_dataframe(df: pd.DataFrame) -> dict[str, Any]:
    features: list[dict[str, Any]] = []
    for column in df.columns:
        series = df[column]
        numeric = pd.api.types.is_numeric_dtype(series)
        item: dict[str, Any] = {
            "name": str(column), "dtype": str(series.dtype), "kind": "numeric" if numeric else "categorical",
            "missing_count": int(series.isna().sum()), "missing_percentage": round(float(series.isna().mean() * 100), 2),
            "unique_count": int(series.nunique(dropna=True)),
        }
        if numeric:
            valid = series.dropna()
            q1, q3 = valid.quantile([.25, .75]) if len(valid) else (None, None)
            iqr = float(q3 - q1) if q1 is not None else 0.0
            item["statistics"] = {"mean": _number(valid.mean()), "median": _number(valid.median()), "std": _number(valid.std()), "min": _number(valid.min()), "max": _number(valid.max()), "q1": _number(q1), "q3": _number(q3), "skewness": _number(valid.skew())}
            item["outlier_count_iqr"] = int(((valid < q1 - 1.5 * iqr) | (valid > q3 + 1.5 * iqr)).sum()) if iqr else 0
        else:
            item["top_values"] = [{"value": str(k), "count": int(v)} for k, v in series.fillna("<missing>").value_counts().head(15).items()]
        features.append(item)
    return {"rows": int(len(df)), "columns": int(len(df.columns)), "duplicate_rows": int(df.duplicated().sum()), "features": features, "preview": _records(df.head(20))}


def _number(value: Any) -> float | None:
    return None if pd.isna(value) or not np.isfinite(value) else float(value)


def _records(frame: pd.DataFrame) -> list[dict[str, Any]]:
    return frame.where(pd.notna(frame), None).to_dict(orient="records")
