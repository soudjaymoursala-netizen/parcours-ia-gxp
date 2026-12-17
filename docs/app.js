/* Suivi du parcours IA — tableau de bord synchronisé avec les issues GitHub.
 * Lecture : API GitHub (sans jeton si le dépôt est public), sinon instantané data/progress.json.
 * Écriture : jeton fine-grained (Issues read/write) stocké dans le navigateur de l'appareil.
 */
(() => {
  "use strict";

  // ---------- Configuration ----------
  const LS = { token: "pia_token", repo: "pia_repo", cache: "pia_cache" };
  function detectRepo() {
    const saved = localStorage.getItem(LS.repo);
    if (saved) return saved;
    const h = location.hostname;
    if (h.endsWith(".github.io")) {
      const seg = location.pathname.split("/").filter(Boolean)[0];
      if (seg) return `${h.split(".")[0]}/${seg}`;
    }
    return (window.PARCOURS_CONFIG || {}).repo || "";
  }
  let REPO = detectRepo();
  let TOKEN = localStorage.getItem(LS.token) || "";

  const CERT = {
    gratuit: { txt: "Certificat gratuit", cls: "cert" },
    payant: { txt: "Examen payant", cls: "paid" },
    obtenu: { txt: "Certificat obtenu", cls: "cert" },
    badges: { txt: "Badges", cls: "" },
    aucun: { txt: "Sans certificat", cls: "" },
    portfolio: { txt: "Portfolio", cls: "" },
  };
  const TYPE = { formation: "Formation", projet: "Projet", examen: "Examen", lecture: "Lecture" };
  const LOG_RE = /^\/log\s+(\d+(?:[.,]\d+)?)\s*h?\b[ \t]*(.*)$/gim;
  const CERT_RE = /^\/certificat\s+(\S+)/im;

  let PLAN = null;      // data/parcours.json
  let SNAP = null;      // { milestones, items, generated_at }
  let SOURCE = "";      // "api" | "snapshot" | "cache" | "plan"
  let FILTER = "tous";
  let QUERY = "";

  const $ = (s, el = document) => el.querySelector(s);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fmtH = (h) => (Math.round(h * 10) / 10).toLocaleString("fr-FR");
  const fmtDate = (d) => new Date(d).toLocaleDateString("fr-FR", { day: "2-digit", month: "short", year: "numeric" });

  // ---------- API GitHub ----------
  async function gh(method, path, body) {
    const headers = { Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" };
    if (TOKEN) headers.Authorization = `Bearer ${TOKEN}`;
    if (body) headers["Content-Type"] = "application/json";
    const res = await fetch(`https://api.github.com/repos/${REPO}${path}`, {
      method, headers, body: body ? JSON.stringify(body) : undefined, cache: "no-store",
    });
    if (!res.ok) {
      const err = new Error(`GitHub ${res.status}`);
      err.status = res.status;
      throw err;
    }
    return res.status === 204 ? null : res.json();
  }
  async function ghAll(path) {
    const out = [];
    for (let page = 1; page < 20; page++) {
      const sep = path.includes("?") ? "&" : "?";
      const chunk = await gh("GET", `${path}${sep}per_page=100&page=${page}`);
      out.push(...chunk);
      if (chunk.length < 100) break;
    }
    return out;
  }

  // ---------- Modèle ----------
  function parseMeta(body) {
    const m = /<!--\s*parcours([\s\S]*?)-->/.exec(body || "");
    const meta = {};
    if (m) for (const line of m[1].trim().split("\n")) {
      const i = line.indexOf(":");
      if (i > 0) meta[line.slice(0, i).trim()] = line.slice(i + 1).trim();
    }
    meta.heures = parseFloat(meta.heures) || 0;
    meta.phase = parseInt(meta.phase, 10) || 0;
    meta.optionnel = meta.optionnel === "oui";
    return meta;
  }

  async function fromApi() {
    const [issues, comments, milestones] = await Promise.all([
      ghAll("/issues?state=all"), ghAll("/issues/comments"), ghAll("/milestones?state=all"),
    ]);
    const byIssue = {};
    for (const c of comments) {
      const n = +c.issue_url.split("/").pop();
      (byIssue[n] = byIssue[n] || []).push(c);
    }
    const items = [];
    for (const iss of issues) {
      if (iss.pull_request) continue;
      const meta = parseMeta(iss.body);
      if (!meta.id) continue;
      const logs = []; let cert = null;
      for (const c of (byIssue[iss.number] || []).sort((a, b) => a.created_at.localeCompare(b.created_at))) {
        for (const m of (c.body || "").matchAll(LOG_RE)) logs.push({ date: c.created_at, heures: parseFloat(m[1].replace(",", ".")), note: m[2].trim() });
        const cm = CERT_RE.exec(c.body || "");
        if (cm) cert = cm[1];
      }
      const labels = iss.labels.map((l) => l.name);
      items.push({
        number: iss.number, title: iss.title, url: iss.html_url, state: iss.state, closed_at: iss.closed_at,
        en_cours: labels.includes("en-cours"), labels, milestone: iss.milestone ? iss.milestone.number : null,
        meta, logs, certificat_url: cert, body: iss.body,
      });
    }
    items.sort((a, b) => a.meta.phase - b.meta.phase || a.number - b.number);
    return {
      generated_at: new Date().toISOString(), items,
      milestones: milestones.map((m) => ({ number: m.number, title: m.title, due_on: m.due_on, description: m.description })),
    };
  }

  function fromPlan() {
    return {
      generated_at: null, milestones: [],
      items: PLAN.elements.map((e, i) => ({
        number: null, title: e.titre, url: null, state: e.deja_fait ? "closed" : "open", en_cours: false, labels: [],
        meta: { id: e.id, phase: e.phase, type: e.type, heures: e.heures, lien: e.lien, organisme: e.organisme, certificat: e.certificat, optionnel: !!e.optionnel },
        logs: [], certificat_url: null, _order: i,
      })),
    };
  }

  async function load() {
    setSync("Synchronisation…");
    if (!PLAN) PLAN = await fetch("data/parcours.json", { cache: "no-store" }).then((r) => r.json());
    $("#lnk-plan").href = PLAN.document_source;
    $("#lnk-issues").href = `https://github.com/${REPO}/issues`;
    banner("");
    try {
      if (!REPO) throw new Error("no repo");
      SNAP = await fromApi();
      SOURCE = "api";
      localStorage.setItem(LS.cache, JSON.stringify(SNAP));
      if (!SNAP.items.length) {
        SNAP = fromPlan(); SOURCE = "plan";
        banner(`Le dépôt <b>${esc(REPO)}</b> n'a pas encore d'issues : lance l'action <b>« Initialiser le suivi »</b> dans l'onglet <a href="https://github.com/${esc(REPO)}/actions" target="_blank" rel="noopener">Actions</a>. En attendant, tu vois le plan en lecture seule.`);
      }
    } catch (e) {
      const cached = localStorage.getItem(LS.cache);
      let snap = null;
      try { snap = await fetch("data/progress.json", { cache: "no-store" }).then((r) => r.json()); } catch (_) { /* hors ligne */ }
      const cachedSnap = cached ? JSON.parse(cached) : null;
      if (cachedSnap && (!snap || !snap.generated_at || cachedSnap.generated_at > snap.generated_at)) { SNAP = cachedSnap; SOURCE = "cache"; }
      else if (snap && snap.items && snap.items.length) { SNAP = snap; SOURCE = "snapshot"; }
      else { SNAP = fromPlan(); SOURCE = "plan"; }
      if (e.status === 404 || e.status === 401) {
        banner(`Impossible de lire <b>${esc(REPO)}</b> (dépôt privé ou introuvable). Ouvre ⚙︎ Réglages et ajoute ton jeton d'accès.`);
      } else if (e.status === 403) {
        banner("Limite de lecture GitHub atteinte (60 requêtes/heure sans jeton). Ajoute ton jeton dans ⚙︎ Réglages pour la lever.");
      }
    }
    render();
  }

  // ---------- Calculs ----------
  const logged = (it) => it.logs.reduce((s, l) => s + l.heures, 0);
  const status = (it) => (it.state === "closed" ? "termine" : it.en_cours || logged(it) > 0 ? "encours" : "afaire");
  const STATUS_TXT = { afaire: "À faire", encours: "En cours", termine: "Terminé" };
  const core = () => SNAP.items.filter((i) => i.meta.phase >= 1 && !i.meta.optionnel);
  function weekStart(d) {
    const x = new Date(d); x.setHours(0, 0, 0, 0);
    x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
    return x;
  }

  // ---------- Rendu ----------
  function render() {
    const c = core();
    const planned = c.reduce((s, i) => s + i.meta.heures, 0);
    const done = c.filter((i) => i.state === "closed").length;
    const hours = c.reduce((s, i) => s + logged(i), 0);
    const certItems = c.filter((i) => ["gratuit", "payant"].includes(i.meta.certificat));
    const acquis = SNAP.items.filter((i) => i.meta.phase === 0).length;
    const certs = certItems.filter((i) => i.state === "closed").length;
    const start = new Date(PLAN.debut + "T00:00:00");
    const now = new Date();
    const perWeek = PLAN.heures_par_semaine;
    const thisWeek = SNAP.items.reduce((s, i) => s + i.logs.filter((l) => new Date(l.date) >= weekStart(now)).reduce((a, l) => a + l.heures, 0), 0);
    const weeks = Math.max(0, (now - start) / 6048e5);
    const expected = Math.min(planned, weeks * perWeek);
    const delta = hours - expected;
    const pctH = planned ? Math.min(100, (hours / planned) * 100) : 0;
    const pctI = c.length ? (done / c.length) * 100 : 0;

    $("#subtitle").textContent = `${PLAN.phases.filter((p) => p.heures).length} phases · ${planned} h · ${perWeek} h/semaine · début ${fmtDate(start)}`;

    let rythme;
    if (now < start) rythme = `<div class="hint">Démarrage le ${fmtDate(start)}</div>`;
    else rythme = `<div class="hint ${delta >= 0 ? "good" : "warn"}">${delta >= 0 ? "▲" : "▼"} ${fmtH(Math.abs(delta))} h ${delta >= 0 ? "d'avance" : "de retard"} sur le plan</div>`;

    $("#kpis").innerHTML = `
      <div class="kpi"><div class="lbl">Heures réalisées</div><div class="val">${fmtH(hours)} <small>/ ${planned} h</small></div><div class="bar"><span style="width:${pctH}%"></span></div>${rythme}</div>
      <div class="kpi"><div class="lbl">Éléments terminés</div><div class="val">${done} <small>/ ${c.length}</small></div><div class="bar done"><span style="width:${pctI}%"></span></div><div class="hint muted">${Math.round(pctI)} % du parcours</div></div>
      <div class="kpi"><div class="lbl">Certificats obtenus</div><div class="val">${certs} <small>/ ${certItems.length}</small></div><div class="hint muted">${acquis ? `+ ${acquis} acquis avant le parcours` : "du parcours"}</div></div>
      <div class="kpi"><div class="lbl">Cette semaine</div><div class="val">${fmtH(thisWeek)} <small>/ ${perWeek} h</small></div><div class="bar"><span style="width:${Math.min(100, (thisWeek / perWeek) * 100)}%"></span></div><div class="hint muted">semaine du ${weekStart(now).toLocaleDateString("fr-FR", { day: "2-digit", month: "short" })}</div></div>`;

    renderChart(perWeek);
    renderPhases();

    const labels = { api: "Synchronisé", snapshot: "Copie du dépôt", cache: "Hors ligne (dernière copie)", plan: "Plan seul" };
    const when = SNAP.generated_at ? new Date(SNAP.generated_at).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }) : "";
    setSync(`${labels[SOURCE]}${when ? " · " + when : ""}`, SOURCE === "api");
  }

  function renderChart(target) {
    const now = new Date();
    const end = weekStart(now);
    const start = weekStart(new Date(PLAN.debut + "T00:00:00"));
    const first = new Date(Math.max(start, end - 11 * 6048e5));
    const weeks = [];
    for (let t = new Date(first); t <= end; t = new Date(t.getTime() + 6048e5)) weeks.push({ d: new Date(t), h: 0 });
    if (!weeks.length) weeks.push({ d: end, h: 0 });
    for (const it of SNAP.items) for (const l of it.logs) {
      const ws = weekStart(new Date(l.date)).getTime();
      const w = weeks.find((x) => x.d.getTime() === ws);
      if (w) w.h += l.heures;
    }
    const el = $("#chart");
    const W = el.clientWidth || 600, H = el.clientHeight || 190;
    const pad = { l: 30, r: 8, t: 10, b: 22 };
    const max = Math.max(target * 1.25, ...weeks.map((w) => w.h));
    const step = max > 30 ? 10 : 4;
    const y = (v) => pad.t + (H - pad.t - pad.b) * (1 - v / max);
    const bw = (W - pad.l - pad.r) / weeks.length;
    const barW = Math.min(36, bw - 6);
    let svg = "";
    for (let v = 0; v <= max; v += step) svg += `<line class="grid" x1="${pad.l}" x2="${W - pad.r}" y1="${y(v)}" y2="${y(v)}"/><text class="axis-t" x="${pad.l - 6}" y="${y(v) + 4}" text-anchor="end">${v}</text>`;
    svg += `<line class="target" x1="${pad.l}" x2="${W - pad.r}" y1="${y(target)}" y2="${y(target)}"/><text class="axis-t" x="${W - pad.r}" y="${y(target) - 5}" text-anchor="end">objectif ${target} h</text>`;
    weeks.forEach((w, i) => {
      const x = pad.l + i * bw + (bw - barW) / 2;
      const h = Math.max(0, y(0) - y(w.h));
      const r = Math.min(4, h / 2, barW / 2);
      const top = y(0) - h;
      const path = h > 0 ? `M${x},${y(0)} V${top + r} Q${x},${top} ${x + r},${top} H${x + barW - r} Q${x + barW},${top} ${x + barW},${top + r} V${y(0)} Z` : "";
      const lbl = w.d.toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit" });
      svg += `<g data-i="${i}"><rect class="hit" x="${pad.l + i * bw}" y="${pad.t}" width="${bw}" height="${H - pad.t - pad.b}"/>${path ? `<path class="b" d="${path}"/>` : ""}</g>`;
      if (weeks.length <= 8 || i % 2 === (weeks.length - 1) % 2) svg += `<text class="axis-t" x="${x + barW / 2}" y="${H - 6}" text-anchor="middle">${lbl}</text>`;
    });
    el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">${svg}</svg><div class="tip" hidden></div>`;
    const tip = $(".tip", el);
    el.querySelectorAll("g[data-i]").forEach((g) => {
      const w = weeks[+g.dataset.i];
      const show = () => {
        el.querySelectorAll("g.on").forEach((x) => x.classList.remove("on"));
        g.classList.add("on");
        const r = g.querySelector(".hit").getBBox();
        tip.hidden = false;
        tip.innerHTML = `<b>${fmtH(w.h)} h</b> · semaine du ${w.d.toLocaleDateString("fr-FR", { day: "2-digit", month: "short" })}`;
        tip.style.left = `${((r.x + r.width / 2) / W) * 100}%`;
        tip.style.top = `${y(w.h)}px`;
      };
      g.addEventListener("mouseenter", show);
      g.addEventListener("click", show);
      g.addEventListener("mouseleave", () => { tip.hidden = true; g.classList.remove("on"); });
    });
    const total = weeks.reduce((s, w) => s + w.h, 0);
    $("#chart-note").textContent = `moyenne ${fmtH(total / weeks.length)} h/sem sur ${weeks.length} sem.`;
    $("#chart-table").innerHTML = `<table><tr><th>Semaine du</th><th>Heures</th></tr>${weeks.map((w) => `<tr><td>${w.d.toLocaleDateString("fr-FR")}</td><td>${fmtH(w.h)}</td></tr>`).join("")}</table>`;
  }

  function matches(it) {
    if (FILTER !== "tous" && status(it) !== FILTER) return false;
    if (QUERY) {
      const hay = `${it.title} ${it.meta.organisme || ""}`.toLowerCase();
      if (!hay.includes(QUERY)) return false;
    }
    return true;
  }

  function renderPhases() {
    const canEdit = !!TOKEN && SOURCE === "api";
    const phases = [{ num: 0, titre: "Déjà acquis", echeance: null, jalon: "" }, ...PLAN.phases];
    const cur = PLAN.phases.find((p) => new Date(p.echeance + "T23:59:59") >= new Date()) || PLAN.phases[PLAN.phases.length - 1];
    // Par défaut : phase en cours + phases passées encore inachevées.
    const defOpen = { [cur.num]: true };
    for (const ph of PLAN.phases) if (ph.num < cur.num && SNAP.items.some((i) => i.meta.phase === ph.num && i.state === "open")) defOpen[ph.num] = true;
    const open = JSON.parse(sessionStorage.getItem("pia_open") || "null") || defOpen;
    let html = "";
    for (const ph of phases) {
      const all = SNAP.items.filter((i) => i.meta.phase === ph.num);
      if (!all.length) continue;
      const list = all.filter(matches);
      if (!list.length && (FILTER !== "tous" || QUERY)) continue;
      const p = all.reduce((s, i) => s + i.meta.heures, 0);
      const h = all.reduce((s, i) => s + logged(i), 0);
      const d = all.filter((i) => i.state === "closed").length;
      const pct = p ? Math.min(100, (h / p) * 100) : (d === all.length ? 100 : 0);
      const isOpen = FILTER !== "tous" || QUERY ? true : !!open[ph.num];
      html += `<details class="phase" data-ph="${ph.num}" ${isOpen ? "open" : ""}>
        <summary class="phase-head">
          <h2>${esc(ph.titre)}</h2>
          <div class="meta">${d}/${all.length} terminés · ${fmtH(h)}/${p} h${ph.echeance ? ` · échéance ${fmtDate(ph.echeance + "T12:00:00")}` : ""}</div>
          <div class="bar ${d === all.length ? "done" : ""}"><span style="width:${pct}%"></span></div>
          ${ph.jalon ? `<div class="jalon">Jalon : ${esc(ph.jalon)}</div>` : ""}
        </summary>
        <div class="items">${list.map((it) => itemHtml(it, canEdit)).join("")}</div>
      </details>`;
    }
    $("#phases").innerHTML = html || `<p class="muted">Aucun élément ne correspond.</p>`;
    $("#phases").querySelectorAll("details.phase").forEach((d) => d.addEventListener("toggle", () => {
      if (FILTER !== "tous" || QUERY) return;
      const o = JSON.parse(sessionStorage.getItem("pia_open") || "{}");
      o[d.dataset.ph] = d.open;
      sessionStorage.setItem("pia_open", JSON.stringify(o));
    }));
  }

  function itemHtml(it, canEdit) {
    const st = status(it);
    const h = logged(it), p = it.meta.heures;
    const pct = p ? Math.min(100, (h / p) * 100) : (st === "termine" ? 100 : 0);
    const cert = CERT[it.meta.certificat] || { txt: it.meta.certificat, cls: "" };
    const dis = canEdit ? "" : "disabled";
    const n = it.number;
    const lastNote = [...it.logs].reverse().find((l) => l.note);
    return `<article class="item ${it.state}" data-n="${n ?? ""}">
      <div class="item-top">
        <div>
          <h3>${esc(it.title)}</h3>
          <div class="org">${esc(it.meta.organisme || "")}</div>
        </div>
        <span class="status ${st}">${STATUS_TXT[st]}</span>
      </div>
      <div class="chips">
        <span class="chip">${TYPE[it.meta.type] || esc(it.meta.type || "")}</span>
        <span class="chip ${cert.cls}">${esc(cert.txt)}</span>
        ${it.meta.optionnel ? `<span class="chip">Optionnel</span>` : ""}
      </div>
      ${p || h ? `<div class="hours"><div class="bar ${st === "termine" ? "done" : ""}"><span style="width:${pct}%"></span></div><span>${fmtH(h)} / ${fmtH(p)} h</span></div>` : ""}
      ${lastNote ? `<div class="notes">Dernière note : ${esc(lastNote.note)} (${fmtDate(lastNote.date)})</div>` : ""}
      ${it.certificat_url ? `<a class="cert-link" href="${esc(it.certificat_url)}" target="_blank" rel="noopener">🎓 Voir mon certificat</a>` : ""}
      <div class="actions">
        ${it.meta.lien ? `<a class="btn small primary" href="${esc(it.meta.lien)}" target="_blank" rel="noopener">Ouvrir la formation ↗</a>` : ""}
        ${it.url ? `<a class="btn small ghost" href="${esc(it.url)}" target="_blank" rel="noopener">Issue #${n}</a>` : ""}
        <span class="sep"></span>
        ${st !== "termine" ? `
          <button class="btn small" data-act="log" data-h="1" ${dis}>+1 h</button>
          <button class="btn small" data-act="log" data-h="2" ${dis}>+2 h</button>
          <button class="btn small" data-act="logcustom" ${dis}>+ heures…</button>
          ${st === "afaire" ? `<button class="btn small" data-act="start" ${dis}>Commencer</button>` : ""}
          <button class="btn small" data-act="done" ${dis}>✓ Terminé</button>` : `
          <button class="btn small" data-act="reopen" ${dis}>Rouvrir</button>`}
        ${["gratuit", "payant", "badges"].includes(it.meta.certificat) ? `<button class="btn small ghost" data-act="cert" ${dis}>${it.certificat_url ? "Modifier le certificat" : "Ajouter le certificat"}</button>` : ""}
        <button class="btn small ghost" data-act="edit" ${dis} aria-label="Modifier le lien et les heures">✎</button>
      </div>
    </article>`;
  }

  // ---------- Actions ----------
  const itemByN = (n) => SNAP.items.find((i) => i.number === n);

  async function act(n, kind, extra) {
    const it = itemByN(n);
    if (!it) return;
    try {
      if (kind === "log") {
        await gh("POST", `/issues/${n}/comments`, { body: `/log ${extra.h}${extra.note ? " " + extra.note : ""}` });
        it.logs.push({ date: new Date().toISOString(), heures: +extra.h, note: extra.note || "" });
        if (!it.en_cours && it.state === "open") { await addLabel(n, "en-cours"); it.en_cours = true; }
        toast(`+${fmtH(+extra.h)} h enregistrée${+extra.h > 1 ? "s" : ""}`);
      } else if (kind === "start") {
        await addLabel(n, "en-cours"); it.en_cours = true; toast("Formation commencée");
      } else if (kind === "done") {
        await gh("PATCH", `/issues/${n}`, { state: "closed", state_reason: "completed" });
        await removeLabel(n, "en-cours");
        Object.assign(it, { state: "closed", en_cours: false, closed_at: new Date().toISOString() });
        toast("Bravo, élément terminé 🎉");
      } else if (kind === "reopen") {
        await gh("PATCH", `/issues/${n}`, { state: "open", state_reason: "reopened" });
        await addLabel(n, "en-cours");
        Object.assign(it, { state: "open", en_cours: true });
        toast("Élément rouvert");
      } else if (kind === "cert") {
        await gh("POST", `/issues/${n}/comments`, { body: `/certificat ${extra.url}` });
        it.certificat_url = extra.url; toast("Certificat enregistré");
      } else if (kind === "edit") {
        const fresh = await gh("GET", `/issues/${n}`);
        let body = fresh.body || "";
        body = body.replace(/^lien:.*$/m, `lien: ${extra.lien}`).replace(/^heures:.*$/m, `heures: ${extra.heures}`)
          .replace(/^\*\*Lien :\*\*.*$/m, `**Lien :** ${extra.lien}  `).replace(/^\*\*Heures prévues :\*\*.*$/m, `**Heures prévues :** ${extra.heures} h  `);
        await gh("PATCH", `/issues/${n}`, { body });
        it.meta.lien = extra.lien; it.meta.heures = +extra.heures; toast("Modifications enregistrées");
      }
      localStorage.setItem(LS.cache, JSON.stringify(SNAP));
      render();
    } catch (e) {
      toast(e.status === 401 || e.status === 403 ? "Jeton refusé : vérifie-le dans ⚙︎ Réglages" : e.status === 404 ? "Jeton sans accès à ce dépôt" : "Échec de l'enregistrement, réessaie");
    }
  }
  async function addLabel(n, label) { await gh("POST", `/issues/${n}/labels`, { labels: [label] }); }
  async function removeLabel(n, label) { try { await gh("DELETE", `/issues/${n}/labels/${encodeURIComponent(label)}`); } catch (e) { if (e.status !== 404) throw e; } }

  function openItemDialog(it, mode) {
    const dlg = $("#dlg-item");
    $("#item-title").textContent = it.title;
    const f = $("#item-fields");
    if (mode === "log") {
      f.innerHTML = `<div class="quick">${[0.5, 1, 1.5, 2, 3, 4].map((h) => `<button type="button" class="btn small" data-q="${h}">${fmtH(h)} h</button>`).join("")}</div>
        <label>Heures passées<input id="f-h" type="number" min="0.25" step="0.25" required value="1" inputmode="decimal"></label>
        <label>Note (facultatif)<input id="f-note" maxlength="140" placeholder="ex. semaine 3 terminée"></label>`;
      f.querySelectorAll("[data-q]").forEach((b) => b.addEventListener("click", () => { $("#f-h").value = b.dataset.q; }));
    } else if (mode === "cert") {
      f.innerHTML = `<label>Lien vers le certificat<input id="f-url" type="url" required placeholder="https://…" value="${esc(it.certificat_url || "")}"></label>
        <p class="help">Astuce : marque aussi l'élément « Terminé » pour qu'il compte dans tes certificats.</p>`;
    } else {
      f.innerHTML = `<label>Lien de la formation<input id="f-lien" type="url" required value="${esc(it.meta.lien || "")}"></label>
        <label>Heures prévues<input id="f-heures" type="number" min="0" step="1" required value="${it.meta.heures}"></label>`;
    }
    dlg.returnValue = "";
    dlg.onclose = () => {
      if (dlg.returnValue !== "ok") return;
      if (mode === "log") { const h = parseFloat($("#f-h").value); if (h > 0) act(it.number, "log", { h, note: $("#f-note").value.trim().replace(/\n/g, " ") }); }
      else if (mode === "cert") { const url = $("#f-url").value.trim(); if (/^https?:\/\//.test(url)) act(it.number, "cert", { url }); }
      else { const lien = $("#f-lien").value.trim(); const heures = parseFloat($("#f-heures").value); if (/^https?:\/\//.test(lien) && heures >= 0) act(it.number, "edit", { lien, heures }); }
    };
    dlg.showModal();
  }

  $("#phases").addEventListener("click", (ev) => {
    const b = ev.target.closest("button[data-act]");
    if (!b || b.disabled) return;
    const n = +b.closest(".item").dataset.n;
    const it = itemByN(n);
    if (!it) return;
    const a = b.dataset.act;
    if (a === "log") act(n, "log", { h: +b.dataset.h });
    else if (a === "logcustom") openItemDialog(it, "log");
    else if (a === "cert") openItemDialog(it, "cert");
    else if (a === "edit") openItemDialog(it, "edit");
    else act(n, a);
  });
  $("#phases").addEventListener("click", (ev) => {
    if (ev.target.closest("button[disabled]")) toast(SOURCE === "api" ? "Ajoute ton jeton dans ⚙︎ Réglages pour modifier" : "Modification possible une fois synchronisé avec GitHub");
  }, true);

  // ---------- Réglages, filtres ----------
  $("#btn-settings").addEventListener("click", () => {
    $("#set-repo").value = REPO; $("#set-token").value = TOKEN;
    $("#dlg-settings").showModal();
  });
  $("#dlg-settings").addEventListener("close", () => {
    const v = $("#dlg-settings").returnValue;
    if (v === "save") {
      REPO = $("#set-repo").value.trim().replace(/^https:\/\/github.com\//, "").replace(/\/$/, "");
      TOKEN = $("#set-token").value.trim();
      localStorage.setItem(LS.repo, REPO);
      TOKEN ? localStorage.setItem(LS.token, TOKEN) : localStorage.removeItem(LS.token);
      toast("Réglages enregistrés"); load();
    } else if (v === "logout") {
      TOKEN = ""; localStorage.removeItem(LS.token); toast("Jeton oublié sur cet appareil"); load();
    }
  });
  $("#btn-refresh").addEventListener("click", load);
  $("#filters").addEventListener("click", (ev) => {
    const b = ev.target.closest("button[data-f]");
    if (!b) return;
    FILTER = b.dataset.f;
    $("#filters").querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b));
    renderPhases();
  });
  $("#search").addEventListener("input", (ev) => { QUERY = ev.target.value.trim().toLowerCase(); renderPhases(); });
  let rt; window.addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(() => SNAP && renderChart(PLAN.heures_par_semaine), 150); });
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && SNAP && SOURCE !== "plan") load(); });

  function setSync(txt, ok) { const s = $("#sync"); s.textContent = txt; s.className = `sync ${ok === undefined ? "" : ok ? "ok" : "off"}`; }
  function banner(html) { const b = $("#banner"); b.hidden = !html; b.innerHTML = html; }
  let tt; function toast(msg) { const t = $("#toast"); t.textContent = msg; t.classList.add("show"); clearTimeout(tt); tt = setTimeout(() => t.classList.remove("show"), 2600); }

  if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});
  load();
})();
