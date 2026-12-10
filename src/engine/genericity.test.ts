/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import { parseCSV, parseJSONRecords } from './dataParser';
import { profileFeature, analyzeTargetColumn, calculateQualityScore, detectFeatureType } from './profiling';
import { generateRecommendationsForFeature } from './recommendations';
import { fitFeatureTransformer, applyTransform, validateFinalDataset } from './preprocessing';
import { stratifiedTrainTestSplit, applySmoteOnTrain } from './smote';
import { calculateConfusionMatrix } from './confusionMatrix';
import { FeatureProfile, TransformationOperation } from '../types/data';

/**
 * Requirement 16 Validation Suite: Absolute Genericity
 * Validates that SmartPrep AI processes arbitrary structured datasets
 * without assuming any banking fraud domain columns (is_fraud, montant, client_id, etc.).
 */

// =========================================================================
// TEST 1: Time Series Dataset with Timestamp / Date as Index
// =========================================================================
test('Exigence 16 - Cas 1 : Dataset de Séries Temporelles avec date/horodatage en index', () => {
  // Industrial IoT sensor time series: timestamp as primary index, continuous readings, binary alert target
  const timeSeriesCSV = `timestamp;temperature_celsius;vibration_hz;pressure_bar;sensor_battery_pct;maintenance_alert
2024-03-01T00:00:00Z;24.5;120.4;3.2;98;0
2024-03-01T01:00:00Z;25.1;122.1;3.3;97;0
2024-03-01T02:00:00Z;24.8;119.8;3.1;97;0
2024-03-01T03:00:00Z;38.9;345.2;5.8;96;1
2024-03-01T04:00:00Z;26.0;125.0;3.4;95;0
2024-03-01T05:00:00Z;25.4;121.3;3.2;94;0
2024-03-01T06:00:00Z;41.2;380.0;6.1;93;1
2024-03-01T07:00:00Z;27.3;128.9;3.5;92;0
2024-03-01T08:00:00Z;28.0;130.4;3.6;91;0
2024-03-01T09:00:00Z;27.8;129.1;3.5;90;0`;

  // 1. Parsing with semicolon delimiter sniffing
  const parsed = parseCSV(timeSeriesCSV);
  assert.equal(parsed.rows.length, 10);
  assert.deepEqual(parsed.headers, [
    'timestamp',
    'temperature_celsius',
    'vibration_hz',
    'pressure_bar',
    'sensor_battery_pct',
    'maintenance_alert'
  ]);

  // Verify complete absence of banking columns
  assert.ok(!parsed.headers.includes('is_fraud'));
  assert.ok(!parsed.headers.includes('montant'));
  assert.ok(!parsed.headers.includes('client_id'));

  // 2. Feature Profiling
  const profiles: Record<string, FeatureProfile> = {};
  parsed.headers.forEach((h) => {
    const vals = parsed.rows.map((r) => r[h]);
    profiles[h] = profileFeature(h, vals, parsed.rows.length);
  });

  // Verify detected data types
  assert.equal(profiles['timestamp'].detected_type, 'datetime');
  assert.equal(profiles['temperature_celsius'].detected_type, 'numeric_continuous');
  assert.equal(profiles['vibration_hz'].detected_type, 'numeric_continuous');
  assert.equal(profiles['pressure_bar'].detected_type, 'numeric_continuous');
  assert.equal(profiles['maintenance_alert'].detected_type, 'binary');

  // 3. Rule-Based Recommendations for timestamp index
  const tsReco = profiles['timestamp'].recommendation;
  assert.equal(tsReco.rule_id, 'RULE_TEMPORAL_FEATURE_ENGINEERING');
  assert.equal(tsReco.operation, 'extract_temporal_components');
  assert.ok(tsReco.alternatives.length >= 2);

  // 4. Target Analysis for maintenance_alert
  const targetCol = 'maintenance_alert';
  const targetAnalysis = analyzeTargetColumn(
    targetCol,
    parsed.rows.map((r) => r[targetCol]),
    profiles[targetCol]
  );
  assert.equal(targetAnalysis.task_type, 'classification_binary');
  assert.equal(targetAnalysis.majority_class, '0');
  assert.equal(targetAnalysis.minority_class, '1');
  assert.equal(targetAnalysis.is_imbalanced, true);

  // 5. Preprocessing Execution: Extract temporal components (cyclic hour sin/cos, day of week, etc.)
  const { updatedRows, createdColumns, removedColumns } = applyTransform(
    parsed.rows,
    'timestamp',
    'extract_temporal_components',
    {},
    {}
  );
  assert.ok(removedColumns.includes('timestamp'));
  assert.ok(createdColumns.includes('timestamp_heure_sin'));
  assert.ok(createdColumns.includes('timestamp_heure_cos'));
  assert.ok(createdColumns.includes('timestamp_jour_semaine'));
  assert.equal(updatedRows[0].timestamp_annee, 2024);
  assert.equal(updatedRows[0].timestamp_mois, 3);
  assert.equal(typeof updatedRows[0].timestamp_heure_sin, 'number');

  // 6. Dataset Quality Score calculation on new schema
  const qualityScore = calculateQualityScore(
    parsed.rows.length * parsed.headers.length,
    0,
    0,
    parsed.rows.length,
    profiles
  );
  assert.ok(qualityScore >= 80, 'High quality sensor data score');
});

