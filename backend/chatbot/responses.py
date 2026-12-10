from __future__ import annotations

from typing import Any, Dict, List, Optional

from backend.chatbot.language import LanguageCode

SECTION_NAMES = {
    "landing": {"en": "Landing Page", "fr": "Page d'accueil", "darija": "Page d'accueil", "ar": "الصفحة الرئيسية"},
    "import": {"en": "01. Import & Config", "fr": "01. Import & Configuration", "darija": "01. Import & Config", "ar": "01. الاستيراد والتكوين"},
    "explore": {"en": "02. Data Explorer", "fr": "02. Data Explorer (EDA)", "darija": "02. Data Explorer", "ar": "02. استكشاف البيانات"},
    "prepare": {"en": "03. Data Preparation", "fr": "03. Préparation des Données", "darija": "03. Data Preparation", "ar": "03. معالجة وتجهيز البيانات"},
    "ml": {"en": "04. ML Pipeline", "fr": "04. Pipeline ML & SMOTE", "darija": "04. ML Pipeline", "ar": "04. خط أنابيب تعلم الآلة"},
    "results": {"en": "05. Results & Export", "fr": "05. Résultats & Export", "darija": "05. Results & Export", "ar": "05. النتائج والتقارير"},
}


def _extract_live_context(session: Optional[Dict[str, Any]]) -> Dict[str, Any]:
    if not session:
        return {"has_dataset": False}

    profile = session.get("profile", {})
    target = profile.get("target", {})
    prep = (session.get("prep_artifacts") or {}).get("summary")
    training = session.get("training_artifacts") or {}
    models = training.get("models", [])
    best_model = next((m for m in models if m.get("is_best")), None)
    feats = profile.get("features", {})

    flagged_cols = [
        f["name"] for f in feats.values() if f.get("issues") and f["name"] != target.get("column_name")
    ]
    missing_cols = [
        f"{f['name']} ({f['common_stats']['missing_percentage']}%)"
        for f in sorted(feats.values(), key=lambda x: x["common_stats"]["missing_percentage"], reverse=True)
        if f["common_stats"]["missing_percentage"] > 0
    ]
    outlier_cols = [
        f"{f['name']} ({f['numeric_stats']['outliers_iqr_count']} IQR)"
        for f in feats.values()
        if f.get("numeric_stats") and f["numeric_stats"].get("outliers_iqr_count", 0) > 0
    ]

    return {
        "has_dataset": True,
        "name": profile.get("name"),
        "format": profile.get("file_format"),
        "rows": profile.get("total_rows"),
        "cols": profile.get("total_columns"),
        "quality": profile.get("quality_score"),
        "missing_pct": profile.get("missing_percentage"),
        "duplicates": profile.get("duplicate_rows"),
        "learning_mode": target.get("learning_mode"),
        "task_type": target.get("task_type"),
        "target": target.get("column_name"),
        "imbalance_ratio": target.get("imbalance_ratio"),
        "imbalance_severity": target.get("imbalance_severity"),
        "flagged_cols": flagged_cols[:5],
        "missing_cols": missing_cols[:4],
        "outlier_cols": outlier_cols[:4],
        "prepared": prep is not None,
        "prep": prep,
        "trained": len(models) > 0,
        "best_model": best_model,
        "imbalance_audit": training.get("imbalance_audit"),
    }


def _suggestions_for(lang: LanguageCode, active_section: str, has_dataset: bool) -> List[str]:
    if lang == "ar":
        base = [
            "كيف يمكنني تجنب تسريب البيانات (Data Leakage)؟",
            "لماذا يطبق SMOTE على بيانات التدريب فقط؟",
            "ما هي أفضل استراتيجية لمعالجة القيم المفقودة؟",
        ]
        if has_dataset:
            base.insert(0, "لخص لي حالة مجموعة البيانات الحالية")
        return base[:3]
    if lang == "darija":
        base = [
            "Chno howa outlier w kifach kat3amlo m3ah?",
            "3lach khasna split qbel fit (anti-leakage)?",
            "Kifach khedam SMOTE f SmartPrep?",
        ]
        if has_dataset:
            base.insert(0, "3tini résumé dyal dataset dyali")
        return base[:3]
    if lang == "fr":
        base = [
            "Comment éviter le data leakage ?",
            "Pourquoi utiliser SMOTE uniquement sur Train ?",
            "Que contient le rapport Excel 6 feuilles ?",
        ]
        if has_dataset:
            base.insert(0, "Analyse mon dataset actuel")
        elif active_section == "import":
            base.insert(0, "Quels formats de fichiers sont supportés ?")
        return base[:3]
    base = [
        "How does SmartPrep prevent data leakage?",
        "When should I use IQR capping vs row removal?",
        "Why evaluate imbalanced data with PR-AUC and F2?",
    ]
    if has_dataset:
        base.insert(0, "Summarize my active dataset")
    return base[:3]


