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
    "au",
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


def is_french(value: str) -> bool:
    """Contrôle grossier : la réponse doit contenir des marqueurs français."""
    normalized = normalize(value)
    markers = (" le ", " la ", " les ", " de ", " des ", " est ", " et ", " pour ", " vous ")
    padded = f" {normalized} "
    return sum(1 for marker in markers if marker in padded) >= 2
