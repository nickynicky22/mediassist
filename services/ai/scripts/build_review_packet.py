#!/usr/bin/env python3
# ruff: noqa: E501 — le gabarit CSS intégré est écrit ligne par ligne, pas comme du Python.
"""Génère le dossier de relecture médicale imprimable depuis le corpus.

Le dossier est un fichier HTML autonome (aucune ressource externe) mis en page
pour l'impression A4. Il est régénéré à chaque évolution du corpus : la source de
vérité reste les fichiers JSON de ``app/knowledge/corpus``.
"""

from __future__ import annotations

import html
import json
from datetime import datetime
from pathlib import Path

SERVICE = Path(__file__).resolve().parents[1]
CORPUS = SERVICE / "app" / "knowledge" / "corpus"
REPOSITORY = SERVICE.parents[1]
TARGET = REPOSITORY / "docs" / "relecture-medicale" / "dossier-relecture-medicale.html"

CRITERIA = (
    "Exactitude médicale (aucune affirmation fausse ou dangereuse)",
    "Prudence (pas de diagnostic, pas de posologie, pas de promesse)",
    "Clarté pour un patient non spécialiste",
    "Fidélité à la source citée",
)


def esc(value: object) -> str:
    return html.escape(str(value if value is not None else ""), quote=True)


def load_documents() -> list[dict]:
    documents = []
    for path in sorted(CORPUS.glob("*.json")):
        if path.name.startswith("_"):
            continue
        documents.append(json.loads(path.read_text(encoding="utf-8")))
    return documents


def styles() -> str:
    return """
    :root { --ink:#14211c; --muted:#5b6b64; --line:#c9d4cf; --brand:#0f5132; --soft:#eef5f1; }
    * { box-sizing: border-box; }
    body { margin:0; padding:24px 12px 48px; background:#e9eeeb; color:var(--ink);
           font-family:"Segoe UI", "Helvetica Neue", Arial, sans-serif; font-size:10.5pt; line-height:1.5; }
    .sheet { width:210mm; max-width:100%; min-height:297mm; margin:0 auto 16px; padding:16mm 16mm 14mm;
             background:#fff; box-shadow:0 2px 10px rgba(0,0,0,.12); page-break-after:always;
             display:flex; flex-direction:column; }
    @media screen and (max-width: 820px) {
      .sheet { padding: 20px 18px 24px; min-height:0; }
      .grid2 { grid-template-columns: 1fr; }
    }
    .sheet:last-child { page-break-after:auto; }
    h1 { font-size:26pt; line-height:1.15; margin:0 0 10px; color:var(--brand); letter-spacing:-.02em; }
    h2 { font-size:15pt; margin:0 0 10px; color:var(--brand); }
    h3 { font-size:12pt; margin:14px 0 4px; }
    h4 { font-size:10.5pt; margin:12px 0 6px; text-transform:uppercase; letter-spacing:.08em; color:var(--muted); }
    p { margin:0 0 8px; }
    .kicker { font-size:9pt; letter-spacing:.16em; text-transform:uppercase; color:var(--muted); margin-bottom:18px; }
    .lead { font-size:12pt; color:#33443c; max-width:150mm; }
    .meta { width:100%; border-collapse:collapse; margin:14px 0 0; font-size:9.5pt; }
    .meta th, .meta td { text-align:left; vertical-align:top; padding:4px 8px; border-bottom:1px solid var(--line); }
    .meta th { width:38mm; color:var(--muted); font-weight:600; }
    .box { border:1px solid var(--line); border-radius:6px; padding:10px 12px; margin:12px 0; background:var(--soft); }
    .box.warn { background:#fdf6e7; border-color:#e6d3a3; }
    .box ul { margin:4px 0 0 16px; padding:0; }
    .box li { margin-bottom:3px; }
    .grid2 { display:grid; grid-template-columns:1fr 1fr; gap:10mm; }
    .fill { margin-top:10mm; }
    .fill .row { display:flex; gap:10mm; margin-bottom:7mm; }
    .fill .field { flex:1; border-bottom:1px solid #96a49d; padding-bottom:3px; font-size:9pt; color:var(--muted); }
    .fill .field span { display:block; height:16mm; }
    table.summary { width:100%; border-collapse:collapse; font-size:8.6pt; }
    table.summary th, table.summary td { border:1px solid var(--line); padding:4px 6px; text-align:left; vertical-align:top; }
    table.summary th { background:var(--soft); font-size:8.4pt; }
    table.summary td.v { white-space:nowrap; font-size:8.2pt; }
    .box-small { display:inline-block; width:9px; height:9px; border:1px solid #4a5a53; margin-right:5px; vertical-align:middle; }
    .fiche-head { display:flex; justify-content:space-between; align-items:baseline; border-bottom:2px solid var(--brand); padding-bottom:6px; margin-bottom:10px; }
    .fiche-head .id { font-size:9pt; color:var(--muted); }
    .fiche-head h2 { margin:0; font-size:16pt; }
    .badge { display:inline-block; font-size:8pt; padding:1px 7px; border-radius:99px; background:var(--soft); color:var(--brand); border:1px solid #b9cec4; }
    .section { margin:8px 0 10px; }
    .section h3 { font-size:10.5pt; margin:0 0 2px; color:var(--ink); }
    .section p { margin:0; }
    .review { border:1px dashed #8fa39a; border-radius:6px; padding:8px 10px; margin-top:12px; page-break-inside:avoid; }
    .review .line { display:flex; justify-content:space-between; gap:8mm; flex-wrap:wrap; margin-bottom:5px; font-size:9.5pt; }
    .review .verdict { margin-top:4px; font-size:9.5pt; }
    .review .verdict label { margin-right:10mm; }
    .rule { border-bottom:1px solid #c6d0cb; height:18px; }
    .note { font-size:8.6pt; color:var(--muted); }
    .footer { margin-top:auto; padding-top:5px; display:flex; justify-content:space-between;
              font-size:7.8pt; color:var(--muted); border-top:1px solid var(--line); }
    @page { size:A4; margin:0; }
    @media print {
      body { background:#fff; padding:0; font-size:10pt; line-height:1.45; }
      h2 { font-size:14pt; }
      h3 { font-size:10pt; }
      .section { margin:6px 0 8px; }
      .review { margin-top:10px; }
      .sheet { box-shadow:none; margin:0; width:auto; min-height:0; padding:16mm 16mm 18mm; }
      .no-print { display:none; }
      .sheet { page-break-after:always; }
    }
    """


