"""Calcule la progression depuis les issues GitHub et met à jour :
  - docs/data/progress.json  (instantané lu par le tableau de bord si l'API est indisponible)
  - README.md                (bloc « Tableau de bord » entre les marqueurs)

Lancé automatiquement par .github/workflows/progress.yml à chaque issue ou commentaire.
"""
import datetime as dt
import json
import pathlib
import re
import sys

sys.path.insert(0, str(pathlib.Path(__file__).parent))
import ghapi  # noqa: E402

ROOT = pathlib.Path(__file__).resolve().parent.parent
PLAN = json.loads((ROOT / "docs/data/parcours.json").read_text(encoding="utf-8"))
LOG_RE = re.compile(r"^/log\s+(\d+(?:[.,]\d+)?)\s*h?\b[ \t]*(.*)$", re.I | re.M)
CERT_RE = re.compile(r"^/certificat\s+(\S+)", re.I | re.M)


def parse_meta(body):
    m = re.search(r"<!--\s*parcours(.*?)-->", body or "", re.S)
    meta = {}
    if m:
        for line in m.group(1).strip().splitlines():
            if ":" in line:
                k, v = line.split(":", 1)
                meta[k.strip()] = v.strip()
    try:
        meta["heures"] = float(meta.get("heures", 0))
    except ValueError:
        meta["heures"] = 0.0
    try:
        meta["phase"] = int(meta.get("phase", 0))
    except ValueError:
        meta["phase"] = 0
    meta["optionnel"] = meta.get("optionnel", "non") == "oui"
    return meta


def build():
    issues = [i for i in ghapi.paginate("/issues?state=all") if "pull_request" not in i]
    comments = ghapi.paginate("/issues/comments")
    milestones = ghapi.paginate("/milestones?state=all")

    by_issue = {}
    for c in comments:
        num = int(c["issue_url"].rsplit("/", 1)[1])
        by_issue.setdefault(num, []).append(c)

    items = []
    for iss in issues:
        meta = parse_meta(iss.get("body"))
        if "id" not in meta:
            continue
        logs, cert = [], None
        for c in sorted(by_issue.get(iss["number"], []), key=lambda c: c["created_at"]):
            for h, note in LOG_RE.findall(c["body"] or ""):
                logs.append({"date": c["created_at"], "heures": float(h.replace(",", ".")), "note": note.strip()})
            cm = CERT_RE.search(c["body"] or "")
            if cm:
                cert = cm.group(1)
        labels = [l["name"] for l in iss["labels"]]
        items.append({
            "number": iss["number"],
            "title": iss["title"],
            "url": iss["html_url"],
            "state": iss["state"],
            "closed_at": iss.get("closed_at"),
            "en_cours": "en-cours" in labels,
            "labels": labels,
            "milestone": iss["milestone"]["number"] if iss.get("milestone") else None,
            "meta": meta,
            "logs": logs,
            "certificat_url": cert,
        })
    items.sort(key=lambda i: (i["meta"]["phase"], float(i["meta"].get("ordre", 100 + i["number"])), i["number"]))
    ms = [{"number": m["number"], "title": m["title"], "due_on": m["due_on"],
           "description": m["description"]} for m in milestones]
    ms.sort(key=lambda m: m["due_on"] or "")
    return {"generated_at": dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds"),
            "milestones": ms, "items": items}


def fr(x):
    return f"{x:.1f}".rstrip("0").rstrip(".").replace(".", ",")


def bar(pct, width=20):
    full = round(pct / 100 * width)
    return "█" * full + "░" * (width - full)


def readme_block(snap):
    core = [i for i in snap["items"] if i["meta"]["phase"] >= 1 and not i["meta"]["optionnel"]]
    planned = sum(i["meta"]["heures"] for i in core)
    logged = sum(sum(l["heures"] for l in i["logs"]) for i in core)
    done = sum(1 for i in core if i["state"] == "closed")
    certs = sum(1 for i in core if i["state"] == "closed"
                and i["meta"].get("certificat") in ("gratuit", "payant"))
    cert_total = sum(1 for i in core if i["meta"].get("certificat") in ("gratuit", "payant"))
    acquis = sum(1 for i in snap["items"] if i["meta"]["phase"] == 0)
    pct_h = min(100, logged / planned * 100) if planned else 0
    pct_i = done / len(core) * 100 if core else 0

    start = dt.date.fromisoformat(PLAN["debut"])
    today = dt.date.today()
    weeks = max(0, (today - start).days / 7)
    expected = min(planned, weeks * PLAN["heures_par_semaine"])
    delta = logged - expected

    owner, repo = (ghapi.REPO.split("/") + [""])[:2]
    lines = [
        f"**Mis à jour :** {today.strftime('%d/%m/%Y')} · "
        f"[Ouvrir le tableau de bord](https://{owner.lower()}.github.io/{repo}/)",
        "",
        f"| Indicateur | Valeur |",
        f"| --- | --- |",
        f"| Heures | `{bar(pct_h)}` {fr(logged)} / {planned:.0f} h ({pct_h:.0f} %) |",
        f"| Éléments terminés | `{bar(pct_i)}` {done} / {len(core)} ({pct_i:.0f} %) |",
        f"| Certificats du parcours | {certs} / {cert_total}"
        + (f" (+ {acquis} déjà acquis avant le parcours)" if acquis else "") + " |",
    ]
    if today >= start:
        signe = "avance" if delta >= 0 else "retard"
        lines.append(f"| Rythme (12 h/sem) | {fr(abs(delta))} h d'{signe} sur le plan |")
    else:
        lines.append(f"| Démarrage | {start.strftime('%d/%m/%Y')} |")
    lines += ["", "| Phase | Échéance | Terminé | Heures |", "| --- | --- | --- | --- |"]
    for ph in PLAN["phases"]:
        its = [i for i in snap["items"] if i["meta"]["phase"] == ph["num"]]
        if not its:
            continue
        p = sum(i["meta"]["heures"] for i in its)
        h = sum(sum(l["heures"] for l in i["logs"]) for i in its)
        d = sum(1 for i in its if i["state"] == "closed")
        ech = dt.date.fromisoformat(ph["echeance"]).strftime("%d/%m/%Y")
        pct = min(100, h / p * 100) if p else (100 if d == len(its) else 0)
        lines.append(f"| {ph['titre']} | {ech} | {d}/{len(its)} | `{bar(pct, 10)}` {h:.0f}/{p:.0f} h |")
    nxt = [i for i in core if i["state"] == "open"][:3]
    if nxt:
        lines += ["", "**Prochaines étapes :** " + " · ".join(f"[{i['title']}]({i['url']})" for i in nxt)]
    return "\n".join(lines)


def main():
    snap = build()
    (ROOT / "docs/data/progress.json").write_text(json.dumps(snap, ensure_ascii=False, indent=1), encoding="utf-8")
    readme = ROOT / "README.md"
    text = readme.read_text(encoding="utf-8")
    new = re.sub(r"(<!-- DASHBOARD:START -->).*?(<!-- DASHBOARD:END -->)",
                 lambda m: f"{m.group(1)}\n{readme_block(snap)}\n{m.group(2)}", text, flags=re.S)
    readme.write_text(new, encoding="utf-8")
    print(f"{len(snap['items'])} éléments, instantané écrit.")


if __name__ == "__main__":
    main()
