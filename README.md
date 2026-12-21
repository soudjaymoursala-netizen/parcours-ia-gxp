# Mon parcours IA — suivi des formations

Parcours de **~10 mois à ~12 h/semaine (≈ 520 h, déc. 2026 → oct. 2027)** pour devenir ingénieur CSV spécialisé
**validation et gouvernance de systèmes IA en GxP** : 5 phases, 12 certificats gratuits,
l'examen AI-901 et 4 projets pharma.
Plan détaillé et sources : [document du parcours](https://claude.ai/artifact/MUvrjvU1cPLAuGqiAGZTDz).

## Tableau de bord

<!-- DASHBOARD:START -->
**Mis à jour :** 21/12/2026 · [Ouvrir le tableau de bord](https://soudjaymoursala-netizen.github.io/parcours-ia-gxp/)

| Indicateur | Valeur |
| --- | --- |
| Heures | `░░░░░░░░░░░░░░░░░░░░` 0 / 520 h (0 %) |
| Éléments terminés | `░░░░░░░░░░░░░░░░░░░░` 0 / 29 (0 %) |
| Certificats du parcours | 0 / 13 (+ 1 déjà acquis avant le parcours) |
| Rythme (12 h/sem) | 0 h d'avance sur le plan |

| Phase | Échéance | Terminé | Heures |
| --- | --- | --- | --- |
| Phase 1 — Python, données et fondamentaux | 28/02/2027 | 0/8 | `░░░░░░░░░░` 0/220 h |
| Phase 2 — Machine Learning | 30/04/2027 | 0/5 | `░░░░░░░░░░` 0/100 h |
| Phase 3 — IA générative, RAG et agents | 30/06/2027 | 0/4 | `░░░░░░░░░░` 0/100 h |
| Phase 4 — Microsoft Azure AI | 31/07/2027 | 0/4 | `░░░░░░░░░░` 0/50 h |
| Phase 5 — Validation et gouvernance de l'IA en GxP | 31/08/2027 | 0/8 | `░░░░░░░░░░` 0/50 h |
| Option — AI-103 (mois 9) | 30/09/2027 | 0/1 | `░░░░░░░░░░` 0/0 h |

**Prochaines étapes :** [CS50x — Introduction to Computer Science](https://github.com/soudjaymoursala-netizen/parcours-ia-gxp/issues/32) · [CS50's Introduction to Programming with Python (CS50P)](https://github.com/soudjaymoursala-netizen/parcours-ia-gxp/issues/2) · [Kaggle Learn — Python](https://github.com/soudjaymoursala-netizen/parcours-ia-gxp/issues/3)
<!-- DASHBOARD:END -->

## Comment ça marche

| Élément GitHub | Rôle dans le suivi |
| --- | --- |
| **Issue** | Une formation, un examen, une lecture ou un projet, avec son lien, ses heures prévues et son certificat |
| **Milestone** | Une phase du parcours, avec sa date d'échéance et son jalon |
| **Labels** | Type (`formation`, `projet`, `examen`, `lecture`), certificat, `en-cours`, `optionnel` |
| **Commentaire `/log 1.5 note`** | Enregistre 1,5 h passée sur l'élément |
| **Commentaire `/certificat https://…`** | Enregistre le lien de ton certificat |
| **Issue fermée** | Élément terminé |
| **Action « Mettre à jour la progression »** | Recalcule ce README et `docs/data/progress.json` à chaque changement |
| **Site `docs/` (GitHub Pages)** | Tableau de bord web, utilisable sur PC et mobile, installable comme une application |

Tout est stocké dans les issues : le site web, l'application mobile GitHub et github.com
affichent la même chose, partout, sans base de données à maintenir.

## Mise en route (une seule fois)

1. **Initialiser** : onglet **Actions** → « Initialiser le suivi » → **Run workflow**.
   Cela crée les labels, les 6 milestones et une issue par élément du parcours.
2. **Activer le site** : **Settings → Pages** → Source « Deploy from a branch »,
   branche `main`, dossier `/docs` (ou `/ (root)` : une page redirige vers `docs/`). Le site sera à `https://<ton-compte>.github.io/parcours-ia-gxp/`.
3. **Autoriser les modifications depuis le site** : crée un
   [jeton fine-grained](https://github.com/settings/personal-access-tokens/new)
   limité à ce dépôt, permission **Issues : Read and write**. Colle-le dans ⚙︎ Réglages du site
   (une fois par appareil ; il reste dans le navigateur de l'appareil, jamais dans le dépôt).
4. **Sur ton téléphone** : ouvre le site, puis « Ajouter à l'écran d'accueil ».
   Tu peux aussi tout faire depuis l'application GitHub (commenter `/log 1`, fermer une issue).

## Mettre à jour sa progression

- **Depuis le site** : boutons `+1 h`, `+2 h`, `+ heures…` (avec une note), `Commencer`,
  `✓ Terminé`, `Ajouter le certificat`, `✎` pour corriger le lien ou les heures prévues.
- **Depuis GitHub** : commente `/log 2 module 3 fini` sur l'issue, ferme-la quand c'est fini.
- **Ajouter une formation** : *New issue* → modèle « Ajouter une formation ».
- **Changer le plan** (date de début, heures/semaine) : modifie `docs/data/parcours.json`.

## Fichiers

```
docs/                 tableau de bord (HTML/CSS/JS, sans dépendance)
docs/data/parcours.json   le plan : phases, éléments, liens, heures
docs/data/progress.json   instantané de progression (mis à jour par l'action)
scripts/setup_github.py   crée labels, milestones et issues depuis le plan
scripts/update_progress.py recalcule la progression et ce README
.github/workflows/    les deux actions GitHub
```
