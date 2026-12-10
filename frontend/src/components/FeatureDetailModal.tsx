/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { FeatureDataType, FeatureProfile, TransformationOperation } from '../types/data';

interface FeatureDetailModalProps {
  feature: FeatureProfile;
  onClose: () => void;
  onUpdateDecision: (
    featureName: string,
    operation: TransformationOperation,
    status: FeatureProfile['user_decision']['status'],
    userType?: FeatureDataType
  ) => void;
}

export const FeatureDetailModal: React.FC<FeatureDetailModalProps> = ({
  feature,
  onClose,
  onUpdateDecision
}) => {
  const [selectedOperation, setSelectedOperation] = useState<TransformationOperation>(
    feature.user_decision.operation
  );
  const [userType, setUserType] = useState<FeatureDataType>(
    feature.user_type || feature.detected_type
  );

  const stats = feature.common_stats;
  const num = feature.numeric_stats;
  const cat = feature.categorical_stats;
  const dt = feature.datetime_stats;
  const reco = feature.recommendation;

  const handleSaveDecision = (status: FeatureProfile['user_decision']['status']) => {
    onUpdateDecision(feature.name, selectedOperation, status, userType);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="bg-white dark:bg-[#15171D] border border-slate-200 dark:border-white/10 rounded-2xl w-full max-w-4xl max-h-[90vh] overflow-y-auto shadow-2xl text-slate-900 dark:text-[#F4F3F1]">
        {/* Modal Header */}
        <div className="sticky top-0 bg-white/95 dark:bg-[#15171D]/95 backdrop-blur-md border-b border-slate-200 dark:border-white/10 p-6 flex justify-between items-start z-10">
          <div>
            <div className="flex items-center gap-3">
              <h2 className="text-xl font-bold text-slate-900 dark:text-white font-mono">
                {feature.name}
              </h2>
              <span className="text-xs font-semibold px-2.5 py-1 rounded-md bg-rose-50 dark:bg-[#1D2028] text-rose-700 dark:text-[#FF6B65] border border-rose-200 dark:border-white/10 font-mono">
                {feature.detected_type}
              </span>
              <span className="text-xs font-semibold px-2.5 py-1 rounded-md bg-slate-100 dark:bg-[#1D2028] text-slate-600 dark:text-[#858A96] border border-slate-200 dark:border-white/5">
                Statut : {feature.user_decision.status}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-[#858A96] mt-1">
              Règle de détection : {feature.detection_rule}
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-lg font-bold p-1 cursor-pointer"
          >
            ✕
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* Section 1: Type Correction & General Profile */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-slate-50 dark:bg-slate-800/50 p-4 rounded-xl border border-slate-200 dark:border-slate-700/60">
              <label className="block text-xs font-semibold text-slate-500 mb-1.5">
                Type de Données (Correction Manuelle - B.3)
              </label>
              <select
                value={userType}
                onChange={(e) => setUserType(e.target.value as FeatureDataType)}
                className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-200"
              >
                <option value="numeric_continuous">numeric_continuous</option>
                <option value="numeric_discrete">numeric_discrete</option>
                <option value="categorical_nominal">categorical_nominal</option>
                <option value="categorical_ordinal">categorical_ordinal</option>
                <option value="binary">binary</option>
                <option value="datetime">datetime</option>
                <option value="identifier">identifier</option>
                <option value="text">text</option>
                <option value="constant">constant</option>
                <option value="empty">empty</option>
              </select>
            </div>

            <div className="bg-slate-50 dark:bg-slate-800/50 p-4 rounded-xl border border-slate-200 dark:border-slate-700/60">
              <div className="text-xs font-semibold text-slate-500">Valeurs Manquantes</div>
              <div className="text-xl font-bold text-slate-900 dark:text-white mt-1">
                {stats.missing_count} <span className="text-xs text-slate-400 font-normal">({stats.missing_percentage}%)</span>
              </div>
            </div>

            <div className="bg-slate-50 dark:bg-slate-800/50 p-4 rounded-xl border border-slate-200 dark:border-slate-700/60">
              <div className="text-xs font-semibold text-slate-500">Cardinalité / Uniques</div>
              <div className="text-xl font-bold text-slate-900 dark:text-white mt-1">
                {stats.unique_count} <span className="text-xs text-slate-400 font-normal">({stats.unique_percentage}%)</span>
              </div>
            </div>
          </div>

          {/* Section 2: Detailed Statistics (Numeric or Categorical) */}
          {num && (
            <div className="bg-slate-50 dark:bg-slate-800/40 p-5 rounded-xl border border-slate-200 dark:border-slate-700/60">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-3">
                Statistiques Descriptives Approfondies
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div><span className="text-slate-400">Moyenne :</span> <strong className="text-slate-800 dark:text-slate-200">{num.mean}</strong></div>
                <div><span className="text-slate-400">Médiane :</span> <strong className="text-slate-800 dark:text-slate-200">{num.median}</strong></div>
                <div><span className="text-slate-400">Écart-Type (std) :</span> <strong className="text-slate-800 dark:text-slate-200">{num.std}</strong></div>
                <div><span className="text-slate-400">Étendue (Min - Max) :</span> <strong className="text-slate-800 dark:text-slate-200">[{num.min}, {num.max}]</strong></div>
                <div><span className="text-slate-400">Quartiles [Q1, Q3] :</span> <strong className="text-slate-800 dark:text-slate-200">[{num.q1}, {num.q3}]</strong></div>
                <div><span className="text-slate-400">IQR :</span> <strong className="text-slate-800 dark:text-slate-200">{num.iqr}</strong></div>
                <div><span className="text-slate-400">Skewness (Asymétrie) :</span> <strong className="text-slate-800 dark:text-slate-200">{num.skewness}</strong></div>
                <div><span className="text-slate-400">Kurtosis :</span> <strong className="text-slate-800 dark:text-slate-200">{num.kurtosis}</strong></div>
                <div><span className="text-slate-400">Outliers IQR :</span> <strong className="text-rose-600 dark:text-rose-400">{num.outliers_iqr_count} ({num.outlier_percentage}%)</strong></div>
                <div><span className="text-slate-400">Valeurs Négatives :</span> <strong className="text-slate-800 dark:text-slate-200">{num.negative_count}</strong></div>
                <div><span className="text-slate-400">Zéros :</span> <strong className="text-slate-800 dark:text-slate-200">{num.zeros_count}</strong></div>
                <div><span className="text-slate-400">Normalité estimée :</span> <strong className={num.is_normal ? 'text-emerald-500' : 'text-amber-500'}>{num.is_normal ? 'OUI' : 'NON'}</strong></div>
              </div>

              {/* Histogram preview */}
              {num.histogram && num.histogram.length > 0 && (
                <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-700/60">
                  <div className="text-xs font-semibold text-slate-500 mb-2">Distribution des Fréquences (Histogramme)</div>
                  <div className="flex items-end gap-1.5 h-20 w-full">
                    {num.histogram.map((bin, i) => {
                      const maxCount = Math.max(...num.histogram.map((h) => h.count)) || 1;
                      const heightPct = Math.max(10, (bin.count / maxCount) * 100);
                      return (
                        <div key={i} className="flex-1 flex flex-col items-center h-full justify-end group relative">
                          <div
                            style={{ height: `${heightPct}%` }}
                            className="w-full bg-gradient-to-t from-[#E94250] to-[#FF6B65] hover:opacity-90 rounded-t-xs transition-all shadow-xs"
                          />
                          <span className="text-[9px] text-slate-400 truncate w-full text-center mt-1">
                            {bin.binStart}
                          </span>
                          {/* Tooltip */}
                          <div className="hidden group-hover:block absolute -top-8 bg-slate-900 text-white text-[10px] px-2 py-1 rounded shadow-md z-20 whitespace-nowrap">
                            [{bin.binStart} à {bin.binEnd}] : {bin.count} obs
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {cat && (
            <div className="bg-slate-50 dark:bg-slate-800/40 p-5 rounded-xl border border-slate-200 dark:border-slate-700/60">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-3">
                Distribution Catégorielle & Modalités
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs mb-4">
                <div><span className="text-slate-400">Mode :</span> <strong className="text-slate-800 dark:text-slate-200">{cat.mode}</strong></div>
                <div><span className="text-slate-400">Fréquence dominante :</span> <strong className="text-slate-800 dark:text-slate-200">{cat.dominant_percentage}%</strong></div>
                <div><span className="text-slate-400">Entropie :</span> <strong className="text-slate-800 dark:text-slate-200">{cat.entropy}</strong></div>
              </div>
              <div className="space-y-1.5">
                {cat.top_categories.slice(0, 5).map((tc) => (
                  <div key={tc.label} className="flex items-center gap-2 text-xs">
                    <span className="w-32 truncate text-slate-600 dark:text-slate-300">{tc.label}</span>
                    <div className="flex-1 bg-slate-200 dark:bg-slate-700 rounded-full h-2 overflow-hidden">
                      <div className="bg-purple-600 h-full rounded-full" style={{ width: `${tc.percentage}%` }} />
                    </div>
                    <span className="text-slate-500 font-mono w-16 text-right">{tc.percentage}%</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Section 3: Rule-Based Recommendation (Consigne Enseignant C.1) */}
          <div className="bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800/80 rounded-xl p-5">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <span className="text-blue-600 dark:text-blue-400 font-bold text-sm">
                  💡 Recommandation du Moteur Explicable
                </span>
                <span className="text-xs font-mono bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-300 px-2 py-0.5 rounded">
                  {reco.rule_id}
                </span>
              </div>
              <span className="text-xs font-semibold uppercase px-2 py-0.5 rounded bg-blue-200 dark:bg-blue-800 text-blue-900 dark:text-blue-100">
                Priorité : {reco.priority}
              </span>
            </div>
            <div className="text-base font-bold text-slate-900 dark:text-white mt-1">
              {reco.operation}
            </div>
            <p className="text-xs text-blue-950 dark:text-blue-200 mt-1 leading-relaxed">
              <strong>Motif :</strong> {reco.reason}
            </p>
            <p className="text-xs text-slate-700 dark:text-slate-300 mt-2 bg-white/60 dark:bg-slate-900/60 p-3 rounded-lg border border-blue-100 dark:border-blue-900/50">
              <strong>Démonstration Statistique :</strong> {reco.detailed_justification}
            </p>
            <div className="text-xs text-emerald-700 dark:text-emerald-400 mt-2 font-medium">
              Impact ML attendu : {reco.expected_impact}
            </div>
          </div>

          {/* Section 4: All Possible Alternatives (Consigne Enseignant C.12) */}
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-3">
              Alternatives Disponibles & Comparaison des Impacts
            </h3>
            <div className="space-y-3">
              {/* Option 1: Primary recommendation */}
              <label className={`block p-4 rounded-xl border transition-all cursor-pointer ${
                selectedOperation === reco.operation
                  ? 'border-blue-500 bg-blue-50/50 dark:bg-blue-950/20 ring-1 ring-blue-500'
                  : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'
              }`}>
                <div className="flex items-center gap-3">
                  <input
                    type="radio"
                    name="op"
                    checked={selectedOperation === reco.operation}
                    onChange={() => setSelectedOperation(reco.operation)}
                    className="text-blue-600 focus:ring-0"
                  />
                  <div>
                    <strong className="text-xs font-bold text-slate-900 dark:text-white">
                      [Recommandé] {reco.operation}
                    </strong>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {reco.reason}
                    </p>
                  </div>
                </div>
              </label>

              {/* Other alternatives */}
              {reco.alternatives.map((alt) => (
                <label
                  key={alt.operation}
                  className={`block p-4 rounded-xl border transition-all cursor-pointer ${
                    selectedOperation === alt.operation
                      ? 'border-blue-500 bg-blue-50/50 dark:bg-blue-950/20 ring-1 ring-blue-500'
                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <input
                      type="radio"
                      name="op"
                      checked={selectedOperation === alt.operation}
                      onChange={() => setSelectedOperation(alt.operation)}
                      className="text-blue-600 focus:ring-0 mt-0.5"
                    />
                    <div className="space-y-1.5 flex-1">
                      <div className="flex items-center justify-between">
                        <strong className="text-xs font-bold text-slate-900 dark:text-white">
                          {alt.label} ({alt.operation})
                        </strong>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                          Complexité : {alt.complexity}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300">{alt.description}</p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] pt-1">
                        <div className="text-emerald-700 dark:text-emerald-400">
                          ✓ <strong>Avantage :</strong> {alt.pros}
                        </div>
                        <div className="text-rose-700 dark:text-rose-400">
                          ✗ <strong>Limite / Risque :</strong> {alt.cons}
                        </div>
                      </div>
                      <div className="text-[11px] text-purple-600 dark:text-purple-400 font-medium pt-0.5">
                        Impact ML : {alt.ml_impact}
                      </div>
                    </div>
                  </div>
                </label>
              ))}

              {/* Fallback keep as is */}
              <label className={`block p-3 rounded-xl border transition-all cursor-pointer ${
                selectedOperation === 'keep_as_is'
                  ? 'border-blue-500 bg-blue-50/50 dark:bg-blue-950/20'
                  : 'border-slate-200 dark:border-slate-800'
              }`}>
                <div className="flex items-center gap-3">
                  <input
                    type="radio"
                    name="op"
                    checked={selectedOperation === 'keep_as_is'}
                    onChange={() => setSelectedOperation('keep_as_is')}
                    className="text-blue-600 focus:ring-0"
                  />
                  <span className="text-xs text-slate-700 dark:text-slate-300">
                    Conserver la variable sans aucune transformation (keep_as_is)
                  </span>
                </div>
              </label>
            </div>
          </div>
        </div>

        {/* Modal Footer Actions */}
        <div className="sticky bottom-0 bg-white/95 dark:bg-[#15171D]/95 backdrop-blur-md border-t border-slate-200 dark:border-white/10 p-4 px-6 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-slate-500 dark:text-[#858A96]">
            Choix actuel : <strong className="text-slate-900 dark:text-white font-mono">{selectedOperation}</strong>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => handleSaveDecision('ignored')}
              className="px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-white/10 text-slate-600 dark:text-[#858A96] hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/5 cursor-pointer transition-colors shadow-xs"
            >
              Ignorer Recommandation
            </button>
            <button
              onClick={() => handleSaveDecision(selectedOperation === reco.operation ? 'accepted' : 'modified')}
              className="px-4 py-2 text-xs font-bold rounded-lg bg-gradient-to-r from-rose-600 to-red-500 text-white shadow-md shadow-rose-600/20 hover:opacity-95 cursor-pointer active:scale-95 transition-all"
            >
              Enregistrer Décision
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
