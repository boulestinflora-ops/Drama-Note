// Drama notes · version publique : l'interface.
// Les données passent toutes par window.DN_API (js/api.js pour Supabase, js/api-demo.js pour la démo).
"use strict";
(function () {
const API = window.DN_API, C = window.DNCalc;
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmt = x => (x == null ? "–" : (Math.round(x * 10) / 10).toLocaleString("fr-FR"));
const num = x => typeof x === "number" && isFinite(x);
const firstName = n => String(n || "").trim().split(/\s+/)[0] || "Quelqu'une";

// ---------- critères et statuts ----------
const BASE = [["fem", "Perso ♀"], ["masc", "Perso ♂"], ["romance", "Romance"], ["drame", "Drame"], ["humour", "Humour"], ["perso2", "Perso 2"], ["alchimie", "Alchimie"], ["action", "Action"], ["longueur", "Longueur"], ["fin", "Fin"]];
const EXTRA = [["ost", "OST", "La bande-son : les chansons qui restent en tête des semaines après."], ["mechant", "Méchant", "Un antagoniste qu'on adore détester, crédible et marquant."], ["seconds", "Seconds rôles", "Les amis, la famille, les collègues autour du couple."], ["couple2", "Couple secondaire", "La petite romance parallèle, parfois meilleure que la principale."], ["scenario", "Scénario", "L'intrigue tient-elle debout du premier au dernier épisode ?"], ["rythme", "Rythme", "Pas de ventre mou, pas d'épisodes de remplissage."], ["accroche", "Accroche", "Les deux premiers épisodes donnent-ils envie de continuer ?"], ["suspense", "Suspense", "Twists et cliffhangers qui obligent à lancer le suivant."], ["emotion", "Émotion", "Le compteur de mouchoirs."], ["realisation", "Réalisation", "Image, mise en scène, lumière."], ["decors", "Décors et costumes", "Les tenues, les lieux, l'époque."], ["rewatch", "Envie de revoir", "Le relancerais-tu demain depuis le début ?"]];
const ALL = [...BASE, ...EXTRA].map(x => x[0]);
const STAT = [["en_cours", "En cours"], ["vu", "Vu"], ["a_voir", "À voir"], ["pause", "En pause"], ["abandon", "Abandonné"]];
const statLabel = s => STAT.find(x => x[0] === s)?.[1] || "À voir";
const avgOf = r => (r ? C.average(r.crit || {}, ALL) : null);
const activeCrit = () => [...BASE, ...EXTRA.filter(x => (S.meta?.extras || []).includes(x[0]))];

// ---------- état ----------
const S = { user: null, profile: null, meta: { extras: [] }, notes: new Map(), salons: [], names: new Map(), published: [], guesses: [], loaded: false };
const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} } };
const salon = () => S.salons.find(s => s.id === store.get("dn-salon")) || S.salons[0] || null;
const memberIds = s => (s?.members || []).map(m => m.user_id);
const nameOf = id => (id === S.user?.id ? "Toi" : firstName(S.names.get(id)));
const myPub = () => new Map(S.published.filter(p => p.user_id === S.user.id).map(p => [p.tmdb_id, p]));
const pubOf = uid => new Map(S.published.filter(p => p.user_id === uid).map(p => [p.tmdb_id, p]));

// ---------- petits outils d'interface ----------
let toastT;
function toast(msg, act, label = "Réessayer") {
  $("toastMsg").textContent = msg; $("toast").hidden = false;
  const b = $("toastAct"); b.hidden = !act; b.textContent = label; b.onclick = () => { $("toast").hidden = true; act && act(); };
  clearTimeout(toastT); toastT = setTimeout(() => ($("toast").hidden = true), act ? 9000 : 3500);
}
// Lance une action réseau ; en cas d'échec, message clair et bouton « Réessayer ».
async function act(fn, what = "L'enregistrement a échoué") {
  try { return await fn(); }
  catch (e) { toast(`${what} : ${e.message || "erreur inconnue"}`, () => act(fn, what).then(() => { if (!document.querySelector("dialog[open]")) render(); }, () => {})); throw e; }
}
function ask(title, text, yes = "Confirmer") {
  return new Promise(res => {
    $("askT").textContent = title; $("askP").textContent = text; $("askYes").textContent = yes;
    const d = $("askDlg"); const done = v => { d.close(); res(v); };
    $("askYes").onclick = () => done(true); $("askNo").onclick = () => done(false); d.oncancel = () => res(false);
    d.showModal();
  });
}
function hash(s) { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h); }
const PAL = [["#e0294f", "#8f1636"], ["#4fa392", "#2a5f55"], ["#ec5577", "#b31b3f"], ["#2f7f6f", "#1f4c44"], ["#f48aa2", "#d4224c"], ["#3a8f7e", "#2a5249"], ["#b31b3f", "#5c1024"]];
function poster(d, size = "w185") {
  const [a, b] = PAL[hash(d?.title || "") % PAL.length];
  return `<span class="poster" style="--c1:${a};--c2:${b}">${d?.poster ? `<img src="https://image.tmdb.org/t/p/${size}${esc(d.poster)}" alt="" loading="lazy">` : `<b>${esc(d?.title || "")}</b>`}</span>`;
}
const dramaOf = id => S.notes.get(id)?.drama || S.published.find(p => p.tmdb_id === id)?.drama || null;

// ---------- chargement ----------
async function loadAll() {
  const d = await API.loadAll();
  S.profile = d.profile || { name: "" }; S.meta = d.meta || { extras: [] };
  S.notes = new Map((d.notes || []).map(n => [n.tmdb_id, { ...n, global: n.global == null ? null : Number(n.global) }]));
  S.salons = d.salons || []; S.names = new Map((d.profiles || []).map(p => [p.id, p.name]));
  S.published = (d.published || []).map(p => ({ ...p, global: p.global == null ? null : Number(p.global) }));
  S.guesses = (d.guesses || []).map(g => ({ ...g, value: Number(g.value) }));
  S.loaded = true;
}
async function refresh() {
  if (!S.user || document.querySelector("dialog[open]")) return;
  try { await loadAll(); $("netbar").hidden = true; render(); } catch { $("netbar").textContent = "Hors ligne : les dernières données s'affichent."; $("netbar").hidden = false; }
}

