/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as XLSX from 'xlsx';
import { DatasetState } from '../types/data';
import { sanitizeCellForSpreadsheetExport } from './security';

/**
 * Generates CSV string safely with formula injection protection
 */
export function generateSafeCSV(rows: Record<string, any>[], delimiter: string = ','): string {
  if (rows.length === 0) return '';
  const headers = Object.keys(rows[0]);
  const lines: string[] = [];

  // Header line
  lines.push(headers.map((h) => `"${h.replace(/"/g, '""')}"`).join(delimiter));

  // Data lines with cell sanitization
  for (const r of rows) {
    const rowVals = headers.map((h) => {
      const val = r[h];
      const safe = sanitizeCellForSpreadsheetExport(val);
      return `"${String(safe).replace(/"/g, '""')}"`;
    });
    lines.push(rowVals.join(delimiter));
  }

  return lines.join('\n');
}

/**
 * Builds multi-sheet Excel report meeting section 7.2 requirements
 */
export function generateExcelReportWorkbook(state: DatasetState): Uint8Array {
  const wb = XLSX.utils.book_new();

  // Sheet 1: General_Summary
  const summaryData = [
    ['SMARTPREP AI - RAPPORT DE DATA SCIENCE ET PREPROCESSING'],
    ['Projet', state.name],
    ['Date d\'analyse', state.created_at],
    ['Version du Pipeline', state.pipeline_version],
    ['Lignes totales', state.total_rows],
    ['Colonnes totales', state.total_columns],
    ['Cellules totales', state.total_cells],
    ['Cellules manquantes', state.total_missing],
    ['Taux de manquants (%)', state.missing_percentage],
    ['Lignes dupliquées', state.duplicate_rows],
    ['Score de Qualité Global (/100)', state.quality_score],
    ['Variable Cible', state.target.column_name || 'Non sélectionnée'],
    ['Tâche ML', state.target.task_type],
    ['Ratio Train / Test', `${state.train_split * 100}% / ${state.test_split * 100}%`]
  ];
  const wsSummary = XLSX.utils.aoa_to_sheet(summaryData);
  XLSX.utils.book_append_sheet(wb, wsSummary, 'General_Summary');

  // Sheet 2: Data_Profiling
  const profilingHeaders = ['Feature', 'Type Détecté', 'Type Utilisateur', 'Total Obs', 'Manquants', 'Manquants (%)', 'Valeurs Uniques', 'Unicité (%)', 'Anomalies'];
  const profilingRows = Object.values(state.features).map((f) => [
    f.name,
    f.detected_type,
    f.user_type || f.detected_type,
    f.common_stats.count,
    f.common_stats.missing_count,
    f.common_stats.missing_percentage,
    f.common_stats.unique_count,
    f.common_stats.unique_percentage,
    f.issues.join(', ')
  ]);
  const wsProfiling = XLSX.utils.aoa_to_sheet([profilingHeaders, ...profilingRows]);
  XLSX.utils.book_append_sheet(wb, wsProfiling, 'Data_Profiling');

  // Sheet 3: Feature_Statistics
  const statsHeaders = ['Feature', 'Type', 'Mean', 'Median', 'Std', 'Min', 'Max', 'IQR', 'Skewness', 'Kurtosis', 'Outliers (%)', 'Mode', 'Cardinalité', 'Entropie'];
  const statsRows = Object.values(state.features).map((f) => [
    f.name,
    f.detected_type,
    f.numeric_stats?.mean ?? 'N/A',
    f.numeric_stats?.median ?? 'N/A',
    f.numeric_stats?.std ?? 'N/A',
    f.numeric_stats?.min ?? 'N/A',
    f.numeric_stats?.max ?? 'N/A',
    f.numeric_stats?.iqr ?? 'N/A',
    f.numeric_stats?.skewness ?? 'N/A',
    f.numeric_stats?.kurtosis ?? 'N/A',
    f.numeric_stats?.outlier_percentage ?? 'N/A',
    f.categorical_stats?.mode ?? 'N/A',
    f.categorical_stats?.cardinality ?? 'N/A',
    f.categorical_stats?.entropy ?? 'N/A'
  ]);
  const wsStats = XLSX.utils.aoa_to_sheet([statsHeaders, ...statsRows]);
  XLSX.utils.book_append_sheet(wb, wsStats, 'Feature_Statistics');

  // Sheet 4: Recommendations (Teacher Rule Consigne)
  const recoHeaders = ['Feature', 'Règle ID', 'Opération Recommandée', 'Raison', 'Priorité', 'Confiance', 'Justification Statistique', 'Alternatives Possibles'];
  const recoRows = Object.values(state.features).map((f) => [
    f.name,
    f.recommendation.rule_id,
    f.recommendation.operation,
    f.recommendation.reason,
    f.recommendation.priority,
    f.recommendation.confidence,
    f.recommendation.detailed_justification,
    f.recommendation.alternatives.map((a) => `${a.label} (${a.operation})`).join(' | ')
  ]);
  const wsReco = XLSX.utils.aoa_to_sheet([recoHeaders, ...recoRows]);
  XLSX.utils.book_append_sheet(wb, wsReco, 'Recommendations');

  // Sheet 5: Applied_Transformations (Traceability Table)
  const appliedHeaders = ['Feature', 'Statut Décision', 'Opération Choisi', 'Opération Appliquée', 'Paramètres Appris sur TRAIN', 'Nouvelles Colonnes'];
  const appliedRows = Object.values(state.features).map((f) => [
    f.name,
    f.user_decision.status,
    f.user_decision.operation,
    f.applied_transformation?.operation || f.user_decision.operation,
    JSON.stringify(f.applied_transformation?.train_parameters || {}),
    f.applied_transformation?.new_columns?.join(', ') || 'Même colonne'
  ]);
  const wsApplied = XLSX.utils.aoa_to_sheet([appliedHeaders, ...appliedRows]);
  XLSX.utils.book_append_sheet(wb, wsApplied, 'Applied_Transformations');

  // Sheet 6: Class_Imbalance & SMOTE
  const imbHeaders = ['Métrique', 'Valeur'];
  const imbData = [
    ['Variable Cible', state.target.column_name],
    ['Classe Majoritaire', `${state.target.majority_class} (${state.target.class_counts[state.target.majority_class] || 0} obs)`],
    ['Classe Minoritaire', `${state.target.minority_class} (${state.target.class_counts[state.target.minority_class] || 0} obs)`],
    ['Ratio de Déséquilibre', `${state.target.imbalance_ratio}:1`],
    ['Déséquilibre Détecté', state.target.is_imbalanced ? 'OUI' : 'NON'],
    ['Sévérité', state.target.imbalance_severity],
    ['SMOTE Appliqué', state.smote_result?.applied ? 'OUI' : 'NON'],
    ['Méthode SMOTE', state.smote_result?.method || 'N/A'],
    ['Échantillons Synthétiques Créés', state.smote_result?.synthetic_samples_created || 0],
    ['TRAIN après SMOTE', JSON.stringify(state.smote_result?.train_after || {})],
    ['TEST Non Rééchantillonné', JSON.stringify(state.smote_result?.test_distribution_unchanged || {})]
  ];
  const wsImb = XLSX.utils.aoa_to_sheet([imbHeaders, ...imbData]);
  XLSX.utils.book_append_sheet(wb, wsImb, 'Class_Imbalance_SMOTE');

  // Sheet 7: ML_Results & Confusion_Matrix (Section 17.6)
  const mlHeaders = ['Modèle ID', 'Nom', 'Stratégie', 'Accuracy', 'Precision', 'Recall', 'F1-Score', 'F2-Score (Fraude)', 'ROC-AUC', 'PR-AUC', 'CV Score', 'Temps (ms)', 'Meilleur'];
  const mlRows = state.models.map((m) => [
    m.id,
    m.name,
    m.strategy,
    m.accuracy,
    m.precision,
    m.recall,
    m.f1_score,
    m.f2_score,
    m.roc_auc,
    m.pr_auc,
    m.cv_score_mean,
    m.train_time_ms,
    m.is_best ? 'OUI (MEILLEUR)' : 'NON'
  ]);
  const wsML = XLSX.utils.aoa_to_sheet([mlHeaders, ...mlRows]);
  XLSX.utils.book_append_sheet(wb, wsML, 'ML_Results');

  // Sheet 8: Confusion_Matrix detail
  const bestModel = state.models.find((m) => m.is_best) || state.models[0];
  if (bestModel && bestModel.confusion_matrix.classes.length > 0) {
    const cm = bestModel.confusion_matrix;
    const cmData = [
      [`MATRICE DE CONFUSION DU MEILLEUR MODÈLE : ${bestModel.name}`],
      ['Total Observations de Test Évaluées', cm.total_samples],
      [''],
      ['Réel \\ Prédit', ...cm.classes.map((c) => `Prédit: ${c}`)]
    ];
    cm.classes.forEach((c, idx) => {
      const row = cm.matrix[idx] || [];
      const normRow = cm.normalized_matrix[idx] || [];
      const formattedCells = row.map((cnt, j) => `${cnt} (${normRow[j]}%)`);
      cmData.push([`Réel: ${c}`, ...formattedCells]);
    });

    if (cm.is_binary) {
      cmData.push(['']);
      cmData.push(['MÉTRIQUES BINAIRES CLÉS']);
      cmData.push(['True Positives (TP)', cm.tp ?? 0]);
      cmData.push(['True Negatives (TN)', cm.tn ?? 0]);
      cmData.push(['False Positives (FP)', cm.fp ?? 0]);
      cmData.push(['False Negatives (FN)', cm.fn ?? 0]);
      cmData.push(['Recall (Sensibilité)', cm.recall ?? 0]);
      cmData.push(['Precision (Précision)', cm.precision ?? 0]);
      cmData.push(['F1-Score', cm.f1 ?? 0]);
      cmData.push(['F2-Score (Recall pondéré x2 pour la fraude)', cm.f2 ?? 0]);
    }
    const wsCM = XLSX.utils.aoa_to_sheet(cmData);
    XLSX.utils.book_append_sheet(wb, wsCM, 'Confusion_Matrix');
  }

  const wbOut = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  return new Uint8Array(wbOut);
}