// =========================================================================
// TEST 2: Purely Categorical Dataset (Zero continuous numerical variables)
// =========================================================================
test('Exigence 16 - Cas 2 : Dataset avec Uniquement des Variables Catégorielles (Enquête / Sociologie)', () => {
  // Polling survey with zero numeric features: all qualitative ordinal and nominal variables
  const surveyData: Record<string, any>[] = [
    { tranche_age: '18-25', niveau_etudes: 'Licence', secteur: 'Tech', satisfaction: 'Moyenne', canal: 'Web', avis_final: 'Favorable' },
    { tranche_age: '26-35', niveau_etudes: 'Master', secteur: 'Finance', satisfaction: 'Elevee', canal: 'Mobile', avis_final: 'Favorable' },
    { tranche_age: '36-50', niveau_etudes: 'Doctorat', secteur: 'Sante', satisfaction: 'Faible', canal: 'Email', avis_final: 'Defavorable' },
    { tranche_age: '50+', niveau_etudes: 'Bac', secteur: 'Commerce', satisfaction: 'Moyenne', canal: 'Agence', avis_final: 'Neutre' },
    { tranche_age: '18-25', niveau_etudes: 'Master', secteur: 'Tech', satisfaction: 'Elevee', canal: 'Web', avis_final: 'Favorable' },
    { tranche_age: '26-35', niveau_etudes: 'Licence', secteur: 'Education', satisfaction: 'Faible', canal: 'Mobile', avis_final: 'Defavorable' },
    { tranche_age: '36-50', niveau_etudes: 'Bac', secteur: 'Commerce', satisfaction: 'Moyenne', canal: 'Telephone', avis_final: 'Neutre' },
    { tranche_age: '50+', niveau_etudes: 'Doctorat', secteur: 'Sante', satisfaction: 'Elevee', canal: 'Email', avis_final: 'Favorable' },
    { tranche_age: '26-35', niveau_etudes: 'Master', secteur: 'Tech', satisfaction: 'Elevee', canal: 'Mobile', avis_final: 'Favorable' },
    { tranche_age: '18-25', niveau_etudes: 'Bac', secteur: 'Education', satisfaction: 'Faible', canal: 'Web', avis_final: 'Defavorable' },
    { tranche_age: '36-50', niveau_etudes: 'Licence', secteur: 'Finance', satisfaction: 'Moyenne', canal: 'Agence', avis_final: 'Neutre' },
    { tranche_age: '50+', niveau_etudes: 'Master', secteur: 'Tech', satisfaction: 'Elevee', canal: 'Web', avis_final: 'Favorable' }
  ];

  const headers = Object.keys(surveyData[0]);

  // 1. Profile all columns
  const profiles: Record<string, FeatureProfile> = {};
  headers.forEach((h) => {
    profiles[h] = profileFeature(h, surveyData.map((r) => r[h]), surveyData.length);
  });

  // Verify ALL columns are categorical nominal or ordinal, NONE are numeric
  headers.forEach((h) => {
    assert.ok(
      profiles[h].detected_type.startsWith('categorical') || profiles[h].detected_type === 'binary',
      `Column ${h} should be categorical or binary, found ${profiles[h].detected_type}`
    );
    assert.equal(profiles[h].numeric_stats, undefined, `Column ${h} must not have numeric_stats`);
    assert.ok(profiles[h].categorical_stats !== undefined, `Column ${h} must have categorical_stats`);
  });

  // 2. Multiclass Target Analysis
  const targetCol = 'avis_final';
  const targetAnalysis = analyzeTargetColumn(
    targetCol,
    surveyData.map((r) => r[targetCol]),
    profiles[targetCol]
  );
  assert.equal(targetAnalysis.task_type, 'classification_multiclass');
  assert.equal(targetAnalysis.classes.length, 3);
  assert.ok(targetAnalysis.classes.includes('Favorable'));
  assert.ok(targetAnalysis.classes.includes('Neutre'));
  assert.ok(targetAnalysis.classes.includes('Defavorable'));

  // 3. Recommendation Engine: Generates encoding recommendations dynamically for every column
  headers.forEach((h) => {
    if (h === targetCol) return;
    const reco = profiles[h].recommendation;
    assert.ok(
      reco.operation === 'one_hot_encode' || reco.operation === 'ordinal_encode' || reco.operation === 'frequency_encode',
      `Recommended encoding for ${h} was ${reco.operation}`
    );
  });

  // 4. One-Hot Encoding transformation on categorical variables
  const fitParams = fitFeatureTransformer(
    'secteur',
    'one_hot_encode',
    surveyData.map((r) => r['secteur']),
    profiles['secteur']
  );
  assert.ok(fitParams.categories && fitParams.categories.length >= 4);

  const { updatedRows, createdColumns, removedColumns } = applyTransform(
    surveyData,
    'secteur',
    'one_hot_encode',
    fitParams,
    {}
  );
  assert.ok(removedColumns.includes('secteur'));
  assert.ok(createdColumns.some((c) => c.startsWith('secteur_')));
  assert.equal(typeof updatedRows[0]['secteur_Tech'], 'number');

  // 5. Multiclass Confusion Matrix Evaluation
  const yTrue = ['Favorable', 'Favorable', 'Neutre', 'Defavorable', 'Favorable', 'Neutre'];
  const yPred = ['Favorable', 'Neutre', 'Neutre', 'Defavorable', 'Favorable', 'Favorable'];
  const mcm = calculateConfusionMatrix(yTrue, yPred, ['Favorable', 'Neutre', 'Defavorable']);

  assert.equal(mcm.is_binary, false);
  assert.equal(mcm.classes.length, 3);
  assert.equal(mcm.total_samples, 6);
  // Stable alphabetical classes: ['Defavorable', 'Favorable', 'Neutre']
  assert.deepEqual(mcm.classes, ['Defavorable', 'Favorable', 'Neutre']);
  assert.equal(mcm.matrix[0][0], 1); // Defavorable -> Defavorable
  assert.equal(mcm.matrix[1][1], 2); // Favorable -> Favorable
  assert.equal(mcm.matrix[1][2], 1); // Favorable -> Neutre
  assert.equal(mcm.matrix[2][2], 1); // Neutre -> Neutre
  assert.ok(mcm.class_metrics);
  assert.ok(mcm.class_metrics['Favorable'] !== undefined);
  assert.equal(mcm.class_metrics['Favorable']?.support, 3);
});

