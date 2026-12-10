/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { ModelResult } from '../types/data';

interface ConfusionMatrixViewProps {
  models: ModelResult[];
  selectedModelId?: string;
  onSelectModel?: (id: string) => void;
}

export const ConfusionMatrixView: React.FC<ConfusionMatrixViewProps> = ({
  models,
  selectedModelId,
  onSelectModel
}) => {
  const [displayMode, setDisplayMode] = useState<'counts' | 'percentages'>('counts');

  const currentModel =
    models.find((m) => m.id === selectedModelId) ||
    models.find((m) => m.is_best) ||
    models[0];

  if (!currentModel || !currentModel.confusion_matrix) {
    return (
      <div className="p-6 bg-slate-900 border border-slate-800 rounded-xl text-center text-slate-400">
        Aucune matrice de confusion disponible. Veuillez d'abord exécuter l'entraînement des modèles.
      </div>
    );
  }

  const cm = currentModel.confusion_matrix;
  const classes = cm.classes;
  const isBinary = cm.is_binary;

  return (
    <div className="bg-[#15171D] border border-white/10 rounded-2xl p-6 shadow-2xl">
      {/* Header & Controls */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6 pb-4 border-b border-white/10">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-lg font-bold text-[#F4F3F1]">
              Matrice de Confusion sur Dataset de Test Non Vu
            </h3>
            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-[#1D2028] text-[#FF6B65] border border-[#E94250]/30">
              Exigence 17
            </span>
          </div>
          <p className="text-xs text-[#858A96] mt-1">
            Évaluation rigoureuse sur {cm.total_samples} observations de test. Comparaison des prédictions réelles aux vérités terrain.
          </p>
        </div>

        {/* Display Mode Switch */}
        <div className="flex items-center gap-1.5 bg-[#1D2028] p-1 rounded-xl border border-white/10">
          <button
            onClick={() => setDisplayMode('counts')}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
              displayMode === 'counts'
                ? 'bg-[#E94250] text-white shadow-xs font-semibold'
                : 'text-[#858A96] hover:text-[#F4F3F1]'
            }`}
          >
            Effectifs Réels
          </button>
          <button
            onClick={() => setDisplayMode('percentages')}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
              displayMode === 'percentages'
                ? 'bg-[#E94250] text-white shadow-xs font-semibold'
                : 'text-[#858A96] hover:text-[#F4F3F1]'
            }`}
          >
            Pourcentages Normalisés (%)
          </button>
        </div>
      </div>

      {/* Model Strategy Comparator Bar */}
      <div className="flex flex-wrap items-center gap-2 mb-6">
        <span className="text-xs font-medium text-[#858A96]">Modèle actif :</span>
        {models.map((m) => (
          <button
            key={m.id}
            onClick={() => onSelectModel && onSelectModel(m.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer border ${
              m.id === currentModel.id
                ? 'bg-gradient-to-r from-[#E94250] to-[#FF6B65] text-white border-[#E94250] shadow-md shadow-[#E94250]/20 font-semibold'
                : 'bg-[#1D2028] text-[#858A96] border-white/10 hover:border-white/20 hover:text-white'
            }`}
          >
            {m.name} {m.is_best ? '★' : ''}
          </button>
        ))}
      </div>

      {/* Heatmap Grid & Metrics Container */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        {/* Heatmap (col-span-7) */}
        <div className="lg:col-span-7 flex flex-col items-center">
          <div className="text-center font-semibold text-xs text-[#858A96] uppercase tracking-wider mb-2">
            Axes des Prédictions du Modèle (Prédit)
          </div>

          <div className="flex items-center">
            {/* Vertical Y-Axis Label */}
            <div className="writing-vertical -rotate-180 text-xs font-semibold text-[#858A96] uppercase tracking-wider mr-4 text-center">
              Classes Réelles (Vérité Terrain)
            </div>

            {/* Matrix Table */}
            <div className="border border-white/10 rounded-xl overflow-hidden shadow-xl">
              <table className="border-collapse">
                <thead>
                  <tr className="bg-[#1D2028]">
                    <th className="p-3 text-xs font-bold text-[#858A96] border-r border-b border-white/10">
                      Réel \ Prédit
                    </th>
                    {classes.map((cls) => (
                      <th
                        key={cls}
                        className="p-3 text-xs font-bold text-[#F4F3F1] border-b border-white/10 min-w-[100px] text-center"
                      >
                        Prédit: {cls}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {classes.map((actualClass, i) => (
                    <tr key={actualClass} className="border-b border-white/5">
                      <td className="p-3 text-xs font-bold text-[#F4F3F1] bg-[#1D2028]/70 border-r border-white/10">
                        Réel: {actualClass}
                      </td>
                      {classes.map((_, j) => {
                        const count = cm.matrix[i]?.[j] ?? 0;
                        const pct = cm.normalized_matrix[i]?.[j] ?? 0;
                        const isDiagonal = i === j;

                        // Intensity color with Signature Dark palette
                        const intensity = isDiagonal
                          ? pct > 70
                            ? 'bg-emerald-950/40 text-emerald-300 border-emerald-500/30'
                            : 'bg-[#1D2028] text-white border-white/10'
                          : count > 0
                          ? 'bg-[#E94250]/20 text-[#FF6B65] border-[#E94250]/30'
                          : 'bg-[#090A0D] text-[#858A96]/50';

                        return (
                          <td
                            key={j}
                            className={`p-4 text-center border-r border-white/5 ${intensity} transition-colors`}
                          >
                            <div className="text-base font-bold">
                              {displayMode === 'counts' ? count : `${pct}%`}
                            </div>
                            <div className="text-[11px] opacity-75 mt-0.5">
                              {displayMode === 'counts' ? `(${pct}%)` : `(${count} obs)`}
                            </div>
                            {isBinary && (
                              <div className="text-[10px] uppercase font-mono tracking-wider mt-1 font-semibold opacity-90">
                                {i === 0 && j === 0 && 'True Neg (TN)'}
                                {i === 0 && j === 1 && 'False Pos (FP)'}
                                {i === 1 && j === 0 && 'False Neg (FN)'}
                                {i === 1 && j === 1 && 'True Pos (TP)'}
                              </div>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Metrics & Diagnostic Interpretation (col-span-5) */}
        <div className="lg:col-span-5 flex flex-col gap-4">
          {isBinary && (
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-[#1D2028] border border-white/10 rounded-xl p-3">
                <span className="text-[11px] text-[#858A96] font-medium">True Positives (TP)</span>
                <div className="text-xl font-bold text-emerald-400 mt-0.5">{cm.tp ?? 0}</div>
                <span className="text-[10px] text-[#858A96]">Fraudes bien détectées</span>
              </div>
              <div className="bg-[#1D2028] border border-[#E94250]/30 rounded-xl p-3">
                <span className="text-[11px] text-[#FF6B65] font-medium">False Negatives (FN)</span>
                <div className="text-xl font-bold text-[#FF6B65] mt-0.5">{cm.fn ?? 0}</div>
                <span className="text-[10px] text-[#858A96]">Fraudes manquées (Danger)</span>
              </div>
              <div className="bg-[#1D2028] border border-white/10 rounded-xl p-3">
                <span className="text-[11px] text-[#858A96] font-medium">Recall (Sensibilité)</span>
                <div className="text-xl font-bold text-white mt-0.5">{((cm.recall ?? 0) * 100).toFixed(1)}%</div>
                <span className="text-[10px] text-[#858A96]">Taux de détection</span>
              </div>
              <div className="bg-[#1D2028] border border-[#E94250]/30 rounded-xl p-3">
                <span className="text-[11px] text-[#FF6B65] font-medium">F2-Score (Fraude)</span>
                <div className="text-xl font-bold text-[#FF6B65] mt-0.5">{((cm.f2 ?? 0) * 100).toFixed(1)}%</div>
                <span className="text-[10px] text-[#858A96]">Poids x2 sur Recall</span>
              </div>
            </div>
          )}

          {/* Educational Note on Imbalance (Requirement 17.5) */}
          <div className="bg-[#1D2028] border border-amber-500/30 rounded-xl p-4 text-xs text-amber-200/90">
            <h4 className="font-bold flex items-center gap-1.5 mb-1.5 text-amber-300">
              <span>⚠️</span> Pourquoi l'Accuracy est trompeuse sur ce dataset
            </h4>
            <p className="leading-relaxed">
              Sur un dataset déséquilibré (ex: 4% de fraudes), un modèle naïf qui prédit toujours 0 obtiendrait <strong>96% d'Accuracy</strong> tout en ayant un <strong>Recall de 0%</strong> (aucune fraude stoppée).
              En détection de fraude, un <em>Faux Négatif (FN)</em> coûte infiniment plus cher qu'un <em>Faux Positif (FP)</em>, c'est pourquoi le <strong>Recall</strong> et le <strong>F2-Score</strong> sont les métriques décisionnelles retenues.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
