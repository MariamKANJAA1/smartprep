from __future__ import annotations

import re
from typing import Literal, Optional

LanguageCode = Literal["en", "fr", "darija", "ar"]

DARIJA_MARKERS = {
    "salam", "slm", "labas", "kif", "kidayr", "kidayer", "kifach", "kifash",
    "chno", "shno", "ashno", "wach", "wash", "dyal", "dial", "bghit", "bghina",
    "n9der", "t9der", "y9der", "9der", "kat9der", "katdir", "3afak", "afak",
    "chokran", "shukran", "bslama", "beslama", "mzyan", "mezyan", "bzzaf",
    "bzaf", "fin", "3lach", "alach", "howa", "hiya", "had", "hadi", "hada",
    "hna", "nta", "nti", "n3awnek", "3awni", "3awnni", "momkin", "momkine",
    "tkoun", "ykon", "kayn", "makaynch", "daba", "ya3ni", "yak", "walo",
    "ndir", "dir", "machi", "bach", "bash", "fhamt", "mafhamtch", "hamdoulah",
    "hamdolilah", "merhba", "allah", "y3awn", "khoya", "khti", "safi",
}

FRENCH_MARKERS = {
    "bonjour", "bonsoir", "salut", "coucou", "merci", "comment", "quoi",
    "pourquoi", "quand", "avec", "sans", "dans", "pour", "sur", "est",
    "sont", "cest", "quels", "quelles", "quel", "quelle", "peux", "pouvez",
    "veux", "voudrais", "aide", "aider", "données", "donnees", "tableau",
    "nettoyage", "nettoyer", "prétraitement", "pretraitement", "manquantes",
    "valeurs", "aberrantes", "modèle", "modele", "entraînement", "entrainement",
    "exporter", "importer", "fichier", "analyse", "analyser", "qualité",
    "qualite", "corrélation", "correlation", "déséquilibre", "desequilibre",
    "surapprentissage", "fuite", "recommandations", "résultats", "resultats",
    "au", "revoir", "bientôt", "bientot", "bienvenue", "oui", "non", "svp",
    "mon", "ma", "mes", "notre", "cette", "cet", "une", "un", "des", "les",
    "le", "la", "du", "de", "et", "ou", "que", "qui", "ne", "pas", "je", "tu",
    "nous", "vous", "éviter", "eviter", "utiliser", "fonctionne", "contient",
    "uniquement", "actuel", "actuelle", "fais", "faire", "explique", "expliquer",
}

ENGLISH_MARKERS = {
    "hello", "hi", "hey", "thanks", "thank", "please", "what", "how",
    "why", "when", "where", "which", "can", "could", "would", "should",
    "help", "explain", "tell", "about", "dataset", "datasets", "data",
    "missing", "values", "outlier", "outliers", "feature", "features",
    "selection", "training", "train", "model", "models", "export",
    "import", "upload", "cleaning", "clean", "preprocessing", "prepare",
    "leakage", "split", "imbalance", "regression", "classification",
    "accuracy", "precision", "recall", "my", "the", "this", "that",
    "goodbye", "bye", "see", "welcome", "you", "your", "do", "does",
    "is", "are", "with", "for", "from", "and", "or", "in", "on", "of",
}


def detect_language(text: str, fallback: Optional[LanguageCode] = None) -> LanguageCode:
    """
    Detects whether a message is written in English ('en'), French ('fr'),
    or Moroccan Darija in Latin script ('darija').
    Uses weighted marker scoring plus diacritic/digit-transliteration signals.
    """
    cleaned = (text or "").strip().lower()
    if not cleaned:
        return fallback or "en"

    if any(0x0600 <= ord(c) <= 0x06FF for c in cleaned):
        return "ar"
    tokens = re.findall(r"[a-z0-9àâçéèêëîïôûùüÿñæœ']+", cleaned)
    if not tokens:
        return fallback or "en"

    scores = {"darija": 0.0, "fr": 0.0, "en": 0.0}

    # Arabic-Latin transliteration digits (3, 7, 9, 5, 2 inside words) strongly indicate Darija
    for tok in tokens:
        if re.search(r"[a-z][35792]|[35792][a-z]", tok):
            scores["darija"] += 2.6
        if tok in DARIJA_MARKERS:
            scores["darija"] += 2.4
        if tok in FRENCH_MARKERS:
            scores["fr"] += 1.9
        if tok in ENGLISH_MARKERS:
            scores["en"] += 1.9

    # French accented characters & apostrophe elisions (c'est, l'analyse, d'un, qu'est)
    if re.search(r"[àâçéèêëîïôûùü]", cleaned):
        scores["fr"] += 2.2
    if re.search(r"\b[cdjlmntqs]'[a-zàâçéèêëîïôûùü]", cleaned):
        scores["fr"] += 2.0

    # Common bigrams / phrases
    if re.search(r"\b(comment\s+ça\s+va|ça\s+va|c'est\s+quoi|qu'est[- ]ce|tu\s+peux|vous\s+pouvez|s'il\s+vous\s+pla[îi]t|au\s+revoir|comment\s+\w+\s+(le|la|les|un|une|mon|ma))\b", cleaned):
        scores["fr"] += 3.5
    if re.search(r"\b(how\s+are\s+you|thank\s+you|what\s+is|what\s+are|can\s+you|how\s+to|see\s+you)\b", cleaned):
        scores["en"] += 3.5
    if re.search(r"\b(salam\s+alaykom|wa\s+alaykom|kif\s+dayr|chno\s+howa|chno\s+hiya|chno\s+kat9der|labas\s+3lik)\b", cleaned):
        scores["darija"] += 4.0

    best_lang = max(scores, key=lambda k: scores[k])
    best_score = scores[best_lang]

    # If mixed Darija + French technical words (very common in Morocco: "Chno howa preprocessing?"),
    # Darija markers take precedence unless French dominates overwhelmingly.
    if scores["darija"] >= 2.0 and scores["darija"] >= scores["fr"] * 0.65:
        return "darija"

    if best_score < 1.0:
        return fallback or "en"

    return best_lang  # type: ignore[return-value]