// =========================================================================
// TEST 3: Purely Numeric Dataset with Continuous Target (Regression)
// =========================================================================
test('Exigence 16 - Cas 3 : Dataset Purement Numérique avec Cible Continue (Régression Physique / Matériaux)', () => {
  // Materials science dataset: all continuous measurements, continuous target
  const materialsRows: Record<string, any>[] = [];
  for (let i = 1; i <= 60; i++) {
    materialsRows.push({
      temperature_kelvin: 300 + i * 5,
      pression_mpa: 10 + (i % 20) * 1.5,
      vitesse_refroidissement: Number((2.5 + (i % 10) * 0.4).toFixed(2)),
      densite_g_cm3: Number((7.8 + (i % 5) * 0.1).toFixed(3)),
      limite_elasticite_mpa: Math.round(450 + i * 8.5 + (i % 7) * 12) // Continuous target
    });
  }

  const headers = Object.keys(materialsRows[0]);
  const profiles: Record<string, FeatureProfile> = {};
  headers.forEach((h) => {
    profiles[h] = profileFeature(h, materialsRows.map((r) => r[h]), materialsRows.length);
  });

  // Verify all features are numeric continuous
  headers.forEach((h) => {
    assert.equal(profiles[h].detected_type, 'numeric_continuous');
    assert.ok(profiles[h].numeric_stats !== undefined);
  });

  // Verify target is automatically identified as REGRESSION
  const targetCol = 'limite_elasticite_mpa';
  const targetAnalysis = analyzeTargetColumn(
    targetCol,
    materialsRows.map((r) => r[targetCol]),
    profiles[targetCol]
  );
  assert.equal(targetAnalysis.task_type, 'regression');
  assert.equal(targetAnalysis.is_imbalanced, false);
  assert.ok(targetAnalysis.recommendation.includes('Régression supervisée'));

  // Verify Train/Test split succeeds for continuous target without empty train set
  const { trainRows, testRows } = stratifiedTrainTestSplit(materialsRows, targetCol, 0.9, 42);
  assert.equal(trainRows.length + testRows.length, 60);
  assert.ok(trainRows.length >= 50, 'Train split should contain approx 90% of data');
  assert.ok(testRows.length >= 4, 'Test split should contain approx 10% of data');

  // Verify Robust Scaler fits and transforms continuous data
  const scalerParams = fitFeatureTransformer(
    'pression_mpa',
    'robust_scaler',
    trainRows.map((r) => r['pression_mpa']),
    profiles['pression_mpa']
  );
  assert.ok(scalerParams.median !== undefined);
  assert.ok(scalerParams.iqr !== undefined);

  const { updatedRows } = applyTransform(trainRows, 'pression_mpa', 'robust_scaler', scalerParams, {});
  assert.equal(typeof updatedRows[0]['pression_mpa'], 'number');
});

