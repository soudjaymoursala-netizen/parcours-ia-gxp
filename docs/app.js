/* Validia — tableau de bord du parcours IA, synchronisé avec les issues GitHub.
 * Lecture : API GitHub (sans jeton si le dépôt est public), sinon instantané data/progress.json.
 * Écriture : jeton fine-grained (Issues read/write) stocké dans le navigateur de l'appareil.
 */
(() => {
  "use strict";

  // ---------- Configuration ----------
  const LS = { token: "pia_token", repo: "pia_repo", cache: "pia_cache", theme: "pia_theme" };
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

  // ---------- Icônes (traits 24 px) ----------
  const P = {
    book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z"/><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/>',
    flask: '<path d="M9 3h6"/><path d="M10 3v6L4.5 18.5A2 2 0 0 0 6.2 21h11.6a2 2 0 0 0 1.7-2.5L14 9V3"/><path d="M7 15h10"/>',
    award: '<circle cx="12" cy="9" r="6"/><path d="m8.5 14-1.5 8 5-3 5 3-1.5-8"/>',
    file: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6"/><path d="M8 13h8M8 17h5"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    checkc: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
    auto: '<circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor"/>',
    refresh: '<path d="M21 12a9 9 0 0 1-15.5 6.2L3 16"/><path d="M3 12A9 9 0 0 1 18.5 5.8L21 8"/><path d="M21 3v5h-5M3 21v-5h5"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 0 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 0 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 0 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 0 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    ext: '<path d="M14 4h6v6"/><path d="M10 14 20 4"/><path d="M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
    git: '<circle cx="6" cy="6" r="2.5"/><circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="9" r="2.5"/><path d="M6 8.5v7M18 11.5c0 4-6 2.5-9.5 5"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    chev: '<path d="m6 9 6 6 6-6"/>',
    play: '<path d="M7 4v16l13-8z"/>',
    flag: '<path d="M4 22V4"/><path d="M4 4h13l-2 4 2 4H4"/>',
    trend: '<path d="m3 17 6-6 4 4 8-8"/><path d="M14 7h7v7"/>',
    note: '<path d="M4 4h16v12H8l-4 4z"/>',
    rotate: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>',
  };
  const ic = (n, cls = "") => `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true">${P[n] || ""}</svg>`;

  const CERT = {
    gratuit: { txt: "Certificat gratuit", cls: "cert", ico: "award" },
    payant: { txt: "Examen payant", cls: "paid", ico: "award" },
    obtenu: { txt: "Certificat obtenu", cls: "cert", ico: "award" },
    badges: { txt: "Badges", cls: "", ico: "award" },
    aucun: { txt: "Sans certificat", cls: "", ico: "" },
    portfolio: { txt: "Portfolio", cls: "", ico: "flask" },
  };
  const TYPE = {
    formation: { txt: "Formation", ico: "book" },
    projet: { txt: "Projet", ico: "flask" },
    examen: { txt: "Examen", ico: "award" },
    lecture: { txt: "Lecture", ico: "file" },
  };
  const LOG_RE = /^\/log\s+(\d+(?:[.,]\d+)?)\s*h?\b[ \t]*(.*)$/gim;
  const CERT_RE = /^\/certificat\s+(\S+)/im;

  let PLAN = null, SNAP = null, SOURCE = "", FILTER = "tous", QUERY = "";

  const $ = (s, el = document) => el.querySelector(s);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fmtH = (h) => (Math.round(h * 10) / 10).toLocaleString("fr-FR");
  const fmtDate = (d, o = { day: "numeric", month: "short", year: "numeric" }) => new Date(d).toLocaleDateString("fr-FR", o);
  const HOUR = 36e5, DAY = 864e5, WEEK = 6048e5;

  // ---------- Thème ----------
  const THEMES = ["light", "dark", "auto"];
  const THEME_ICO = { light: "sun", dark: "moon", auto: "auto" };
  const THEME_TXT = { light: "Thème clair", dark: "Thème sombre", auto: "Thème automatique" };
  function applyTheme(t) {
    document.documentElement.dataset.theme = t;
    localStorage.setItem(LS.theme, t);
    const b = $("#btn-theme");
    b.innerHTML = ic(THEME_ICO[t]); b.title = THEME_TXT[t]; b.setAttribute("aria-label", THEME_TXT[t]);
    document.querySelectorAll("#theme-seg button").forEach((x) => x.classList.toggle("on", x.dataset.t === t));
    if (SNAP) renderChart(PLAN.heures_par_semaine);
  }
  $("#btn-theme").addEventListener("click", () => {
    const cur = localStorage.getItem(LS.theme) || "auto";
    const next = THEMES[(THEMES.indexOf(cur) + 1) % 3];
    applyTheme(next); toast(THEME_TXT[next]);
  });
  $("#btn-refresh").innerHTML = ic("refresh");
  $("#btn-settings").innerHTML = ic("settings");
  $(".search-ico").innerHTML = ic("search");
  applyTheme(localStorage.getItem(LS.theme) || "auto");

  // ---------- API GitHub ----------
  async function gh(method, path, body) {
    const headers = { Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" };
    if (TOKEN) headers.Authorization = `Bearer ${TOKEN}`;
    if (body) headers["Content-Type"] = "application/json";
    const res = await fetch(`https://api.github.com/repos/${REPO}${path}`, { method, headers, body: body ? JSON.stringify(body) : undefined, cache: "no-store" });
    if (!res.ok) { const err = new Error(`GitHub ${res.status}`); err.status = res.status; throw err; }
    return res.status === 204 ? null : res.json();
  }
  async function ghAll(path) {
    const out = [];
    for (let page = 1; page < 20; page++) {
      const chunk = await gh("GET", `${path}${path.includes("?") ? "&" : "?"}per_page=100&page=${page}`);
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
    const [issues, comments, milestones] = await Promise.all([ghAll("/issues?state=all"), ghAll("/issues/comments"), ghAll("/milestones?state=all")]);
    const byIssue = {};
    for (const c of comments) { const n = +c.issue_url.split("/").pop(); (byIssue[n] = byIssue[n] || []).push(c); }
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
      items.push({ number: iss.number, title: iss.title, url: iss.html_url, state: iss.state, closed_at: iss.closed_at,
        en_cours: labels.includes("en-cours"), labels, milestone: iss.milestone ? iss.milestone.number : null, meta, logs, certificat_url: cert });
    }
    const ord = (i) => (i.meta.ordre !== undefined && i.meta.ordre !== "" ? parseFloat(i.meta.ordre) : 100 + i.number);
    items.sort((a, b) => a.meta.phase - b.meta.phase || ord(a) - ord(b) || a.number - b.number);
    return { generated_at: new Date().toISOString(), items,
      milestones: milestones.map((m) => ({ number: m.number, title: m.title, due_on: m.due_on, description: m.description })) };
  }
  function fromPlan() {
    return { generated_at: null, milestones: [], items: PLAN.elements.map((e) => ({
      number: null, title: e.titre, url: null, state: e.deja_fait ? "closed" : "open", en_cours: false, labels: [],
      meta: { id: e.id, phase: e.phase, type: e.type, heures: e.heures, lien: e.lien, organisme: e.organisme, certificat: e.certificat, optionnel: !!e.optionnel },
      logs: [], certificat_url: null })) };
  }

  let BOOT = null;
  async function loadBootcamp() {
    try { BOOT = await fetch("data/bootcamp.json", { cache: "no-store" }).then((r) => r.json()); } catch (_) { BOOT = null; }
  }
  function renderBootcamp() {
    const box = $("#bootcamp");
    if (!BOOT || !box) return;
    const now = new Date();
    const at = (s) => new Date(`${s.date}T${s.debut}:00${s.utc_offset}`);
    const ends = (s) => new Date(at(s).getTime() + HOUR);
    const done = BOOT.sessions.filter((s) => ends(s) < now).length;
    const next = BOOT.sessions.find((s) => ends(s) >= now);
    const pct = (done / BOOT.sessions.length) * 100;
    const hm = (s) => at(s).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
    const link = (s, cls = "btn soft") => s.lien ? `<a class="${cls}" href="${esc(s.lien)}" target="_blank" rel="noopener">${ic("play")} Rejoindre</a>` : "";
    const weeks = {};
    BOOT.sessions.forEach((s) => (weeks[s.semaine] = weeks[s.semaine] || []).push(s));
    const nextBlock = next ? `
      <div class="bc-next">
        <div><span class="eyebrow">${ic("calendar")} Prochaine session</span>
          <h3>${esc(next.titre)}</h3>
          <p class="muted">${fmtDate(at(next), { weekday: "long", day: "numeric", month: "long" })} · ${hm(next)} · Teams</p></div>
        ${link(next, "btn primary")}
      </div>` : `<p class="muted">Bootcamp terminé.</p>`;
    box.innerHTML = `
      <div class="card-head"><h2>${esc(BOOT.titre)}</h2><span class="muted small">${done} / ${BOOT.sessions.length} sessions passées · ${esc(BOOT.periode)}</span></div>
      <div class="bar thin"><span style="width:${pct}%"></span></div>
      ${nextBlock}
      <details class="bc-all"><summary>Toutes les sessions (${BOOT.sessions.length})</summary>
        ${Object.keys(weeks).map((w) => `<div class="bc-week"><h4>Semaine ${w}</h4><ul>${weeks[w].map((s) => `
          <li class="${ends(s) < now ? "past" : s === next ? "next" : ""}${s.ia ? " ia" : ""}">
            <span class="bc-date">${fmtDate(at(s), { weekday: "short", day: "numeric", month: "short" })} · ${hm(s)}</span>
            <span class="bc-title">${esc(s.titre)}${s.ia ? ' <span class="tag good">IA</span>' : ""}</span>
            ${s.lien ? `<a class="bc-link" href="${esc(s.lien)}" target="_blank" rel="noopener" aria-label="Ouvrir la session">${ic("play")}</a>` : ""}
          </li>`).join("")}</ul></div>`).join("")}
      </details>
      <p class="muted small">${esc(BOOT.note)}</p>`;
    box.hidden = false;
  }

  async function load() {
    setSync("Synchronisation…");
    $("#btn-refresh").classList.add("spin");
    if (!PLAN) PLAN = await fetch("data/parcours.json", { cache: "no-store" }).then((r) => r.json());
    if (!BOOT) await loadBootcamp();
    $("#lnk-plan").href = PLAN.document_source;
    $("#lnk-issues").href = `https://github.com/${REPO}/issues`;
    banner("");
    try {
      if (!REPO) throw new Error("no repo");
      SNAP = await fromApi(); SOURCE = "api";
      localStorage.setItem(LS.cache, JSON.stringify(SNAP));
      if (!SNAP.items.length) {
        SNAP = fromPlan(); SOURCE = "plan";
        banner(`Le dépôt <b>${esc(REPO)}</b> n'a pas encore d'issues : lance l'action <b>« Initialiser le suivi »</b> dans l'onglet <a href="https://github.com/${esc(REPO)}/actions" target="_blank" rel="noopener">Actions</a>.`);
      }
    } catch (e) {
      const cached = localStorage.getItem(LS.cache);
      let snap = null;
      try { snap = await fetch("data/progress.json", { cache: "no-store" }).then((r) => r.json()); } catch (_) { /* hors ligne */ }
      const cachedSnap = cached ? JSON.parse(cached) : null;
      if (cachedSnap && (!snap || !snap.generated_at || cachedSnap.generated_at > snap.generated_at)) { SNAP = cachedSnap; SOURCE = "cache"; }
      else if (snap && snap.items && snap.items.length) { SNAP = snap; SOURCE = "snapshot"; }
      else { SNAP = fromPlan(); SOURCE = "plan"; }
      if (e.status === 404 || e.status === 401) banner(`Impossible de lire <b>${esc(REPO)}</b>. Ouvre les réglages et vérifie le dépôt ou ton jeton.`);
      else if (e.status === 403) banner("Limite de lecture GitHub atteinte (60 requêtes par heure sans jeton). Ajoute ton jeton dans les réglages pour la lever.");
    }
    $("#btn-refresh").classList.remove("spin");
    render();
  }

  // ---------- Calculs ----------
  const logged = (it) => it.logs.reduce((s, l) => s + l.heures, 0);
  const status = (it) => (it.state === "closed" ? "termine" : it.en_cours || logged(it) > 0 ? "encours" : "afaire");
  const STATUS_TXT = { afaire: "À faire", encours: "En cours", termine: "Terminé" };
  const core = () => SNAP.items.filter((i) => i.meta.phase >= 1 && !i.meta.optionnel);
  const phaseItems = (n) => SNAP.items.filter((i) => i.meta.phase === n);
  function weekStart(d) { const x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; }
  function currentPhase() {
    const now = new Date();
    return PLAN.phases.find((p) => p.heures && phaseItems(p.num).some((i) => i.state === "open") && new Date(p.echeance + "T23:59:59") >= now)
      || PLAN.phases.find((p) => p.heures && phaseItems(p.num).some((i) => i.state === "open"))
      || PLAN.phases[PLAN.phases.length - 1];
  }
  function focusItem() {
    const c = core();
    return c.find((i) => status(i) === "encours") || c.find((i) => i.state === "open");
  }

  // ---------- Rendu ----------
  function render() {
    const c = core();
    const planned = c.reduce((s, i) => s + i.meta.heures, 0);
    const done = c.filter((i) => i.state === "closed").length;
    const hours = c.reduce((s, i) => s + logged(i), 0);
    const certItems = c.filter((i) => ["gratuit", "payant"].includes(i.meta.certificat));
    const certs = certItems.filter((i) => i.state === "closed").length;
    const start = new Date(PLAN.debut + "T00:00:00");
    const now = new Date();
    const perWeek = PLAN.heures_par_semaine;
    const thisWeek = SNAP.items.reduce((s, i) => s + i.logs.filter((l) => new Date(l.date) >= weekStart(now)).reduce((a, l) => a + l.heures, 0), 0);
    const expected = Math.min(planned, Math.max(0, (now - start) / WEEK) * perWeek);
    const delta = hours - expected;
    const pctH = planned ? Math.min(100, (hours / planned) * 100) : 0;
    const pctI = c.length ? (done / c.length) * 100 : 0;
    const cur = currentPhase();
    const end = new Date(PLAN.phases.filter((p) => p.heures).slice(-1)[0].echeance + "T12:00:00");

    // Hero
    const daysToStart = Math.ceil((start - now) / DAY);
    const daysToMilestone = Math.ceil((new Date(cur.echeance + "T23:59:59") - now) / DAY);
    let headline, sub, tags = [];
    if (now < start) {
      headline = `Ton parcours démarre dans <span class="grad">${daysToStart} jour${daysToStart > 1 ? "s" : ""}</span>`;
      sub = `${PLAN.phases.filter((p) => p.heures).length} phases, ${planned} heures, ${certItems.length} certificats à décrocher d'ici le ${fmtDate(end, { day: "numeric", month: "long", year: "numeric" })}.`;
      tags.push(`<span class="tag">${ic("calendar")} Début ${fmtDate(start, { day: "numeric", month: "long" })}</span>`);
    } else if (done === c.length) {
      headline = `Parcours <span class="grad">terminé</span>. Bravo !`;
      sub = `${fmtH(hours)} heures investies et ${certs} certificats obtenus.`;
    } else {
      headline = `${esc(cur.titre.split("—")[0].trim())} : <span class="grad">${esc((cur.titre.split("—")[1] || "").trim())}</span>`;
      sub = daysToMilestone >= 0 ? `Prochain jalon dans ${daysToMilestone} jour${daysToMilestone > 1 ? "s" : ""} : ${esc(cur.jalon)}` : `Jalon dépassé : ${esc(cur.jalon)}`;
      tags.push(`<span class="tag ${delta >= 0 ? "good" : "warn"}">${ic("trend")} ${fmtH(Math.abs(delta))} h ${delta >= 0 ? "d'avance" : "de retard"}</span>`);
    }
    tags.push(`<span class="tag">${ic("clock")} ${perWeek} h / semaine</span>`);
    tags.push(`<span class="tag">${ic("flag")} Fin ${fmtDate(end, { month: "long", year: "numeric" })}</span>`);
    const R = 64, C = 2 * Math.PI * R;
    $(".hero-main").innerHTML = `
      <div class="ring">
        <svg viewBox="0 0 150 150"><defs><linearGradient id="ringGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4f46e5"/><stop offset="1" stop-color="#0ea5a4"/></linearGradient></defs>
          <circle class="trk" cx="75" cy="75" r="${R}" fill="none" stroke-width="12"/>
          <circle class="val" cx="75" cy="75" r="${R}" fill="none" stroke-width="12" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C}"/>
        </svg>
        <div class="ring-c"><b>${Math.round(pctH)}<small> %</small></b><span>${fmtH(hours)} / ${planned} h</span></div>
      </div>
      <div class="reveal">
        <span class="eyebrow">${ic("target")} Mon parcours IA</span>
        <h1>${headline}</h1>
        <p>${sub}</p>
        <div class="hero-meta">${tags.join("")}</div>
      </div>`;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const v = $(".ring .val"); if (v) v.style.strokeDashoffset = C * (1 - pctH / 100);
    }));

    renderFocus();

    // KPI
    $("#kpis").innerHTML = [
      kpi("Heures réalisées", `${fmtH(hours)}<small> / ${planned} h</small>`, "clock", "", `<div class="bar thin"><span style="width:${pctH}%"></span></div>`),
      kpi("Éléments terminés", `${done}<small> / ${c.length}</small>`, "checkc", "good", `<div class="hint">${Math.round(pctI)} % du parcours</div>`),
      kpi("Certificats", `${certs}<small> / ${certItems.length}</small>`, "award", "teal", `<div class="hint">+ ${phaseItems(0).length} acquis avant le parcours</div>`),
      kpi("Cette semaine", `${fmtH(thisWeek)}<small> / ${perWeek} h</small>`, "trend", thisWeek >= perWeek ? "good" : "warn", `<div class="bar thin"><span style="width:${Math.min(100, (thisWeek / perWeek) * 100)}%"></span></div>`),
    ].join("");

    renderTimeline(cur);
    renderBootcamp();
    renderCerts(certItems);
    renderChart(perWeek);
    renderPhases(cur);

    const labels = { api: "Synchronisé", snapshot: "Copie du dépôt", cache: "Hors ligne", plan: "Plan seul" };
    const when = SNAP.generated_at && SOURCE === "api" ? " · " + new Date(SNAP.generated_at).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }) : "";
    setSync(labels[SOURCE] + when, SOURCE === "api");
  }

  const kpi = (lbl, val, icon, tone, extra) => `<div class="kpi reveal"><div class="kpi-top"><span class="lbl">${lbl}</span><span class="ico ${tone}">${ic(icon)}</span></div><div class="val">${val}</div>${extra}</div>`;

  function renderFocus() {
    const it = focusItem();
    const canEdit = !!TOKEN && SOURCE === "api";
    if (!it) { $("#focus").innerHTML = `<span class="eyebrow">${ic("checkc")} Focus</span><p class="focus-empty">Tout est terminé. Pense à publier ton article LinkedIn !</p>`; return; }
    const h = logged(it), p = it.meta.heures, st = status(it);
    const pct = p ? Math.min(100, (h / p) * 100) : 0;
    $("#focus").innerHTML = `
      <span class="eyebrow">${ic(st === "encours" ? "play" : "flag")} ${st === "encours" ? "À reprendre" : "Prochaine étape"}</span>
      <div><h3>${esc(it.title)}</h3><div class="org">${esc(it.meta.organisme || "")} · Phase ${it.meta.phase}</div></div>
      ${p ? `<div class="hours"><div class="bar"><span style="width:${pct}%"></span></div><span>${fmtH(h)} / ${fmtH(p)} h</span></div>` : ""}
      <div class="actions" data-n="${it.number ?? ""}">
        ${it.meta.lien ? `<a class="btn primary" href="${esc(it.meta.lien)}" target="_blank" rel="noopener">${ic("ext")} ${st === "encours" ? "Reprendre" : "Commencer"}</a>` : ""}
        <button class="btn soft" data-act="log" data-h="1" ${canEdit ? "" : "disabled"}>${ic("plus")} 1 h</button>
        <button class="btn" data-act="logcustom" ${canEdit ? "" : "disabled"}>${ic("clock")} Saisir</button>
      </div>`;
  }

  function renderTimeline(cur) {
    const phs = PLAN.phases;
    const tl = $("#timeline");
    tl.style.setProperty("--n", phs.length);
    tl.innerHTML = phs.map((ph) => {
      const its = phaseItems(ph.num);
      const d = its.filter((i) => i.state === "closed").length;
      const complete = its.length && d === its.length;
      const cls = complete ? "done" : ph.num === cur.num ? "current" : "";
      return `<li class="${cls}" data-ph="${ph.num}">
        <span class="tl-dot">${complete ? ic("check") : ph.num === 6 ? "+" : ph.num}</span>
        <div class="tl-t">${esc((ph.titre.split("—")[1] || ph.titre).trim())}</div>
        <div class="tl-d">${fmtDate(ph.echeance + "T12:00:00", { day: "numeric", month: "short", year: "2-digit" })}</div>
        <div class="tl-p">${d}/${its.length} · ${ph.heures ? ph.heures + " h" : "option"}</div>
      </li>`;
    }).join("");
    tl.querySelectorAll("li").forEach((li) => li.addEventListener("click", () => {
      const el = document.querySelector(`.phase[data-ph="${li.dataset.ph}"]`);
      if (el) { el.open = true; el.scrollIntoView({ behavior: "smooth", block: "start" }); }
    }));
    $("#tl-note").textContent = `${phs.filter((p) => p.heures).length} phases + 1 option`;
  }

  function renderChart(target) {
    const now = new Date();
    const end = weekStart(now);
    const start = weekStart(new Date(PLAN.debut + "T00:00:00"));
    const first = new Date(Math.max(start, end - 11 * WEEK));
    const weeks = [];
    for (let t = new Date(first); t <= end; t = new Date(t.getTime() + WEEK)) weeks.push({ d: new Date(t), h: 0 });
    if (!weeks.length) weeks.push({ d: end, h: 0 });
    for (const it of SNAP.items) for (const l of it.logs) {
      const ws = weekStart(new Date(l.date)).getTime();
      const w = weeks.find((x) => x.d.getTime() === ws);
      if (w) w.h += l.heures;
    }
    const el = $("#chart");
    const W = el.clientWidth || 600, H = el.clientHeight || 210;
    const pad = { l: 28, r: 6, t: 16, b: 24 };
    const max = Math.max(target * 1.3, ...weeks.map((w) => w.h));
    const step = max > 30 ? 10 : 4;
    const y = (v) => pad.t + (H - pad.t - pad.b) * (1 - v / max);
    const bw = (W - pad.l - pad.r) / weeks.length;
    const barW = Math.min(34, Math.max(6, bw - 10));
    let svg = `<defs><linearGradient id="barGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0ea5a4"/><stop offset="1" stop-color="#4f46e5"/></linearGradient></defs>`;
    for (let v = 0; v <= max; v += step) svg += `<line class="grid" x1="${pad.l}" x2="${W - pad.r}" y1="${y(v)}" y2="${y(v)}"/><text class="axis-t" x="${pad.l - 8}" y="${y(v) + 4}" text-anchor="end">${v}</text>`;
    svg += `<line class="target" x1="${pad.l}" x2="${W - pad.r}" y1="${y(target)}" y2="${y(target)}"/><text class="axis-t" x="${W - pad.r}" y="${y(target) - 6}" text-anchor="end">objectif ${target} h</text>`;
    weeks.forEach((w, i) => {
      const x = pad.l + i * bw + (bw - barW) / 2;
      const h = Math.max(0, y(0) - y(w.h));
      const r = Math.min(5, h / 2, barW / 2);
      const top = y(0) - h;
      const path = h > 0 ? `M${x},${y(0)} V${top + r} Q${x},${top} ${x + r},${top} H${x + barW - r} Q${x + barW},${top} ${x + barW},${top + r} V${y(0)} Z` : "";
      const isNow = w.d.getTime() === end.getTime();
      svg += `<g data-i="${i}"><rect class="hit" x="${pad.l + i * bw}" y="${pad.t}" width="${bw}" height="${H - pad.t - pad.b}"/>${path ? `<path class="b ${isNow ? "now" : ""}" d="${path}"/>` : ""}</g>`;
      if (weeks.length <= 8 || i % 2 === (weeks.length - 1) % 2) svg += `<text class="axis-t" x="${x + barW / 2}" y="${H - 6}" text-anchor="middle">${w.d.toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit" })}</text>`;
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
        tip.innerHTML = `<b>${fmtH(w.h)} h</b> · semaine du ${w.d.toLocaleDateString("fr-FR", { day: "numeric", month: "short" })}`;
        tip.style.left = `${((r.x + r.width / 2) / W) * 100}%`;
        tip.style.top = `${y(w.h)}px`;
      };
      g.addEventListener("mouseenter", show);
      g.addEventListener("click", show);
      g.addEventListener("mouseleave", () => { tip.hidden = true; g.classList.remove("on"); });
    });
    const total = weeks.reduce((s, w) => s + w.h, 0);
    $("#chart-note").textContent = `moyenne ${fmtH(total / weeks.length)} h/sem. sur ${weeks.length} sem.`;
    $("#chart-table").innerHTML = `<table><tr><th>Semaine du</th><th>Heures</th></tr>${weeks.map((w) => `<tr><td>${w.d.toLocaleDateString("fr-FR")}</td><td>${fmtH(w.h)}</td></tr>`).join("")}</table>`;
  }

  function renderCerts(certItems) {
    const short = (t) => t.replace(/^Kaggle Learn — /, "Kaggle · ").replace(/CS50's Introduction to Programming with Python \(CS50P\)/, "CS50P Python")
      .replace(/CS50's Introduction to AI with Python/, "CS50 AI").replace(/Microsoft Applied Skills — .*/, "Applied Skills").replace(/Examen AI-901 — .*/, "AI-901")
      .replace(/ \(.*\)$/, "").replace(/ \(MOOC\)/, "");
    const list = [...phaseItems(0), ...certItems];
    $("#certs").innerHTML = list.map((i) => {
      const got = i.state === "closed";
      const label = esc(short(i.title));
      const inner = `<span class="medal">${ic(got ? "award" : "award")}</span><span>${label}</span>`;
      return `<li class="cert ${got ? "got" : ""} ${i.meta.certificat === "payant" ? "paid" : ""}" title="${esc(i.title)}${got ? " · obtenu" : ""}">${i.certificat_url ? `<a href="${esc(i.certificat_url)}" target="_blank" rel="noopener">${inner}</a>` : inner}</li>`;
    }).join("");
    $("#certs-note").textContent = `${list.filter((i) => i.state === "closed").length} / ${list.length} obtenus`;
  }

  function matches(it) {
    if (FILTER !== "tous" && status(it) !== FILTER) return false;
    if (QUERY && !`${it.title} ${it.meta.organisme || ""}`.toLowerCase().includes(QUERY)) return false;
    return true;
  }

  function renderPhases(cur) {
    const canEdit = !!TOKEN && SOURCE === "api";
    const phases = [{ num: 0, titre: "Acquis — Avant le parcours", echeance: null, jalon: "" }, ...PLAN.phases];
    const defOpen = { [cur.num]: true };
    for (const ph of PLAN.phases) if (ph.num < cur.num && phaseItems(ph.num).some((i) => i.state === "open")) defOpen[ph.num] = true;
    const open = JSON.parse(sessionStorage.getItem("pia_open") || "null") || defOpen;
    const filtering = FILTER !== "tous" || QUERY;
    let html = "";
    for (const ph of phases) {
      const all = phaseItems(ph.num);
      if (!all.length) continue;
      const list = all.filter(matches);
      if (!list.length && filtering) continue;
      const p = all.reduce((s, i) => s + i.meta.heures, 0);
      const h = all.reduce((s, i) => s + logged(i), 0);
      const d = all.filter((i) => i.state === "closed").length;
      const complete = d === all.length;
      const pct = complete ? 100 : p ? Math.min(100, (h / p) * 100) : 0;
      const [a, b] = ph.titre.split("—").map((s) => s.trim());
      html += `<details class="phase ${complete ? "complete" : ""} ${ph.num === cur.num ? "current" : ""}" data-ph="${ph.num}" ${filtering || open[ph.num] ? "open" : ""}>
        <summary class="phase-head">
          <span class="ph-num">${complete ? ic("check") : ph.num === 0 ? "✓" : ph.num === 6 ? "+" : ph.num}</span>
          <h2>${esc(b || a)}</h2>
          <span class="ph-right"><span class="bar ${complete ? "done" : ""}"><span style="width:${pct}%"></span></span><span class="ph-pct">${Math.round(pct)} %</span><span class="chev">${ic("chev")}</span></span>
          <span class="ph-meta">${esc(b ? a : "")}${b ? " · " : ""}${d}/${all.length} terminés · ${fmtH(h)}/${p} h${ph.echeance ? ` · échéance ${fmtDate(ph.echeance + "T12:00:00")}` : ""}</span>
        </summary>
        ${ph.jalon ? `<div class="jalon">${ic("flag")}<span><b>Jalon :</b> ${esc(ph.jalon)}</span></div>` : ""}
        <div class="items">${list.map((it) => itemHtml(it, canEdit)).join("")}</div>
      </details>`;
    }
    $("#phases").innerHTML = html || `<div class="card muted">Aucun élément ne correspond à ta recherche.</div>`;
    $("#phases").querySelectorAll("details.phase").forEach((dd) => dd.addEventListener("toggle", () => {
      if (FILTER !== "tous" || QUERY) return;
      const o = JSON.parse(sessionStorage.getItem("pia_open") || JSON.stringify(defOpen));
      o[dd.dataset.ph] = dd.open;
      sessionStorage.setItem("pia_open", JSON.stringify(o));
    }));
  }

  function itemHtml(it, canEdit) {
    const st = status(it);
    const h = logged(it), p = it.meta.heures;
    const pct = st === "termine" ? 100 : p ? Math.min(100, (h / p) * 100) : 0;
    const cert = CERT[it.meta.certificat] || { txt: it.meta.certificat, cls: "", ico: "" };
    const type = TYPE[it.meta.type] || { txt: it.meta.type || "", ico: "book" };
    const dis = canEdit ? "" : "disabled";
    const lastNote = [...it.logs].reverse().find((l) => l.note);
    const canCert = ["gratuit", "payant", "badges"].includes(it.meta.certificat);
    return `<article class="item st-${st}" data-n="${it.number ?? ""}">
      <div class="item-top">
        <span class="type-ico ${esc(it.meta.type)}">${ic(type.ico)}</span>
        <div><h3>${esc(it.title)}</h3><div class="org">${esc(it.meta.organisme || "")}</div></div>
        <span class="status ${st}">${STATUS_TXT[st]}</span>
      </div>
      <div class="chips">
        <span class="chip">${esc(type.txt)}</span>
        ${cert.txt ? `<span class="chip ${cert.cls}">${cert.ico ? ic(cert.ico) : ""}${esc(cert.txt)}</span>` : ""}
        ${it.meta.optionnel ? `<span class="chip">Optionnel</span>` : ""}
      </div>
      ${p || h ? `<div class="hours"><div class="bar thin ${st === "termine" ? "done" : ""}"><span style="width:${pct}%"></span></div><span>${fmtH(h)} / ${fmtH(p)} h</span></div>` : ""}
      ${lastNote ? `<div class="notes">${ic("note")}<span>${esc(lastNote.note)} · ${fmtDate(lastNote.date, { day: "numeric", month: "short" })}</span></div>` : ""}
      ${it.certificat_url ? `<a class="cert-link" href="${esc(it.certificat_url)}" target="_blank" rel="noopener">${ic("award")} Voir mon certificat</a>` : ""}
      <div class="actions">
        ${it.meta.lien ? `<a class="btn sm primary" href="${esc(it.meta.lien)}" target="_blank" rel="noopener">${ic("ext")} Ouvrir</a>` : ""}
        ${st !== "termine" ? `
          <button class="btn sm soft" data-act="log" data-h="1" ${dis}>${ic("plus")} 1 h</button>
          <button class="btn sm" data-act="logcustom" ${dis}>${ic("clock")} Saisir</button>
          ${st === "afaire" ? `<button class="btn sm" data-act="start" ${dis}>${ic("play")} Commencer</button>` : ""}
          <button class="btn sm good" data-act="done" ${dis}>${ic("check")} Terminé</button>` : `
          <button class="btn sm" data-act="reopen" ${dis}>${ic("rotate")} Rouvrir</button>`}
        <span class="spacer"></span>
        ${canCert ? `<button class="btn sm ghost icon" data-act="cert" ${dis} title="${it.certificat_url ? "Modifier le certificat" : "Ajouter le certificat"}" aria-label="Certificat">${ic("award")}</button>` : ""}
        <button class="btn sm ghost icon" data-act="edit" ${dis} title="Modifier le lien et les heures" aria-label="Modifier">${ic("edit")}</button>
        ${it.url ? `<a class="btn sm ghost icon" href="${esc(it.url)}" target="_blank" rel="noopener" title="Issue #${it.number} sur GitHub" aria-label="Issue GitHub">${ic("git")}</a>` : ""}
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
        toast(`+${fmtH(+extra.h)} h enregistrée${+extra.h > 1 ? "s" : ""} sur « ${it.title.slice(0, 40)} »`);
      } else if (kind === "start") {
        await addLabel(n, "en-cours"); it.en_cours = true; toast("C'est parti !");
      } else if (kind === "done") {
        await gh("PATCH", `/issues/${n}`, { state: "closed", state_reason: "completed" });
        await removeLabel(n, "en-cours");
        Object.assign(it, { state: "closed", en_cours: false, closed_at: new Date().toISOString() });
        celebrate(); toast("Bravo, une étape de plus 🎉");
      } else if (kind === "reopen") {
        await gh("PATCH", `/issues/${n}`, { state: "open", state_reason: "reopened" });
        await addLabel(n, "en-cours");
        Object.assign(it, { state: "open", en_cours: true }); toast("Élément rouvert");
      } else if (kind === "cert") {
        await gh("POST", `/issues/${n}/comments`, { body: `/certificat ${extra.url}` });
        it.certificat_url = extra.url; toast("Certificat enregistré");
      } else if (kind === "edit") {
        const fresh = await gh("GET", `/issues/${n}`);
        const body = (fresh.body || "").replace(/^lien:.*$/m, `lien: ${extra.lien}`).replace(/^heures:.*$/m, `heures: ${extra.heures}`)
          .replace(/^\*\*Lien :\*\*.*$/m, `**Lien :** ${extra.lien}  `).replace(/^\*\*Heures prévues :\*\*.*$/m, `**Heures prévues :** ${extra.heures} h  `);
        await gh("PATCH", `/issues/${n}`, { body });
        it.meta.lien = extra.lien; it.meta.heures = +extra.heures; toast("Modifications enregistrées");
      }
      localStorage.setItem(LS.cache, JSON.stringify(SNAP));
      render();
    } catch (e) {
      toast(e.status === 401 || e.status === 403 ? "Jeton refusé : vérifie-le dans les réglages" : e.status === 404 ? "Ce jeton n'a pas accès au dépôt" : "Échec de l'enregistrement, réessaie");
    }
  }
  async function addLabel(n, label) { await gh("POST", `/issues/${n}/labels`, { labels: [label] }); }
  async function removeLabel(n, label) { try { await gh("DELETE", `/issues/${n}/labels/${encodeURIComponent(label)}`); } catch (e) { if (e.status !== 404) throw e; } }

  function openItemDialog(it, mode) {
    const dlg = $("#dlg-item");
    $("#item-title").textContent = it.title;
    const f = $("#item-fields");
    if (mode === "log") {
      $("#item-eyebrow").innerHTML = `${ic("clock")} Enregistrer du temps`;
      f.innerHTML = `<div class="quick">${[0.5, 1, 1.5, 2, 3, 4].map((h) => `<button type="button" class="btn sm ${h === 1 ? "on" : ""}" data-q="${h}">${fmtH(h)} h</button>`).join("")}</div>
        <label class="field">Heures passées<input id="f-h" type="number" min="0.25" step="0.25" required value="1" inputmode="decimal"></label>
        <label class="field">Note (facultatif)<input id="f-note" maxlength="140" placeholder="ex. semaine 3 terminée"></label>`;
      f.querySelectorAll("[data-q]").forEach((b) => b.addEventListener("click", () => {
        $("#f-h").value = b.dataset.q; f.querySelectorAll("[data-q]").forEach((x) => x.classList.toggle("on", x === b));
      }));
    } else if (mode === "cert") {
      $("#item-eyebrow").innerHTML = `${ic("award")} Certificat`;
      f.innerHTML = `<label class="field">Lien vers le certificat<input id="f-url" type="url" required placeholder="https://…" value="${esc(it.certificat_url || "")}"></label>
        <p class="help">Marque aussi l'élément « Terminé » pour qu'il compte dans tes certificats.</p>`;
    } else {
      $("#item-eyebrow").innerHTML = `${ic("edit")} Modifier`;
      f.innerHTML = `<label class="field">Lien de la formation<input id="f-lien" type="url" required value="${esc(it.meta.lien || "")}"></label>
        <label class="field">Heures prévues<input id="f-heures" type="number" min="0" step="1" required value="${it.meta.heures}"></label>`;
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

  function onAction(ev) {
    const b = ev.target.closest("button[data-act]");
    if (!b) return;
    if (b.disabled) return;
    const host = b.closest("[data-n]");
    const n = +host.dataset.n;
    const it = itemByN(n);
    if (!it) return;
    const a = b.dataset.act;
    if (a === "log") act(n, "log", { h: +b.dataset.h });
    else if (a === "logcustom") openItemDialog(it, "log");
    else if (a === "cert") openItemDialog(it, "cert");
    else if (a === "edit") openItemDialog(it, "edit");
    else act(n, a);
  }
  function onDisabled(ev) {
    const b = ev.target.closest("button[disabled]");
    if (b) toast(SOURCE === "api" ? "Ajoute ton jeton dans les réglages pour modifier" : "Modification possible une fois synchronisé avec GitHub");
  }
  for (const id of ["#phases", "#focus"]) {
    $(id).addEventListener("click", onAction);
    $(id).addEventListener("pointerdown", onDisabled);
  }

  // ---------- Réglages, filtres ----------
  $("#btn-settings").addEventListener("click", () => {
    $("#set-repo").value = REPO; $("#set-token").value = TOKEN;
    applyTheme(localStorage.getItem(LS.theme) || "auto");
    $("#dlg-settings").showModal();
  });
  $("#theme-seg").addEventListener("click", (ev) => { const b = ev.target.closest("button[data-t]"); if (b) applyTheme(b.dataset.t); });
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
    renderPhases(currentPhase());
  });
  $("#search").addEventListener("input", (ev) => { QUERY = ev.target.value.trim().toLowerCase(); renderPhases(currentPhase()); });
  let rt; window.addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(() => SNAP && renderChart(PLAN.heures_par_semaine), 150); });
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && SNAP && SOURCE !== "plan") load(); });

  function setSync(txt, ok) { const s = $("#sync"); s.querySelector("span").textContent = txt; s.className = `pill sync ${ok === undefined ? "" : ok ? "ok" : "off"}`; s.title = txt; }
  function banner(html) { const b = $("#banner"); b.hidden = !html; b.innerHTML = html; }
  let tt; function toast(msg) { const t = $("#toast"); t.textContent = msg; t.classList.add("show"); clearTimeout(tt); tt = setTimeout(() => t.classList.remove("show"), 2800); }
  function celebrate() {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const box = $("#confetti"); const colors = ["#4f46e5", "#0ea5a4", "#8b85ff", "#2dd4bf", "#f0b44c"];
    box.innerHTML = Array.from({ length: 70 }, () => `<i style="left:${Math.random() * 100}%;background:${colors[Math.floor(Math.random() * colors.length)]};--dx:${(Math.random() - .5) * 200}px;--r:${Math.random() * 720}deg;animation-delay:${Math.random() * .3}s"></i>`).join("");
    setTimeout(() => { box.innerHTML = ""; }, 2200);
  }

  if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});
  load();
})();
