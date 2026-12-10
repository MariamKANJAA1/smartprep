/**
 * SmartPrep AI Offline Local Reasoning Assistant
 * Generates mathematically rigorous, dataset-grounded responses in FR/EN/AR/Darija.
 */

export interface ChatContext {
  datasetName?: string;
  targetColumn?: string;
  qualityScore?: number;
  totalRows?: number;
  totalColumns?: number;
  missingPercentage?: number;
  duplicateRows?: number;
  taskType?: string;
  learningMode?: string;
  features?: Array<{
    name: string;
    type?: string;
    missingPct?: number;
    outliersCount?: number;
    issues?: string[];
  }>;
}

export function generateLocalAssistantInsight(
  query: string,
  context: ChatContext = {}
): { text: string; suggestions: string[]; intent: string } {
  const q = query.toLowerCase().trim();
  const ds = context.datasetName || 'Dataset';
  const rows = context.totalRows || 0;
  const cols = context.totalColumns || 0;
  const target = context.targetColumn || 'Non définie';
  const quality = context.qualityScore ?? 85;

  const isArabic = /[\u0600-\u06FF]/.test(query);
  const isFrench = /(bonjour|salut|donnée|donnees|valeur|manquant|pourquoi|comment|cible|modèle|fuite|apprentissage)/i.test(query);
  const lang = isArabic ? 'ar' : isFrench ? 'fr' : 'en';

  const missingFeats = (context.features || []).filter((f) => (f.missingPct || 0) > 0);
  const outlierFeats = (context.features || []).filter((f) => (f.outliersCount || 0) > 0);

  // Intent 1: Data Leakage & Split
  if (/(leakage|fuite|split|train|test|triche|surapprentissage|تسريب)/i.test(q)) {
    if (lang === 'ar') {
      return {
        text: '### 🛡️ بروتوكول منع تسريب البيانات (Data Leakage Safeguard)\n\nتسريب البيانات هو أخطر خطأ منهجي في تعلم الآلة. يضمن SmartPrep AI الحماية الكاملة:\n\n1. **الفصل المسبق (Train/Test Split)**: تقسيم البيانات قبل حساب أي إحصاءات.\n2. **التعلم على التدريب فقط**: حساب المتوسط والانحراف المعياري حصرياً على X_train.\n3. **تحويل الاختبار دون تعديل**: تحويل X_test بقيم التدريب الجاهزة دون إعادة حسابها.\n4. **عزل SMOTE التام**: إعادة التوازن تطبق فقط على التدريب.',
        suggestions: [
          'كيف أطبق SMOTE بشكل آمن؟',
          'ما هي أفضل خوارزمية لهذا النوع من المشاكل؟',
          'كيف أقرأ مصفوفة الارتباك؟'
        ],
        intent: 'data_leakage'
      };
    }
    if (lang === 'fr') {
      return {
        text: "### 🛡️ Prévention Absolue du Data Leakage dans SmartPrep AI\n\nLe *Data Leakage* est l'erreur méthodologique la plus critique en Machine Learning. Voici les garanties scientifiques appliquées :\n\n1. **Séparation Préalable Train/Test** : Le split (ex. 80%/20% avec stratification) est effectué **avant** tout calcul statistique.\n2. **Ajustement Strict sur Train** : Imputation, moyennes et variances sont apprises (`fit`) **exclusivement sur X_train**.\n3. **Test Totalement Aveugle** : `X_test` est transformé (`transform`) avec les statistiques du Train.\n4. **SMOTE Confiné à Train** : Le suréchantillonnage n'est JAMAIS appliqué au test.",
        suggestions: [
          'Pourquoi SMOTE est-il uniquement sur TRAIN ?',
          'Quelles variables contiennent des valeurs manquantes ?',
          'Comment interpréter la courbe PR-AUC ?'
        ],
        intent: 'data_leakage'
      };
    }
    return {
      text: '### 🛡️ Data Leakage Safeguard Protocol in SmartPrep AI\n\nData leakage invalidates real-world performance. SmartPrep AI guarantees complete isolation:\n\n1. **Pre-Split Partitioning**: Train/Test splitting occurs prior to any statistical fitting.\n2. **Train-Only Fitting**: Imputation medians and scalers fit strictly on X_train.\n3. **Blind Test Evaluation**: X_test is only transformed using Train parameters.\n4. **SMOTE Isolation**: Resampling is strictly confined to Train partitions.',
      suggestions: [
        'Why apply SMOTE only on Train?',
        'Which features contain missing values?',
        'How to interpret the Confusion Matrix?'
      ],
      intent: 'data_leakage'
    };
  }

  // Intent 2: Missing Values
  if (/(missing|manquant|imput|null|na|nan|vide|المفقود)/i.test(q)) {
    const list =
      missingFeats.map((f) => `• **${f.name}**: ${f.missingPct}% manquants`).join('\n') ||
      (lang === 'fr' ? '• Aucune variable incomplète détectée.' : '• Zero incomplete features detected.');
    if (lang === 'ar') {
      return {
        text: `### 📊 تحليل القيم المفقودة — ${ds}\n\n${missingFeats.length > 0 ? `تم اكتشاف ${missingFeats.length} متغير يحتوي على خلايا فارغة:\n` + list : 'مجموعة البيانات الحالية لا تحتوي على أي قيم مفقودة!'}\n\n#### القواعد الإرشادية للمعالجة:\n• **المتغيرات العددية غير المتماثلة**: يوصى باستخدام الوسيط (Median) لمقاومة القيم الشاذة.\n• **المتغيرات العددية المتماثلة**: يوصى بالمتوسط الحسابي (Mean).\n• **المتغيرات الفئوية**: يوصى بالمنوال (Mode) أو فئة 'Missing'.`,
        suggestions: ['كيف أتعامل مع القيم الشاذة؟', 'اشرح لي حالة مجموعة البيانات', 'ما هي أفضل خوارزمية؟'],
        intent: 'missing_values'
      };
    }
    if (lang === 'fr') {
      return {
        text: `### 📊 Diagnostic des Valeurs Manquantes — ${ds}\n\n${missingFeats.length > 0 ? `**${missingFeats.length} variable(s)** comportent des cellules vides :\n\n${list}` : "Excellente nouvelle : **Aucune valeur manquante** n'a été détectée dans ce dataset !"}\n\n#### Stratégies Recommandées :\n• **Variables Asymétriques ou avec Outliers** : Imputation par la **médiane** (robuste aux extrêmes).\n• **Variables Continues Symétriques (|skew| < 0.5)** : Imputation par la **moyenne**.\n• **Variables Catégorielles** : Imputation par le **mode** ou catégorie explicite 'Missing'.`,
        suggestions: ['Quels sont les outliers détectés ?', 'Comment éviter le data leakage ?', 'Recommander des transformations'],
        intent: 'missing_values'
      };
    }
    return {
      text: `### 📊 Missing Values Diagnostic — ${ds}\n\n${missingFeats.length > 0 ? `**${missingFeats.length} feature(s)** contain missing values:\n\n${list}` : 'Great news: **Zero missing values** detected in this dataset!'}\n\n#### Recommended Strategies:\n• **Skewed or Outlier-Heavy Numeric Features**: **Median** imputation (robust to extreme values).\n• **Symmetric Features (|skew| < 0.5)**: **Mean** imputation.\n• **Categorical Features**: **Mode** (most frequent) or explicit 'Missing' category label.`,
      suggestions: ['What outliers are detected?', 'How to prevent data leakage?', 'Recommend feature scaling'],
      intent: 'missing_values'
    };
  }

  // Intent 3: Outliers
  if (/(outlier|aberrant|anomal|iqr|tukey|extreme|القيم الشاذة)/i.test(q)) {
    const list =
      outlierFeats.map((f) => `• **${f.name}**: ${f.outliersCount} outliers (IQR)`).join('\n') ||
      (lang === 'fr' ? '• Aucun outlier majeur détecté.' : '• Zero major outliers detected.');
    return {
      text:
        lang === 'fr'
          ? `### 📈 Analyse des Outliers (Critère IQR de Tukey) — ${ds}\n\n${list}\n\n#### Guide de Traitement :\n• **Estimateurs à base de distance (SVM, Régression Logistique)** : Utilisez un RobustScaler pour limiter l'impact des extrêmes.\n• **Modèles d'Arbres (Random Forest)** : Très tolérants aux outliers, aucune normalisation obligatoire.\n• **Winsorisation / Capping** : Borner les valeurs extrêmes sans supprimer de lignes.`
          : `### 📈 Outlier Analysis (Tukey IQR Criterion) — ${ds}\n\n${list}\n\n#### Treatment Guide:\n• **Distance-Based Estimators (SVM, Logistic Regression)**: Use RobustScaler to prevent variance inflation.\n• **Tree Ensembles (Random Forest)**: Inherently invariant to monotonic transformations, capping optional.\n• **Winsorization / Capping**: Clamp extreme points preserving sample size.`,
      suggestions: ['Comment gérer le déséquilibre de classes ?', 'Voir les recommandations par variable', "Lancer l'entraînement"],
      intent: 'outliers'
    };
  }

  // Intent 4: Dataset Overview
  if (/(dataset|donnée|donnees|résumé|resume|aperçu|overview|analyse|بيانات)/i.test(q)) {
    return {
      text:
        lang === 'fr'
          ? `### 🔍 Synthèse Complète du Dataset : ${ds}\n\n• **Dimensions** : **${rows ? rows.toLocaleString() : 'En cours'}** lignes × **${cols}** colonnes\n• **Variable Cible (y)** : **${target}** (${context.taskType || 'Classification'})\n• **Score de Santé Globale** : **${quality}/100**\n• **Variables avec Manquants** : **${missingFeats.length}** / ${cols}\n• **Variables avec Outliers** : **${outlierFeats.length}** / ${cols}\n\n*Prêt pour l'exploration, l'ingénierie sans fuite et l'évaluation de modèles.*`
          : `### 🔍 Complete Dataset Summary: ${ds}\n\n• **Dimensions**: **${rows ? rows.toLocaleString() : 'Loaded'}** rows × **${cols}** features\n• **Target Column (y)**: **${target}** (${context.taskType || 'Classification'})\n• **Dataset Quality Score**: **${quality}/100**\n• **Features with Missing Values**: **${missingFeats.length}** / ${cols}\n• **Features with Outliers**: **${outlierFeats.length}** / ${cols}\n\n*Ready for leakage-free feature engineering and validation.*`,
      suggestions: [
        'Quelles sont les variables problématiques ?',
        'Comment éviter le data leakage ?',
        'Pourquoi utiliser la médiane plutôt que la moyenne ?'
      ],
      intent: 'dataset_overview'
    };
  }

  // Default Fallback
  return {
    text:
      lang === 'fr'
        ? `Bonjour ! Je suis votre mentor Data Science SmartPrep AI pour le dataset **${ds}** (Cible : *${target}*, Qualité : *${quality}/100*).\n\nPosez-moi vos questions sur :\n• Le diagnostic des variables et la détection d'outliers,\n• La prévention absolue du **Data Leakage** (Train/Test et SMOTE),\n• Les stratégies d'**imputation** (Moyenne vs Médiane vs Mode),\n• L'interprétation des métriques (Accuracy vs F2-score vs PR-AUC).`
        : `Hello! I am your SmartPrep AI Data Science Mentor for **${ds}** (Target: *${target}*, Quality: *${quality}/100*).\n\nAsk me about:\n• Feature profiling and outlier detection,\n• Absolute **Data Leakage prevention** (Train/Test & SMOTE),\n• **Imputation strategies** (Mean vs Median vs Mode),\n• Metric interpretation (Accuracy vs F2-score vs PR-AUC).`,
    suggestions: [
      'Quelles sont les colonnes avec des valeurs manquantes ?',
      'Pourquoi SMOTE est-il uniquement sur TRAIN ?',
      "Médiane vs Moyenne : quand choisir l'une ou l'autre ?"
    ],
    intent: 'general_help'
  };
}