// =========================================================================
// TEST 4: Unsupervised / Exploratory Mode (No Target Column Selected)
// =========================================================================
test('Exigence 16 - Cas 4 : Mode Non-Supervisé et Exploration sans Target définie', () => {
  const clusterData = [
    { feature_x: 1.2, feature_y: 3.4, feature_z: 5.1 },
    { feature_x: 2.1, feature_y: 4.1, feature_z: 6.2 },
    { feature_x: 8.5, feature_y: 9.2, feature_z: 1.3 },
    { feature_x: 9.1, feature_y: 8.7, feature_z: 2.4 }
  ];

  // Pass empty or undefined target
  const unselectedTarget = analyzeTargetColumn('', []);
  assert.equal(unselectedTarget.task_type, 'unsupervised');
  assert.equal(unselectedTarget.is_selected, false);
  assert.equal(unselectedTarget.column_name, '');
  assert.ok(unselectedTarget.recommendation.includes('Mode non-supervisé'));

  // Verify pipeline validates dataset even without target column
  const validation = validateFinalDataset(clusterData, '');
  assert.equal(validation.is_valid, true);
  assert.equal(validation.errors.length, 0);
});

// =========================================================================
// TEST 5: Exotic Column Names, UTF-8 Accents, Special Characters and Slashes
// =========================================================================
test('Exigence 16 - Cas 5 : Noms de Colonnes Exotiques, Caractères Spéciaux UTF-8 & Accents', () => {
  const exoticCSV = `Réf. Équipement [ID];Taux d'usure (%);Température (°C);Chiffre d'Affaires (€);État / Statut;Date/Heure Mesure
EQ_001;12.5;65.2;145000;Opérationnel;2024-01-15 08:30:00
EQ_002;45.8;72.1;98000;Maintenance Requise;2024-01-15 09:15:00
EQ_003;5.2;58.0;210000;Opérationnel;2024-01-15 10:00:00
EQ_004;88.9;94.6;45000;Défaillance Critique;2024-01-15 11:20:00`;

  const parsed = parseCSV(exoticCSV);
  assert.equal(parsed.rows.length, 4);
  assert.equal(parsed.headers.length, 6);

  // Profile all exotic features
  const profiles: Record<string, FeatureProfile> = {};
  parsed.headers.forEach((h) => {
    profiles[h] = profileFeature(h, parsed.rows.map((r) => r[h]), parsed.rows.length);
  });

  // Verify no crashes on special characters
  assert.equal(profiles['Réf. Équipement [ID]'].detected_type, 'identifier');
  assert.equal(profiles["Taux d'usure (%)"].detected_type, 'numeric_continuous');
  assert.equal(profiles['Température (°C)'].detected_type, 'numeric_continuous');
  assert.equal(profiles['État / Statut'].detected_type, 'categorical_nominal');
  assert.equal(profiles['Date/Heure Mesure'].detected_type, 'datetime');

  // Verify one-hot encoding on exotic column name sanitizes sub-column names
  const fitParams = fitFeatureTransformer(
    'État / Statut',
    'one_hot_encode',
    parsed.rows.map((r) => r['État / Statut']),
    profiles['État / Statut']
  );
  const { updatedRows, createdColumns } = applyTransform(
    parsed.rows,
    'État / Statut',
    'one_hot_encode',
    fitParams,
    {}
  );

  // Verify created columns replaced special characters with valid underscores
  assert.ok(createdColumns.length >= 3);
  createdColumns.forEach((col) => {
    assert.ok(!col.includes('/'), `Column ${col} should not contain forward slashes`);
    assert.ok(!col.includes(' '), `Column ${col} should not contain spaces`);
    assert.equal(typeof updatedRows[0][col], 'number', `Column ${col} should contain numeric 0 or 1`);
  });
});

