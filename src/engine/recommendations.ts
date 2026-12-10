/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  AlternativeOption,
  CategoricalStatistics,
  CommonStatistics,
  DataIssue,
  DatetimeStatistics,
  FeatureDataType,
  NumericStatistics,
  RecommendationInfo
} from '../types/data';

/**
 * Configurable thresholds for recommendation rules
 */
export const THRESHOLDS = {
  SKEWNESS_SYMMETRIC: 0.5,
  SKEWNESS_SEVERE: 1.0,
  OUTLIER_MODERATE_PCT: 5.0,
  OUTLIER_SEVERE_PCT: 10.0,
  MISSING_MODERATE_PCT: 5.0,
  MISSING_HIGH_PCT: 40.0,
  MISSING_CRITICAL_PCT: 60.0,
  CARDINALITY_LOW: 10,
  CARDINALITY_HIGH: 15,
  IDENTIFIER_UNIQUENESS_PCT: 95.0
};

/**
 * Generates rule-based explicable recommendations and alternatives for any feature
 */
export function generateRecommendationsForFeature(
  name: string,
  detectedType: FeatureDataType,
  issues: DataIssue[],
  commonStats: CommonStatistics,
  numericStats?: NumericStatistics,
  categoricalStats?: CategoricalStatistics,
  datetimeStats?: DatetimeStatistics
): RecommendationInfo {
  const missingPct = commonStats.missing_percentage;

  // Rule 1: Empty Column
  if (detectedType === 'empty' || issues.includes('all_empty')) {
    return {
      rule_id: 'RULE_EMPTY_DROP',
      operation: 'drop_column',
      priority: 'critical',
      confidence: 1.0,
      reason: '100% de valeurs manquantes.',
      detailed_justification: `La variable '${name}' ne contient aucune observation valide. Elle n'apporte aucune variance ni signal statistique exploitable.`,
      expected_impact: 'Élimination du bruit et réduction des dimensions inutiles.',
      parameters: {},
      alternatives: [
        {
          operation: 'keep_as_is',
          label: 'Conserver la colonne',
          description: 'Garder la colonne vide (non recommandé).',
          pros: 'Préserve la structure brute.',
          cons: 'Fait planter la plupart des modèles de ML.',
          complexity: 'faible',
          ml_impact: 'Négatif (incompatible avec les estimateurs Scikit-learn).'
        }
      ]
    };
  }

  // Rule 2: Constant Column
  if (detectedType === 'constant' || issues.includes('constant_value')) {
    return {
      rule_id: 'RULE_CONSTANT_DROP',
      operation: 'drop_column',
      priority: 'high',
      confidence: 0.98,
      reason: 'Variance nulle (colonne constante).',
      detailed_justification: `La colonne '${name}' présente une seule et unique valeur sur l'ensemble du dataset. Sa variance est de 0, ce qui la rend inutile pour tout algorithme d'apprentissage.`,
      expected_impact: 'Simplification du modèle et évitement de singularité matricielle.',
      parameters: {},
      alternatives: [
        {
          operation: 'keep_as_is',
          label: 'Conserver la variable',
          description: 'Laisser la variable telle quelle.',
          pros: 'Aucune modification.',
          cons: 'Zéro pouvoir prédictif.',
          complexity: 'faible',
          ml_impact: 'Neutre à négatif.'
        }
      ]
    };
  }

  // Rule 3: Identifier Column (e.g. client_id, transaction_id)
  if (detectedType === 'identifier' || issues.includes('identifier_column')) {
    return {
      rule_id: 'RULE_IDENTIFIER_EXCLUDE',
      operation: 'drop_column',
      priority: 'high',
      confidence: 0.95,
      reason: "Identifiant technique avec taux d'unicité très élevé.",
      detailed_justification: `La variable '${name}' possède ${commonStats.unique_percentage}% de valeurs uniques. Utilisée telle quelle en entrée d'un arbre ou réseau, elle provoquerait un surapprentissage immédiat (mémorisation des IDs) sans généralisation.`,
      expected_impact: 'Prévention stricte du surapprentissage par mémorisation.',
      parameters: { keep_as_metadata: true },
      alternatives: [
        {
          operation: 'keep_as_is',
          label: 'Conserver pour GroupSplit ou métadonnée',
          description: "Ne pas exclure du dataset mais l'utiliser pour la séparation par groupe (e.g. GroupKFold sur client_id).",
          pros: 'Permet une validation croisée groupée anti-fuite (ex: tous les achats d\'un même client dans le même fold).',
          cons: 'Ne doit JAMAIS être fourni comme prédicteur direct au modèle.',
          complexity: 'moyenne',
          ml_impact: 'Excellente stratégie de validation croisée anti-leakage.'
        }
      ]
    };
  }

  // Rule 4: Critical Missingness (> 60%)
  if (missingPct > THRESHOLDS.MISSING_CRITICAL_PCT) {
    return {
      rule_id: 'RULE_MISSING_CRITICAL_60',
      operation: 'drop_column',
      priority: 'critical',
      confidence: 0.9,
      reason: `Taux de valeurs manquantes critique (${missingPct}% > ${THRESHOLDS.MISSING_CRITICAL_PCT}%).`,
      detailed_justification: `Plus de 60% des données sont absentes. Une imputation artificielle risquerait d'injecter une fausse certitude et de biaiser la distribution.`,
      expected_impact: 'Suppression d\'un prédicteur trop dégradé.',
      parameters: {},
      alternatives: [
        {
          operation: 'knn_imputation',
          label: 'Imputation KNN k=5',
          description: 'Estimer les valeurs manquantes via les 5 plus proches voisins.',
          pros: 'Préserve les observations si la variable est d\'une importance métier critique.',
          cons: 'Coût en calcul élevé et risque d\'artefacts.',
          complexity: 'élevée',
          ml_impact: 'Possible maintien du signal si fortement corrélée aux autres features.'
        },
        {
          operation: 'constant_imputation',
          label: 'Imputation constante indicatrice',
          description: 'Remplacer par une modalité explicite "MISSING".',
          pros: 'Transforme l\'absence en information potentiellement prédictive.',
          cons: 'Applicable surtout si le mécanisme d\'absence est MNAR (Non Aléatoire).',
          complexity: 'faible',
          ml_impact: 'Permet au modèle d\'apprendre du pattern de missingness.'
        }
      ]
    };
  }

  // Rule 5: Datetime Variables
  if (detectedType === 'datetime') {
    return {
      rule_id: 'RULE_TEMPORAL_FEATURE_ENGINEERING',
      operation: 'extract_temporal_components',
      priority: 'high',
      confidence: 0.95,
      reason: 'Variable temporelle nécessitant une extraction de caractéristiques exploitables.',
      detailed_justification: `Les modèles ML ne peuvent pas ingérer directement des chaînes de dates ou timestamps bruts. L'extraction de composantes (année, mois, jour, jour de semaine, heure, weekend, plage horaire) et leur encodage cyclique permettent de capturer la saisonnalité.`,
      expected_impact: 'Création de prédicteurs temporels pertinents (ex: heure de transaction, weekend).',
      parameters: {
        extract_year: true,
        extract_month: true,
        extract_day: true,
        extract_dayofweek: true,
        extract_hour: datetimeStats?.has_time ?? false,
        extract_is_weekend: true,
        cyclic_sin_cos: true,
        drop_original: true
      },
      alternatives: [
        {
          operation: 'drop_column',
          label: 'Exclure la date',
          description: 'Supprimer la colonne si elle ne porte aucun signal récurrent.',
          pros: 'Évite les risques de fuite temporelle si le dataset est séquentiel.',
          cons: 'Perte de toute information temporelle.',
          complexity: 'faible',
          ml_impact: 'Réduction de dimension.'
        },
        {
          operation: 'keep_as_is',
          label: 'Conserver pour partition temporelle (TimeSeriesSplit)',
          description: 'Conserver la date comme index chronologique pour la séparation temporelle sans transformation.',
          pros: 'Validation temporelle réaliste sans fuite du futur vers le passé.',
          cons: 'Non exploitable directement par les modèles linéaires classiques.',
          complexity: 'faible',
          ml_impact: 'Garantit l\'absence de data leakage temporel.'
        }
      ]
    };
  }

  // Rule 6: Numerical Variables
  if (detectedType === 'numeric_continuous' || detectedType === 'numeric_discrete') {
    const isSkewed = numericStats ? Math.abs(numericStats.skewness) > THRESHOLDS.SKEWNESS_SYMMETRIC : false;
    const hasOutliers = numericStats ? numericStats.outlier_percentage > THRESHOLDS.OUTLIER_MODERATE_PCT : false;
    const hasNegatives = numericStats ? numericStats.negative_count > 0 : false;
    const hasMissing = missingPct > 0;

    // Numerical with missing values
    if (hasMissing) {
      if (isSkewed || hasOutliers) {
        return {
          rule_id: 'RULE_NUM_MISSING_SKEW_OUTLIERS',
          operation: 'median_imputation',
          priority: 'high',
          confidence: 0.92,
          reason: `Distribution asymétrique (Skewness: ${numericStats?.skewness}) et présence d'outliers (${numericStats?.outlier_percentage}%).`,
          detailed_justification: `La moyenne (${numericStats?.mean}) est fortement tirée par les valeurs extrêmes par rapport à la médiane (${numericStats?.median}). L'imputation par la médiane est robuste aux anomalies et préserve le centre de gravité réel des données.`,
          expected_impact: 'Remplacement des NaN sans distorsion de la tendance centrale.',
          parameters: { method: 'median' },
          alternatives: [
            {
              operation: 'mean_imputation',
              label: 'Imputation par la moyenne',
              description: 'Remplacer les NaN par la moyenne arithmétique.',
              pros: 'Simple et standard.',
              cons: `Biaisée par les ${numericStats?.outlier_percentage}% de valeurs extrêmes.`,
              complexity: 'faible',
              ml_impact: 'Peut décaler artificiellement le centre des données.'
            },
            {
              operation: 'knn_imputation',
              label: 'Imputation KNN (k=5)',
              description: 'Imputer en utilisant les k voisins les plus proches.',
              pros: 'Tient compte des corrélations multivariées.',
              cons: 'Sensible aux distances et coûteux sur de grands volumes.',
              complexity: 'élevée',
              ml_impact: 'Très précis si forte structure de corrélation.'
            }
          ]
        };
      } else {
        return {
          rule_id: 'RULE_NUM_MISSING_SYMMETRIC',
          operation: 'mean_imputation',
          priority: 'medium',
          confidence: 0.9,
          reason: `Distribution approximativement symétrique (Skewness: ${numericStats?.skewness}) et peu d'outliers.`,
          detailed_justification: `La moyenne (${numericStats?.mean}) et la médiane (${numericStats?.median}) sont très proches. L'imputation par la moyenne est optimale pour minimiser l'erreur quadratique.`,
          expected_impact: 'Imputation non biaisée.',
          parameters: { method: 'mean' },
          alternatives: [
            {
              operation: 'median_imputation',
              label: 'Imputation par la médiane',
              description: 'Remplacer par la médiane.',
              pros: 'Garantie de robustesse absolue.',
              cons: 'Légère perte d\'efficacité statistique si la distribution est normale.',
              complexity: 'faible',
              ml_impact: 'Presque équivalent à la moyenne sur données symétriques.'
            }
          ]
        };
      }
    }

    // Skewness transformation (if severe skewness > 1.0 or moderate skewness > 0.5)
    if (numericStats && Math.abs(numericStats.skewness) > THRESHOLDS.SKEWNESS_SYMMETRIC) {
      const isSevere = Math.abs(numericStats.skewness) > THRESHOLDS.SKEWNESS_SEVERE;
      if (!hasNegatives && numericStats.min >= 0) {
        return {
          rule_id: 'RULE_NUM_SKEW_POWER_AND_SCALING',
          operation: 'yeo_johnson_transform',
          priority: isSevere ? 'high' : 'medium',
          confidence: 0.92,
          reason: `Distribution asymétrique (Skewness: ${numericStats.skewness} ${numericStats.skewness > 0 ? '> 0, asymétrie à droite' : '< 0, asymétrie à gauche'}).`,
          detailed_justification: `La variable présente une asymétrie marquée. Conformément aux bonnes pratiques statistiques, la stratégie optimale s'effectue en deux étapes séquentielles : 1) Corriger l'asymétrie via Power Transformation (Yeo-Johnson ou Log1p), 2) Mettre à l'échelle via RobustScaler pour amortir les extrêmes résiduels sans fuite de données.`,
          expected_impact: 'Stabilisation de la variance, symétrisation de la distribution et réduction du levier des valeurs extrêmes.',
          parameters: { evaluate_power_transform: true, recommended_subsequent_scaler: 'robust_scaler' },
          alternatives: [
            {
              operation: 'log1p_transform',
              label: 'Log1p Transformation [Log(1 + x)]',
              description: 'Transformation logarithmique naturelle pour valeurs positives ou nulles.',
              pros: 'Excellente stabilisation de variance et compression de l\'asymétrie droite.',
              cons: 'Non applicable sur valeurs négatives.',
              complexity: 'faible',
              ml_impact: 'Très efficace pour les montants, revenus et prix.'
            },
            {
              operation: 'robust_scaler',
              label: 'RobustScaler seul (Médiane & IQR)',
              description: 'Centrage sur la médiane et réduction par l\'écart interquartile IQR.',
              pros: 'Évite que les valeurs extrêmes n\'écrasent l\'échelle.',
              cons: 'Attention : le RobustScaler ne modifie pas l\'asymétrie de la forme de distribution.',
              complexity: 'faible',
              ml_impact: 'Idéal si combiné ou si vous utilisez des modèles à base d\'arbres (Random Forest, XGBoost).'
            },
            {
              operation: 'standard_scaler',
              label: 'StandardScaler (Z-Score)',
              description: 'Centrage-réduction classique (moyenne=0, écart-type=1).',
              pros: 'Standard.',
              cons: 'Sensible aux fortes asymétries et valeurs extrêmes.',
              complexity: 'faible',
              ml_impact: 'Optimal uniquement si la distribution est déjà approximativement normale.'
            }
          ]
        };
      } else {
        return {
          rule_id: 'RULE_NUM_SKEW_NEGATIVE_YEO_JOHNSON',
          operation: 'yeo_johnson_transform',
          priority: isSevere ? 'high' : 'medium',
          confidence: 0.92,
          reason: `Asymétrie (Skewness: ${numericStats.skewness}) avec présence de valeurs négatives (${numericStats.negative_count} valeurs < 0).`,
          detailed_justification: `La fonction Log1p est strictement INTERDITE car le logarithme n'est pas défini pour les valeurs négatives. La transformation Yeo-Johnson gère rigoureusement les nombres négatifs et nuls sur tout le domaine réel. Un RobustScaler subséquent est recommandé.`,
          expected_impact: 'Symétrisation mathématiquement valide sur tout le domaine réel sans division par zéro.',
          parameters: { evaluate_power_transform: true, recommended_subsequent_scaler: 'robust_scaler' },
          alternatives: [
            {
              operation: 'robust_scaler',
              label: 'RobustScaler (Médiane & IQR)',
              description: 'Mise à l\'échelle basée sur médiane et IQR.',
              pros: 'Résistant aux valeurs extrêmes sans calcul de logarithme.',
              cons: 'Ne modifie pas l\'asymétrie intrinsèque.',
              complexity: 'faible',
              ml_impact: 'Neutre et robuste aux perturbations.'
            }
          ]
        };
      }
    }

    // Outliers analysis: Explicitly prefer RobustScaler & Preservation as valid statistical choice
    if (hasOutliers && numericStats && numericStats.outlier_percentage > THRESHOLDS.OUTLIER_MODERATE_PCT) {
      return {
        rule_id: 'RULE_NUM_OUTLIER_ROBUST_SCALER',
        operation: 'robust_scaler',
        priority: 'high',
        confidence: 0.9,
        reason: `Présence d'outliers (${numericStats.outlier_percentage}% selon la règle IQR). Règle absolue : aucune suppression aveugle d'extrêmes valides.`,
        detailed_justification: `Les observations extrêmes (${numericStats.outlier_percentage}% au-delà de 1.5*IQR) peuvent représenter des anomalies critiques (ex: fraudes, transactions rares) ou des comportements métier légitimes. La stratégie recommandée consiste à utiliser RobustScaler (centrage médian et division par IQR) pour immuniser l'apprentissage sans tronquer ni supprimer la donnée.`,
        expected_impact: 'Échelle normalisée et robuste sans perte d\'information ni distorsion des valeurs extrêmes.',
        parameters: { with_centering: true, with_scaling: true },
        alternatives: [
          {
            operation: 'keep_as_is',
            label: 'Conserver la variable telle quelle (Modèles d\'arbres)',
            description: 'Ne modifier ni l\'échelle ni les valeurs extrêmes.',
            pros: 'Préserve rigoureusement la distribution brute sans altération.',
            cons: 'Sensible si le modèle est linéaire ou basé sur les distances euclidiennes.',
            complexity: 'faible',
            ml_impact: 'Totalement neutre pour Random Forest, XGBoost et LightGBM.'
          },
          {
            operation: 'winsorize_iqr',
            label: 'Winsorisation IQR (Capping 1.5*IQR)',
            description: 'Tronquer les valeurs extrêmes aux bornes [Q1 - 1.5*IQR, Q3 + 1.5*IQR] uniquement après acceptation explicite.',
            pros: 'Borne strictement les gradients d\'optimisation.',
            cons: 'Perte de la magnitude exacte des points exceptionnels.',
            complexity: 'moyenne',
            ml_impact: 'Sécurise les réseaux de neurones profonds et modèles linéaires.'
          },
          {
            operation: 'yeo_johnson_transform',
            label: 'Power Transformation (Yeo-Johnson)',
            description: 'Compresse la queue de distribution par transformation non linéaire.',
            pros: 'Rapproche la distribution d\'une gaussienne et réduit l\'effet levier des extrêmes.',
            cons: 'Modifie l\'interprétabilité des coefficients originaux.',
            complexity: 'moyenne',
            ml_impact: 'Excellente alternative si l\'outlier découle d\'une distribution naturellement étirée.'
          }
        ]
      };
    }

    // Default scaling recommendation for normal numerical
    return {
      rule_id: 'RULE_NUM_STANDARD_SCALING',
      operation: 'standard_scaler',
      priority: 'low',
      confidence: 0.85,
      reason: 'Variable numérique continue propre prête pour standardisation.',
      detailed_justification: `La variable ne présente pas d'anomalies majeures. Une standardisation (Z-score : moyenne=0, variance=1) assure que cette feature n'écrase pas les autres lors de l'apprentissage.`,
      expected_impact: 'Convergence rapide des modèles linéaires, KNN et SVM.',
      parameters: {},
      alternatives: [
        {
          operation: 'minmax_scaler',
          label: 'MinMaxScaler [0, 1]',
          description: 'Normaliser les valeurs dans l\'intervalle [0, 1].',
          pros: 'Préserve les valeurs nulles et bornera strictement les entrées.',
          cons: 'Sensible si de nouveaux extrêmes apparaissent en production.',
          complexity: 'faible',
          ml_impact: 'Recommandé pour les réseaux de neurones ou algorithmes basés sur la distance euclidienne.'
        },
        {
          operation: 'keep_as_is',
          label: "Conserver sans mise à l'échelle",
          description: "Ne pas appliquer de scaler.",
          pros: "Préserve les unités physiques réelles.",
          cons: "Incompatible avec SVM/KNN, mais parfait pour Random Forest/Decision Tree.",
          complexity: 'faible',
          ml_impact: "Aucun impact sur les arbres de décision."
        }
      ]
    };
  }

  // Rule 7: Categorical Variables
  if (detectedType === 'categorical_nominal' || detectedType === 'categorical_ordinal' || detectedType === 'binary') {
    const card = categoricalStats?.cardinality || commonStats.unique_count;
    const hasMissing = missingPct > 0;

    // Missing categories
    if (hasMissing) {
      if (missingPct <= THRESHOLDS.MISSING_MODERATE_PCT) {
        return {
          rule_id: 'RULE_CAT_MISSING_MODE',
          operation: 'mode_imputation',
          priority: 'high',
          confidence: 0.9,
          reason: `Faible proportion de valeurs manquantes (${missingPct}%) sur variable qualitative.`,
          detailed_justification: `Moins de 5% de NaN. L'imputation par la modalité la plus fréquente ('${categoricalStats?.mode}') est la stratégie standard la moins perturbatrice.`,
          expected_impact: 'Comblement rapide des valeurs manquantes.',
          parameters: { method: 'most_frequent' },
          alternatives: [
            {
              operation: 'constant_imputation',
              label: 'Catégorie explicite "UNKNOWN"',
              description: 'Créer une modalité dédiée pour l\'absence.',
              pros: 'Conserve la traçabilité de l\'information manquante.',
              cons: 'Augmente la cardinalité de 1.',
              complexity: 'faible',
              ml_impact: 'Permet au modèle de repérer si l\'inconnu est lié à la cible.'
            }
          ]
        };
      } else {
        return {
          rule_id: 'RULE_CAT_MISSING_CONSTANT_UNKNOWN',
          operation: 'constant_imputation',
          priority: 'high',
          confidence: 0.92,
          reason: `Proportion significative de valeurs manquantes (${missingPct}%).`,
          detailed_justification: `Avec ${missingPct}% d'absence, imputer par le mode sur-représenterait artificiellement '${categoricalStats?.mode}'. La création d'une modalité 'UNKNOWN' transforme le pattern d'omission en signal exploitable.`,
          expected_impact: 'Évite de déformer les fréquences relatives des classes existantes.',
          parameters: { fill_value: 'UNKNOWN' },
          alternatives: [
            {
              operation: 'mode_imputation',
              label: 'Imputation par le mode',
              description: 'Affecter la classe majoritaire.',
              pros: 'Ne crée pas de nouvelle catégorie.',
              cons: 'Biaise la distribution.',
              complexity: 'faible',
              ml_impact: 'Risque de fausse corrélation avec la classe majoritaire.'
            }
          ]
        };
      }
    }

    // Encoding recommendation based on cardinality and nature
    if (detectedType === 'binary' || card === 2) {
      return {
        rule_id: 'RULE_CAT_BINARY_ENCODING',
        operation: 'binary_encode',
        priority: 'high',
        confidence: 0.98,
        reason: 'Variable binaire (exactement 2 modalités distinctes).',
        detailed_justification: `La variable présente deux états mutuellement exclusifs. Un encodage binaire 0 / 1 est compact, optimal et n'augmente pas la dimensionnalité.`,
        expected_impact: 'Encodage direct 0/1 sans multicolinéarité.',
        parameters: { mapping: { [categoricalStats?.top_categories[0]?.label || '0']: 0, [categoricalStats?.top_categories[1]?.label || '1']: 1 } },
        alternatives: [
          {
            operation: 'one_hot_encode',
            label: 'One-Hot Encoding (2 colonnes)',
            description: 'Créer 2 colonnes indicatrices.',
            pros: 'Standard.',
            cons: 'Redondant (colinéarité parfaite si drop_first=False).',
            complexity: 'faible',
            ml_impact: 'Gaspillage d\'une dimension.'
          }
        ]
      };
    }

    if (detectedType === 'categorical_ordinal') {
      return {
        rule_id: 'RULE_CAT_ORDINAL_ENCODING',
        operation: 'ordinal_encode',
        priority: 'high',
        confidence: 0.95,
        reason: 'Variable ordinale avec hiérarchie naturelle identifiable.',
        detailed_justification: `Les modalités présentent un ordre logique intrinsèque. L'encodage ordinal préserve cette relation d'ordre monotone dans une seule colonne numérique.`,
        expected_impact: 'Capture directe de la relation d\'intensité sans explosion de dimensions.',
        parameters: {},
        alternatives: [
          {
            operation: 'one_hot_encode',
            label: 'One-Hot Encoding',
            description: 'Traiter chaque rang comme indépendant.',
            pros: 'Aucune hypothèse sur la distance entre échelons.',
            cons: 'Perte de l\'information d\'ordre.',
            complexity: 'faible',
            ml_impact: 'Perd la progression ordonnée.'
          }
        ]
      };
    }

    // Low cardinality nominal (<= 10)
    if (card <= THRESHOLDS.CARDINALITY_LOW) {
      return {
        rule_id: 'RULE_CAT_ONE_HOT_ENCODING',
        operation: 'one_hot_encode',
        priority: 'high',
        confidence: 0.95,
        reason: `Variable nominale à faible cardinalité (${card} modalités <= ${THRESHOLDS.CARDINALITY_LOW}).`,
        detailed_justification: `Le One-Hot Encoding est la méthode mathématiquement idéale pour les variables qualitatives nominales sans ordre. Elle évite d'imposer un faux ordre numérique aux algorithmes.`,
        expected_impact: `Création de ${card} colonnes binaires indicatrices transparentes.`,
        parameters: { drop_first: false, handle_unknown: 'ignore' },
        alternatives: [
          {
            operation: 'frequency_encode',
            label: 'Frequency / Count Encoding',
            description: 'Remplacer chaque modalité par sa fréquence relative.',
            pros: 'Conserve 1 seule colonne.',
            cons: 'Deux catégories de même fréquence auront la même valeur.',
            complexity: 'faible',
            ml_impact: 'Compact mais risque de collision.'
          },
          {
            operation: 'ordinal_encode',
            label: 'Ordinal Encoding arbitraire',
            description: 'Assigner des entiers 0, 1, 2... de façon arbitraire.',
            pros: 'Simple.',
            cons: 'GRAVE : Introduit une fausse relation d\'ordre et de distance que les modèles linéaires ou réseaux interpréteront à tort !',
            complexity: 'faible',
            ml_impact: 'Fortement déconseillé pour les variables nominales sans ordre.'
          }
        ]
      };
    }

    // High cardinality nominal (> 10)
    return {
      rule_id: 'RULE_CAT_HIGH_CARDINALITY',
      operation: 'frequency_encode',
      priority: 'high',
      confidence: 0.88,
      reason: `Forte cardinalité (${card} modalités distinctes > ${THRESHOLDS.CARDINALITY_LOW}).`,
      detailed_justification: `Appliquer du One-Hot Encoding sur ${card} modalités ferait exploser l'espace dimensionnel (fléau de la dimension / curse of dimensionality) et créerait une matrice très creuse. L'encodage par fréquence (ou le regroupement des modalités rares) préserve l'information d'occurrence dans une seule colonne.`,
      expected_impact: 'Représentation compacte et informative de la rareté des catégories.',
      parameters: { min_frequency: 0.01, rare_category_label: 'OTHER' },
      alternatives: [
        {
          operation: 'group_rare_categories',
          label: 'Regrouper modalités rares puis One-Hot',
          description: 'Regrouper les catégories représentant < 1% dans "OTHER" avant One-Hot.',
          pros: 'Contrôle la dimensionnalité tout en conservant le One-Hot pour le top 10.',
          cons: 'Perte de granularité sur les petites classes.',
          complexity: 'moyenne',
          ml_impact: 'Excellent compromis dimension/information.'
        },
        {
          operation: 'binary_encode',
          label: 'Binary Encoding',
          description: 'Encoder les catégories en chiffres binaires répartis sur log2(N) colonnes.',
          pros: 'Compresse N modalités en log2(N) colonnes (ex: 64 modalités -> 6 colonnes).',
          cons: 'Interprétabilité plus difficile.',
          complexity: 'moyenne',
          ml_impact: 'Idéal pour forte cardinalité sans explosion dimensionnelle.'
        }
      ]
    };
  }

  // Fallback: Keep as is
  return {
    rule_id: 'RULE_DEFAULT_KEEP',
    operation: 'keep_as_is',
    priority: 'low',
    confidence: 0.8,
    reason: 'Aucune anomalie ou transformation requise détectée.',
    detailed_justification: `La variable '${name}' est conforme et prête pour les étapes suivantes sans traitement supplémentaire.`,
    expected_impact: 'Conservation intègre.',
    parameters: {},
    alternatives: [
      {
        operation: 'drop_column',
        label: 'Exclure la variable',
        description: 'Supprimer du pipeline de préparation.',
        pros: 'Élimination si non pertinente métier.',
        cons: 'Perte d\'information.',
        complexity: 'faible',
        ml_impact: 'Réduction de feature space.'
      }
    ]
  };
}