def generate_response(
    intent: str,
    lang: LanguageCode,
    user_message: str,
    active_section: str = "import",
    session: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    ctx = _extract_live_context(session)
    sec_label = SECTION_NAMES.get(active_section, SECTION_NAMES["import"]).get(lang, "Workspace")
    lower = (user_message or "").strip().lower()

    def reply(text: str) -> Dict[str, Any]:
        return {
            "reply": text,
            "suggestions": _suggestions_for(lang, active_section, ctx["has_dataset"]),
            "context_used": ctx["has_dataset"],
        }

    # 1. Conversational greetings / wellbeing / farewell / gratitude
    if intent == "greeting":
        if lang == "darija":
            msg = "Wa alaykom salam! Kif n9der n3awnek?"
            if ctx["has_dataset"]:
                msg += f" Raha khdama m3ana daba dataset '{ctx['name']}' ({ctx['rows']}×{ctx['cols']})."
            return reply(msg)
        if lang == "fr":
            msg = "Bonjour ! Comment puis-je vous aider ?"
            if ctx["has_dataset"]:
                msg += f" Votre dataset actif est « {ctx['name']} » ({ctx['rows']} lignes × {ctx['cols']} colonnes)."
            return reply(msg)
        msg = "Hi! What can I do for you?" if lower in ("hi", "hi!", "hey") else "Hello! How can I help you today?"
        if ctx["has_dataset"]:
            msg += f" Active dataset: '{ctx['name']}' ({ctx['rows']} rows × {ctx['cols']} columns)."
        return reply(msg)

    if intent == "wellbeing":
        if lang == "darija":
            return reply("Labas, hamdoulah! W nta? Merhba bik f SmartPrep AI — chno bghiti tprepari lyoum?")
        if lang == "fr":
            return reply("Très bien, merci ! Et vous ? Je suis prêt à vous accompagner sur votre dataset dans SmartPrep AI.")
        return reply("I'm doing great, thank you! Ready to help you inspect, clean, or train models in SmartPrep AI.")

    if intent == "farewell":
        if lang == "darija":
            return reply("Bslama! Allah y3awnek, merhba bik f ay wa9t.")
        if lang == "fr":
            return reply("Au revoir ! À bientôt !")
        return reply("Goodbye! See you soon!")

    if intent == "gratitude":
        if lang == "darija":
            return reply("Bla jmil! Marhba bik f ay wa9t ila kan 3ndek chi soal akhor 3la data wla ML.")
        if lang == "fr":
            return reply("Avec plaisir ! N'hésitez pas si vous avez d'autres questions sur vos données ou le pipeline ML.")
        return reply("You're welcome! Let me know whenever you want to explore another step in SmartPrep AI.")

    if intent == "capabilities":
        if lang == "darija":
            return reply(
                "N9der n3awnek f analyse, preprocessing, nettoyage et préparation des datasets pour le Machine Learning :\n"
                "• Importation & framing (CSV, Excel, TSV, JSON, mode supervisé ou non-supervisé)\n"
                "• EDA : quality score, valeurs manquantes, doublons, outliers (IQR/Z-score) et corrélations\n"
                "• Décisions de préparation : imputation (Mean/Median/Mode/KNN), capping, Log1p/Yeo-Johnson, encodage et scaling\n"
                "• Pipeline anti-leakage (fit uniquement sur Train), SMOTE/SMOTENC, benchmark ML et export Excel 6 feuilles."
            )
        if lang == "fr":
            return reply(
                "Je peux vous accompagner sur tout le cycle SmartPrep AI :\n"
                "• Importation (CSV, XLSX, XLS, TSV, JSON) et configuration de la cible (classification, régression ou non-supervisé)\n"
                "• Analyse exploratoire : score qualité, matrice d'absence, outliers (IQR/Z-score) et corrélations\n"
                "• Préparation feature par feature : recommandations justifiées, aperçu sur 6 lignes et pipeline Scikit-learn sans fuite de données\n"
                "• Gestion du déséquilibre (SMOTE/SMOTENC sur Train uniquement), entraînement ML et export multi-onglets OpenPyXL."
            )
        return reply(
            "I can guide you across the entire SmartPrep AI studio:\n"
            "• Stage 01 — Import CSV/Excel/TSV/JSON, configure supervised targets or unsupervised cleaning, and set splits\n"
            "• Stage 02 — Inspect quality scores, missingness matrices, IQR/Z-score outliers, and Pearson correlations\n"
            "• Stage 03 — Review rule-justified feature transformations, preview 6 rows live, and run Train-only fit pipelines\n"
            "• Stage 04–05 — Balance classes via SMOTE/SMOTENC, benchmark models, test live predictions, and export 6-sheet Excel audits."
        )

    # 2. Live Dataset Context Query (strictly factual, zero fabrication)
    if intent == "dataset_context_query":
        if not ctx["has_dataset"]:
            if lang == "darija":
                return reply("Mazal ma tchargatch chi dataset daba. Sir l Stage 01 (Import & Config) bach t-uploader CSV/Excel wla tkhtar demo b7al Bank Fraud.")
            if lang == "fr":
                return reply("Aucun dataset n'est actuellement chargé. Rendez-vous dans « 01. Import & Configuration » pour importer un fichier ou lancer un dataset de démonstration.")
            return reply("No dataset is currently loaded. Head to Stage 01 (Import & Config) to upload a CSV/Excel file or launch one of the 4 benchmark datasets.")

        miss_text = ", ".join(ctx["missing_cols"]) if ctx["missing_cols"] else ("aucune" if lang == "fr" else "none")
        out_text = ", ".join(ctx["outlier_cols"]) if ctx["outlier_cols"] else ("aucun" if lang == "fr" else "none")
        best = ctx["best_model"]
        if lang == "darija":
            model_line = (
                f"Meilleur modèle : {best['name']} ("
                + (f"R²={best['r2']}" if best["type"] == "regression" else f"F2={best['f2_score']}, PR-AUC={best['pr_auc']}")
                + ")"
                if best else "Mazal ma entrainina les modèles (Stage 04)."
            )
            return reply(
                f"Résumé dyal dataset '{ctx['name']}' ({ctx['format']}) :\n"
                f"• Dimensions : {ctx['rows']} lignes × {ctx['cols']} colonnes | Doublons : {ctx['duplicates']}\n"
                f"• Quality Score : {ctx['quality']}/100 | Taux d'absence : {ctx['missing_pct']}%\n"
                f"• Cible & Tâche : {ctx['target'] or 'Non-supervisé'} ({ctx['task_type']})\n"
                f"• Colonnes b missing : {miss_text}\n"
                f"• Outliers détectés : {out_text}\n"
                f"• Pipeline : {'Compilé' if ctx['prepared'] else 'En attente (Stage 03)'} | {model_line}"
            )
        if lang == "fr":
            model_line = (
                f"Meilleur modèle : {best['name']} ("
                + (f"R²={best['r2']}" if best["type"] == "regression" else f"F2={best['f2_score']}, PR-AUC={best['pr_auc']}")
                + ")"
                if best else "Aucun modèle entraîné pour l'instant (Stage 04)."
            )
            return reply(
                f"État réel du dataset « {ctx['name']} » ({ctx['format']}) :\n"
                f"• Volume : {ctx['rows']} lignes × {ctx['cols']} colonnes | Doublons : {ctx['duplicates']}\n"
                f"• Score Qualité : {ctx['quality']}/100 | Valeurs manquantes : {ctx['missing_pct']}%\n"
                f"• Cible & Tâche : {ctx['target'] or 'Mode non-supervisé'} ({ctx['task_type']})\n"
                f"• Colonnes incomplètes : {miss_text}\n"
                f"• Outliers IQR : {out_text}\n"
                f"• Pipeline : {'Exécuté' if ctx['prepared'] else 'Non encore exécuté'} | {model_line}"
            )
        model_line = (
            f"Best model: {best['name']} ("
            + (f"R²={best['r2']}" if best["type"] == "regression" else f"F2={best['f2_score']}, PR-AUC={best['pr_auc']}")
            + ")"
            if best else "No models trained yet (Stage 04)."
        )
        return reply(
            f"Live summary for '{ctx['name']}' ({ctx['format']}):\n"
            f"• Shape: {ctx['rows']} rows × {ctx['cols']} columns | Duplicates: {ctx['duplicates']}\n"
            f"• Quality Score: {ctx['quality']}/100 | Missingness: {ctx['missing_pct']}%\n"
            f"• Target & Task: {ctx['target'] or 'Unsupervised'} ({ctx['task_type']})\n"
            f"• Missing columns: {miss_text}\n"
            f"• IQR outliers: {out_text}\n"
            f"• Pipeline: {'Compiled' if ctx['prepared'] else 'Pending in Stage 03'} | {model_line}"
        )

    # 3. Contextual Page Help
    if intent == "contextual_page_help":
        tips = {
            "import": {
                "en": "Upload CSV, TSV, XLSX, XLS, or JSON or pick a demo dataset. Verify Supervised vs Unsupervised mode, target column, task type override, and holdout split before moving to Stage 02.",
                "fr": "Importez un fichier CSV, TSV, Excel ou JSON (ou lancez un benchmark). Vérifiez le mode supervisé/non-supervisé, la variable cible et le split Train/Test avant d'aller vers Explorer.",
                "darija": "Hna f Stage 01 kat-uploader fichier (CSV, Excel, TSV, JSON) wla kat-khtar demo. T2ekked mn mode (Supervised/Unsupervised), cible, w split qbel ma tmchi l Data Explorer.",
            },
            "explore": {
                "en": "Use the 6 tabs to inspect the Health Score, Missingness Matrix across row slices, univariate moments (skewness, kurtosis, entropy), BoxPlots, and Pearson Correlations with OLS scatter.",
                "fr": "Explorez les 6 vues : Tableau de bord Santé, Matrice d'absence, Analyse univariée (asymétrie, entropie), BoxPlots IQR/Z-score et Heatmap de corrélations avec nuage de points OLS.",
                "darija": "F Data Explorer 3ndek 6 vues : Health Dashboard, Matrice des manquants, stats univariées, BoxPlots IQR/Z-score w Heatmap de corrélation.",
            },
            "prepare": {
                "en": "Select any feature in the Feature Explorer table to inspect its rule ID, justification, and alternatives. Customize imputation/outliers/encoding/scaling, run the 6-row preview, then click 'Execute Cleaning Pipeline'.",
                "fr": "Sélectionnez une variable dans le Feature Explorer pour voir sa règle (Rule ID), sa justification et ses alternatives. Testez l'aperçu 6 lignes puis cliquez sur « Execute Cleaning Pipeline ».",
                "darija": "Khtar ay colonne f Feature Explorer bach tchof diagnostic w recommendation. T9der tbeddel imputation/scaling/encoding w t-cliqui 'Preview 6-Row', mn b3d 'Execute Cleaning Pipeline'.",
            },
            "ml": {
                "en": "Configure optional Feature Selection, verify the Train-only Anti-Leakage split, select SMOTE/SMOTENC (for imbalanced classification), choose estimators, train, and test predictions in the Live Inference Simulator.",
                "fr": "Configurez la sélection de variables, vérifiez le protocole Anti-Leakage (fit sur Train), choisissez SMOTE/SMOTENC si la cible est déséquilibrée, lancez le benchmark et testez l'inférence en direct.",
                "darija": "Hna kat-rigler Feature Selection, kat-t2ekked mn Anti-Leakage, kat-khtar SMOTE (f classification déséquilibrée), kat-entrainer les modèles w kat-testi prédiction directe.",
            },
            "results": {
                "en": "Download DDE-safe cleaned CSV/XLSX files, separate Train/Test splits, the fitted .joblib bundle, standalone predict.py, or the 6-sheet OpenPyXL Audit Workbook.",
                "fr": "Téléchargez vos datasets nettoyés (CSV/XLSX sécurisés DDE), splits Train/Test, pipeline .joblib, script predict.py et le rapport d'audit Excel à 6 onglets.",
                "darija": "Hna t9der t-télécharger dataset n9iya (CSV/XLSX), Train/Test splits, fichier .joblib, script predict.py, w rapport Excel 6 feuilles.",
            },
        }
        sec_key = active_section if active_section in tips else "import"
        prefix = {
            "en": f"You are currently in {sec_label}. ",
            "fr": f"Vous êtes actuellement sur {sec_label}. ",
            "darija": f"Nta daba f {sec_label}. ",
        }[lang]
        return reply(prefix + tips[sec_key][lang])

    # 4. Technical Domain Intents (Missing Values, Outliers, Leakage, SMOTE, Features, ML, Export)
    if intent == "outliers":
        if lang == "darija":
            return reply(
                "Outlier howa valeur katkon b3ida bzzaf 3la distribution normale dyal data. Par exemple, ila majorité dyal salaries bin 3000 w 10000 DH, w l9ina salaire = 150000 DH, had valeur momkin tkoun outlier.\n"
                "F SmartPrep AI :\n"
                "• Détection : méthodologie Tukey 1.5×IQR w Z-score (|Z| > 3) f Data Explorer.\n"
                "• Traitement : Winsorizing/Capping 3la bornes dyal Train (kay7afed 3la l-lignes b7al fraudes) aw suppression b confirmation explicite."
            )
        if lang == "fr":
            return reply(
                "Un outlier (valeur aberrante) est une observation très éloignée du reste de la distribution — par exemple un montant de transaction à 14 000 € quand 95 % des paiements sont sous 250 €.\n"
                "• Détection dans SmartPrep : règles Tukey 1.5×IQR et |Z-score| > 3 visibles en BoxPlots.\n"
                "• Traitement : Winsorizing (capping sur les bornes apprises sur Train) pour préserver les cas rares importants, ou suppression soumise à confirmation explicite."
            )
        return reply(
            "An outlier is a data point far outside the typical spread of a feature — e.g., a $14,000 card charge when most transactions sit under $250.\n"
            "• Detection in SmartPrep: Tukey 1.5×IQR fences and |Z-score| > 3 diagnostics in Stage 02.\n"
            "• Handling in Stage 03: Train-fitted IQR/Z-score capping (Winsorizing) to stabilize gradients without losing rare fraud events, or explicit-confirmation row removal."
        )

    if intent == "missing_values":
        extra = f" Active dataset missing columns: {', '.join(ctx['missing_cols'])}." if ctx["has_dataset"] and ctx["missing_cols"] else ""
        if lang == "darija":
            return reply(
                "Les valeurs manquantes (NaN) kay-bloqui l'entrainement dyal Scikit-learn. F SmartPrep AI :\n"
                "• Numeric symétrique : Mean Imputer | Numeric skewed/outliers : Median Imputer aw KNN Imputer (k=5)\n"
                "• Catégoriel : Mode (Most Frequent) aw Constant ('Missing')\n"
                "• Missing Indicator : kayzid colonne binaire bach l-modèle y3ref wach l-valeur kanet naqsa. Kolchi kayt-fitta 3la Train bo7do!" + extra
            )
        if lang == "fr":
            return reply(
                "SmartPrep AI traite les valeurs manquantes via un `ColumnTransformer` appris uniquement sur le jeu Train :\n"
                "• Numérique symétrique : Moyenne | Asymétrique / avec outliers : Médiane ou KNNImputer (k=5)\n"
                "• Catégoriel : Mode (valeur la plus fréquente) ou constante « Missing »\n"
                "• Option : ajout d'un `MissingIndicator` binaire si l'absence est informative (>= 5%)." + extra
            )
        return reply(
            "SmartPrep AI handles missing values inside a Scikit-learn `ColumnTransformer` fitted strictly on Train:\n"
            "• Symmetric numeric: Mean | Skewed or outlier-heavy numeric: Median or KNNImputer (k=5)\n"
            "• Categorical: Mode (most frequent) or Constant fill\n"
            "• Missing Indicator: adds a binary missingness flag when absence itself carries signal." + extra
        )

    if intent == "data_leakage_split":
        if lang == "darija":
            return reply(
                "Data leakage kayw9e3 melli l-modèle kaychof ma3loumat mn Test set qbel l'entrainement (b7al ila hssebna median wla scaler 3la dataset kamla).\n"
                "Protocole Anti-Leakage f SmartPrep AI :\n"
                "1) Kan-ferr9o Target (y) w kan-diro Train/Test split (Stratified/Random/Temporal) qbel ay transformation.\n"
                "2) Imputer, IQR Capper, Encoder, Scaler w SMOTE kayt-fittaw 3la Train bo7do.\n"
                "3) Test set kayt-transforma b les paramètres dyal Train bo7dom w makay-t-oversamplach."
            )
        if lang == "fr":
            return reply(
                "La fuite de données (Data Leakage) survient lorsqu'une statistique (moyenne, bornes IQR, scaler, SMOTE) utilise le jeu de Test avant l'évaluation.\n"
                "Protocole strict de SmartPrep AI :\n"
                "1) Séparation de la cible et Split Train/Test (stratifié, aléatoire ou temporel) AVANT tout `fit`.\n"
                "2) Apprentissage des transformateurs uniquement sur Train (`fit_transform(X_train)`).\n"
                "3) Application pure sur Test (`transform(X_test)`) sans jamais oversampler le Test."
            )
        return reply(
            "Data leakage occurs when test-set statistics leak into training through full-dataset imputation, scaling, or resampling.\n"
            "SmartPrep AI prevents it strictly:\n"
            "1) Separates target y and executes Train/Test split BEFORE fitting any transformer.\n"
            "2) Fits all imputers, IQR bounds, encoders, scalers, and feature selectors strictly on Train.\n"
            "3) Applies `.transform()` to held-out Test and never touches Test with SMOTE."
        )

    if intent == "class_imbalance":
        extra = (
            f" Note: your active dataset '{ctx['name']}' has a {ctx['imbalance_ratio']}:1 ({ctx['imbalance_severity']}) class ratio."
            if ctx["has_dataset"] and ctx["task_type"] in ("binary_classification", "multiclass_classification")
            else ""
        )
        if lang == "darija":
            return reply(
                "Melli katkon wahed classe qlila bzzaf (b7al 6% fraude), l-modèle kay-t3ellem ghir classe l-kbira.\n"
                "F Stage 04 dyal SmartPrep AI :\n"
                "• SMOTE / SMOTENC (l données mixtes), RandomOverSampler, RandomUnderSampler aw Class Weights.\n"
                "• Sécurité : k_neighbors kayt-adpta automatiquement l (minority_count - 1), SMOTE kaykhdem ghir f Train w dakhel kol CV fold, w Test kaybqa 100% original." + extra
            )
        if lang == "fr":
            return reply(
                "En présence de classes déséquilibrées, l'Accuracy devient trompeuse. SmartPrep AI propose en Stage 04 :\n"
                "• SMOTE, SMOTENC (mixte numérique/catégoriel), RandomOverSampler, RandomUnderSampler ou `class_weight='balanced'`.\n"
                "• Garanties : `k_neighbors` est borné automatiquement à `minority_count - 1`, le rééchantillonnage s'exécute dans chaque pli CV sur Train uniquement, et est désactivé en Régression / Non-supervisé." + extra
            )
        return reply(
            "When one class is rare (like 6.5% fraud), raw Accuracy misleads. In Stage 04, SmartPrep AI supports:\n"
            "• SMOTE, SMOTENC, RandomOverSampler, RandomUnderSampler, and balanced class weights.\n"
            "• Safety guards: `k_neighbors` automatically clamps to `minority_count - 1`, resampling runs strictly inside Train/CV folds (Test remains untouched), and SMOTE is disabled for Regression/Unsupervised tasks." + extra
        )

    if intent == "feature_engineering":
        if lang == "darija":
            return reply(
                "F Stage 03 t9der tbeddel transformation dyal kol variable :\n"
                "• Distribution : Safe Log1p wla Yeo-Johnson bach tna9es skewness\n"
                "• Encodage : One-Hot (cardinalité sghira), Ordinal, Binary aw Frequency (cardinalité kbira)\n"
                "• Scaling : StandardScaler, RobustScaler (mzyan m3a outliers) aw MinMaxScaler\n"
                "• Datetime : extraction automatique dyal year, month, day, day_of_week, is_weekend."
            )
        if lang == "fr":
            return reply(
                "Dans « 03. Préparation des Données », chaque variable peut être transformée individuellement :\n"
                "• Asymétrie : `Log1p` sécurisé ou `Yeo-Johnson`\n"
                "• Encodage catégoriel : One-Hot, Ordinal, Binaire ou Fréquence\n"
                "• Mise à l'échelle : StandardScaler, RobustScaler (résistant aux outliers) ou MinMaxScaler [0, 1]\n"
                "• Temporel : extraction déterministe (année, mois, jour, jour de semaine, week-end)."
            )
        return reply(
            "In Stage 03 (Data Preparation), you can configure per-column Scikit-learn transforms:\n"
            "• Skewness: Safe `Log1p` or `Yeo-Johnson`\n"
            "• Categorical encoding: One-Hot, Ordinal, Binary, or Frequency encoding\n"
            "• Scaling: StandardScaler, RobustScaler (median/IQR), or MinMaxScaler\n"
            "• Datetime: deterministic extraction of year, month, day, day-of-week, and weekend flags."
        )

    if intent == "feature_selection":
        if lang == "darija":
            return reply(
                "Feature selection kat7iyed les colonnes li ma3ndhomch fa2ida aw redundantes qbel l'entrainement (f Stage 04) :\n"
                "• VarianceThreshold (colonnes qriba l constante)\n"
                "• Correlation Filter (colonnes b |r| >= 0.92)\n"
                "• SelectKBest (ANOVA/F-test), Mutual Information, w Model-Based (Random Forest median). Kolchi kayt-fitta ghir 3la Train!"
            )
        if lang == "fr":
            return reply(
                "Dans « 04. Pipeline ML », vous pouvez activer une sélection de variables ajustée uniquement sur Train :\n"
                "• VarianceThreshold (variables quasi-constantes)\n"
                "• Filtre de corrélation de Pearson (|r| >= seuil)\n"
                "• SelectKBest (F-test), Information Mutuelle ou SelectFromModel (Random Forest)."
            )
        return reply(
            "Stage 04 includes Train-fitted Feature Selection inside the Scikit-learn pipeline:\n"
            "• VarianceThreshold (drops near-constant signals)\n"
            "• Pearson Correlation Filter (removes redundant collinear features)\n"
            "• Supervised SelectKBest (ANOVA/F-test), Mutual Information, and Model-Based (Random Forest median)."
        )

    if intent == "model_training":
        if lang == "darija":
            return reply(
                "F Stage 04 kat-entrainer plusieurs modèles b Cross-Validation :\n"
                "• Classification : Dummy, Logistic Regression, Decision Tree, Random Forest, Gradient Boosting, KNN, SVC -> évalués b Accuracy, Precision, Recall, F1, F2, ROC-AUC, PR-AUC w Confusion Matrix.\n"
                "• Régression : Dummy, Linear, Ridge, Decision Tree, Random Forest, Gradient Boosting -> évalués b MAE, MSE, RMSE w R².\n"
                "T9der hta t-testi prédiction directe f Live Inference Simulator."
            )
        if lang == "fr":
            return reply(
                "Dans « 04. Pipeline ML », SmartPrep entraîne et compare plusieurs algorithmes avec validation croisée :\n"
                "• Classification : Dummy, Régression Logistique, Arbre, Random Forest, Gradient Boosting, KNN, SVC (métriques : F2, PR-AUC, ROC-AUC, Précision, Rappel, Matrice de confusion).\n"
                "• Régression : Dummy, Linéaire, Ridge, Arbre, Random Forest, Gradient Boosting (MAE, MSE, RMSE, R²).\n"
                "Vous pouvez ensuite tester des prédictions unitaires via le simulateur d'inférence en direct."
            )
        return reply(
            "Stage 04 benchmarks multiple Scikit-learn estimators with stratified/k-fold CV and held-out Test evaluation:\n"
            "• Classification: Dummy, Logistic Regression, Decision Tree, Random Forest, Gradient Boosting, KNN, SVC — scored with F2, PR-AUC, ROC-AUC, Accuracy, Precision, Recall, F1, Confusion Matrix, and ROC/PR curves.\n"
            "• Regression: Dummy, Linear, Ridge, Decision Tree, Random Forest, Gradient Boosting — scored with MAE, MSE, RMSE, R², and Actual vs Predicted plots.\n"
            "You can also run single-row live inference directly in the workspace."
        )

    if intent == "dataset_import":
        if lang == "darija":
            return reply(
                "F Stage 01 (Import & Config) t9der t-uploader CSV, TSV, Excel (.xlsx/.xls) wla JSON (hata l 25 MB) aw tkhtar mn 4 datasets prêts (Bank Fraud, Housing Valuation, Telecom Churn, HR Attrition). Kat-khtar mode Supervised wla Unsupervised w kat-t2ekked mn Target & Split."
            )
        if lang == "fr":
            return reply(
                "« 01. Import & Configuration » accepte CSV, TSV, XLSX, XLS et JSON (jusqu'à 25 Mo) avec détection automatique d'encodage et de séparateur, ou 4 jeux de démonstration. Vous y choisissez le mode (supervisé/non-supervisé), la variable cible (avec override de tâche possible) et le split Train/Test."
            )
        return reply(
            "Stage 01 supports CSV, TSV, XLSX, XLS, and JSON uploads (up to 25 MB) with encoding/delimiter auto-detection, plus 4 deterministic demo datasets. You configure Supervised vs Unsupervised mode, select or override the Target & Task Type, and inspect structural validation warnings."
        )

    if intent == "data_analysis":
        if lang == "darija":
            return reply(
                "Stage 02 (Data Explorer) kay3ti diagnostic complet b Pandas/NumPy : Quality Score (0-100), Matrice des valeurs manquantes, doublons, distributions (mean, median, std, IQR, skewness, kurtosis), BoxPlots outliers, Heatmap de corrélation w Scatter plot OLS."
            )
        if lang == "fr":
            return reply(
                "« 02. Data Explorer » rassemble le tableau de bord Santé, la matrice de valeurs manquantes, la détection de doublons, les statistiques univariées complètes (moyenne, médiane, variance, skewness, kurtosis, entropie), les BoxPlots IQR/Z-score et la matrice de corrélation avec droite OLS."
            )
        return reply(
            "Stage 02 (Data Explorer) provides Health Score gauges, 8 profiling KPIs, a row-slice missingness matrix, duplicate detection, full univariate numeric/categorical/datetime stats, Tukey BoxPlots, Pearson Correlation Heatmaps, and interactive OLS Scatter plots."
        )

    if intent == "export_reports":
        if lang == "darija":
            return reply(
                "F Stage 05 (Results & Export) t9der t-télécharger :\n"
                "• Cleaned CSV w Excel (.xlsx) protégés contre injection de formules (DDE-safe)\n"
                "• Train & Test splits séparés (f mode supervisé)\n"
                "• Pipeline Scikit-learn (.joblib) + script Python `predict.py` + config JSON\n"
                "• Rapport d'audit Excel OpenPyXL fih 6 onglets détaillés."
            )
        if lang == "fr":
            return reply(
                "Dans « 05. Résultats & Export », vous pouvez télécharger :\n"
                "• Datasets nettoyés en CSV et XLSX (sécurisés contre l'injection de formules DDE)\n"
                "• Splits Train et Test séparés en mode supervisé\n"
                "• Bundle `.joblib` + script autonome `predict.py` + JSON de configuration\n"
                "• Le rapport d'audit Excel OpenPyXL à 6 feuilles (Résumé, Qualité, Audit Avant/Après, Règles, Pipeline, Évaluation ML)."
            )
        return reply(
            "Stage 05 (Results & Export) lets you download:\n"
            "• DDE-safe cleaned CSV & XLSX datasets\n"
            "• Separate Train & Test CSV/XLSX files (supervised mode)\n"
            "• Fitted Scikit-learn `.joblib` bundle, standalone `predict.py` script, and JSON config\n"
            "• Styled 6-sheet OpenPyXL Excel Audit Report documenting every decision and score."
        )

    if intent == "smartprep_overview":
        if lang == "darija":
            return reply(
                "SmartPrep AI hiya studio dyal préparation des données w Machine Learning b Python (FastAPI, Pandas, Scikit-learn, SMOTE, OpenPyXL). Kat-mchi 3la 5 étapes : 01 Import -> 02 Data Explorer -> 03 Data Preparation -> 04 ML Pipeline -> 05 Results & Export."
            )
        if lang == "fr":
            return reply(
                "SmartPrep AI est un studio Data Science & ML propulsé par Python (Pandas, Scikit-learn, Imbalanced-learn, OpenPyXL). Le flux suit 5 étapes : 01 Import & Configuration, 02 Data Explorer, 03 Préparation des données, 04 Pipeline ML & SMOTE, et 05 Résultats & Export."
            )
        return reply(
            "SmartPrep AI is an end-to-end Data Preparation & ML Studio backed by Python, Pandas, Scikit-learn, Imbalanced-learn, and OpenPyXL across 5 stages: 01 Import -> 02 Explore -> 03 Prepare -> 04 ML Pipeline -> 05 Results & Export."
        )

    if intent == "unsupported_request":
        if lang == "darija":
            return reply("Smah liya, ana spécialisé ghir f Data Science, nettoyage dyal datasets, Scikit-learn w SmartPrep AI. Bghiti nsowlek 3la chi étape f projet dyalek?")
        if lang == "fr":
            return reply("Ce sujet sort du périmètre de SmartPrep AI. Je suis spécialisé en analyse de données, prétraitement Scikit-learn et Machine Learning. Souhaitez-vous de l'aide sur votre dataset ?")
        return reply("That topic is outside SmartPrep AI's scope — I specialize in data profiling, Scikit-learn preprocessing, anti-leakage ML, and exports. Want help with your active dataset?")

    # 5. Clarifying Fallback for unknown / ambiguous inputs (never random or empty)
    if lang == "darija":
        return reply(
            f"Ma fhemtch mezyan qesdek ({sec_label}). Wach bghiti t3ref ktar 3la : nettoyage dyal valeurs manquantes/outliers, l'analyse dyal dataset dyalek, wla entrainement ML & SMOTE?"
        )
    if lang == "fr":
        return reply(
            f"Je n'ai pas bien saisi votre demande ({sec_label}). Souhaitez-vous de l'aide sur l'importation, les valeurs manquantes/outliers, le pipeline anti-leakage ou l'entraînement ML ?"
        )
    return reply(
        f"I didn't quite catch what you're looking for in {sec_label}. Could you clarify whether you'd like help with dataset import, EDA diagnostics, missing values/outliers, SMOTE & ML training, or Excel exports?"
    )
