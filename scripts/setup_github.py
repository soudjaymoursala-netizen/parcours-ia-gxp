"""Crée (ou met à jour) labels, milestones et issues à partir de docs/data/parcours.json.

Idempotent : on peut le relancer sans créer de doublons. Une issue existante
(reconnue par son identifiant `id:` caché) n'est jamais écrasée, pour garder
tes modifications et ta progression.

Usage local :  GITHUB_TOKEN=xxx GITHUB_REPOSITORY=moi/parcours-ia-gxp python scripts/setup_github.py
Dans GitHub :  onglet Actions → « Initialiser le suivi » → Run workflow
"""
import json
import pathlib
import re
import sys

sys.path.insert(0, str(pathlib.Path(__file__).parent))
import ghapi  # noqa: E402

ROOT = pathlib.Path(__file__).resolve().parent.parent
PLAN = json.loads((ROOT / "docs/data/parcours.json").read_text(encoding="utf-8"))

LABELS = {
    "formation": ("1f6feb", "Cours en ligne"),
    "projet": ("8250df", "Projet portfolio"),
    "examen": ("d1242f", "Examen de certification"),
    "lecture": ("6e7781", "Lecture réglementaire / référentiel"),
    "certificat-gratuit": ("1a7f37", "Délivre un certificat gratuit"),
    "certificat-payant": ("bc4c00", "Certificat payant"),
    "en-cours": ("fbca04", "Formation commencée"),
    "optionnel": ("c5def5", "Hors parcours principal"),
    "deja-acquis": ("0e8a16", "Acquis avant le parcours"),
}

CERT_TXT = {
    "gratuit": "Gratuit, certificat délivré",
    "payant": "Examen payant",
    "badges": "Badges, pas de certificat",
    "aucun": "Pas de certificat",
    "portfolio": "Livrable portfolio",
    "obtenu": "Déjà obtenu",
}


def body_for(el):
    lines = [
        f"**Organisme :** {el['organisme']}  ",
        f"**Lien :** {el['lien']}  ",
        f"**Heures prévues :** {el['heures']} h  ",
        f"**Certificat :** {CERT_TXT.get(el['certificat'], el['certificat'])}",
        "",
    ]
    if el.get("notes"):
        lines += [el["notes"], ""]
    if el.get("taches"):
        lines += ["### Tâches", ""] + [f"- [ ] {t}" for t in el["taches"]] + [""]
    lines += [
        "### Mettre à jour ma progression",
        "",
        "- Depuis le tableau de bord (boutons +1 h, statut), ou",
        "- en commentant ici : `/log 1.5 chapitre 3 terminé` (heures passées),",
        "  `/certificat https://lien-du-certificat`, et en fermant l'issue quand c'est fini.",
        "",
        "<!-- parcours",
        f"id: {el['id']}",
        f"phase: {el['phase']}",
        f"type: {el['type']}",
        f"heures: {el['heures']}",
        f"lien: {el['lien']}",
        f"organisme: {el['organisme']}",
        f"certificat: {el['certificat']}",
        f"optionnel: {'oui' if el.get('optionnel') else 'non'}",
    ] + ([f"ordre: {el['ordre']}"] if "ordre" in el else []) + [
        "-->",
    ]
    return "\n".join(lines)


def labels_for(el):
    out = [el["type"]]
    if el["certificat"] in ("gratuit",):
        out.append("certificat-gratuit")
    if el["certificat"] == "payant":
        out.append("certificat-payant")
    if el.get("optionnel"):
        out.append("optionnel")
    if el.get("deja_fait"):
        out.append("deja-acquis")
    return out


def main():
    existing_labels = {l["name"] for l in ghapi.paginate("/labels")}
    for name, (color, desc) in LABELS.items():
        if name not in existing_labels:
            ghapi.request("POST", "/labels", {"name": name, "color": color, "description": desc})
            print(f"label créé : {name}")

    milestones = {m["title"]: m for m in ghapi.paginate("/milestones?state=all")}
    ms_number = {}
    for ph in PLAN["phases"]:
        desc = f"Jalon : {ph['jalon']}"
        if ph["heures"]:
            desc += f" (≈ {ph['heures']} h)"
        payload = {"title": ph["titre"], "description": desc, "due_on": f"{ph['echeance']}T23:59:59Z"}
        if ph["titre"] in milestones:
            ms_number[ph["num"]] = milestones[ph["titre"]]["number"]
        else:
            m = ghapi.request("POST", "/milestones", payload)
            ms_number[ph["num"]] = m["number"]
            print(f"milestone créé : {ph['titre']}")

    issues = ghapi.paginate("/issues?state=all")
    known = {}
    for iss in issues:
        if "pull_request" in iss:
            continue
        m = re.search(r"^id:\s*(\S+)", iss.get("body") or "", re.M)
        if m:
            known[m.group(1)] = iss

    for el in PLAN["elements"]:
        if el["id"] in known:
            continue
        payload = {"title": el["titre"], "body": body_for(el), "labels": labels_for(el)}
        if el["phase"] in ms_number:
            payload["milestone"] = ms_number[el["phase"]]
        iss = ghapi.request("POST", "/issues", payload)
        print(f"issue #{iss['number']} créée : {el['titre']}")
        if el.get("deja_fait"):
            ghapi.request("PATCH", f"/issues/{iss['number']}", {"state": "closed", "state_reason": "completed"})
    print("Terminé.")


if __name__ == "__main__":
    main()