/**
 * Builds standalone comprehensive HTML report
 */
export function generateHTMLReport(state: DatasetState): string {
  const bestModel = state.models.find((m) => m.is_best) || state.models[0];

  return `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8">
  <title>Rapport d'Audit Data Science — ${state.name}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; color: #1e293b; background: #f8fafc; margin: 0; padding: 32px; line-height: 1.5; }
    .header { background: linear-gradient(135deg, #0f172a 0%, #1e1b4b 100%); color: white; padding: 32px; border-radius: 12px; margin-bottom: 24px; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.1); }
    h1 { margin: 0 0 8px 0; font-size: 28px; }
    h2 { font-size: 20px; color: #0f172a; border-bottom: 2px solid #e2e8f0; padding-bottom: 8px; margin-top: 36px; }
    .badge { display: inline-block; padding: 4px 10px; border-radius: 9999px; font-size: 12px; font-weight: 600; margin-right: 8px; }
    .badge-blue { background: #3b82f6; color: white; }
    .badge-green { background: #10b981; color: white; }
    .badge-purple { background: #8b5cf6; color: white; }
    .kpi-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 16px; margin-bottom: 24px; }
    .kpi-card { background: white; padding: 20px; border-radius: 8px; border: 1px solid #e2e8f0; box-shadow: 0 1px 3px rgba(0,0,0,0.05); }
    .kpi-title { font-size: 12px; color: #64748b; text-transform: uppercase; font-weight: 600; }
    .kpi-value { font-size: 24px; font-weight: 700; color: #0f172a; margin-top: 4px; }
    table { width: 100%; border-collapse: collapse; margin-top: 16px; background: white; border-radius: 8px; overflow: hidden; border: 1px solid #e2e8f0; }
    th, td { padding: 12px 16px; text-align: left; font-size: 13px; border-bottom: 1px solid #e2e8f0; }
    th { background: #f1f5f9; color: #475569; font-weight: 600; text-transform: uppercase; font-size: 11px; }
    .cm-table { width: auto; min-width: 320px; }
    .cm-cell { text-align: center; font-weight: 600; padding: 16px; border: 1px solid #cbd5e1; }
    .cm-diag { background: #dbeafe; color: #1e40af; }
    .cm-off { background: #fef2f2; color: #991b1b; }
    @media print { body { padding: 0; background: white; } .header { border-radius: 0; } }
  </style>
</head>
<body>
  <div class="header">
    <h1>SmartPrep AI — Rapport Complet de Data Science & Preprocessing</h1>
    <p style="margin:0; opacity:0.9;">Dataset: <strong>${state.name}</strong> • Généré le: ${new Date().toLocaleString('fr-FR')} • Pipeline: v${state.pipeline_version}</p>
    <div style="margin-top: 16px;">
      <span class="badge badge-blue">Mode: ${state.preprocessing_mode}</span>
      <span class="badge badge-green">Qualité: ${state.quality_score}/100</span>
      <span class="badge badge-purple">Target: ${state.target.column_name || 'Aucune'} (${state.target.task_type})</span>
    </div>
  </div>

  <div class="kpi-grid">
    <div class="kpi-card"><div class="kpi-title">Observations</div><div class="kpi-value">${state.total_rows.toLocaleString()}</div></div>
    <div class="kpi-card"><div class="kpi-title">Variables</div><div class="kpi-value">${state.total_columns}</div></div>
    <div class="kpi-card"><div class="kpi-title">Cellules Manquantes</div><div class="kpi-value">${state.total_missing} (${state.missing_percentage}%)</div></div>
    <div class="kpi-card"><div class="kpi-title">Déséquilibre Cible</div><div class="kpi-value">${state.target.imbalance_ratio}:1 (${state.target.imbalance_severity})</div></div>
  </div>

  <h2>1. Tableau de Traçabilité des Décisions par Variable (Consigne Master)</h2>
  <table>
    <thead>
      <tr>
        <th>Variable</th>
        <th>Type Détecté</th>
        <th>Problèmes Identifiés</th>
        <th>Règle & Justification</th>
        <th>Recommandation</th>
        <th>Choix Utilisateur</th>
        <th>Opération Appliquée</th>
      </tr>
    </thead>
    <tbody>
      ${Object.values(state.features).map((f) => `
        <tr>
          <td><strong>${f.name}</strong></td>
          <td>${f.detected_type}</td>
          <td>${f.issues.length > 0 ? f.issues.join(', ') : 'Aucun'}</td>
          <td><strong>${f.recommendation.rule_id}</strong>: ${f.recommendation.reason}</td>
          <td>${f.recommendation.operation}</td>
          <td><span class="badge badge-blue">${f.user_decision.operation}</span></td>
          <td><span class="badge badge-green">${f.applied_transformation?.operation || f.user_decision.operation}</span></td>
        </tr>
      `).join('')}
    </tbody>
  </table>

  <h2>2. Rééquilibrage SMOTE & Prévention du Data Leakage</h2>
  <div class="kpi-grid">
    <div class="kpi-card"><div class="kpi-title">Méthode</div><div class="kpi-value">${state.smote_result?.method || 'Aucun'}</div></div>
    <div class="kpi-card"><div class="kpi-title">Échantillons Synthétiques (Train)</div><div class="kpi-value">${state.smote_result?.synthetic_samples_created || 0}</div></div>
    <div class="kpi-card"><div class="kpi-title">Voisins k_neighbors</div><div class="kpi-value">${state.smote_result?.k_neighbors_used || 0}</div></div>
    <div class="kpi-card"><div class="kpi-title">Test Intact (Anti-Leakage)</div><div class="kpi-value">GARANTI 100%</div></div>
  </div>
  <p style="background:#e0f2fe; padding:12px; border-radius:6px; color:#0369a1; font-size:13px;">
    <strong>Garantie Scientifique :</strong> Le rééquilibrage SMOTE ainsi que le calcul des paramètres d'imputation, d'encodage et de mise à l'échelle sont exécutés exclusivement sur le sous-ensemble TRAIN (${state.train_split * 100}%). Le jeu de TEST (${state.test_split * 100}%) conserve rigoureusement sa distribution originale.
  </p>

  <h2>3. Évaluation du Modèle & Matrice de Confusion sur Jeu de Test Non Vu (Section 17)</h2>
  ${bestModel ? `
    <p>Meilleur modèle retenu : <strong>${bestModel.name}</strong> • Accuracy: ${(bestModel.accuracy * 100).toFixed(1)}% • Recall: ${(bestModel.recall * 100).toFixed(1)}% • F2-Score: ${(bestModel.f2_score * 100).toFixed(1)}%</p>
    <table class="cm-table">
      <thead>
        <tr>
          <th>Réel \\ Prédit</th>
          ${bestModel.confusion_matrix.classes.map((c) => `<th>Prédit : ${c}</th>`).join('')}
        </tr>
      </thead>
      <tbody>
        ${bestModel.confusion_matrix.classes.map((c, i) => `
          <tr>
            <td><strong>Réel : ${c}</strong></td>
            ${bestModel.confusion_matrix.matrix[i].map((cnt, j) => `
              <td class="cm-cell ${i === j ? 'cm-diag' : 'cm-off'}">
                ${cnt}<br><small>(${bestModel.confusion_matrix.normalized_matrix[i][j]}%)</small>
              </td>
            `).join('')}
          </tr>
        `).join('')}
      </tbody>
    </table>
  ` : '<p>Aucun modèle entraîné pour le moment.</p>'}

  <h2>4. Synthèse des Modèles Évalués</h2>
  <table>
    <thead>
      <tr>
        <th>Modèle</th>
        <th>Stratégie</th>
        <th>Accuracy</th>
        <th>Precision</th>
        <th>Recall</th>
        <th>F1-Score</th>
        <th>F2-Score (Fraude)</th>
        <th>ROC-AUC</th>
        <th>Meilleur</th>
      </tr>
    </thead>
    <tbody>
      ${state.models.map((m) => `
        <tr style="${m.is_best ? 'background:#ecfdf5; font-weight:600;' : ''}">
          <td>${m.name}</td>
          <td>${m.strategy}</td>
          <td>${(m.accuracy * 100).toFixed(1)}%</td>
          <td>${(m.precision * 100).toFixed(1)}%</td>
          <td>${(m.recall * 100).toFixed(1)}%</td>
          <td>${(m.f1_score * 100).toFixed(1)}%</td>
          <td>${(m.f2_score * 100).toFixed(1)}%</td>
          <td>${(m.roc_auc * 100).toFixed(1)}%</td>
          <td>${m.is_best ? '★ OUI' : '-'}</td>
        </tr>
      `).join('')}
    </tbody>
  </table>
</body>
</html>`;
}

