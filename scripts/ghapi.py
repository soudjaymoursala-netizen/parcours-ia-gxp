"""Petit client GitHub REST (bibliothèque standard uniquement).

Variables d'environnement :
  GITHUB_TOKEN       jeton (fourni automatiquement dans GitHub Actions)
  GITHUB_REPOSITORY  "proprietaire/depot" (fourni automatiquement dans GitHub Actions)
  USE_GH_CLI=1       optionnel : passer par la commande `gh api` au lieu d'un jeton
"""
import json
import os
import subprocess
import sys
import time
import urllib.error
import urllib.request

API = os.environ.get("GITHUB_API_URL", "https://api.github.com")
REPO = os.environ.get("GITHUB_REPOSITORY", "")
TOKEN = os.environ.get("GITHUB_TOKEN", "")
USE_GH = os.environ.get("USE_GH_CLI") == "1"


def _require_repo():
    if not REPO or "/" not in REPO:
        sys.exit("GITHUB_REPOSITORY doit valoir 'proprietaire/depot'.")


def request(method, path, body=None):
    """Appelle l'API ; `path` est relatif à /repos/{REPO} s'il commence par '/'."""
    _require_repo()
    if path.startswith("/"):
        path = f"repos/{REPO}{path}"
    if USE_GH:
        cmd = ["gh", "api", "-X", method, path, "-H", "Accept: application/vnd.github+json"]
        if body is not None:
            cmd += ["--input", "-"]
        res = subprocess.run(cmd, input=json.dumps(body) if body is not None else None,
                             capture_output=True, text=True)
        if res.returncode != 0:
            raise RuntimeError(f"{method} {path} : {res.stderr.strip() or res.stdout.strip()}")
        return json.loads(res.stdout) if res.stdout.strip() else None
    if not TOKEN:
        sys.exit("GITHUB_TOKEN manquant.")
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(f"{API}/{path}", data=data, method=method, headers={
        "Authorization": f"Bearer {TOKEN}",
        "Accept": "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "parcours-ia-tracker",
    })
    for attempt in range(4):
        try:
            with urllib.request.urlopen(req) as resp:
                raw = resp.read()
                return json.loads(raw) if raw else None
        except urllib.error.HTTPError as err:
            if err.code in (502, 503) or (err.code == 403 and "rate limit" in err.read().decode(errors="ignore").lower()):
                time.sleep(2 ** attempt * 5)
                continue
            raise RuntimeError(f"{method} {path} : HTTP {err.code} {err.reason}") from err
    raise RuntimeError(f"{method} {path} : échec après plusieurs essais")


def paginate(path):
    """Renvoie tous les éléments d'une liste paginée (per_page=100)."""
    sep = "&" if "?" in path else "?"
    page, out = 1, []
    while True:
        chunk = request("GET", f"{path}{sep}per_page=100&page={page}")
        if not chunk:
            break
        out.extend(chunk)
        if len(chunk) < 100:
            break
        page += 1
    return out
