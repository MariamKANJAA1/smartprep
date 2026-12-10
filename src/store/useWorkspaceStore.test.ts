/**
 * Workflow-level tests for the Zustand workspace store: they exercise the same
 * sequence of actions the UI triggers (load → decide → preprocess → train).
 */
import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

// The store toggles a class on <html> when the theme changes; provide a minimal stub in Node.
(globalThis as any).document ??= { documentElement: { classList: { toggle: () => {} } } };

const { useWorkspaceStore } = await import('./useWorkspaceStore');
const { PRELOADED_DATASETS } = await import('../engine/datasets');

const initialState = useWorkspaceStore.getState();
const store = () => useWorkspaceStore.getState();

beforeEach(() => {
  useWorkspaceStore.setState(initialState, true);
});

describe('Store: navigation & UI state', () => {
  test('setActivePage closes the mobile nav', () => {
    store().setMobileNavOpen(true);
    store().setActivePage('evaluation');
    assert.equal(store().activePage, 'evaluation');
    assert.equal(store().mobileNavOpen, false);
  });

  test('toggleTheme flips between light and dark', () => {
    const start = store().theme;
    store().toggleTheme();
    assert.notEqual(store().theme, start);
    store().toggleTheme();
    assert.equal(store().theme, start);
  });

  test('showToast / clearToast', () => {
    store().showToast({ type: 'info', title: 'Hello' });
    assert.equal(store().toast?.title, 'Hello');
    assert.ok(store().toast?.id);
    store().clearToast();
    assert.equal(store().toast, null);
  });

  test('selectFeature opens the inspector only when requested', () => {
    store().selectFeature('montant');
    assert.equal(store().selectedFeatureName, 'montant');
    store().selectFeature('montant', true);
    assert.equal(store().rightPanelOpen, true);
  });
});

describe('Store: every preloaded dataset loads and profiles', () => {
  for (const def of PRELOADED_DATASETS) {
    test(`${def.id} → target ${def.recommendedTarget}`, () => {
      store().loadPreloadedDataset(def.id, 'data_profiling');
      const ds = store().datasetState;
      assert.ok(ds, 'dataset state should be set');
      assert.equal(ds.name, def.name);
      assert.equal(store().activePage, 'data_profiling');
      assert.ok(ds.total_rows > 0);
      assert.equal(Object.keys(ds.features).length, ds.total_columns);
      assert.equal(ds.target.column_name, def.recommendedTarget);
      assert.ok(ds.quality_score >= 0 && ds.quality_score <= 100);
      for (const f of Object.values(ds.features)) {
        assert.ok(f.recommendation?.operation, `${f.name} needs a recommendation`);
        assert.ok(f.user_decision?.operation, `${f.name} needs a user decision`);
      }
    });
  }
});

describe('Store: decisions', () => {
  test('acceptAllRecommendations marks every non-target feature as accepted', () => {
    store().loadPreloadedDataset('bank_fraud');
    store().acceptAllRecommendations();
    const ds = store().datasetState!;
    for (const f of Object.values(ds.features)) {
      if (f.name === ds.target.column_name) continue;
      assert.equal(f.user_decision.status, 'accepted', f.name);
      assert.equal(f.user_decision.operation, f.recommendation.operation, f.name);
    }
  });

  test('updateFeatureDecision records an override', () => {
    store().loadPreloadedDataset('bank_fraud');
    store().updateFeatureDecision('montant', 'mean_imputation', 'modified');
    const f = store().datasetState!.features['montant'];
    assert.equal(f.user_decision.operation, 'mean_imputation');
    assert.equal(f.user_decision.status, 'modified');
  });
});

describe('Store: end-to-end pipeline', () => {
  test('bank_fraud: preprocessing keeps train/test disjoint and leaves no missing values', () => {
    store().loadPreloadedDataset('bank_fraud');
    store().acceptAllRecommendations();
    assert.equal(store().executePreprocessing(), true);

    const ds = store().datasetState!;
    const train = ds.processed_train_data!;
    const test = ds.processed_test_data!;
    assert.ok(train.length > 0 && test.length > 0);
    assert.equal(train.length + test.length, ds.total_rows);

    // Train/test split must not share raw rows (anti-leakage).
    const trainIds = new Set(ds.raw_train_split!.map((r) => r.transaction_id));
    for (const r of ds.raw_test_split!) assert.ok(!trainIds.has(r.transaction_id), `leaked ${r.transaction_id}`);

    // Dropped identifier must be gone; the target must survive.
    assert.ok(!('transaction_id' in train[0]));
    assert.ok('is_fraud' in train[0]);

    for (const row of [...train, ...test]) {
      for (const [k, v] of Object.entries(row)) {
        assert.ok(v !== null && v !== undefined && !(typeof v === 'number' && Number.isNaN(v)), `missing value in ${k}`);
      }
    }
    assert.ok(store().auditTrail.length > 0, 'audit trail should record transformations');
  });

  test('bank_fraud: SMOTE only touches TRAIN and training selects a best model', () => {
    store().loadPreloadedDataset('bank_fraud');
    store().acceptAllRecommendations();
    store().runMLTraining('smote');

    const ds = store().datasetState!;
    assert.ok(ds.models.length > 0);
    assert.ok(ds.selected_model_id);
    assert.equal(ds.models.filter((m) => m.is_best).length, 1);

    const smote = ds.smote_result!;
    assert.equal(smote.applied, true);
    assert.ok(smote.synthetic_samples_created > 0);

    const testCounts: Record<string, number> = {};
    for (const r of ds.processed_test_data!) testCounts[String(r.is_fraud)] = (testCounts[String(r.is_fraud)] || 0) + 1;
    for (const [cls, n] of Object.entries(smote.test_distribution_unchanged)) {
      assert.equal(testCounts[cls], n, `test class ${cls} changed`);
    }
    assert.equal(store().toast?.type, 'success');
  });

  test('real_estate (regression): SMOTE is disabled automatically', () => {
    store().loadPreloadedDataset('real_estate');
    store().acceptAllRecommendations();
    store().runMLTraining();
    const ds = store().datasetState!;
    assert.equal(ds.target.task_type, 'regression');
    assert.equal(ds.smote_result?.applied, false);
    assert.ok(ds.models.length > 0);
  });

  for (const def of PRELOADED_DATASETS) {
    test(`${def.id}: full pipeline trains without NaN metrics`, () => {
      store().loadPreloadedDataset(def.id);
      store().acceptAllRecommendations();
      store().runMLTraining();
      const ds = store().datasetState!;
      assert.equal(ds.preprocessing_validation?.is_valid ?? true, true, JSON.stringify(ds.preprocessing_validation?.errors));
      assert.ok(ds.models.length > 0, 'no models trained');
      for (const m of ds.models) {
        const keys = ['accuracy', 'precision', 'recall', 'f1_score', 'f2_score', 'roc_auc', 'mae', 'rmse', 'r2'] as const;
        for (const k of keys) {
          const v = m[k];
          if (v !== undefined) assert.ok(Number.isFinite(v), `${m.name}.${k} = ${v}`);
        }
      }
    });
  }

  test('selectModel switches the active model', () => {
    store().loadPreloadedDataset('bank_fraud');
    store().runMLTraining();
    const other = store().datasetState!.models.find((m) => !m.is_best)!;
    store().selectModel(other.id);
    assert.equal(store().datasetState!.selected_model_id, other.id);
  });
});
