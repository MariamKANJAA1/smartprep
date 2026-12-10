from __future__ import annotations

import re
from dataclasses import dataclass
from typing import Dict, List, Optional, Tuple


@dataclass
class IntentResult:
    intent: str
    confidence: float
    matched_signals: List[str]


INTENT_PATTERNS: Dict[str, List[Tuple[str, float]]] = {
    "greeting": [
        (r"^(salam|slm|salam\s+alaykom|assalam|marhba|bonjour|bonsoir|salut|coucou|hello|hi|hey|good\s+(morning|afternoon|evening))[\s!?.]*$", 1.0),
        (r"\b(salam|bonjour|bonsoir|hello|hi|hey|salut)\b", 0.55),
    ],
    "wellbeing": [
        (r"\b(labas|kidayr|kidayer|kif\s+dayr|ca\s+va|ça\s+va|comment\s+(vas[- ]tu|allez[- ]vous)|how\s+are\s+you|how\s+is\s+it\s+going)\b", 0.96),
    ],
    "farewell": [
        (r"\b(goodbye|good\s+bye|bye|see\s+you|au\s+revoir|a\s+bientot|à\s+bientôt|bslama|beslama|allah\s+y3awn|thalla)\b", 0.96),
    ],
    "gratitude": [
        (r"\b(merci|merci\s+beaucoup|thank\s+you|thanks|thx|chokran|shukran|baraka\s+laho\s+fik|barakallah)\b", 0.95),
    ],
    "capabilities": [
        (r"\b(chno\s+kat9der\s+dir|chno\s+t9der\s+dir|kifach\s+t9der\s+t3awni|what\s+can\s+you\s+do|who\s+are\s+you|que\s+peux[- ]tu\s+faire|comment\s+peux[- ]tu\s+m'?aider)\b", 0.95),
    ],
    "dataset_context_query": [
        (r"\b(my\s+dataset|my\s+data|current\s+dataset|this\s+dataset|mon\s+dataset|mes\s+données|mes\s+donnees|ce\s+dataset|dataset\s+dyali|data\s+dyali|active\s+dataset|best\s+model|meilleur\s+modèle|meilleur\s+modele|quality\s+score|score\s+de\s+qualité|how\s+many\s+(rows|columns|missing|outliers)|combien\s+de\s+(lignes|colonnes|manquantes)|ch7al\s+mn)\b", 0.92),
    ],
    "missing_values": [
        (r"\b(missing|nan|null|imput|imputation|knn\s*imputer|mean|median|mode|valeurs?\s+manquantes?|manquant|indicateur\s+d'?absence|khawyin|n9s|naqsin)\b", 0.9),
    ],
    "outliers": [
        (r"\b(outlier|outliers|aberrant|aberrantes|anomal|iqr|tukey|z[- ]?score|winsor|capping|capper|extrême|extreme)\b", 0.92),
    ],
    "feature_selection": [
        (r"\b(feature\s+selection|sélection\s+de\s+variables|selection\s+de\s+variables|variance\s*threshold|selectkbest|select\s*k\s*best|mutual\s+info|information\s+mutuelle|correlation\s+filter|model[- ]based|multicollinearity|multicolinéarité)\b", 0.93),
    ],
    "data_leakage_split": [
        (r"\b(leakage|data\s+leakage|fuite\s+de\s+données|fuite|anti[- ]leakage|train[- /]?test|split|stratifi|chronolog|temporal\s+split|fit[- _]transform|fit\s+on\s+train)\b", 0.92),
    ],
    "class_imbalance": [
        (r"\b(smote|smotenc|imbalance|déséquilibre|desequilibre|minority|minoritaire|oversampl|undersampl|class_weight|k_neighbors|resampled|resampling)\b", 0.93),
    ],
    "feature_engineering": [
        (r"\b(encoding|encoder|encodage|one[- ]?hot|ordinal|frequency\s+encoding|binary\s+encoding|scaling|scaler|normali|standardiz|standard\s*scaler|robust\s*scaler|minmax|log1p|yeo[- ]?johnson|skew|skewness|asymétrie|datetime|temporal\s+extract|transformation)\b", 0.9),
    ],
    "model_training": [
        (r"\b(train|training|entraînement|entrainement|modèle|model|models|algorithm|classification|regression|régression|random\s+forest|logistic|gradient\s+boosting|svc|knn|decision\s+tree|dummy|cross[- ]?validation|cv|confusion\s+matrix|roc[- ]?auc|pr[- ]?auc|f1|f2|recall|precision|rmse|mae|r2|predict|prediction|inference|inférence)\b", 0.88),
    ],
    "dataset_import": [
        (r"\b(import|upload|charger|téléverser|csv|xlsx|xls|tsv|json|benchmark|preloaded|target\s+variable|variable\s+cible|supervised|unsupervised|supervisé|non[- ]supervisé)\b", 0.88),
    ],
    "data_analysis": [
        (r"\b(eda|explor|profiling|profilage|quality|qualité|qualite|duplicat|doublon|heatmap|correlation|corrélation|scatter|dispersion|boxplot|distribution|histogram|kurtosis|entropy|entropie|variance|insight)\b", 0.88),
    ],
    "export_reports": [
        (r"\b(export|download|télécharger|telecharger|report|rapport|excel|openpyxl|workbook|joblib|predict\.py|dde|deliverable|livrable)\b", 0.9),
    ],
    "smartprep_overview": [
        (r"\b(smartprep|application|app|platform|plateforme|studio|workflow|pipeline|stages|étapes|etapes|how\s+does\s+(this|it|smartprep)\s+work|c'est\s+quoi\s+smartprep|chno\s+hiya\s+smartprep)\b", 0.86),
    ],
    "contextual_page_help": [
        (r"\b(help|aide|aider|guide|stuck|bloqué|bloque|where\s+am\s+i|what\s+should\s+i\s+do|chno\s+ndir|kifach\s+nbda|this\s+page|cette\s+page|current\s+step|étape\s+actuelle)\b", 0.84),
    ],
    "follow_up_clarification": [
        (r"^(why|how|more|details|explain\s+more|continue|pourquoi|comment|détails|details|plus\s+de\s+détails|3lach|kifach|zid\s+fesser|fesser\s+ktar)[\s?!.]*$", 0.9),
    ],
    "unsupported_request": [
        (r"\b(weather|météo|meteo|recipe|recette|football|soccer|cook|cooking|movie|film|music|chanson|joke|blague|horoscope|bitcoin\s+price|translate\s+poem)\b", 0.88),
    ],
}