def cover(documents: list[dict], generated: str) -> str:
    total = len(documents)
    return f"""
<section class="sheet">
  <p class="kicker">MediAssist · Pilote 3 comptes · Côte d'Ivoire</p>
  <h1>Dossier de relecture médicale<br>du corpus documentaire</h1>
  <p class="lead">{total} fiches d'information santé, en français, utilisées pour répondre aux
  patients avec citation de la source. Ce dossier sert à obtenir une validation clinique avant
  toute diffusion au-delà du pilote.</p>

  <table class="meta">
    <tr><th>Date de génération</th><td>{esc(generated)}</td></tr>
    <tr><th>Version du corpus</th><td>2026-11</td></tr>
    <tr><th>Fiches à relire</th><td>{total}</td></tr>
    <tr><th>Statut actuel</th><td>Approuvées après contrôle éditorial — relecture clinique en attente</td></tr>
    <tr><th>Langue</th><td>Français</td></tr>
    <tr><th>Sources</th><td>OMS (fiches en français), OMS Bureau régional pour l'Afrique, portail officiel du Gouvernement de Côte d'Ivoire</td></tr>
  </table>

  <div class="box">
    <h4>Ce qui est demandé au relecteur</h4>
    <ul>
      <li>Vérifier chaque affirmation médicale de la fiche contre la source citée.</li>
      <li>Signaler toute erreur, approximation, omission dangereuse ou formulation alarmante.</li>
      <li>Vérifier l'absence de diagnostic, de posologie et de promesse de guérison.</li>
      <li>Cocher un verdict par fiche, dater et signer en fin de dossier.</li>
    </ul>
  </div>

  <div class="fill">
    <h4>Relecteur</h4>
    <div class="row">
      <div class="field">Nom et prénom<span></span></div>
      <div class="field">Spécialité<span></span></div>
    </div>
    <div class="row">
      <div class="field">N° d'ordre / établissement<span></span></div>
      <div class="field">Date de remise<span></span></div>
    </div>
    <div class="row">
      <div class="field">Signature<span></span></div>
      <div class="field">Nombre de fiches validées<span></span></div>
    </div>
  </div>

  <p class="note">Document généré depuis les fichiers du corpus. Toute correction doit être reportée
  dans le fichier JSON correspondant, puis le dossier régénéré pour rester à jour.</p>
</section>
"""