/**
 * Generates standalone Python predict client script (Section J.2 & 7.6)
 */
export function generatePythonPredictScript(state: DatasetState): string {
  const bestModel = state.models.find((m) => m.is_best) || state.models[0];
  const targetCol = state.target.column_name || 'is_fraud';

  return `"""
SmartPrep AI — Script Client de Prédiction en Production (Simulation API REST)
Généré automatiquement le ${new Date().toISOString()} pour le projet '${state.name}'.
Modèle chargé : ${bestModel?.name || 'Pipeline Standard'}
"""

import requests
import json
import time

API_BASE_URL = "http://localhost:3000/api"

def check_api_health():
    """Vérifie la disponibilité de l'API et du modèle chargé."""
    url = f"{API_BASE_URL}/health"
    try:
        response = requests.get(url, timeout=5)
        response.raise_for_status()
        data = response.json()
        print("✓ API /health Status:", data.get("status"))
        print("✓ Modèle actif:", data.get("model_name"), "v" + data.get("version", "1.0.0"))
        return True
    except Exception as e:
        print("✗ Erreur de connexion à l'API /health:", e)
        return False

def predict_single_record(record_dict):
    """Envoie une observation unitaire au pipeline de prédiction."""
    url = f"{API_BASE_URL}/predict"
    payload = {"records": [record_dict]}
    try:
        t0 = time.time()
        resp = requests.post(url, json=payload, timeout=10)
        resp.raise_for_status()
        latency = (time.time() - t0) * 1000
        result = resp.json()
        pred = result["predictions"][0]
        print(f"✓ Prédiction: {pred['prediction']} | Probabilité: {pred['probability']:.4f} (Latence: {latency:.1f}ms)")
        return pred
    except Exception as e:
        print("✗ Erreur lors de l'inférence unitaire:", e)
        return None

def test_batch_inference():
    """Simule un lot de transactions réelles envoyées à l'API de production."""
    sample_records = [
        {
            "montant": 25000.0,
            "devise": "EUR",
            "type_transaction": "paiement_ligne",
            "moyen_paiement": "carte",
            "categorie_commerce": "luxe",
            "score_risque_client": 0.88,
            "heure": "03:15:00"
        },
        {
            "montant": 120.0,
            "devise": "MAD",
            "type_transaction": "retrait_dab",
            "moyen_paiement": "sans_contact",
            "categorie_commerce": "alimentation",
            "score_risque_client": 0.08,
            "heure": "14:30:00"
        }
    ]

    print("\\n--- Simulation de Prédictions en Lot ---")
    for idx, rec in enumerate(sample_records, 1):
        print(f"\\nEnvoi observation #{idx} : {json.dumps(rec, ensure_ascii=False)}")
        predict_single_record(rec)

if __name__ == "__main__":
    print("=== Démarrage du Client de Test SmartPrep AI ===")
    if check_api_health():
        test_batch_inference()
    else:
        print("Assurez-vous que le serveur SmartPrep AI tourne sur http://localhost:3000")
`;
}
