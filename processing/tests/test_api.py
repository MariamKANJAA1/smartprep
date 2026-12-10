"""End-to-end tests for the FastAPI backend (upload → analysis → run → report → export)."""
import io
import zipfile

import numpy as np
import pandas as pd
import pytest
from fastapi.testclient import TestClient

from backend.api import app

client = TestClient(app)


def _csv_bytes(n=60, seed=0):
    rng = np.random.default_rng(seed)
    df = pd.DataFrame({
        'age': rng.integers(18, 70, n),
        'revenu': rng.normal(3000, 800, n).round(2),
        'ville': rng.choice(['Rabat', 'Casa', 'Fès'], n),
        'niveau': rng.choice(['faible', 'moyen', 'élevé'], n),
    })
    df.loc[3, 'revenu'] = np.nan
    df['cible'] = (df['revenu'].fillna(3000) > 3000).astype(int)
    return df.to_csv(index=False).encode()


def _upload(content=None, name='data.csv'):
    return client.post('/api/upload', files={'file': (name, _csv_bytes() if content is None else content, 'text/csv')})


def test_health():
    assert client.get('/api/health').json() == {'ok': True}


def test_upload_profiles_columns():
    r = _upload()
    assert r.status_code == 200
    body = r.json()
    assert body['rows'] == 60 and body['columns'] == 5
    by_name = {p['name']: p for p in body['profile']}
    assert by_name['revenu']['missing'] == 1
    assert by_name['niveau']['type'] == 'catégorielle ordinale'
    assert by_name['revenu']['chart']['kind'] == 'histogram'


def test_upload_rejects_non_csv_and_empty():
    assert _upload(b'a,b\n1,2\n', name='evil.exe').status_code == 400
    assert _upload(b'', name='empty.csv').status_code == 400


def test_unknown_session_404():
    assert client.get('/api/nope/analysis').status_code == 404


@pytest.mark.parametrize('model,tuning', [('random_forest', 'none'), ('linear', 'grid')])
def test_full_classification_flow(model, tuning):
    sid = _upload().json()['session_id']
    assert client.get(f'/api/{sid}/analysis').status_code == 200

    # Report/export require a trained model first.
    assert client.get(f'/api/{sid}/report').status_code == 400
    assert client.get(f'/api/{sid}/export').status_code == 400

    r = client.post(f'/api/{sid}/run', json={'target': 'cible', 'model': model, 'tuning': tuning})
    assert r.status_code == 200, r.text
    res = r.json()
    assert res['train_rows'] + res['test_rows'] == 60
    assert 0 <= res['metrics']['accuracy'] <= 1
    assert len(res['confusion_matrix']) == len(res['labels'])
    if tuning != 'none':
        assert res['tuning']['best_params']

    report = client.get(f'/api/{sid}/report')
    assert report.status_code == 200 and 'Rapport' in report.text

    export = client.get(f'/api/{sid}/export')
    assert export.status_code == 200
    names = zipfile.ZipFile(io.BytesIO(export.content)).namelist()
    assert {'rapport.json', 'pipeline.joblib'} <= set(names)


def test_regression_flow():
    sid = _upload().json()['session_id']
    r = client.post(f'/api/{sid}/run', json={'target': 'revenu', 'task': 'regression'})
    assert r.status_code == 200, r.text
    assert set(r.json()['metrics']) == {'mae', 'rmse', 'r2'}


def test_run_validates_target_and_model():
    sid = _upload().json()['session_id']
    assert client.post(f'/api/{sid}/run', json={'target': 'absent'}).status_code == 400
    assert client.post(f'/api/{sid}/run', json={'target': 'cible', 'model': 'xgboost'}).status_code == 400
    assert client.post(f'/api/{sid}/run', json={'target': 'cible', 'test_size': 0.9}).status_code == 422


def test_report_escapes_html_in_filenames():
    sid = _upload(name='<script>x</script>.csv').json()['session_id']
    client.post(f'/api/{sid}/run', json={'target': 'cible'})
    html = client.get(f'/api/{sid}/report').text
    assert '<script>x</script>' not in html