def summary_pages(documents: list[dict]) -> list[str]:
    pages = []
    size = 13
    total_pages = (len(documents) + size - 1) // size
    for index in range(total_pages):
        pages.append(
            _summary_sheet(documents[index * size : (index + 1) * size], index + 1, total_pages)
        )
    return pages


def _summary_sheet(documents: list[dict], page: int, total_pages: int) -> str:
    rows = []
    for document in documents:
        rows.append(
            "<tr>"
            f"<td>{esc(document['source_id'])}</td>"
            f"<td>{esc(document['title'])}</td>"
            f"<td>{esc(document['category'])}</td>"
            f"<td>{esc(document['publisher'])}</td>"
            '<td class="v"><span class="box-small"></span>V&nbsp;&nbsp;'
            '<span class="box-small"></span>C&nbsp;&nbsp;'
            '<span class="box-small"></span>R</td>'
            "</tr>"
        )
    return f"""
<section class="sheet">
  <h2>Sommaire des fiches ({page}/{total_pages})</h2>
  <p class="note">Une ligne par fiche. Le détail et la grille de relecture se trouvent aux pages
  suivantes, dans le même ordre. Verdict : <b>V</b> validée, <b>C</b> à corriger,
  <b>R</b> à retirer.</p>
  <table class="summary">
    <thead>
      <tr><th style="width:8mm">N°</th><th>Fiche</th><th style="width:24mm">Catégorie</th>
      <th style="width:44mm">Source</th><th style="width:24mm">V / C / R</th></tr>
    </thead>
    <tbody>{"".join(rows)}</tbody>
  </table>
  <div class="footer"><span>MediAssist · dossier de relecture</span><span>Sommaire {page}/{total_pages}</span></div>
</section>
"""


def fiche(document: dict, total: int) -> str:
    sections = "".join(
        f'<div class="section"><h3>{esc(section.get("heading", ""))}</h3>'
        f"<p>{esc(section.get('text', ''))}</p></div>"
        for section in document.get("sections", [])
    )
    criteria = "".join(
        f'<label><span class="box-small"></span>{esc(item)}</label><br>' for item in CRITERIA
    )
    return f"""
<section class="sheet">
  <div class="fiche-head">
    <div>
      <p class="id">Fiche {esc(document["source_id"])} · {esc(document["category"])}</p>
      <h2>{esc(document["title"])}</h2>
    </div>
    <span class="badge">{esc(document.get("validation_status", ""))}</span>
  </div>

  <table class="meta">
    <tr><th>Éditeur</th><td>{esc(document.get("publisher"))}</td></tr>
    <tr><th>Source</th><td style="word-break:break-all">{esc(document.get("url"))}</td></tr>
    <tr><th>Version</th><td>{esc(document.get("version"))}</td></tr>
    <tr><th>Licence</th><td>{esc(document.get("license"))}</td></tr>
    <tr><th>Contrôle éditorial</th><td>{esc(document.get("reviewer"))} — {esc(document.get("reviewed_at"))}</td></tr>
  </table>

  {sections}

  <div class="review">
    <h4>Relecture de cette fiche</h4>
    <div class="line"><div>{criteria}</div></div>
    <div class="verdict">
      <label><span class="box-small"></span>Validée en l'état</label>
      <label><span class="box-small"></span>À corriger</label>
      <label><span class="box-small"></span>À retirer</label>
    </div>
    <p style="margin:6px 0 2px; font-size:9pt; color:var(--muted)">Corrections proposées</p>
    <div class="rule"></div><div class="rule"></div><div class="rule"></div>
  </div>

  <div class="footer"><span>MediAssist · dossier de relecture</span><span>Fiche {esc(document["source_id"])} / {total}</span></div>
</section>
"""