// ---------- navigation ----------
const VIEWS = ["classement", "liste", "ensemble", "plus"];
function view() { const h = location.hash.slice(1); return VIEWS.includes(h) ? h : "classement"; }
// Connectée, on peut revoir la page d'accueil (#accueil) : ses boutons ramènent alors à l'appli.
function landingMode(on) {
  $("landing").hidden = !on; $("app").hidden = on;
  const go = "Ouvrir mon appli";
  $("startBtn").textContent = on ? go : "Commencer, c'est gratuit";
  document.querySelectorAll(".js-start").forEach(b => (b.textContent = on ? go : "Commencer, c'est gratuit"));
  $("recOpen").hidden = on;
  if (on) { $("loginMsg").textContent = `Tu es connectée, ${firstName(S.profile?.name)}.`; $("loginMsg").className = ""; }
  else if (/^Tu es connectée/.test($("loginMsg").textContent)) $("loginMsg").textContent = "Ni e-mail ni mot de passe. Ton prénom suffit.";
}
function render() {
  if (!S.loaded) return;
  if (location.hash === "#accueil") { landingMode(true); return; }
  landingMode(false);
  const v = view();
  for (const x of VIEWS) $("v-" + x).hidden = x !== v;
  document.querySelectorAll(".tabs a").forEach(a => { if (a.dataset.tab === v) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
  const s = salon(); $("salonPick").hidden = false; $("salonPick").textContent = s ? s.name : "Sans salon";
  ({ classement: renderRank, liste: renderList, ensemble: renderDuo, plus: renderPlus })[v]();
}
window.addEventListener("hashchange", () => { render(); window.scrollTo(0, 0); });

// ---------- Classement ----------
let rankMode = store.get("dn-rank") || "salon";
function rankItems(mode) {
  if (mode === "moi" || !salon()) {
    return C.rankWithTies([...S.notes.values()].map(n => ({ id: n.tmdb_id, d: n.drama, avg: avgOf(n), global: n.global, title: n.drama?.title || "" })).filter(x => x.avg != null));
  }
  const ids = memberIds(salon()), by = new Map();
  for (const p of S.published) if (ids.includes(p.user_id)) { const a = avgOf(p); if (a == null) continue; const e = by.get(p.tmdb_id) || { id: p.tmdb_id, d: p.drama, avgs: [], gl: [] }; e.avgs.push(a); if (num(p.global)) e.gl.push(p.global); by.set(p.tmdb_id, e); }
  const mean = a => a.reduce((s, x) => s + x, 0) / a.length;
  return C.rankWithTies([...by.values()].map(e => ({ ...e, avg: mean(e.avgs), global: e.gl.length ? mean(e.gl) : null, title: e.d?.title || "", n: e.avgs.length })));
}
function renderRank() {
  const s = salon(), mode = s ? rankMode : "moi", items = rankItems(mode);
  const seg = s ? `<div class="seg" role="group" aria-label="Quel classement"><button type="button" data-rank="salon" aria-pressed="${mode === "salon"}">${esc(s.name)}</button><button type="button" data-rank="moi" aria-pressed="${mode === "moi"}">Mes notes</button></div>` : "";
  let body;
  if (!items.length) body = mode === "salon"
    ? `<div class="empty"><h3>Rien de mis en commun pour l'instant</h3><p>Note un drama, puis touche « Mettre en commun » dans sa fiche : il apparaîtra ici pour tout le salon.</p><button class="btn" data-go="liste">Aller à ma liste</button></div>`
    : `<div class="empty"><h3>Ton classement est vide</h3><p>Ajoute un drama que tu as vu et donne-lui tes notes.</p><button class="btn gold" data-add>+ Ajouter un drama</button></div>`;
  else {
    const top = items.slice(0, 3);
    body = (items.length >= 3 ? `<div class="podium">${top.map((x, i) => `<button type="button" class="pod p${i + 1}" data-open="${x.id}">${poster(x.d, "w342")}<div class="m">${fmt(x.avg)}</div><div class="tt">${esc(x.title)}</div></button>`).join("")}</div>` : "")
      + `<ul class="list">${items.map(x => `<li><button type="button" class="item" data-open="${x.id}"><span class="rk ${x.rank <= 3 ? "r" + x.rank : ""}">${x.rank}${x.tie ? "<small>=</small>" : ""}</span>${poster(x.d)}<span><span class="t">${esc(x.title)}</span><span class="s">${mode === "salon" ? `${x.n} avis${S.notes.get(x.id) && avgOf(S.notes.get(x.id)) != null ? ` · toi ${fmt(avgOf(S.notes.get(x.id)))}` : ""}` : statLabel(S.notes.get(x.id)?.status)}</span></span><span class="score">${fmt(x.avg)}</span></button></li>`).join("")}</ul>`;
  }
  $("v-classement").innerHTML = `<h2 class="vt">Classement</h2>${seg}${!s ? `<div class="card"><b>Seule pour l'instant ?</b> Crée un salon ou rejoins celui d'une amie pour un classement commun. <button class="btn link" data-go="plus">Salons</button></div>` : ""}${body}`;
}

// ---------- Ma liste ----------
let listQ = "";
const foldT = s => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
function renderList() {
  const all = [...S.notes.values()].filter(n => !listQ || foldT(n.drama?.title + " " + n.drama?.original).includes(foldT(listQ)));
  const keepFocus = document.activeElement?.id === "listQ";
  let html = `<h2 class="vt">Ma liste</h2>`;
  if (!S.notes.size) html += `<div class="empty"><h3>Bienvenue !</h3><p>Ajoute les dramas que tu regardes, que tu as vus ou que tu veux voir.</p><button class="btn gold" data-add>+ Ajouter un drama</button></div>`;
  else {
    html += `<input class="search" id="listQ" type="search" placeholder="Chercher dans ma liste" value="${esc(listQ)}" aria-label="Chercher dans ma liste">`;
    for (const [st, lab] of STAT) {
      const g = all.filter(n => (n.status || "a_voir") === st).sort((a, b) => String(b.updated_at).localeCompare(String(a.updated_at)));
      if (!g.length) continue;
      html += `<h3 class="group">${lab} · ${g.length}</h3><ul class="list">${g.map(n => {
        const tot = n.drama?.episodes, ep = n.ep || 0, a = avgOf(n);
        return `<li><div class="item norank" role="button" tabindex="0" data-open="${n.tmdb_id}">${poster(n.drama)}<span><span class="t">${esc(n.drama?.title)}</span>${st === "en_cours" ? `<span class="prog"><span class="bar"><i style="width:${tot ? Math.min(100, ep / tot * 100) : 0}%"></i></span><span class="s">Ép. ${ep}${tot ? "/" + tot : ""}</span></span>` : `<span class="s">${(n.drama?.platforms || []).slice(0, 2).map(esc).join(" · ") || (n.drama?.year || "")}</span>`}</span>${st === "en_cours" ? `<button type="button" class="plus1" data-ep1="${n.tmdb_id}" aria-label="Épisode suivant de ${esc(n.drama?.title)}">+1</button>` : `<span class="score">${a != null ? fmt(a) : ""}</span>`}</div></li>`;
      }).join("")}</ul>`;
    }
    if (!all.length) html += `<p class="hint">Aucun drama ne correspond à « ${esc(listQ)} ».</p>`;
  }
  $("v-liste").innerHTML = html;
  if (keepFocus) { const i = $("listQ"); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }
}
document.addEventListener("input", e => { if (e.target.id === "listQ") { listQ = e.target.value; renderList(); } });

// Écrit une note (avec mise à jour immédiate de l'écran) ; en cas d'échec, l'écran revient en arrière.
async function saveNote(row) {
  const before = S.notes.get(row.tmdb_id);
  S.notes.set(row.tmdb_id, { ...before, ...row, updated_at: new Date().toISOString() });
  try { const r = await API.saveNote(clean(S.notes.get(row.tmdb_id))); S.notes.set(r.tmdb_id, { ...r, global: r.global == null ? null : Number(r.global) }); return r; }
  catch (e) { if (before) S.notes.set(row.tmdb_id, before); else S.notes.delete(row.tmdb_id); throw e; }
}
const clean = n => ({ tmdb_id: n.tmdb_id, drama: n.drama || {}, crit: n.crit || {}, global: n.global ?? null, status: n.status || "a_voir", ep: n.ep ?? null, seen_at: n.seen_at || null });
async function nextEp(id) {
  const n = S.notes.get(id); if (!n) return;
  const tot = n.drama?.episodes, ep = (n.ep || 0) + 1, done = tot && ep >= tot;
  const row = { ...n, ep: tot ? Math.min(ep, tot) : ep, ...(done ? { status: "vu", seen_at: n.seen_at || new Date().toISOString() } : {}) };
  try { await act(() => saveNote(row)); } catch { render(); return; } render();
  if (done) toast(`« ${n.drama.title} » est fini ! Pense à le noter.`, () => openFiche(id), "Noter");
}

// ---------- Fiche ----------
let F = null, saveT = null, saving = Promise.resolve();
function openFiche(id) {
  id = Number(id); const n = S.notes.get(id);
  F = n ? structuredClone(n) : { tmdb_id: id, drama: dramaOf(id), crit: {}, status: null, isNew: true };
  paintFiche(); if (!$("fiche").open) $("fiche").showModal();
}
function paintFiche(msg) {
  const d = F.drama || {}, has = !F.isNew, a = avgOf(F), pub = myPub().get(F.tmdb_id);
  const same = pub && JSON.stringify(pub.crit || {}) === JSON.stringify(F.crit || {}) && (pub.global ?? null) === (F.global ?? null);
  const tot = d.episodes;
  let h = `<div class="fhead">${poster(d, "w342")}<div><h2 id="fT">${esc(d.title)}</h2><div class="hint">${[d.original !== d.title ? esc(d.original) : "", d.year, tot ? tot + " épisodes" : ""].filter(Boolean).join(" · ")}</div><div class="tags">${(d.platforms || []).map(p => `<span class="tag pl">${esc(p)}</span>`).join("")}${(d.genres || []).slice(0, 3).map(g => `<span class="tag">${esc(g)}</span>`).join("")}</div></div><button type="button" class="x" data-close aria-label="Fermer">✕</button></div>`;
  if (!has) {
    h += `<p>Pas encore dans ta liste. Tu en es où ?</p><div class="chips">${STAT.filter(x => x[0] !== "abandon").map(([k, l]) => `<button type="button" class="chip" data-addst="${k}">${l}</button>`).join("")}</div>`;
  } else {
    h += `<div class="chips" role="group" aria-label="Statut">${STAT.map(([k, l]) => `<button type="button" class="chip" data-st="${k}" aria-pressed="${(F.status || "a_voir") === k}">${l}</button>`).join("")}</div>`;
    if (F.status === "en_cours" || F.status === "pause") h += `<div class="eps"><button type="button" data-epm aria-label="Épisode précédent">−</button><b>Épisode ${F.ep || 0}${tot ? " sur " + tot : ""}</b><button type="button" data-epp aria-label="Épisode suivant">+</button></div>`;
    if (F.status !== "a_voir") {
      h += `<div class="avg"><span>Ta moyenne</span><b id="fAvg">${fmt(a)}</b></div><div class="crit">${activeCrit().map(([k, l]) => critRow(k, l, F.crit?.[k])).join("")}${critRow("global", "Note globale (à part)", F.global)}</div>`;
      h += `<div class="share">${!salon() ? `<p class="hint">Rejoins un salon pour mettre tes notes en commun.</p>` : !pub ? `<p>Tes notes sont secrètes. Mets-les en commun pour le classement de tes salons et le jeu à deux.</p><button type="button" class="btn jade small" data-pub ${a == null ? "disabled" : ""}>Mettre en commun</button>` : same ? `<p>✓ En commun avec tes salons.</p><button type="button" class="btn link" data-unpub>Retirer de la mise en commun</button>` : `<p>Tu as changé tes notes depuis la mise en commun.</p><div class="row"><button type="button" class="btn jade small" data-pub>Mettre à jour la version commune</button><button type="button" class="btn link" data-unpub>Retirer</button></div>`}</div>`;
    }
    h += `<p class="savest" id="fSave" role="status">${msg || ""}</p><div class="row end"><button type="button" class="btn link" data-del>Retirer de ma liste</button></div>`;
  }
  $("fiche").innerHTML = h;
}
function critRow(k, l, v) {
  const has = num(v);
  return `<div class="cr"><label for="cr-${k}">${esc(l)}</label><output id="o-${k}" class="${has ? "" : "nc"}">${has ? fmt(v) : "pas noté"}</output><input type="range" id="cr-${k}" data-crit="${k}" min="0" max="10" step="0.5" value="${has ? v : 5}" aria-valuetext="${has ? fmt(v) : "pas noté"}">${has ? `<button type="button" class="clr" data-clr="${k}">Effacer</button>` : ""}</div>`;
}
function setCrit(k, v) {
  if (k === "global") F.global = v; else { F.crit = { ...(F.crit || {}) }; if (v == null) delete F.crit[k]; else F.crit[k] = v; }
}
function queueSave() {
  $("fSave").textContent = "Enregistrement…"; $("fSave").className = "savest";
  clearTimeout(saveT);
  saveT = setTimeout(() => { saving = doSave(); }, 450);
}
async function doSave() {
  const row = clean(F);
  try { await saveNote(row); if ($("fSave")) { $("fSave").textContent = "Enregistré ✓"; } if (!$("fiche").open) render(); }
  catch (e) { if ($("fSave")) { $("fSave").innerHTML = `Pas enregistré : ${esc(e.message)} <button type="button" class="btn link" data-resave>Réessayer</button>`; $("fSave").className = "savest bad"; } else toast("Une note n'a pas été enregistrée : " + e.message, () => openFiche(row.tmdb_id), "Ouvrir"); }
}
$("fiche").addEventListener("input", e => {
  const k = e.target.dataset.crit; if (!k) return;
  const v = Number(e.target.value); setCrit(k, v);
  const o = $("o-" + k); o.textContent = fmt(v); o.className = ""; e.target.setAttribute("aria-valuetext", fmt(v));
  if ($("fAvg")) $("fAvg").textContent = fmt(avgOf(F));
  queueSave();
});
$("fiche").addEventListener("change", e => { if (e.target.dataset.crit) paintFicheKeep(); });
function paintFicheKeep() { const st = $("fSave")?.textContent; const y = $("fiche").scrollTop; paintFiche(st); $("fiche").scrollTop = y; }
$("fiche").addEventListener("click", async e => {
  const t = e.target.closest("button"); if (!t) return;
  if (t.dataset.addst) {
    const st = t.dataset.addst, d = F.drama;
    F = { tmdb_id: F.tmdb_id, drama: d, crit: {}, status: st, ep: st === "vu" ? d?.episodes || null : st === "en_cours" ? 0 : null, seen_at: st === "vu" ? new Date().toISOString() : null };
    try { await act(() => saveNote(clean(F)), "Ajout impossible"); F = structuredClone(S.notes.get(F.tmdb_id)); paintFiche("Ajouté à ta liste ✓"); } catch {}
    return;
  }
  if (t.dataset.st) {
    const st = t.dataset.st; F.status = st;
    if (st === "vu") { F.seen_at = F.seen_at || new Date().toISOString(); if (F.drama?.episodes) F.ep = F.drama.episodes; }
    if (st === "en_cours" && F.ep == null) F.ep = 0;
    paintFicheKeep(); queueSave(); return;
  }
  if (t.hasAttribute("data-epp") || t.hasAttribute("data-epm")) {
    const tot = F.drama?.episodes; F.ep = Math.max(0, (F.ep || 0) + (t.hasAttribute("data-epp") ? 1 : -1)); if (tot) F.ep = Math.min(F.ep, tot);
    if (tot && F.ep >= tot) { F.status = "vu"; F.seen_at = F.seen_at || new Date().toISOString(); }
    paintFicheKeep(); queueSave(); return;
  }
  if (t.dataset.clr) { setCrit(t.dataset.clr, null); paintFicheKeep(); queueSave(); return; }
  if (t.hasAttribute("data-resave")) { saving = doSave(); return; }
  if (t.hasAttribute("data-pub")) {
    clearTimeout(saveT); await doSave();
    try { const r = await act(() => API.publish(clean(F)), "Mise en commun impossible"); S.published = S.published.filter(p => !(p.user_id === S.user.id && p.tmdb_id === F.tmdb_id)).concat({ ...r, global: r.global == null ? null : Number(r.global) }); paintFiche("Mis en commun ✓"); } catch {}
    return;
  }
  if (t.hasAttribute("data-unpub")) {
    try { await act(() => API.unpublish(F.tmdb_id), "Retrait impossible"); S.published = S.published.filter(p => !(p.user_id === S.user.id && p.tmdb_id === F.tmdb_id)); paintFiche("Retiré de la mise en commun"); } catch {}
    return;
  }
  if (t.hasAttribute("data-del")) {
    if (!(await ask("Retirer ce drama ?", `« ${F.drama?.title} » quittera ta liste, avec tes notes${myPub().has(F.tmdb_id) ? " et leur version commune" : ""}.`, "Retirer"))) return;
    clearTimeout(saveT);
    try { await act(() => API.deleteNote(F.tmdb_id), "Suppression impossible"); S.notes.delete(F.tmdb_id); S.published = S.published.filter(p => !(p.user_id === S.user.id && p.tmdb_id === F.tmdb_id)); $("fiche").close(); toast("Retiré de ta liste."); } catch {}
  }
});
$("fiche").addEventListener("close", async () => { if (!F) return; if (saveT) { clearTimeout(saveT); saveT = null; if (!F.isNew) { saving = doSave(); } } await saving; F = null; render(); });

// ---------- Ajouter (recherche TMDB) ----------
let qT = null, qSeq = 0;
function openAdd() { $("aQ").value = ""; $("aRes").innerHTML = ""; $("aMsg").textContent = "Tape au moins deux lettres."; $("addDlg").showModal(); $("aQ").focus(); }
$("aQ").addEventListener("input", () => {
  clearTimeout(qT); const q = $("aQ").value.trim();
  if (q.length < 2) { $("aRes").innerHTML = ""; $("aMsg").textContent = "Tape au moins deux lettres."; return; }
  $("aMsg").textContent = "Recherche…";
  qT = setTimeout(async () => {
    const my = ++qSeq;
    try {
      const { results } = await API.tmdbSearch(q); if (my !== qSeq) return;
      $("aMsg").textContent = results.length ? "" : `Aucun drama trouvé pour « ${q} ». Essaie le titre original ou anglais.`;
      $("aRes").innerHTML = results.map(r => `<li><button type="button" data-pick="${r.id}">${poster(r)}<span><b>${esc(r.title)}</b><span class="hint">${[r.original !== r.title ? esc(r.original) : "", r.year, r.country].filter(Boolean).join(" · ")}</span></span>${S.notes.has(r.id) ? `<span class="have">Dans ta liste</span>` : ""}</button></li>`).join("");
    } catch (e) { if (my === qSeq) $("aMsg").textContent = e.message; }
  }, 350);
});
$("aRes").addEventListener("click", async e => {
  const b = e.target.closest("[data-pick]"); if (!b) return; const id = Number(b.dataset.pick);
  if (S.notes.has(id)) { $("addDlg").close(); openFiche(id); return; }
  b.disabled = true; $("aMsg").textContent = "Récupération des épisodes et des plateformes…";
  try {
    const d = await API.tmdbDetails(id);
    const drama = { title: d.title, original: d.original, year: d.year, poster: d.poster, episodes: d.episodes, genres: d.genres, platforms: d.platforms, country: d.country };
    $("addDlg").close(); F = { tmdb_id: id, drama, crit: {}, status: null, isNew: true }; paintFiche(); $("fiche").showModal();
  } catch (err) { $("aMsg").textContent = err.message; b.disabled = false; }
});

// ---------- Ensemble (jeu à deux) ----------
function partner() {
  const s = salon(); if (!s) return null;
  const others = memberIds(s).filter(u => u !== S.user.id); if (!others.length) return null;
  const saved = store.get("dn-partner-" + s.id); return others.includes(saved) ? saved : others[0];
}
function duoStats(p) {
  const mine = myPub(), hers = pubOf(p);
  const both = [...mine.keys()].filter(id => hers.has(id));
  const g = (u, t, id) => S.guesses.find(x => x.user_id === u && x.target_id === t && x.tmdb_id === id);
  let a = 0, b = 0, na = 0, nb = 0, exA = 0;
  for (const id of both) {
    const m = g(S.user.id, p, id); if (m?.revealed_at) { const pts = C.points(m.value, avgOf(hers.get(id))); a += pts; na++; if (pts === 10) exA++; }
    const h = g(p, S.user.id, id); if (h?.revealed_at) { b += C.points(h.value, avgOf(mine.get(id))); nb++; }
  }
  return { mine, hers, both, g, a, b, na, nb, exA };
}
const accordOf = (x, y) => C.accord({ c: x?.crit }, { c: y?.crit }, ALL);
function renderDuo() {
  const s = salon(), el = $("v-ensemble");
  if (!s) { el.innerHTML = `<h2 class="vt">Ensemble</h2><div class="empty"><h3>Le jeu se joue à deux</h3><p>Crée un salon et envoie le lien à une amie, ou rejoins le sien avec son code.</p><button class="btn" data-go="plus">Créer ou rejoindre un salon</button></div>`; return; }
  const p = partner();
  if (!p) { el.innerHTML = `<h2 class="vt">Ensemble</h2><div class="empty"><h3>Tu es seule dans « ${esc(s.name)} »</h3><p>Invite une amie avec ce lien. Dès qu'elle l'a ouvert, vous pouvez jouer.</p><p class="code">${esc(s.invite_code)}</p><button class="btn gold" data-invite="${s.id}">Partager le lien d'invitation</button></div>`; return; }
  const D = duoStats(p), name = firstName(S.names.get(p));
  const others = memberIds(s).filter(u => u !== S.user.id);
  const toReveal = D.both.filter(id => !D.g(S.user.id, p, id)?.revealed_at);
  const done = D.both.filter(id => D.g(S.user.id, p, id)?.revealed_at);
  const onlyHer = [...D.hers.keys()].filter(id => !D.mine.has(id));
  const accs = done.map(id => accordOf(D.mine.get(id), D.hers.get(id))).filter(num);
  let h = `<h2 class="vt">Ensemble</h2>`;
  if (others.length > 1) h += `<div class="people" role="group" aria-label="Jouer avec">${others.map(u => `<button type="button" class="chip" data-partner="${u}" aria-pressed="${u === p}">${esc(firstName(S.names.get(u)))}</button>`).join("")}</div>`;
  h += `<div class="duo"><div class="${D.a >= D.b ? "lead" : ""}"><span>Toi</span><b>${D.a}</b><small>${D.na} pari${D.na > 1 ? "s" : ""}${D.exA ? ` · ${D.exA} pile juste` : ""}</small></div><i>–</i><div class="${D.b >= D.a ? "lead" : ""}"><span>${esc(name)}</span><b>${D.b}</b><small>${D.nb} pari${D.nb > 1 ? "s" : ""}</small></div></div>`;
  h += `<p class="hint" style="text-align:center">${D.na + D.nb ? (D.a === D.b ? "Égalité parfaite !" : D.a > D.b ? `Tu mènes de ${D.a - D.b} points.` : `${esc(name)} mène de ${D.b - D.a} points.`) : "Pile juste = 10 points, 4 de moins par point d'écart."}${accs.length ? ` · Accord moyen ${Math.round(accs.reduce((x, y) => x + y, 0) / accs.length)} %` : ""}</p>`;
  if (toReveal.length) {
    h += `<h3 class="group">À retourner · ${toReveal.length}</h3>`;
    h += toReveal.map(id => { const d = D.mine.get(id).drama; return `<div class="cardgame">${poster(d)}<div><b>${esc(d?.title)}</b><div class="hint">Ta moyenne : ${fmt(avgOf(D.mine.get(id)))}. Et celle de ${esc(name)} ?</div></div><div class="bet"><div class="row"><label for="bet-${id}">Ton pari</label><output class="betv" id="bv-${id}">7</output></div><input type="range" id="bet-${id}" data-bet="${id}" min="0" max="10" step="0.5" value="7"><button type="button" class="btn gold" data-reveal="${id}">Retourner la carte</button></div></div>`; }).join("");
  } else if (D.both.length) h += `<div class="card">Toutes les cartes sont retournées. La prochaine arrivera quand vous aurez mis en commun un nouveau drama toutes les deux.</div>`;
  if (onlyHer.length) h += `<h3 class="group">${esc(name)} l'a noté, pas encore toi · ${onlyHer.length}</h3><ul class="list">${onlyHer.map(id => { const d = D.hers.get(id).drama, n = S.notes.get(id); return `<li><button type="button" class="item norank" data-open="${id}">${poster(d)}<span><span class="t">${esc(d?.title)}</span><span class="s">${n ? (avgOf(n) != null ? "Mets tes notes en commun pour jouer" : "Note-le pour jouer") : "Ajoute-le si tu l'as vu"}</span></span><span></span></button></li>`; }).join("")}</ul>`;
  if (done.length) h += `<h3 class="group">Cartes retournées · ${done.length}</h3>` + done.map(id => revealCard(id, D, name)).join("");
  if (!D.both.length && !onlyHer.length) h += `<div class="empty"><h3>Pas encore de drama en commun</h3><p>Quand vous aurez toutes les deux mis en commun vos notes d'un même drama, sa carte apparaîtra ici.</p></div>`;
  el.innerHTML = h;
}
function revealCard(id, D, name) {
  const m = D.mine.get(id), hr = D.hers.get(id), g = D.g(S.user.id, D.hers.get(id).user_id, id), real = avgOf(hr), acc = accordOf(m, hr);
  return `<div class="cardgame" data-open="${id}" style="cursor:pointer">${poster(m.drama)}<div><b>${esc(m.drama?.title)}</b><div class="hint">Toi ${fmt(avgOf(m))} · ${esc(name)} ${fmt(real)}${num(acc) ? ` · accord ${Math.round(acc)} %` : ""}</div></div><div class="reveal"><div><small>Ton pari</small><b>${fmt(g.value)}</b></div><div><small>Sa moyenne</small><b>${fmt(real)}</b></div><div><small>Points</small><b>${C.points(g.value, real)}</b></div></div></div>`;
}
document.addEventListener("input", e => { const k = e.target.dataset?.bet; if (k) $("bv-" + k).textContent = fmt(Number(e.target.value)); });

// ---------- Plus ----------
function renderPlus() {
  const ex = S.meta?.extras || [];
  let h = `<h2 class="vt">Plus</h2><div class="plus">`;
  h += `<div class="card"><h3>Mes salons</h3>${S.salons.map(s => `<div class="salon"><div class="row" style="justify-content:space-between"><b>${esc(s.name)}</b>${s.id === salon()?.id ? `<span class="tag">Affiché</span>` : `<button type="button" class="btn link" data-usesalon="${s.id}">Afficher</button>`}</div><div class="hint">${memberIds(s).map(u => esc(nameOf(u))).join(", ")}</div><div class="row"><span class="code" aria-label="Code d'invitation">${esc(s.invite_code)}</span><button type="button" class="btn small gold" data-invite="${s.id}">Inviter</button>${s.owner_id === S.user.id ? `<button type="button" class="btn small ghost" data-renew="${s.id}">Nouveau code</button><button type="button" class="btn small ghost" data-rename="${s.id}">Renommer</button>` : ""}<button type="button" class="btn link" data-leave="${s.id}">Quitter</button></div></div>`).join("") || `<p class="hint">Aucun salon pour l'instant.</p>`}
    <form class="field" id="createF"><label for="cName">Créer un salon</label><div class="row"><input id="cName" maxlength="40" placeholder="Ex. : Les accros du lundi" style="flex:1"><button class="btn small">Créer</button></div></form>
    <form class="field" id="joinF"><label for="jCode">Rejoindre avec un code</label><div class="row"><input id="jCode" maxlength="12" placeholder="Ex. : K7PQ2MX" autocapitalize="characters" style="flex:1;text-transform:uppercase"><button class="btn small">Rejoindre</button></div></form></div>`;
  h += `<div class="card"><h3>Mon prénom</h3><form class="field" id="nameF"><label for="pName">Ce que voient les personnes de tes salons</label><div class="row"><input id="pName" maxlength="40" value="${esc(S.profile?.name)}" style="flex:1" required><button class="btn small">Enregistrer</button></div></form></div>`;
  h += `<div class="card"><h3>Critères en plus</h3><p class="hint">Les dix critères de base sont toujours là. Coche ceux que tu veux noter en plus.</p><div class="xtr">${EXTRA.map(([k, l, d]) => `<label><input type="checkbox" data-extra="${k}" ${ex.includes(k) ? "checked" : ""}><b>${esc(l)}</b><small>${esc(d)}</small></label>`).join("")}</div></div>`;
  h += `<div class="card"><h3>Ma clé de récupération</h3><p class="hint">C'est elle qui permet de retrouver ton compte sur un autre appareil. Perdue ? Crée-en une nouvelle : l'ancienne ne marchera plus.</p><button type="button" class="btn small gold" data-newkey>Créer une nouvelle clé</button></div>`;
  h += `<div class="card"><h3>Mes données</h3><p class="hint">Tes notes t'appartiennent : télécharge-les quand tu veux, ou supprime tout ton compte.</p><div class="row"><button type="button" class="btn small ghost" data-export>Télécharger mes données</button><button type="button" class="btn small ghost" data-logout>Quitter ce compte sur cet appareil</button></div><div class="row" style="margin-top:10px"><button type="button" class="btn link" data-delacc>Supprimer mon compte</button></div></div>`;
  h += `<div class="card"><h3>À propos</h3><p><a href="#accueil">Voir la page d'accueil</a></p><div class="tmdb"><img src="/icons/tmdb.svg" alt="TMDB" data-tmdblogo><p class="hint">This product uses the TMDB API but is not endorsed or certified by TMDB. Titres, affiches, épisodes et plateformes viennent de The Movie Database.</p></div><p class="hint"><a href="/confidentialite.html">Confidentialité</a> · <a href="/mentions-legales.html">Mentions légales</a></p></div></div>`;
  $("v-plus").innerHTML = h;
  const lg = document.querySelector("[data-tmdblogo]"); if (lg) lg.addEventListener("error", () => lg.remove());
}
async function invite(id) {
  const s = S.salons.find(x => x.id === id); if (!s) return;
  const url = `${location.origin}/?invite=${encodeURIComponent(s.invite_code)}`;
  const text = `Rejoins mon salon « ${s.name} » sur Drama notes pour comparer nos notes de K-dramas !`;
  if (navigator.share) { try { await navigator.share({ title: "Drama notes", text, url }); return; } catch (e) { if (e.name === "AbortError") return; } }
  try { await navigator.clipboard.writeText(`${text} ${url}`); toast("Lien d'invitation copié : colle-le dans un message."); }
  catch { await ask("Ton lien d'invitation", `${url} (code ${s.invite_code})`, "OK"); }
}
async function joinCode(code) {
  const s = await act(() => API.joinSalon(code), "Impossible de rejoindre le salon");
  if (!s) { toast("Code inconnu : vérifie-le avec la personne qui te l'a envoyé."); return false; }
  store.set("dn-salon", s.id); await loadAll(); render(); toast(`Bienvenue dans « ${s.name} » !`); return true;
}
document.addEventListener("submit", async e => {
  const f = e.target; if (!["createF", "joinF", "nameF"].includes(f.id)) return; e.preventDefault();
  try {
    if (f.id === "createF") { const s = await act(() => API.createSalon($("cName").value), "Création impossible"); store.set("dn-salon", s.id); await loadAll(); render(); toast(`Salon « ${s.name} » créé. Invite tes amies !`, () => invite(s.id), "Inviter"); }
    if (f.id === "joinF") { const c = $("jCode").value.trim(); if (c) await joinCode(c); }
    if (f.id === "nameF") { const n = $("pName").value.trim().slice(0, 40); if (!n) return; S.profile = await act(() => API.saveProfile({ name: n })); S.names.set(S.user.id, n); toast("Prénom enregistré."); }
  } catch {}
});
document.addEventListener("change", async e => {
  const k = e.target.dataset?.extra; if (!k) return;
  const before = S.meta.extras || [], next = e.target.checked ? [...new Set([...before, k])] : before.filter(x => x !== k);
  S.meta = { ...S.meta, extras: next };
  try { await act(() => API.saveMeta({ extras: next })); } catch { S.meta = { ...S.meta, extras: before }; e.target.checked = !e.target.checked; }
});
function exportData() {
  const me = S.user.id;
  const data = { app: "Drama notes", exporte_le: new Date().toISOString(), compte: { prenom: S.profile?.name }, criteres_en_plus: S.meta?.extras || [],
    notes: [...S.notes.values()], mis_en_commun: S.published.filter(p => p.user_id === me), paris: S.guesses.filter(g => g.user_id === me),
    salons: S.salons.map(s => ({ nom: s.name, code: s.invite_code })) };
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
  a.download = `drama-notes-${new Date().toISOString().slice(0, 10)}.json`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

// ---------- clics globaux ----------
document.addEventListener("click", async e => {
  const t = e.target.closest("[data-open],[data-add],[data-go],[data-ep1],[data-rank],[data-partner],[data-reveal],[data-invite],[data-renew],[data-rename],[data-leave],[data-usesalon],[data-export],[data-logout],[data-delacc],[data-newkey],[data-close]");
  if (!t) return;
  const ds = t.dataset;
  if (ds.ep1) { e.stopPropagation(); nextEp(Number(ds.ep1)); return; }
  if ("close" in ds) { t.closest("dialog").close(); return; }
  if (ds.open && !e.target.closest("[data-ep1]")) { openFiche(ds.open); return; }
  if ("add" in ds) return openAdd();
  if (ds.go) { location.hash = ds.go; return; }
  if (ds.rank) { rankMode = ds.rank; store.set("dn-rank", rankMode); return renderRank(); }
  if (ds.partner) { store.set("dn-partner-" + salon().id, ds.partner); return renderDuo(); }
  if (ds.reveal) {
    const id = Number(ds.reveal), p = partner(), v = Number($("bet-" + id).value); t.disabled = true;
    try { const g = await act(() => API.saveGuess({ target_id: p, tmdb_id: id, value: v, reveal: true }), "La carte n'a pas pu être retournée"); S.guesses = S.guesses.filter(x => !(x.user_id === g.user_id && x.target_id === g.target_id && x.tmdb_id === g.tmdb_id)).concat({ ...g, value: Number(g.value) });
      const real = avgOf(pubOf(p).get(id)), pts = C.points(v, real); renderDuo(); toast(pts === 10 ? "Pile juste ! +10 points" : `${firstName(S.names.get(p))} : ${fmt(real)}. Tu gagnes ${pts} point${pts > 1 ? "s" : ""}.`);
    } catch { t.disabled = false; }
    return;
  }
  if (ds.invite) return invite(ds.invite);
  if (ds.usesalon) { store.set("dn-salon", ds.usesalon); return render(); }
  if (ds.renew) { if (!(await ask("Changer le code ?", "L'ancien code et l'ancien lien ne marcheront plus. Les membres actuelles restent.", "Changer"))) return; try { await act(() => API.renewCode(ds.renew)); await loadAll(); render(); toast("Nouveau code créé."); } catch {} return; }
  if (ds.rename) { const s = S.salons.find(x => x.id === ds.rename); const n = prompt("Nouveau nom du salon", s.name); if (!n || !n.trim()) return; try { await act(() => API.renameSalon(s.id, n.trim().slice(0, 40))); await loadAll(); render(); } catch {} return; }
  if (ds.leave) { const s = S.salons.find(x => x.id === ds.leave); if (!(await ask(`Quitter « ${s.name} » ?`, "Tu ne verras plus ses notes et elles ne verront plus les tiennes. Tes notes restent dans ta liste.", "Quitter"))) return; try { await act(() => API.leaveSalon(s.id)); await loadAll(); render(); toast("Tu as quitté le salon."); } catch {} return; }
  if ("export" in ds) return exportData();
  if ("logout" in ds) {
    if (!(await ask("Quitter ce compte ici ?", "Ton compte n'a pas d'e-mail : pour le retrouver ensuite, il te faudra ta clé de récupération. Sans elle, il sera perdu.", "J'ai ma clé, quitter"))) return;
    await API.signOut(); return;
  }
  if ("newkey" in ds) {
    if (!(await ask("Créer une nouvelle clé ?", "L'ancienne clé ne marchera plus. La nouvelle s'affichera une seule fois.", "Créer"))) return;
    try { const k = await act(() => API.newKey(), "Création impossible"); showKey(k, () => { $("app").hidden = false; render(); }); } catch {}
    return;
  }
  if ("delacc" in ds) {
    if (!(await ask("Supprimer ton compte ?", "Toutes tes notes, tes paris et ta place dans tes salons seront effacés pour de bon. Pense à télécharger tes données avant.", "Continuer"))) return;
    if (!(await ask("Dernière confirmation", "C'est définitif : on ne pourra rien récupérer.", "Tout supprimer"))) return;
    try { await act(() => API.deleteAccount(), "Suppression impossible"); } catch {}
    return;
  }
});
$("addBtn").addEventListener("click", openAdd);
document.addEventListener("keydown", e => { if ((e.key === "Enter" || e.key === " ") && e.target.matches?.("div.item[data-open]")) { e.preventDefault(); openFiche(e.target.dataset.open); } });
// Choisir le salon affiché, depuis l'en-tête.
$("salonPick").addEventListener("click", async () => {
  if (S.salons.length < 2) { location.hash = "plus"; return; }
  const i = S.salons.findIndex(s => s.id === salon()?.id); store.set("dn-salon", S.salons[(i + 1) % S.salons.length].id); render(); toast(`Salon affiché : ${salon().name}`);
});

// ---------- connexion et premier lancement ----------
// Page d'accueil : second bouton « Commencer », ouverture de la récupération, score du duo qui défile.
document.querySelectorAll(".js-start").forEach(b => b.addEventListener("click", () => $("startBtn").click()));
$("recOpen").addEventListener("click", () => { $("recMsg").className = "hint"; $("recDlg").showModal(); $("recKey").focus(); });
(function duoCount() {
  const a = $("duoA"), b = $("duoB"); if (!a || !("IntersectionObserver" in window)) return;
  if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  a.textContent = b.textContent = "0";
  const io = new IntersectionObserver(es => {
    if (!es.some(e => e.isIntersecting)) return; io.disconnect();
    const t0 = performance.now(), run = t => { const k = Math.min(1, (t - t0) / 1600), e = 1 - Math.pow(1 - k, 3); a.textContent = Math.round(142 * e); b.textContent = Math.round(128 * e); if (k < 1) requestAnimationFrame(run); };
    requestAnimationFrame(run);
  }, { threshold: .5 });
  io.observe(a);
})();
let busy = false;   // pendant une création ou une récupération de compte, on ne réagit pas aux changements de session
$("startBtn").addEventListener("click", async () => {
  if (S.user && S.loaded) { location.hash = "classement"; return; }
  const b = $("startBtn"), m = $("loginMsg"); b.disabled = true; m.textContent = "Création de ton compte…"; m.className = "hint";
  busy = true;
  try { await API.start(); busy = false; await onUser(await API.user(), true); }
  catch (err) { busy = false; m.textContent = err.message; m.className = "hint bad"; }
  b.disabled = false;
});
$("recForm").addEventListener("submit", e => recoverFrom(e, "recKey", "recMsg"));
async function recoverFrom(e, inp, msg) {
  e.preventDefault(); const k = $(inp).value.trim(), m = $(msg);
  if (k.replace(/[^A-Za-z0-9]/g, "").length !== 16) { m.textContent = "Une clé fait 16 lettres et chiffres, par exemple K7PQ-2MXA-9RTB-HW4C."; m.className = "hint bad"; return; }
  const b = e.target.querySelector("button"); b.disabled = true; m.textContent = "Recherche de ton compte…"; m.className = "hint";
  busy = true;
  try { await API.recover(k); busy = false; store.set("dn-recovered", "1"); if ($("recDlg").open) $("recDlg").close(); await onUser(await API.user(), true); }
  catch (err) { busy = false; m.textContent = err.message; m.className = "hint bad"; }
  b.disabled = false;
}
// Écran de la clé de récupération : affichée une seule fois, à recopier ou télécharger.
function showKey(key, then) {
  const o = $("onboard"); o.hidden = false; $("landing").hidden = true; $("app").hidden = true;
  o.innerHTML = `<div class="card"><h2>Ta clé de récupération</h2><p>Ton compte vit dans ce navigateur. Cette clé est le <b>seul moyen</b> de le retrouver sur un autre téléphone, après avoir vidé ton navigateur, ou depuis l'appli installée sur l'écran d'accueil.</p><div class="keybox" id="keyTxt">${esc(key)}</div><div class="row"><button type="button" class="btn small gold" id="keyCopy">Copier</button><button type="button" class="btn small ghost" id="keyDl">Télécharger</button></div><p class="hint">Garde-la dans tes notes ou en capture d'écran, et ne la donne à personne : elle ouvre ton compte.</p><label class="ok"><input type="checkbox" id="keyOk"><span>Je l'ai mise en lieu sûr.</span></label><p class="hint bad" id="keyMsg" role="status"></p><button type="button" class="btn" id="keyGo" style="width:100%">Continuer</button></div>`;
  $("keyCopy").onclick = async () => { try { await navigator.clipboard.writeText(key); toast("Clé copiée."); } catch { toast("Sélectionne la clé et copie-la à la main."); } };
  $("keyDl").onclick = () => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([`Drama notes · clé de récupération\n\n${key}\n\nPour retrouver ton compte : page d'accueil › « J'ai déjà un compte sur un autre appareil ».\nNe la donne à personne.\n`], { type: "text/plain" })); a.download = "drama-notes-cle.txt"; document.body.appendChild(a); a.click(); a.remove(); };
  $("keyGo").onclick = () => { if (!$("keyOk").checked) { $("keyMsg").textContent = "Coche la case une fois ta clé mise de côté."; return; } o.hidden = true; then(); };
}
function showOnboard() {
  const o = $("onboard"); o.hidden = false; $("landing").hidden = true; $("app").hidden = true;
  o.innerHTML = `<form class="card" id="obF"><h2>Bienvenue !</h2><label for="obName"><b>Ton prénom</b> (c'est ce que verront tes amies)</label><input id="obName" class="search" maxlength="40" value="${esc(S.profile?.name)}" autocomplete="given-name"><label class="ok"><input type="checkbox" id="obOk"><span>J'ai lu la <a href="/confidentialite.html" target="_blank">politique de confidentialité</a> et j'accepte que mes notes soient enregistrées pour faire marcher l'appli.</span></label><p class="hint bad" id="obMsg" role="status"></p><button class="btn" style="width:100%">C'est parti</button></form><form class="card" id="obRec" novalidate><details><summary><b>J'ai déjà un compte (clé de récupération)</b></summary><label for="obKey" class="hint">Ta clé, par exemple K7PQ-2MXA-9RTB-HW4C</label><div class="row"><input id="obKey" class="search" style="flex:1;min-width:0;margin:0" autocomplete="off" autocapitalize="characters" spellcheck="false"><button class="btn small">Retrouver</button></div><p class="hint" id="obKeyMsg" role="status"></p></details></form>`;
  $("obRec").addEventListener("submit", e => recoverFrom(e, "obKey", "obKeyMsg"));
  $("obF").addEventListener("submit", async e => {
    e.preventDefault(); const n = $("obName").value.trim();
    if (!n || !$("obOk").checked) { $("obMsg").textContent = !n ? "Indique ton prénom." : "Coche la case pour continuer."; return; }
    try { S.profile = await API.saveProfile({ name: n.slice(0, 40), consent_at: new Date().toISOString() }); S.names.set(S.user.id, S.profile.name); const key = await API.newKey(); showKey(key, startApp); }
    catch (err) { $("obMsg").textContent = err.message; }
  });
}
async function startApp() {
  $("landing").hidden = true; $("onboard").hidden = true; $("app").hidden = false;
  const code = store.get("dn-pending-code");
  if (code) { store.set("dn-pending-code", null); try { await joinCode(code); } catch {} }
  render();
}
async function onUser(u, force) {
  if (busy) return;
  if (!force && u?.id === S.user?.id && S.loaded) return;
  S.user = u; S.loaded = false;
  if (!u) { $("app").hidden = true; $("onboard").hidden = true; $("landing").hidden = false; return; }
  try { await loadAll(); }
  catch (e) { $("app").hidden = true; $("onboard").hidden = true; $("landing").hidden = false; $("loginMsg").textContent = "Impossible de charger tes données : " + e.message; $("loginMsg").className = "hint bad"; return; }
  if (!S.profile?.consent_at) showOnboard(); else { if (store.get("dn-recovered")) { store.set("dn-recovered", null); setTimeout(() => toast(`Bon retour, ${firstName(S.profile.name)} ! Ton compte est retrouvé.`), 300); } startApp(); }
}

// ---------- démarrage ----------
(async function boot() {
  const qs = new URLSearchParams(location.search), code = qs.get("invite");
  if (code) { store.set("dn-pending-code", code.replace(/[^A-Za-z0-9]/g, "").slice(0, 12)); qs.delete("invite"); history.replaceState(null, "", location.pathname + (qs.toString() ? "?" + qs : "") + location.hash); $("loginMsg").textContent = "Tu as été invitée dans un salon : commence (ou retrouve ton compte) pour le rejoindre."; }
  if (API.demo) { const bar = document.createElement("div"); bar.className = "demobar"; bar.innerHTML = `Mode démo : tout reste dans ce navigateur. <a href="/" data-quitdemo style="color:inherit">Quitter la démo</a>`; document.body.prepend(bar); bar.querySelector("[data-quitdemo]").onclick = () => { API.__reset(); }; $("loginMsg").textContent = "Démo : tout reste dans ce navigateur."; }
  API.onAuth(u => onUser(u));
  onUser(await API.user());
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") refresh(); });
  setInterval(() => { if (document.visibilityState === "visible" && view() === "ensemble") refresh(); }, 60000);
  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) navigator.serviceWorker.register("/sw.js").catch(() => {});
})();
})();
