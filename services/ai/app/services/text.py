import re
import unicodedata

TOKEN_RE = re.compile(r"[a-z0-9]+")

STOPWORDS = {
    "a",
    "ai",
    "avoir",
    "combien",
    "comment",
    "dois",
    "doit",
    "etre",
    "faire",
    "faut",
    "peut",
    "pourquoi",
    "quand",
    "quel",
    "quelle",
    "quelles",
    "quels",
    "quoi",
    "suis",
    "apres",
    "au",
    "aussi",
    "avant",
    "bien",
    "cas",
    "chez",
    "comme",
    "depuis",
    "encore",
    "entre",
    "fois",
    "ici",
    "jamais",
    "jour",
    "jours",
    "moins",
    "plus",
    "sans",
    "toujours",
    "tous",
    "tout",
    "toute",
    "toutes",
    "tres",
    "aux",
    "avec",
    "ce",
    "ces",
    "cet",
    "cette",
    "dans",
    "de",
    "des",
    "du",
    "elle",
    "en",
    "est",
    "et",
    "eu",
    "il",
    "je",
    "la",
    "le",
    "les",
    "leur",
    "lui",
    "ma",
    "mais",
    "me",
    "mes",
    "moi",
    "mon",
    "ne",
    "nos",
    "notre",
    "nous",
    "on",
    "ou",
    "par",
    "pas",
    "pour",
    "qu",
    "que",
    "qui",
    "sa",
    "se",
    "ses",
    "son",
    "sont",
    "sur",
    "ta",
    "te",
    "tes",
    "toi",
    "ton",
    "tu",
    "un",
    "une",
    "vos",
    "votre",
    "vous",
    "y",
}


def normalize(value: str) -> str:
    """Minuscules sans accents, pour un matching tolérant."""
    decomposed = unicodedata.normalize("NFKD", value)
    return "".join(char for char in decomposed if not unicodedata.combining(char)).lower()


def tokenize(value: str) -> list[str]:
    return [
        token
        for token in TOKEN_RE.findall(normalize(value))
        if len(token) > 2 and token not in STOPWORDS
    ]


# Suffixes français retirés par le raciniseur léger, du plus long au plus court.
# L'objectif n'est pas la linguistique exacte, mais de rapprocher les formes
# fléchies et dérivées fréquentes dans un corpus de santé (vaccin/vaccins/
# vaccination, déshydraté/déshydratation, fièvre/fièvres).
SUFFIXES = (
    "ements",
    "ement",
    "ations",
    "ation",
    "tions",
    "tion",
    "iques",
    "ique",
    "euses",
    "euse",
    "eurs",
    "eur",
    "ives",
    "ive",
    "ifs",
    "if",
    "ales",
    "ale",
    "aux",
    "al",
    "ances",
    "ance",
    "ences",
    "ence",
    "ments",
    "ment",
    "ies",
    "ie",
    "es",
    "e",
    "s",
    "x",
)

# Une racine trop courte provoquerait des collisions entre mots sans rapport.
MIN_STEM_LENGTH = 4

# Le « s » final de ces mots n'est pas un pluriel.
SINGULAR_ENDINGS = ("ss", "us", "is", "os", "as")


def stem(token: str) -> str:
    """Racinise grossièrement un jeton déjà normalisé (sans accents)."""
    for suffix in SUFFIXES:
        if not token.endswith(suffix):
            continue
        if suffix in {"s", "x"} and token.endswith(SINGULAR_ENDINGS):
            continue
        remainder = token[: -len(suffix)]
        if len(remainder) < MIN_STEM_LENGTH:
            continue
        return remainder
    return token


def stems(value: str) -> set[str]:
    return {stem(token) for token in tokenize(value)}


def is_french(value: str) -> bool:
    """Contrôle grossier : la réponse doit contenir des marqueurs français."""
    normalized = normalize(value)
    markers = (" le ", " la ", " les ", " de ", " des ", " est ", " et ", " pour ", " vous ")
    padded = f" {normalized} "
    return sum(1 for marker in markers if marker in padded) >= 2