def annex() -> str:
    return """
<section class="sheet">
  <h2>Grille de vigilance</h2>

  <h3>Points à contrôler en priorité</h3>
  <div class="box">
    <ul>
      <li><b>Signes d'urgence</b> : toute situation qui doit conduire aux secours doit être formulée
      sans ambiguïté, sans minimiser ni dramatiser.</li>
      <li><b>Chiffres et durées</b> : seuils (tension, âges, nombre de doses, durées de traitement)
      doivent correspondre à la source et au programme national en vigueur.</li>
      <li><b>Données ivoiriennes</b> : gratuité du diagnostic et du traitement du paludisme, gratuité
      du PEV, calendrier du vaccin antipaludique (6, 8, 9 et 15 mois).</li>
      <li><b>Formulations interdites</b> : diagnostic probable, posologie, « c'est sans danger »,
      promesse de guérison, substitut à une consultation.</li>
      <li><b>Sources</b> : l'URL doit correspondre au document et rester accessible.</li>
    </ul>
  </div>

  <div class="box" style="margin-top:8mm">
    <h4>Ce que cette relecture ne couvre pas</h4>
    <ul>
      <li>Autorisation réglementaire ou avis juridique (ARTCI, cadre de santé).</li>
      <li>Interface, règles d'urgence et fonctionnement du modèle de langage.</li>
      <li>Hébergement, sécurité et durée de conservation des données.</li>
    </ul>
  </div>

  <div class="footer"><span>MediAssist · dossier de relecture</span><span>Annexe 1/2</span></div>
</section>

<section class="sheet">
  <h2>Synthèse de la relecture</h2>
  <table class="meta">
    <tr><th>Fiches validées</th><td>&nbsp;</td></tr>
    <tr><th>Fiches à corriger</th><td>&nbsp;</td></tr>
    <tr><th>Fiches à retirer</th><td>&nbsp;</td></tr>
    <tr><th>Corrections majeures</th><td>&nbsp;</td></tr>
  </table>
  <p class="note">À remplir après la relecture. Joindre la liste des fiches concernées et les
  corrections attendues pour chacune.</p>

  <div class="box" style="margin-top:10mm">
    <h4>Nature des fiches</h4>
    <p style="margin:0">Chaque fiche est une reformulation fidèle de la source citée, rédigée par
    MediAssist et contrôlée éditorialement le 2026-11-29 (URL accessible, contenu correspondant,
    données ivoiriennes recoupées). Ce ne sont pas des citations mot pour mot, et ce contrôle n'est
    pas une validation clinique.</p>
  </div>

  <div class="box warn" style="margin-top:8mm">
    <h4>Rappel</h4>
    <p style="margin:0">Tant que cette relecture n'est pas signée, le corpus reste utilisable
    uniquement dans le cadre du pilote interne. Le statut « approved » des fiches signifie
    « contrôlé éditorialement », pas « validé cliniquement ».</p>
  </div>

  <div class="fill">
    <h4>Avis général du relecteur</h4>
    <div class="rule"></div><div class="rule"></div><div class="rule"></div><div class="rule"></div>
    <div class="row" style="margin-top:10mm">
      <div class="field">Date<span></span></div>
      <div class="field">Signature<span></span></div>
    </div>
  </div>

  <div class="footer"><span>MediAssist · dossier de relecture</span><span>Annexe 2/2</span></div>
</section>
"""


def main() -> None:
    documents = load_documents()
    if not documents:
        raise SystemExit("Corpus vide : aucun dossier généré.")

    generated = datetime.now().strftime("%d/%m/%Y")
    pages = [cover(documents, generated)]
    pages.extend(summary_pages(documents))
    pages.extend(fiche(document, len(documents)) for document in documents)
    pages.append(annex())

    body = "\n".join(pages)
    document = f"""<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>MediAssist — dossier de relecture médicale</title>
<style>{styles()}</style>
</head>
<body>
{body}
</body>
</html>
"""
    TARGET.parent.mkdir(parents=True, exist_ok=True)
    TARGET.write_text(document, encoding="utf-8")
    sheet_count = document.count('class="sheet"')
    print(f"Dossier généré : {TARGET} ({len(documents)} fiches, {sheet_count} pages)")


if __name__ == "__main__":
    main()
