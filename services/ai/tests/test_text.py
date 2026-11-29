from app.services.text import normalize, stem, stems, tokenize


def test_normalise_accents_et_casse() -> None:
    assert normalize("Déshydratation SÉVÈRE") == "deshydratation severe"


def test_racinise_les_pluriels_et_derives_frequents() -> None:
    assert stem("vaccins") == stem("vaccin")
    assert stem("vaccination") == stem("vaccin")
    assert stem("fievre") == stem("fievres")
    assert stem("traitement") == stem("traitements")
    assert stem("deshydrate") == stem("deshydratation")
    assert stem("anemie") == stem("anemique")


def test_ne_confond_pas_des_mots_sans_rapport() -> None:
    assert stem("grossesse") != stem("grosses")
    assert stem("cancer") == "cancer"


def test_conserve_les_mots_se_termine_par_s_de_racine() -> None:
    assert stem("virus") == "virus"
    assert stem("toux") == "toux"


def test_stems_deduit_les_stopwords() -> None:
    assert stems("Quels sont les symptômes de la fièvre ?") == {"symptom", "fievr"}


def test_tokenize_ignore_les_mots_tres_courts() -> None:
    assert tokenize("un et si abc") == ["abc"]