// =========================================================================
// TEST 6: Multi-format Ingestion Genericity (JSON records vs TSV vs Delimiter Sniffer)
// =========================================================================
test('Exigence 16 - Cas 6 : Multi-format Ingestion (JSON records et TSV tabulaire)', () => {
  // JSON format structured as records
  const jsonRaw = JSON.stringify([
    { patient_code: 'P01', tension_arterielle: 12.8, cholesterol: 2.1, fumeur: false, diagnostic: 'Sain' },
    { patient_code: 'P02', tension_arterielle: 16.5, cholesterol: 3.4, fumeur: true, diagnostic: 'Risque_CV' },
    { patient_code: 'P03', tension_arterielle: 13.0, cholesterol: 2.2, fumeur: false, diagnostic: 'Sain' }
  ]);

  const parsedJson = parseJSONRecords(jsonRaw);
  assert.equal(parsedJson.rows.length, 3);
  assert.deepEqual(parsedJson.headers, ['patient_code', 'tension_arterielle', 'cholesterol', 'fumeur', 'diagnostic']);

  // TSV format with tab delimiter
  const tsvRaw = `produit\tprix_unitaire\tquantite_stock\tcategorie\nOrdinateur\t899,99\t45\tElectronique\nBureau\t249,50\t12\tMobilier`;
  const parsedTsv = parseCSV(tsvRaw);
  assert.equal(parsedTsv.detectedDelimiter, '\t');
  assert.equal(parsedTsv.rows.length, 2);
  // European comma "899,99" converted to float 899.99
  assert.equal(parsedTsv.rows[0].prix_unitaire, 899.99);
});