def classify_intent(text: str, last_intent: Optional[str] = None) -> IntentResult:
    """
    Classifies user messages using structured pattern scoring, conversational rules,
    and context-aware follow-up resolution rather than naive single-keyword lookup.
    """
    normalized = re.sub(r"\s+", " ", (text or "").strip().lower())
    if not normalized:
        return IntentResult(intent="unknown", confidence=0.0, matched_signals=[])

    scores: Dict[str, float] = {}
    signals: Dict[str, List[str]] = {}

    for intent_name, rules in INTENT_PATTERNS.items():
        total = 0.0
        matched: List[str] = []
        for pattern, weight in rules:
            hits = re.findall(pattern, normalized)
            if hits:
                total += weight + min(0.15, 0.04 * (len(hits) - 1))
                matched.append(pattern)
        if total > 0:
            scores[intent_name] = round(min(0.99, total), 3)
            signals[intent_name] = matched

    # Disambiguate: technical question + dataset_context_query
    if "dataset_context_query" in scores and len(scores) > 1:
        # Boost dataset_context_query if user clearly asks about *my* / *current* data
        if re.search(r"\b(my|current|this|mon|mes|ce|dyali|active)\b", normalized):
            scores["dataset_context_query"] = min(0.99, scores["dataset_context_query"] + 0.12)

    # Disambiguate follow-up ("why?", "kifach?") using previous intent
    if "follow_up_clarification" in scores and last_intent and last_intent not in ("greeting", "farewell", "unknown"):
        return IntentResult(
            intent=last_intent,
            confidence=0.85,
            matched_signals=[f"follow_up -> {last_intent}"],
        )

    if not scores:
        # Check if it's a very short conversational phrase vs genuine ML question vs gibberish
        alpha_chars = sum(c.isalpha() for c in normalized)
        if alpha_chars < 2:
            return IntentResult(intent="unknown", confidence=0.1, matched_signals=["non_linguistic"])
        return IntentResult(intent="unknown", confidence=0.25, matched_signals=["no_domain_match"])

    best_intent = max(scores, key=lambda k: scores[k])
    best_conf = scores[best_intent]

    # Prefer technical domain intent over casual greeting when both occur ("Salam, chno howa outlier?")
    if best_intent in ("greeting", "wellbeing", "gratitude") and len(scores) > 1:
        non_casual = {k: v for k, v in scores.items() if k not in ("greeting", "wellbeing", "gratitude", "farewell")}
        if non_casual:
            top_tech = max(non_casual, key=lambda k: non_casual[k])
            if non_casual[top_tech] >= 0.72:
                best_intent = top_tech
                best_conf = non_casual[top_tech]

    return IntentResult(
        intent=best_intent,
        confidence=best_conf,
        matched_signals=signals.get(best_intent, []),
    )
