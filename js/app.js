// Watch & Note (anciennement Drama notes) · version publique : l'interface.
// Les données passent toutes par window.DN_API (js/api.js pour Supabase, js/api-demo.js pour la démo).
"use strict";
(function () {
const API = window.DN_API, C = window.DNCalc;
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmt = x => (x == null ? "–" : (Math.round(x * 10) / 10).toLocaleString("fr-FR"));
const num = x => typeof x === "number" && isFinite(x);
const firstName = n => String(n || "").trim().split(/\s+/)[0] || "Quelqu'un";
const dispName = id => String(S.names.get(id) || "").trim() || "Quelqu'un";

// ---------- critères et statuts ----------
const BASE = [["fem", "Héroïne"], ["masc", "Héros"], ["romance", "Romance"], ["drame", "Drame"], ["humour", "Humour"], ["perso2", "Second rôle"], ["alchimie", "Alchimie"], ["action", "Action"], ["longueur", "Longueur"], ["fin", "Fin"]];
const EXTRA = [["ost", "OST", "La bande-son : les chansons qui restent en tête des semaines après."], ["mechant", "Méchant", "Un antagoniste qu'on adore détester, crédible et marquant."], ["seconds", "Entourage", "Les amis, la famille, les collègues autour du couple."], ["couple2", "Couple secondaire", "La petite romance parallèle, parfois meilleure que la principale."], ["scenario", "Scénario", "L'intrigue tient-elle debout du premier au dernier épisode ?"], ["rythme", "Rythme", "Pas de ventre mou, pas d'épisodes de remplissage."], ["accroche", "Accroche", "Les deux premiers épisodes donnent-ils envie de continuer ?"], ["suspense", "Suspense", "Twists et cliffhangers qui obligent à lancer le suivant."], ["emotion", "Émotion", "Le compteur de mouchoirs."], ["realisation", "Réalisation", "Image, mise en scène, lumière."], ["decors", "Décors et costumes", "Les tenues, les lieux, l'époque."], ["rewatch", "Envie de revoir", "Le relancerais-tu demain depuis le début ?"]];
const customCrit = () => (Array.isArray(S.meta?.custom) ? S.meta.custom : []).map(c => [c.k, c.l, c.d || "Critère créé par toi."]);
const ALL = C.KEYS;
const STAT = [["en_cours", "En cours"], ["vu", "Vu"], ["a_voir", "À voir"], ["pause", "En pause"], ["abandon", "Abandonné"]];
const statLabel = s => STAT.find(x => x[0] === s)?.[1] || "À voir";
// Nombre d'épisodes : celui corrigé à la main (TMDB se trompe parfois), sinon celui de TMDB.
const totEps = n => n?.extra?.ep_total || n?.drama?.episodes || null;
const avgOf = r => (r ? C.critAvg(r.crit, r.global) : null);
const critAvgOnly = r => (r ? C.critAvg(r.crit) : null);   // moyenne des critères seuls (aide à la notation)
// ---------- Univers : Dramas, Animés, Séries ----------
// Une seule appli : chaque univers a ses couleurs, ses mots, ses critères, sa liste, son classement et ses stats. Le jeu du salon reste commun.
const UNIS = {
  drama: { label: "Dramas", sing: "Drama", tag: "드라마", one: "drama", un: "un drama", many: "dramas", mine: "Mes dramas", card: "드라마", brand: "워치 앤 노트", lang: "ko", wm: "드라마" },
  anime: { label: "Animés", sing: "Animé", tag: "アニメ", one: "animé", un: "un animé", many: "animés", mine: "Mes animés", card: "アニメ", brand: "ウォッチ＆ノート", lang: "ja", wm: "アニメ" },
  serie: { label: "Séries", sing: "Série", tag: "▶", one: "série", un: "une série", many: "séries", mine: "Mes séries", card: "SÉRIE", brand: "▶ Séries", lang: "fr", wm: "S01E01" },
};
const BASES = {
  drama: BASE,
  anime: [["histoire", "Histoire"], ["persos", "Personnages"], ["animation", "Animation"], ["combats", "Combats"], ["musique", "Musique (OP / ED)"], ["emotion", "Émotion"], ["humour", "Humour"], ["rythme", "Rythme"], ["univers", "Univers"], ["fin", "Fin"]],
  serie: [["scenario", "Scénario"], ["persos", "Personnages"], ["jeu", "Jeu d'acteur"], ["rythme", "Rythme"], ["suspense", "Suspense"], ["emotion", "Émotion"], ["humour", "Humour"], ["realisation", "Réalisation"], ["dialogues", "Dialogues"], ["fin", "Fin"]],
};
const ASIA = ["KR", "CN", "JP", "TW", "TH", "HK", "PH", "SG", "MY", "VN", "ID"];
// Type d'un titre : celui choisi à la main, sinon d'après TMDB (animation → Animés ; pays d'Asie → Dramas ; sinon Séries).
function detectKind(d) {
  if (!d) return "drama";
  if (d.anim || (d.genres || []).some(g => /^animation$/i.test(g))) return "anime";
  if (!d.country || ASIA.includes(d.country)) return "drama";
  return "serie";
}
const kindOf = n => (UNIS[n?.extra?.kind] ? n.extra.kind : n?.drama?.kind && UNIS[n.drama.kind] ? n.drama.kind : detectKind(n?.drama));
const kindOfId = id => { const n = S.notes.get(Number(id)); return n ? kindOf(n) : detectKind(dramaOf(Number(id)) || S.index?.find(x => x.tmdb_id === Number(id))?.drama); };
let UNI = "drama";   // lu dans ce navigateur juste après « store »
const U = () => UNIS[UNI];
const ALLCRIT = (() => { const m = new Map(); for (const c of [...BASES.drama, ...BASES.anime, ...BASES.serie, ...EXTRA]) if (!m.has(c[0])) m.set(c[0], c); return [...m.values()]; })();
// Critères de la fiche : ceux de l'univers, ceux cochés en plus, et ceux déjà notés ailleurs (pour ne rien cacher).
const activeCrit = (kind = UNI, crit = {}) => {
  const base = BASES[kind] || BASE, keys = new Set(base.map(b => b[0]));
  const extra = [...EXTRA, ...customCrit()].filter(x => (S.meta?.extras || []).includes(x[0]) && !keys.has(x[0]));
  extra.forEach(x => keys.add(x[0]));
  const orphans = Object.keys(crit || {}).filter(k => !keys.has(k) && num(crit[k])).map(k => [k, critLabel(k)]);
  return [...base, ...extra, ...orphans];
};
const critLabel = k => [...ALLCRIT, ...customCrit()].find(x => x[0] === k)?.[1] || k;

// ---------- état ----------
const S = { user: null, profile: null, meta: { extras: [] }, notes: new Map(), salons: [], names: new Map(), published: [], guesses: [], index: [], sharedTiers: [], version: 1, loaded: false };
const v2 = () => S.version >= 2, v3 = () => S.version >= 3, v4 = () => S.version >= 4, v7 = () => S.version >= 7, v8 = () => S.version >= 8;
const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} } };
if (UNIS[store.get("dn-uni")]) UNI = store.get("dn-uni");
const salon = () => S.salons.find(s => s.id === store.get("dn-salon")) || S.salons[0] || null;
const memberIds = s => (s?.members || []).map(m => m.user_id);
const nameOf = id => (id === S.user?.id ? "Toi" : dispName(id));
// ---------- mode pari : qui peut voir quoi (même règle que can_see_pub() dans schema.sql) ----------
const sharedSalons = uid => S.salons.filter(s => memberIds(s).includes(uid) && memberIds(s).includes(S.user.id));
const betOnWith = uid => { const ss = sharedSalons(uid); return !ss.length || ss.every(s => s.bet_mode !== false); };
const myGuess = (t, id) => S.guesses.find(g => g.user_id === S.user.id && g.target_id === t && g.tmdb_id === id);
const revealedBy = (u, t, id) => S.guesses.find(g => g.user_id === u && g.target_id === t && g.tmdb_id === id && g.revealed_at);
const canSee = p => p.user_id === S.user.id || !betOnWith(p.user_id) || !!revealedBy(S.user.id, p.user_id, p.tmdb_id);
const visPub = () => S.published.filter(canSee);
const myPub = () => new Map(S.published.filter(p => p.user_id === S.user.id).map(p => [p.tmdb_id, p]));
const pubOf = uid => new Map(visPub().filter(p => p.user_id === uid).map(p => [p.tmdb_id, p]));
const idxOf = uid => new Map(S.index.filter(p => p.user_id === uid).map(p => [p.tmdb_id, p]));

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
  if (!d?.poster && window.DNCards) return window.DNCards.card(d, "poster");
  const [a, b] = PAL[hash(d?.title || "") % PAL.length];
  return `<span class="poster" style="--c1:${a};--c2:${b}">${d?.poster ? `<img src="https://image.tmdb.org/t/p/${size}${esc(d.poster)}" alt="" loading="lazy">` : `<b>${esc(d?.title || "")}</b>`}</span>`;
}
// Petite carte illustrée au-dessus des écrans vides.
const EMPTY_PAL = [["#d4224c", "#8f1636"], ["#2f7f6f", "#1f4c44"], ["#ec5577", "#b31b3f"]];
const emptyArt = m => (window.DNCards ? window.DNCards.tile(m, EMPTY_PAL[hash(m) % 3], "", "etile") : "");
const dramaOf = id => S.notes.get(id)?.drama || S.index.find(p => p.tmdb_id === id)?.drama || null;

// ---------- chargement ----------
async function loadAll() {
  const d = await API.loadAll();
  S.profile = d.profile || { name: "" }; S.meta = d.meta || { extras: [] };
  S.notes = new Map((d.notes || []).map(n => [n.tmdb_id, { ...n, global: n.global == null ? null : Number(n.global) }]));
  S.base = new Map([...S.notes].map(([k, v]) => [k, structuredClone(v)]));   // dernier état connu du serveur (pour n'envoyer que les changements)
  S.salons = d.salons || []; S.names = new Map((d.profiles || []).map(p => [p.id, p.name]));
  S.published = (d.published || []).map(p => ({ ...p, global: p.global == null ? null : Number(p.global) }));
  S.guesses = (d.guesses || []).map(g => ({ ...g, value: g.value == null ? null : Number(g.value), real: g.real == null ? null : Number(g.real) }));
  S.version = d.version || 1;
  S.index = d.index || S.published.map(p => ({ user_id: p.user_id, tmdb_id: p.tmdb_id, drama: p.drama, published_at: p.published_at }));
  S.sharedTiers = d.sharedTiers || []; S.votes = d.votes || []; S.myCode = d.myCode || null; S.progress = d.progress || [];
  for (const n of S.notes.values()) n.extra = n.extra || {};
  S.loaded = true;
  window.dispatchEvent(new Event("dn-loaded"));
}
async function refresh() {
  if (!S.user || document.querySelector("dialog[open]")) return;
  try { await loadAll(); $("netbar").hidden = true; await flushUnsent(); render(); } catch { $("netbar").textContent = "Hors ligne : les dernières données s'affichent."; $("netbar").hidden = false; }
}

// ---------- navigation ----------
const VIEWS = ["classement", "liste", "ensemble", "stats", "plus"];
function view() { const h = location.hash.slice(1); return VIEWS.includes(h) ? h : "classement"; }
// Connectée, on peut revoir la page d'accueil (#accueil) : ses boutons ramènent alors à l'appli.
function landingMode(on) {
  $("landing").hidden = !on; $("app").hidden = on;
  const go = "Ouvrir mon appli";
  $("startBtn").textContent = on ? go : "Commencer, c'est gratuit";
  document.querySelectorAll(".js-start").forEach(b => (b.textContent = on ? go : "Commencer, c'est gratuit"));
  $("recOpen").hidden = on;
  if (on) { $("loginMsg").textContent = `Tu es connecté·e, ${firstName(S.profile?.name)}.`; $("loginMsg").className = ""; }
  else if (/^Tu es connecté·e/.test($("loginMsg").textContent)) $("loginMsg").textContent = "Ni e-mail ni mot de passe. Ton prénom suffit.";
}
// Couleurs, mots et sélecteur de l'univers en cours.
function applyUni() {
  const u = U(), root = document.documentElement; root.dataset.uni = UNI; globalThis.DN_CARD_TAG = u.card;
  const hk = document.querySelector("#app .top .hk"); if (hk) hk.textContent = u.wm;
  const bs = document.querySelector("#app .brand span"); if (bs) { bs.textContent = u.brand; bs.lang = u.lang; }
  const tab = document.querySelector('.tabs a[data-tab="liste"]'); if (tab && tab.lastChild?.nodeType === 3) tab.lastChild.textContent = u.mine;
  document.querySelectorAll("#uniSw [data-uni]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.uni === UNI)));
  $("aT").textContent = "Ajouter " + u.un; $("aQ").placeholder = `Titre ${UNI === "serie" ? "de la série" : UNI === "anime" ? "de l'animé" : "du drama"} (français ou original)`; $("aQ").setAttribute("aria-label", "Rechercher " + u.un);
}
document.addEventListener("click", e => {
  const b = e.target.closest("#uniSw [data-uni]"); if (!b || b.dataset.uni === UNI) return;
  UNI = b.dataset.uni; store.set("dn-uni", UNI); tierSel = null; listQ = ""; listP = ""; listG = ""; rankQ = ""; rankG = "";
  render(); scrollTo({ top: 0, behavior: "smooth" });
});
function render() {
  if (!S.loaded) return;
  applyUni();
  if (location.hash === "#accueil") { landingMode(true); return; }
  landingMode(false);
  const v = view();
  for (const x of VIEWS) $("v-" + x).hidden = x !== v;
  document.querySelectorAll(".tabs a").forEach(a => { if (a.dataset.tab === v) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
  const s = salon(), mine = v === "liste"; { const top = document.querySelector("#app .top"); if (top) { if (!mine && s?.color) top.style.setProperty("--sc", s.color); else top.style.removeProperty("--sc"); } } { const n = memberIds(s).length, nm = S.profile?.name; $("hsub").textContent = mine ? "Tes notes, rien qu'à toi." : s ? `${n} membre${n > 1 ? "s" : ""}${s.bet_mode !== false && v2() ? " · mode pari" : ""}${nm ? ` · Bonjour ${nm} !` : ""}` : nm ? `Bonjour ${nm} ! Tes notes, rien qu'à toi.` : ""; $("hme").hidden = !mine; $("hme").textContent = nm ? `Le carnet de ${nm}` : "Mon carnet"; } $("salonPick").hidden = mine; $("salonPick").textContent = s ? s.name : "+ Créer ou rejoindre un salon"; $("salonPick").classList.toggle("none", !s);
  for (const x of S.salons) { const m = (x.members || []).find(m => m.user_id === S.user.id), k = "dn-added-" + x.id; if (m?.added_by && m.added_by !== S.user.id && !store.get(k)) { store.set(k, "1"); setTimeout(() => toast(`${nameOf(m.added_by)} t'a ajouté·e au salon « ${x.name} ».`, () => { store.set("dn-salon", x.id); location.hash = "plus"; }, "Voir"), 900); break; } }
  const pv = pendingVotes(); document.querySelector('.tabs a[data-tab="ensemble"]')?.classList.toggle("dot", pv.length > 0);
  for (const x of pv) { const k = "dn-votetoast-" + x.id + "-" + votesOf(x).length; if (!sessionStorage.getItem(k)) { try { sessionStorage.setItem(k, "1"); } catch {} setTimeout(() => toast(`« ${x.name} » : proposition de couper le mode pari. Ta réponse ?`, () => { store.set("dn-salon", x.id); location.hash = "ensemble"; render(); }, "Répondre"), 600); break; } }
  ({ classement: renderRank, liste: renderList, ensemble: renderDuo, stats: renderStats, plus: renderPlus })[v]();
}
window.addEventListener("hashchange", () => { render(); window.scrollTo(0, 0); });

// ---------- Classement ----------
let rankMode = store.get("dn-rank") || "salon", rankQ = "", rankG = "";
const genresOf = d => d?.genres || [];
function rankItems(mode) {
  if (mode === "moi" || !salon()) {
    return C.rankWithTies([...S.notes.values()].filter(n => !n.extra?.trashed_at && kindOf(n) === UNI).map(n => ({ id: n.tmdb_id, d: n.drama, avg: avgOf(n), global: n.global, title: n.drama?.title || "", nc: Object.values(n.crit || {}).filter(num).length })).filter(x => x.avg != null));
  }
  const ids = memberIds(salon()), by = new Map();
  for (const p of visPub()) if (ids.includes(p.user_id) && kindOf(p) === UNI) { const a = avgOf(p); if (a == null) continue; const e = by.get(p.tmdb_id) || { id: p.tmdb_id, d: p.drama, avgs: [], gl: [] }; e.avgs.push(a); if (num(p.global)) e.gl.push(p.global); by.set(p.tmdb_id, e); }
  const mean = a => a.reduce((s, x) => s + x, 0) / a.length;
  return C.rankWithTies([...by.values()].map(e => ({ ...e, avg: mean(e.avgs), global: e.gl.length ? mean(e.gl) : null, title: e.d?.title || "", n: e.avgs.length, hidden: hiddenFor(e.id).length })));
}
// Notes de mon salon que le mode pari me cache encore, pour un drama (ou toutes).
function hiddenFor(id) {
  const ids = memberIds(salon());
  return S.index.filter(p => ids.includes(p.user_id) && p.user_id !== S.user.id && (id == null || p.tmdb_id === id) && !canSee(p));
}
// « Il y a un an » : un drama fini (ou revu) il y a un an, à trois jours près.
function oneYearAgo() {
  const t = new Date(); t.setFullYear(t.getFullYear() - 1); const lo = t - 3 * 864e5, hi = +t + 3 * 864e5, out = [];
  for (const n of S.notes.values()) {
    if (n.extra?.trashed_at) continue;
    const at = n.seen_at ? Date.parse(n.seen_at) : NaN;
    if (n.status === "vu" && at >= lo && at <= hi && !n.extra?.seen_approx) out.push({ n, at, rew: false });
    for (const r of n.extra?.rewatches || []) { const x = Date.parse(r); if (x >= lo && x <= hi) out.push({ n, at: x, rew: true }); }
  }
  return out.sort((a, b) => Math.abs(a.at - t) - Math.abs(b.at - t));
}
function oneYearCard() {
  if (store.get("dn-oy") === new Date().toDateString()) return "";
  const l = oneYearAgo(); if (!l.length) return "";
  const { n, at, rew } = l[0], a = avgOf(n);
  return `<div class="card oy"><button type="button" class="oyp" data-open="${n.tmdb_id}" aria-label="Ouvrir ${esc(n.drama?.title)}">${poster(n.drama)}</button><div><small>Il y a un an · ${new Date(at).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })}</small><b>Tu ${rew ? "revoyais" : "finissais"} « ${esc(n.drama?.title)} »</b><span class="hint">${a != null ? `Ta note : ${fmt(a)}` : "Pas encore noté"}${l.length > 1 ? ` · et ${l.length - 1} autre${l.length > 2 ? "s" : ""} cette semaine-là` : ""}</span></div><button type="button" class="x" data-oyclose aria-label="Masquer pour aujourd'hui">✕</button></div>`;
}
function renderRank() {
  const s = salon(), mode = rankMode === "tier" ? "tier" : s ? rankMode : "moi";
  const seg = `<div class="seg rseg" role="group" aria-label="Quel classement">${s ? `<button type="button" data-rank="salon" aria-pressed="${mode === "salon"}" title="${esc(s.name)}">Le salon</button>` : ""}<button type="button" data-rank="moi" aria-pressed="${mode === "moi"}">Mes notes</button><button type="button" data-rank="tier" aria-pressed="${mode === "tier"}">Tier list</button></div>`;
  if (mode === "tier") { $("v-classement").innerHTML = `<h2 class="vt">Classement</h2>${seg}${tierView()}`; return; }
  const all = rankItems(mode);
  const genres = [...new Set(all.flatMap(x => genresOf(x.d)))].sort((a, b) => a.localeCompare(b, "fr"));
  const items = all.filter(x => (!rankQ || foldT(x.title + " " + (x.d?.original || "")).includes(foldT(rankQ))) && (!rankG || genresOf(x.d).includes(rankG)));
  let body;
  if (!all.length) body = mode === "salon"
    ? `<div class="empty">${emptyArt("fan")}<h3>Rien de mis en commun pour l'instant</h3><p>Note un drama, puis touche « Mettre en commun » dans sa fiche : il apparaîtra ici pour tout le salon.</p><button class="btn" data-go="liste">Aller à mes dramas</button></div>`
    : `<div class="empty">${emptyArt("crown")}<h3>Ton classement est vide</h3><p>Ajoute ${U().un} que tu as vu${UNI === "serie" ? "e" : ""} et donne-lui ta note.</p><button class="btn gold" data-add>+ Ajouter ${U().un}</button></div>`;
  else {
    const filters = all.length > 5 ? `<div class="filters"><input class="search" id="rankQ" type="search" placeholder="Chercher dans le classement" value="${esc(rankQ)}" aria-label="Chercher dans le classement">${genres.length > 1 ? `<select id="rankG" aria-label="Filtrer par genre"><option value="">Tous les genres</option>${genres.map(g => `<option ${g === rankG ? "selected" : ""}>${esc(g)}</option>`).join("")}</select>` : ""}</div>` : "";
    const top = items.slice(0, 3), filtered = rankQ || rankG;
    body = filters + (items.length >= 3 && !filtered ? `<div class="podium">${top.map((x, i) => `<button type="button" class="pod p${i + 1}" data-open="${x.id}">${poster(x.d, "w342")}<div class="m">${fmt(x.avg)}</div><div class="tt">${esc(x.title)}</div></button>`).join("")}</div>` : "")
      + (items.length ? `<ul class="list">${items.map(x => `<li><button type="button" class="item" data-open="${x.id}"><span class="rk ${x.rank <= 3 ? "r" + x.rank : ""}">${x.rank}${x.tie ? "<small>=</small>" : ""}</span>${poster(x.d)}<span><span class="t">${esc(x.title)}</span><span class="s">${mode === "salon" ? `${x.n} avis${x.hidden ? ` · ${x.hidden} carte${x.hidden > 1 ? "s" : ""} à retourner` : ""}` : statLabel(S.notes.get(x.id)?.status) + (x.nc != null && x.nc < 3 ? ` · <span class="fragile">noté sur ${x.nc} critère${x.nc > 1 ? "s" : ""}</span>` : "")}</span></span><span class="score">${fmt(x.avg)}</span></button></li>`).join("")}</ul>` : `<p class="hint">Aucun drama ne correspond.</p>`);
  }
  // Mode pari : les dramas dont les notes sont encore cachées.
  if (mode === "salon" && s) {
    const shown = new Set(all.map(x => x.id)), hid = new Map();
    for (const p of hiddenFor()) if (!shown.has(p.tmdb_id)) hid.set(p.tmdb_id, (hid.get(p.tmdb_id) || { d: p.drama, n: 0 })), hid.get(p.tmdb_id).n++;
    if (hid.size) body += `<h3 class="group">🃏 Notes cachées par le mode pari · ${hid.size}</h3><p class="hint">Retourne la carte dans Le salon (avec ou sans pari) pour voir ces notes.</p><ul class="list">${[...hid].map(([id, h]) => `<li><button type="button" class="item norank" data-go="ensemble">${poster(h.d)}<span><span class="t">${esc(h.d?.title)}</span><span class="s">${h.n} note${h.n > 1 ? "s" : ""} à découvrir</span></span><span class="score">?</span></button></li>`).join("")}</ul>`;
  }
  const keep = document.activeElement?.id === "rankQ";
  $("v-classement").innerHTML = `<h2 class="vt">Classement</h2>${oneYearCard()}${seg}${!s ? `<div class="card"><b>Envie de comparer ?</b> Crée un salon ou rejoins celui d'un·e ami·e pour un classement commun. <div class="row"><button class="btn small gold" data-salons="create">Créer un salon</button><button class="btn small" data-salons="join">J'ai une clé</button></div></div>` : ""}${body}`;
  if (keep) { const i = $("rankQ"); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }
}
document.addEventListener("input", e => { if (e.target.id === "rankQ") { rankQ = e.target.value; renderRank(); } });
document.addEventListener("change", e => { if (e.target.id === "rankG") { rankG = e.target.value; renderRank(); } });

// ---------- Mes dramas ----------
let listQ = "", listP = "", listG = "", listSort = store.get("dn-sort2") || "note";
const foldT = s => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const liveNotes = () => [...S.notes.values()].filter(n => !n.extra?.trashed_at);
const uniNotes = () => liveNotes().filter(n => kindOf(n) === UNI);
const SORTS = [["recent", "Récents"], ["titre", "Titre"], ["note", "Note"], ["annee", "Année"]];
function sortNotes(g) {
  const by = { recent: (a, b) => String(b.updated_at).localeCompare(String(a.updated_at)), titre: (a, b) => String(a.drama?.title).localeCompare(String(b.drama?.title), "fr"),
    note: (a, b) => (avgOf(b) ?? -1) - (avgOf(a) ?? -1) || String(a.drama?.title).localeCompare(String(b.drama?.title), "fr"), annee: (a, b) => (b.drama?.year || 0) - (a.drama?.year || 0) }[listSort] || (() => 0);
  return g.sort(by);
}
// « En cours » : le dernier regardé en premier. Ailleurs : les coups de cœur en tête.
const watchedAt = n => n.extra?.ep_at || n.updated_at || "";
function orderFor(st, g) { if (st === "en_cours") return g.sort((a, b) => String(watchedAt(b)).localeCompare(String(watchedAt(a)))); const r = sortNotes(g); return [...r.filter(n => n.extra?.fav), ...r.filter(n => !n.extra?.fav)]; }
const STALE = 21 * 864e5;
let epAsk = null, listFav = false;
let listSt = store.get("dn-liststatus") || "", listView = store.get("dn-listview") || "liste", searchOpen = false;
// Épisodes déjà diffusés (TMDB), gardés dans ce navigateur 12 h : sert au badge « nouvel épisode ».
const airedCache = () => { try { return JSON.parse(localStorage.getItem("dn-aired") || "{}"); } catch { return {}; } };
let airedBusy = false;
async function refreshAired(list) {
  if (airedBusy) return; const c = airedCache(), old = list.filter(n => !c[n.tmdb_id] || Date.now() - c[n.tmdb_id].at > 12 * 36e5).slice(0, 12);
  if (!old.length) return; airedBusy = true;
  try {
    await Promise.all(old.map(async n => { try { const d = await API.tmdbDetails(n.tmdb_id); c[n.tmdb_id] = { aired: d.aired ?? null, next: d.next_air || null, total: d.episodes || null, at: Date.now() }; } catch {} }));
    try { localStorage.setItem("dn-aired", JSON.stringify(c)); } catch {}
  } finally { airedBusy = false; }
  if (location.hash.slice(1) === "liste" || !location.hash) renderList();
}
// Durée d'un épisode (minutes) : celle de TMDB, gardée dans ce navigateur ; 60 min si inconnue.
const rtCache = () => { try { return JSON.parse(localStorage.getItem("dn-rt") || "{}"); } catch { return {}; } };
let rtBusy = false;
async function fillRuntimes(list) {
  if (rtBusy) return; const c = rtCache(), todo = list.filter(n => !n.drama?.runtime && c[n.tmdb_id] === undefined).slice(0, 15); if (!todo.length) return; rtBusy = true;
  try { await Promise.all(todo.map(async n => { try { const d = await API.tmdbDetails(n.tmdb_id); c[n.tmdb_id] = d.runtime || 0; } catch {} })); try { localStorage.setItem("dn-rt", JSON.stringify(c)); } catch {} } finally { rtBusy = false; }
  if (view() === "liste") renderList();
}
const runtimeOf = n => n.drama?.runtime || rtCache()[n.tmdb_id] || 60;
function watchTime(live) {
  const min = live.reduce((t, n) => t + (n.status === "vu" ? (totEps(n) || n.ep || 0) : (n.ep || 0)) * runtimeOf(n), 0), h = Math.round(min / 60);
  return h >= 200 ? { v: `${Math.round(h / 24)} jours`, l: `de visionnage · ${h.toLocaleString("fr-FR")} h` } : { v: `${h} h`, l: "de visionnage" };
}
const newEps = n => { const a = airedCache()[n.tmdb_id]?.aired; return a ? Math.max(0, a - (n.ep || 0)) : 0; };
const nextAir = n => { const d = airedCache()[n.tmdb_id]?.next; return d && new Date(d) >= new Date(new Date().toDateString()) ? new Date(d).toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" }) : ""; };
// Mes repères : note mise en commun, carte retournée par une amie.
const whoRevealed = id => S.guesses.filter(g => g.target_id === S.user.id && g.tmdb_id === id && g.revealed_at).map(g => nameOf(g.user_id));
function marks(n, small) {
  const pub = myPub().has(n.tmdb_id), rv = whoRevealed(n.tmdb_id);
  if (small) return `${pub ? `<span class="gm" title="Mis en commun" aria-label="Mis en commun">⇄</span>` : ""}${rv.length ? `<span class="gm s" title="${esc(rv.join(", "))} a retourné ta carte" aria-label="Carte retournée">✦</span>` : ""}`;
  return `${pub ? `<span class="mk">⇄ Mis en commun</span>` : ""}${rv.length ? `<span class="mk s">✦ ${esc(rv[0])}${rv.length > 1 ? ` et ${rv.length - 1} autre${rv.length > 2 ? "s" : ""}` : ""} a retourné ta carte</span>` : ""}`;
}
function renderList() {
  const live = uniNotes();
  const all = live.filter(n => (!listQ || foldT(n.drama?.title + " " + n.drama?.original).includes(foldT(listQ))) && (!listP || (n.drama?.platforms || []).includes(listP)) && (!listG || genresOf(n.drama).includes(listG)));
  const keepFocus = document.activeElement?.id === "listQ";
  let html = `<h2 class="vt">${U().mine}</h2>`;
  if (!live.length) { $("v-liste").innerHTML = html + `<div class="empty">${emptyArt("sparkle")}<h3>Bienvenue !</h3><p>Ajoute les ${U().many} que tu regardes, que tu as vus ou que tu veux voir.</p><button class="btn gold" data-add>+ Ajouter ${U().un}</button></div>`; return; }
  const nudge = secureNudge(), linked = ident().email || ident().google;
  if (nudge) html += nudge;
  else if (!linked && live.length >= 5 && !store.get("dn-keyok-" + S.user.id)) html += `<div class="card keyrem"><b>🔑 Ta clé est-elle en lieu sûr ?</b><p class="hint">Tu as déjà ${live.length} dramas. Ton compte n'a pas d'e-mail : si ce navigateur est vidé ou si tu changes de téléphone, seule ta clé de récupération permet de tout retrouver.</p><div class="row"><button type="button" class="btn small jade" data-keyok>Oui, je l'ai gardée</button><button type="button" class="btn small ghost" data-newkey>Créer une nouvelle clé</button></div></div>`;
  // petit bilan
  const vus = live.filter(n => n.status === "vu"), eps = live.reduce((t, n) => t + (n.status === "vu" ? (totEps(n) || n.ep || 0) : (n.ep || 0)), 0), notes = vus.map(avgOf).filter(x => x != null);
  html += `<div class="lkpis"><div><b>${eps.toLocaleString("fr-FR")}</b><small>épisodes vus</small></div>${(() => { const w = watchTime(live); return `<div><b>${w.v}</b><small>${w.l}</small></div>`; })()}<div><b>${notes.length ? fmt(notes.reduce((a, b) => a + b, 0) / notes.length) : "–"}</b><small>ma moyenne</small></div></div>`;
  fillRuntimes(live.filter(n => n.status === "vu" || n.ep));
  // onglets de statut (seulement ceux qui ont des dramas)
  const cnt = Object.fromEntries(STAT.map(([k]) => [k, all.filter(n => (n.status || "a_voir") === k).length]));
  const tabs = STAT.filter(([k]) => cnt[k]);
  if (!tabs.some(([k]) => k === listSt)) listSt = (cnt.en_cours ? "en_cours" : tabs[0]?.[0]) || "vu";
  const PL = { en_cours: "En cours", vu: "Vus", a_voir: "À voir", pause: "En pause", abandon: "Abandonnés" };
  const filt = (listP ? 1 : 0) + (listG ? 1 : 0) + (listFav ? 1 : 0);
  html += `<div class="lbar"><div class="stpills" role="tablist" aria-label="Statut">${tabs.map(([k]) => `<button type="button" role="tab" aria-selected="${k === listSt}" data-lst="${k}">${PL[k]} <b>${cnt[k]}</b></button>`).join("")}</div>
    <label class="lsearch">${ICO.search}<input id="listQ" type="search" placeholder="Chercher" value="${esc(listQ)}" aria-label="Chercher dans mes dramas" autocomplete="off"></label><div class="ltools"><button type="button" class="ltool wide" data-lsort>${ICO.sort}<span>${SORTS.find(([k]) => k === listSort)?.[1] || "Récents"}</span></button><button type="button" class="ltool wide${filt ? " on" : ""}" data-lfilter>${ICO.sliders}<span>${filt ? `Filtres · ${filt}` : "Filtres"}</span></button>${listSt !== "en_cours" ? `<span class="vtog" role="group" aria-label="Affichage"><button type="button" data-lview="liste" aria-pressed="${listView === "liste"}" aria-label="Liste">${ICO.list}</button><button type="button" data-lview="grille" aria-pressed="${listView === "grille"}" aria-label="Grille">${ICO.grid}</button></span>` : ""}</div></div>`;
  const g = orderFor(listSt, all.filter(n => (n.status || "a_voir") === listSt && (!listFav || n.extra?.fav)));
  const qTrim = listQ.trim(), elsewhere = qTrim && all.length > g.length;
  if (qTrim.length >= 2) html += `<button type="button" class="addq" data-addq="${esc(qTrim)}">＋ Ajouter « ${esc(qTrim)} » à mes dramas</button>`;
  if (!g.length) html += `<p class="hint">${elsewhere ? `Pas dans cet onglet, mais dans ${[...new Set(all.map(n => n.status || "a_voir"))].map(statLabel).map(l => `« ${l} »`).join(", ")}.` : qTrim ? "Pas encore dans tes dramas." : "Aucun drama ne correspond."}${filt ? ` <button type="button" class="btn link" data-lreset>Tout afficher</button>` : ""}</p>`;
  else if (listSt === "en_cours") {
    html += `<div class="eclist">${g.map(n => {
      const tot = totEps(n), ep = n.ep || 0, ne = newEps(n), na = nextAir(n), rw = n.extra?.rewatching, stale = Date.now() - new Date(watchedAt(n)).getTime() > STALE && !(n.extra?.stale_ok && Date.now() - new Date(n.extra.stale_ok).getTime() < STALE);
      return `<div class="ec" data-open="${n.tmdb_id}" role="button" tabindex="0" data-qa="${n.tmdb_id}">${poster(n.drama)}<div class="ecb"><div class="ect"><b>${esc(n.drama?.title)}</b>${ne ? `<em class="new">${ne === 1 ? "Nouvel épisode" : `${ne} épisodes à voir`}</em>` : ""}</div><small>${[rw ? "Revisionnage" : "", ...(n.drama?.platforms || []).slice(0, 1).map(esc), na ? `prochain épisode ${na}` : ""].filter(Boolean).join(" · ")}</small><div class="prog2"><i style="width:${tot ? Math.min(100, ep / tot * 100) : 0}%"></i></div><div class="ecf"><span>Épisode <b>${ep}</b>${tot ? ` sur ${tot}` : ""}</span><button type="button" class="plus1b" data-ep1="${n.tmdb_id}" aria-label="Épisode suivant de ${esc(n.drama?.title)}">+1 épisode</button></div></div>${stale && epAsk?.id !== n.tmdb_id ? `<div class="stale"><span>Pas avancé depuis 3 semaines. Toujours en cours ?</span><button type="button" class="btn small" data-stale="${n.tmdb_id}" data-ans="oui">Oui</button><button type="button" class="btn small ghost" data-stale="${n.tmdb_id}" data-ans="pause">En pause</button></div>` : ""}${epAsk?.id === n.tmdb_id ? `<div class="epask"><span>Épisode ${epAsk.ep} ?</span>${EPS.map(([e, l]) => `<button type="button" data-epq="${e}" aria-label="${l}" title="${l}">${e}</button>`).join("")}<button type="button" class="x2" data-epq="" aria-label="Plus tard">✕</button></div>` : ""}</div>`;
    }).join("")}</div>`;
    refreshAired(g);
  } else if (listView === "grille") {
    html += `<div class="dgrid">${g.map(n => { const a = avgOf(n); return `<button type="button" class="gi" data-open="${n.tmdb_id}" data-qa="${n.tmdb_id}">${poster(n.drama, "w342")}${a != null ? `<span class="gn">${fmt(a)}</span>` : ""}<span class="gms">${n.extra?.fav ? `<span class="gm f" aria-label="Coup de cœur">★</span>` : ""}${marks(n, true)}</span><small>${esc(n.drama?.title)}</small></button>`; }).join("")}</div>`;
  } else {
    html += `<ul class="list">${g.map(n => {
      const a = avgOf(n), st = n.status, why = n.extra?.why;
      const sub = `<span class="s">${[st === "vu" && n.seen_at ? new Date(n.seen_at).toLocaleDateString("fr-FR", { month: "short", year: "numeric" }) : "", ...(n.drama?.platforms || []).slice(0, 2).map(esc), n.drama?.year || ""].filter(Boolean).slice(0, 3).join(" · ")}</span>`;
      return `<li class="sw"><span class="swact" aria-hidden="true">${ICO.check}<b>Statut</b></span><div class="item norank" role="button" tabindex="0" data-open="${n.tmdb_id}" data-qa="${n.tmdb_id}">${poster(n.drama)}<span><span class="t">${n.extra?.fav ? `<span class="fav" aria-label="Coup de cœur">★</span> ` : ""}${esc(n.drama?.title)}</span>${sub}${why && st === "a_voir" ? `<span class="why">${esc(why)}</span>` : ""}${marks(n)}</span>${st === "a_voir" ? `<button type="button" class="startb" data-start="${n.tmdb_id}">Je commence</button>` : `<span class="score">${a != null ? fmt(a) : ""}${num(n.global) ? `<small class="perso" title="Ma note perso">♥ ${fmt(n.global)}</small>` : ""}</span>`}</div></li>`;
    }).join("")}</ul>`;
  }
  if (!store.get("dn-qahint") && listSt !== "en_cours" && g.length > 2) html += `<p class="hint qahint">Astuce : garde le doigt appuyé sur un drama (ou fais-le glisser vers la droite) pour changer son statut sans ouvrir sa fiche. <button type="button" class="btn link" data-qahint>Compris</button></p>`;
  $("v-liste").innerHTML = html;
  if (keepFocus) { const i = $("listQ"); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }
}
const ICO = {
  search: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>`,
  sort: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4v16M3.5 16.5L7 20l3.5-3.5M17 20V4M13.5 7.5L17 4l3.5 3.5"/></svg>`,
  sliders: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/></svg>`,
  list: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 6h12M8 12h12M8 18h12"/><circle cx="4" cy="6" r=".8"/><circle cx="4" cy="12" r=".8"/><circle cx="4" cy="18" r=".8"/></svg>`,
  grid: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/></svg>`,
  check: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>`,
};
async function startDrama(id) {
  const n = S.notes.get(id); if (!n) return; const before = { ...n };
  try { await act(() => saveNote({ ...n, status: "en_cours", ep: 0, extra: { ...n.extra, ep_at: new Date().toISOString() } })); listSt = "en_cours"; store.set("dn-liststatus", listSt); render(); toast(`C'est parti pour « ${n.drama?.title} » ! Touche +1 après chaque épisode.`, () => undoRow(before), "Annuler"); } catch {}
}
async function staleAnswer(id, ans) {
  const n = S.notes.get(id); if (!n) return; const before = { ...n };
  const row = ans === "pause" ? { ...n, status: "pause" } : { ...n, extra: { ...n.extra, stale_ok: new Date().toISOString() } };
  try { await act(() => saveNote(row)); render(); if (ans === "pause") toast(`« ${n.drama?.title} » est en pause.`, () => undoRow(before), "Annuler"); } catch {}
}
async function undoRow(before) { try { await act(() => saveNote(before), "Impossible d'annuler"); listSt = before.status || "a_voir"; store.set("dn-liststatus", listSt); render(); toast("C'est annulé."); } catch {} }
// Trier et filtrer : une seule fenêtre, pour garder l'écran léger.
function openFilters(mode = "filtres") {
  const live = uniNotes(), plats = [...new Set(live.flatMap(n => n.drama?.platforms || []))].sort(), genres = [...new Set(live.flatMap(n => genresOf(n.drama)))].sort((a, b) => a.localeCompare(b, "fr"));
  let d = $("filtDlg"); if (!d) { d = document.createElement("dialog"); d.id = "filtDlg"; d.className = "sheetdlg"; d.setAttribute("aria-labelledby", "fdT"); document.body.appendChild(d);
    d.addEventListener("click", e => { const b = e.target.closest("[data-fs],[data-fp],[data-fg],[data-fclose],[data-freset],[data-ffav]"); if (e.target === d) return d.close(); if (!b) return; const x = b.dataset;
      if (x.fs) { listSort = x.fs; store.set("dn-sort2", listSort); } if ("fp" in x) listP = x.fp === listP ? "" : x.fp; if ("fg" in x) listG = x.fg === listG ? "" : x.fg; if ("freset" in x) { listP = ""; listG = ""; listFav = false; } if ("ffav" in x) listFav = !listFav;
      if ("fclose" in x) return d.close(); renderList(); if (x.fs) return d.close(); openFilters(d.dataset.mode); }); }
  d.dataset.mode = mode;
  const chip = (attr, v, on) => `<button type="button" class="fchip" ${attr}="${esc(v)}" aria-pressed="${on}">${esc(v)}</button>`;
  const SD = { recent: "Les derniers modifiés d'abord", titre: "De A à Z", note: "Les mieux notés d'abord", annee: "Les plus récents d'abord" };
  if (mode === "tri") { d.innerHTML = `<div class="grab" aria-hidden="true"></div><div class="dhead"><h2 id="fdT">Trier par</h2><button type="button" class="x" data-fclose aria-label="Fermer">✕</button></div><div class="sortlist">${SORTS.map(([k, l]) => `<button type="button" data-fs="${k}" aria-pressed="${k === listSort}"><b>${l === "Année" ? "Année de sortie" : l}</b><small>${SD[k]}</small></button>`).join("")}</div>`; if (!d.open) d.showModal(); return; }
  d.innerHTML = `<div class="grab" aria-hidden="true"></div><div class="dhead"><h2 id="fdT">Filtres</h2><button type="button" class="x" data-fclose aria-label="Fermer">✕</button></div>
    <h3 class="fh">Coups de cœur</h3><div class="fchips"><button type="button" class="fchip" data-ffav aria-pressed="${listFav}">★ Seulement mes coups de cœur</button></div>
    ${plats.length > 1 ? `<h3 class="fh">Plateforme</h3><div class="fchips">${plats.map(x => chip("data-fp", x, x === listP)).join("")}</div>` : ""}
    ${genres.length > 1 ? `<h3 class="fh">Genre</h3><div class="fchips">${genres.map(x => chip("data-fg", x, x === listG)).join("")}</div>` : ""}
    <div class="row end">${listP || listG || listFav ? `<button type="button" class="btn ghost" data-freset>Effacer les filtres</button>` : ""}<button type="button" class="btn gold" data-fclose>Voir les dramas</button></div>`;
  if (!d.open) d.showModal();
}
// Menu rapide d'un drama (appui long, glisser vers la droite, ou clic droit).
function quickMenu(id) {
  const n = S.notes.get(Number(id)); if (!n) return;
  let d = $("qaDlg"); if (!d) { d = document.createElement("dialog"); d.id = "qaDlg"; d.className = "sheetdlg"; d.setAttribute("aria-labelledby", "qaT"); document.body.appendChild(d);
    d.addEventListener("click", async e => { if (e.target === d) return d.close(); const b = e.target.closest("[data-qst],[data-qnote],[data-qtrash],[data-qclose],[data-qfav]"); if (!b) return; const id = Number(d.dataset.id), n = S.notes.get(id); d.close(); if (!n) return;
      if (b.dataset.qfav != null && "qfav" in b.dataset) { const on = !n.extra?.fav; try { await act(() => saveNote({ ...n, extra: { ...n.extra, fav: on } })); render(); toast(on ? `★ « ${n.drama.title} » est dans tes coups de cœur.` : "Retiré de tes coups de cœur."); } catch {} return; }
      if (b.dataset.qst) { const before = { ...n }; const st = b.dataset.qst; const row = { ...n, status: st, ...(st === "vu" ? finishRow(n) : {}), ...(st === "en_cours" && n.status === "vu" ? { extra: { ...n.extra, rewatching: true }, ep: 0 } : {}) }; try { await act(() => saveNote(row)); listSt = st; store.set("dn-liststatus", st); render(); toast(`« ${n.drama.title} » : ${statLabel(st).toLowerCase()}.`, () => undoRow(before), "Annuler"); } catch {} }
      if ("qnote" in b.dataset) openFiche(id);
      if ("qtrash" in b.dataset) trashNote(id); }); }
  d.dataset.id = n.tmdb_id;
  d.innerHTML = `<div class="grab" aria-hidden="true"></div><div class="qahead">${poster(n.drama)}<div><h2 id="qaT">${esc(n.drama?.title)}</h2><small>${statLabel(n.status || "a_voir")}${avgOf(n) != null ? ` · ma moyenne ${fmt(avgOf(n))}` : ""}${num(n.global) ? ` · ♥ ${fmt(n.global)}` : ""}</small></div></div>
    <h3 class="fh">Passer en</h3><div class="fchips">${STAT.filter(([k]) => k !== (n.status || "a_voir")).map(([k, l]) => `<button type="button" class="fchip" data-qst="${k}">${k === "en_cours" && n.status === "vu" ? "Je le revois" : l}</button>`).join("")}</div>
    <button type="button" class="fchip favb" data-qfav aria-pressed="${!!n.extra?.fav}">${n.extra?.fav ? "★ Coup de cœur" : "☆ Ajouter à mes coups de cœur"}</button>
    <div class="qarow"><button type="button" class="btn" data-qnote>${avgOf(n) != null ? "Changer mes notes" : "Noter"}</button><button type="button" class="btn link danger" data-qtrash>Mettre à la corbeille</button></div>`;
  if (!d.open) d.showModal();
}
async function trashNote(id) {
  const n = S.notes.get(id); if (!n) return; const title = n.drama?.title, pubd = myPub().has(id);
  if (!v2()) { openFiche(id); return; }
  if (pubd && !(await ask("Mettre à la corbeille ?", `« ${title} » sera aussi retiré de la mise en commun. Tu pourras le récupérer depuis Plus › Corbeille.`, "Mettre à la corbeille"))) return;
  try { if (pubd) { await act(() => API.unpublish(id), "Retrait impossible"); dropPub(id); } await act(() => saveNote({ ...n, extra: { ...n.extra, trashed_at: new Date().toISOString() } }), "Impossible de mettre à la corbeille"); render(); toast(`« ${title} » est dans la corbeille.`, () => restoreTrash(id), "Annuler"); } catch {}
}
// Gestes : appui long (450 ms) ou glisser vers la droite (70 px) → menu rapide.
{
  let st = null, timer = null, el = null, done = false;
  const reset = () => { clearTimeout(timer); if (el) { el.style.transform = ""; el.closest(".sw")?.classList.remove("swiping"); } st = el = null; };
  document.addEventListener("pointerdown", e => { const t = e.target.closest("#v-liste [data-qa]"); if (!t || e.target.closest("[data-ep1]") || e.button > 0) return; el = t; st = { x: e.clientX, y: e.clientY }; done = false;
    timer = setTimeout(() => { done = true; navigator.vibrate?.(15); quickMenu(t.dataset.qa); reset(); }, 450); });
  document.addEventListener("pointermove", e => { if (!st || !el) return; const dx = e.clientX - st.x, dy = e.clientY - st.y;
    if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) return reset();
    if (Math.abs(dx) > 8) clearTimeout(timer);
    if (dx > 8 && el.closest(".sw")) { el.closest(".sw").classList.add("swiping"); el.style.transform = `translateX(${Math.min(dx, 100)}px)`; if (dx > 70 && !done) { done = true; const id = el.dataset.qa; reset(); quickMenu(id); } } }, { passive: true });
  for (const ev of ["pointerup", "pointercancel"]) document.addEventListener(ev, reset);
  document.addEventListener("click", e => { if (done && e.target.closest("#v-liste [data-qa]")) { e.stopPropagation(); e.preventDefault(); done = false; } }, true);
  document.addEventListener("contextmenu", e => { const t = e.target.closest("#v-liste [data-qa]"); if (t) { e.preventDefault(); quickMenu(t.dataset.qa); } });
}
document.addEventListener("click", e => {
  const q = e.target.closest("#v-liste [data-epq]");
  if (q) { e.stopPropagation(); const a = epAsk; epAsk = null; if (a && q.dataset.epq) { const n = S.notes.get(a.id); if (n) { const eps = { ...(n.extra?.eps || {}) }; eps[a.ep] = { ...(eps[a.ep] || {}), e: q.dataset.epq }; saveNote({ ...n, extra: { ...n.extra, eps } }).then(() => { renderList(); toast(`Épisode ${a.ep} : ${q.dataset.epq} noté.`); }).catch(() => toast("Pas enregistré, réessaie.")); } } renderList(); return; }
  const b = e.target.closest("#v-liste [data-addq],#v-liste [data-start],#v-liste [data-stale],#v-liste [data-lst],#v-liste [data-lview],#v-liste [data-lsearch],#v-liste [data-lfilter],#v-liste [data-lsort],#v-liste [data-lreset],#v-liste [data-qahint]"); if (!b) return; const x = b.dataset;
  if (x.lst) { listSt = x.lst; store.set("dn-liststatus", listSt); }
  if (x.addq) return openAdd(x.addq);
  if (x.start) return startDrama(Number(x.start));
  if (x.stale) return staleAnswer(Number(x.stale), x.ans);
  if (x.lview) { listView = x.lview; store.set("dn-listview", listView); }
  if ("lsearch" in x) { searchOpen = !(searchOpen || listQ); if (!searchOpen) listQ = ""; }
  if ("lfilter" in x) return openFilters();
  if ("lsort" in x) return openFilters("tri");
  if ("lreset" in x) { listQ = ""; listP = ""; listG = ""; listFav = false; searchOpen = false; }
  if ("qahint" in x) store.set("dn-qahint", "1");
  renderList();
});
document.addEventListener("input", e => { if (e.target.id === "listQ") { listQ = e.target.value; renderList(); } });

// Écrit une note (avec mise à jour immédiate de l'écran) ; en cas d'échec, l'écran revient en arrière.
// La course : je partage (si je l'ai choisi) l'épisode où j'en suis dans mes dramas en cours.
const shareProg = () => v7() && !!S.meta?.prefs?.progress;
function progRow(n) { return { tmdb_id: n.tmdb_id, ep: n.ep || 0, total: totEps(n) || null, title: (n.drama?.title || "").slice(0, 200), poster: (n.drama?.poster || "").slice(0, 200) || null }; }
function syncProgress(n) {
  if (!shareProg() || !n) return;
  const live = n.status === "en_cours" && !n.extra?.trashed_at;
  const mine = S.progress.filter(r => r.user_id === S.user.id);
  if (live) { S.progress = mine.filter(r => r.tmdb_id !== n.tmdb_id).concat({ ...progRow(n), user_id: S.user.id, updated_at: new Date().toISOString() }).concat(S.progress.filter(r => r.user_id !== S.user.id)); API.putProgress([progRow(n)]).catch(() => {}); }
  else if (mine.some(r => r.tmdb_id === n.tmdb_id)) { S.progress = S.progress.filter(r => !(r.user_id === S.user.id && r.tmdb_id === n.tmdb_id)); API.dropProgress([n.tmdb_id]).catch(() => {}); }
}
async function setShareProg(on) {
  const prefs = { ...(S.meta?.prefs || {}), progress: on };
  try {
    await act(() => API.saveMeta({ prefs }), "Réglage impossible"); S.meta = { ...S.meta, prefs };
    if (on) { const rows = liveNotes().filter(n => n.status === "en_cours").map(progRow); await API.putProgress(rows); }
    else await API.dropProgress();
    await loadAll(); render(); toast(on ? "Ta progression est partagée avec tes salons." : "Ta progression n'est plus partagée.");
  } catch {}
}
async function saveNote(row, patch) {
  const before = S.notes.get(row.tmdb_id);
  // Version 11 : on n'envoie que ce que la personne a changé ; un autre téléphone ne se fait plus écraser.
  const p = patch || (before ? noteDiff(clean(before), clean({ ...before, ...row })) : null);
  S.notes.set(row.tmdb_id, { ...before, ...row, updated_at: new Date().toISOString() });
  try {
    let r = null;
    if (p && S.version >= 11) { if (!Object.keys(p).length) return before; r = await API.patchNote(row.tmdb_id, p); }
    if (!r) r = await API.saveNote(clean(S.notes.get(row.tmdb_id)));
    const fixed = { ...r, global: r.global == null ? null : Number(r.global), extra: r.extra || row.extra || {} };
    S.notes.set(r.tmdb_id, fixed); (S.base ||= new Map()).set(r.tmdb_id, structuredClone(fixed)); syncProgress(fixed); return r;
  }
  catch (e) {
    // Pas de réseau : on garde la note ici et on l'enverra dès que possible (rien n'est perdu).
    if (isNetErr(e)) { unsentPut(clean(S.notes.get(row.tmdb_id)), p); offlineMode(true); return { queued: true }; }
    if (before) S.notes.set(row.tmdb_id, before); else S.notes.delete(row.tmdb_id); throw e;
  }
}
// Ce qui diffère entre deux versions d'une fiche (critères, champs, épisodes) ; null = effacé.
function noteDiff(a, b) {
  const p = {}, same = (x, y) => JSON.stringify(x ?? null) === JSON.stringify(y ?? null);
  const objDiff = (x = {}, y = {}) => { const d = {}; for (const k of new Set([...Object.keys(x || {}), ...Object.keys(y || {})])) if (!same(x?.[k], y?.[k])) d[k] = y?.[k] ?? null; return d; };
  const c = objDiff(a.crit, b.crit); if (Object.keys(c).length) p.crit = c;
  for (const k of ["global", "status", "ep", "seen_at"]) if (!same(a[k] ?? null, b[k] ?? null)) p[k] = b[k] ?? null;
  if (!same(a.drama, b.drama)) p.drama = b.drama || {};
  if ("extra" in b) {
    const ea = { ...(a.extra || {}) }, eb = { ...(b.extra || {}) }, epa = ea.eps || {}, epb = eb.eps || {}; delete ea.eps; delete eb.eps;
    const e = objDiff(ea, eb), ep = objDiff(epa, epb); if (Object.keys(ep).length) e.eps = ep; if (Object.keys(e).length) p.extra = e;
  }
  return p;
}
function applyPatch(n, p) {
  if (!p) return {}; const o = {}, strip = x => Object.fromEntries(Object.entries(x).filter(([, v]) => v != null));
  if (p.crit) o.crit = strip({ ...(n.crit || {}), ...p.crit });
  for (const k of ["drama", "global", "status", "ep", "seen_at"]) if (k in p) o[k] = p[k];
  if (p.extra) { const { eps, ...rest } = p.extra; o.extra = strip({ ...(n.extra || {}), ...rest }); if (eps) o.extra.eps = strip({ ...(n.extra?.eps || {}), ...eps }); }
  return o;
}
function isNetErr(e) { return !navigator.onLine || /failed to fetch|networkerror|load failed|network request failed|fetch|timeout|réseau/i.test(String(e?.message || e)); }
let retryT = null;
function offlineMode(on) {
  const b = $("netbar");
  if (on) { b.hidden = false; b.textContent = "Pas de réseau : tes notes sont gardées sur ce téléphone et partiront dès le retour de la connexion."; if (!retryT) retryT = setInterval(retryUnsent, 30000); }
  else if (retryT) { clearInterval(retryT); retryT = null; }
}
async function retryUnsent() {
  if (!S.user || !navigator.onLine) return;
  const left = () => Object.keys(unsentAll()).filter(k => k.startsWith(S.user.id + ":")).length;
  if (!left()) { offlineMode(false); return; }
  await flushUnsent();
  if (!left()) { offlineMode(false); $("netbar").hidden = true; toast("Connexion revenue : tes notes sont enregistrées ✓"); render(); }
}
window.addEventListener("online", () => setTimeout(retryUnsent, 800));
const clean = n => ({ tmdb_id: n.tmdb_id, drama: n.drama || {}, crit: n.crit || {}, global: n.global ?? null, status: n.status || "a_voir", ep: n.ep ?? null, seen_at: n.seen_at || null, ...(v2() ? { extra: n.extra || {} } : {}) });
const EMO = [["😍", "Coup de cœur"], ["😂", "Drôle"], ["😢", "Émouvant"], ["😱", "Choc"], ["😴", "Ennuyeux"], ["😡", "Agaçant"]];
// Ressenti d'un épisode : une échelle de 5 smileys (les anciens émojis restent lus).
const EPS = [["🤩", "Génial"], ["😊", "Bien"], ["😐", "Moyen"], ["😕", "Bof"], ["😴", "Ennuyeux"]];
const EPV = { "🤩": 10, "😊": 8, "😐": 6, "😕": 4, "😴": 2, "😍": 9.5, "😂": 8, "😢": 8, "😱": 8, "😡": 4 };
const NOTES = [5, 6, 7, 7.5, 8, 8.5, 9, 9.5, 10], LOW = [0, 1, 2, 3, 4, 4.5];
// Récap des ressentis : épisodes notés, compte par smiley, note suggérée (moyenne arrondie au demi-point, à partir de 3 épisodes).
function epRecap(x) {
  const list = Object.entries(x?.eps || {}).map(([n, v]) => [Number(n), v.e]).filter(([, e]) => e).sort((a, b) => a[0] - b[0]);
  const counts = {}; for (const [, e] of list) counts[e] = (counts[e] || 0) + 1;
  const vals = list.map(([, e]) => EPV[e]).filter(num);
  return { list, counts, suggest: vals.length >= 3 ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length * 2) / 2 : null };
}
function recapHtml(x, withSuggest) {
  const r = epRecap(x); if (!r.list.length) return "";
  return `<div class="recap"><p class="q">Tes ressentis épisode par épisode</p><div class="eptrail2">${r.list.map(([n, e]) => `<span title="Épisode ${n}"><small>${n}</small>${e}</span>`).join("")}</div><p class="rcount">${EPS.filter(([e]) => r.counts[e]).map(([e, l]) => `${e} ${r.counts[e]}`).join(" · ")}</p>${withSuggest && r.suggest != null ? `<p class="rsug">D'après tes ressentis, ta note perso pourrait être <b>${fmt(r.suggest)}</b>${num(F?.global) && F.global === r.suggest ? "" : ` <button type="button" class="btn small gold" data-gnote="${r.suggest}">Prendre cette note</button>`}</p>` : ""}</div>`;
}
// Fin d'un visionnage : premier visionnage (date « vu le ») ou revisionnage (ajouté à la liste des revisionnages).
function finishRow(n) {
  const now = new Date().toISOString(), x = { ...(n.extra || {}) };
  if (x.rewatching) { x.rewatching = false; x.rewatches = [...(x.rewatches || []), now]; return { status: "vu", extra: x, seen_at: n.seen_at || now }; }
  return { status: "vu", seen_at: n.seen_at || now, extra: x };
}
async function nextEp(id) {
  const n = S.notes.get(id); if (!n) return;
  const tot = totEps(n), ep = (n.ep || 0) + 1, done = tot && ep >= tot;
  if (done) return finishSheet(n, tot);
  const row = { ...n, ep: tot ? Math.min(ep, tot) : ep, extra: { ...n.extra, ep_at: new Date().toISOString() } };
  try { await act(() => saveNote(row)); } catch { render(); return; } render();
  if (v2()) { epAsk = { id, ep: row.ep }; renderList(); }
}

// Dernier épisode : ranger dans « Vus » et donner sa note, en un geste.
function finishSheet(n, tot) {
  let d = $("finDlg"); if (!d) { d = document.createElement("dialog"); d.id = "finDlg"; d.className = "sheetdlg"; d.setAttribute("aria-labelledby", "finT"); document.body.appendChild(d); }
  const rc = epRecap(n.extra); let note = n.global ?? rc.suggest ?? null;
  const paint = () => { d.innerHTML = `<div class="grab" aria-hidden="true"></div><div class="fincard">${poster(n.drama)}</div><h2 id="finT">Dernier épisode !</h2><p>Tu as fini <b>${esc(n.drama?.title)}</b>. On le range dans tes «&nbsp;Vus&nbsp;»&nbsp;?</p>${rc.list.length ? `<div class="recap"><p class="q">Tes ressentis</p><div class="eptrail2">${rc.list.map(([k, e]) => `<span><small>${k}</small>${e}</span>`).join("")}</div>${rc.suggest != null ? `<p class="rsug">D'après tes ressentis, on te propose <b>${fmt(rc.suggest)}</b>. Change-la si besoin.</p>` : ""}</div>` : ""}<h3 class="fh c">♥ Ta note perso</h3><div class="fnotes" role="group" aria-label="Ta note d'ensemble">${[...new Set([5, 6, 7, 7.5, 8, 8.5, 9, 9.5, 10, ...(num(note) ? [note] : [])])].sort((a, b) => a - b).map(v => `<button type="button" data-fn="${v}" aria-pressed="${note === v}">${fmt(v)}</button>`).join("")}</div><p class="hint c">Elle ne compte pas dans la moyenne. Pour le classement, note ses critères dans sa fiche.</p><div class="row center"><button type="button" class="btn gold" data-fin>Ranger dans Vus</button><button type="button" class="btn ghost" data-finlater>Plus tard</button></div>`; };
  paint();
  d.onclick = async e => {
    if (e.target === d) { d.close(); return; }
    const b = e.target.closest("[data-fn],[data-fin],[data-finlater]"); if (!b) return;
    if (b.dataset.fn) { note = Number(b.dataset.fn); paint(); return; }
    d.close();
    const row = "fin" in b.dataset ? { ...n, ep: tot, ...finishRow(n), ...(note != null ? { global: note } : {}) } : { ...n, ep: tot };
    try { await act(() => saveNote(row)); } catch { render(); return; }
    if ("fin" in b.dataset) { listSt = "vu"; store.set("dn-liststatus", "vu"); }
    render(); if ("fin" in b.dataset) { toast(`« ${n.drama.title} » est rangé dans tes Vus. Note ses critères pour le classement.`, () => openFiche(n.tmdb_id), "Noter les critères"); }
  };
  d.showModal();
}

// ---------- Fiche ----------
let F = null, saveT = null, saving = Promise.resolve();
function openFiche(id) {
  id = Number(id); const n = S.notes.get(id);
  F = n ? structuredClone(n) : { tmdb_id: id, drama: dramaOf(id), crit: {}, status: null, isNew: true };
  F.extra = F.extra || {}; F.guide = null; F._orig = n ? clean(n) : null;
  paintFiche(); if (!$("fiche").open) $("fiche").showModal();
  if (n) refreshDrama(n);
}
// « Pas le bon drama ? » : chercher le bon sur TMDB et y déplacer mes notes (statut, notes, dates, épisode).
async function rematch() {
  const old = F.tmdb_id, cur = S.notes.get(old); if (!cur) return;
  const t0 = cur.drama?.title || "", latin = /^[\p{Script=Latin}\p{N}\p{P}\p{Zs}]+$/u.test(t0);
  const q = await askText("Retrouver le bon drama", "Tape son titre, en anglais de préférence (ex. : Flower of Evil)", latin ? t0 : "", "Chercher", 80); if (!q) return;
  let res; try { res = (await act(() => API.tmdbSearch(q), "Recherche impossible")).results.filter(m => m.id !== old); } catch { return; }
  if (!res.length) { toast("Rien trouvé avec ce titre : essaie le titre anglais.", () => rematch(), "Réessayer"); return; }
  let d = $("rmDlg"); if (!d) { d = document.createElement("dialog"); d.id = "rmDlg"; d.setAttribute("aria-labelledby", "rmT"); document.body.appendChild(d); }
  d.innerHTML = `<div class="dhead"><h2 id="rmT">Lequel est le bon&nbsp;?</h2><button type="button" class="x" data-rmx aria-label="Fermer">✕</button></div><p class="hint">Tes notes, ton statut et tes dates passeront sur le drama choisi.</p><ul class="implist">${res.slice(0, 10).map(m => `<li><button type="button" class="rmpick" data-rmid="${m.id}">${poster(m)}<span><b>${esc(m.title)}</b> <small>${[m.year, m.country, m.anim ? "animé" : ""].filter(Boolean).join(" · ")}${m.original && m.original !== m.title ? ` · ${esc(m.original)}` : ""}</small></span></button></li>`).join("")}</ul>`;
  const pick = await new Promise(r => { d.onclick = e => { const b = e.target.closest("[data-rmid],[data-rmx]"); if (b) { d.close(); r(b.dataset.rmid ? res.find(m => m.id === Number(b.dataset.rmid)) : null); } }; d.oncancel = () => r(null); d.onclose = () => r(null); d.showModal(); });
  if (!pick) return;
  if (S.notes.has(pick.id) && !S.notes.get(pick.id).extra?.trashed_at) { toast(`« ${pick.title} » est déjà dans tes dramas.`); return; }
  const pubd = myPub().has(old);
  if (pubd && !(await ask("Changer de drama ?", `Tes notes de « ${cur.drama?.title} » étaient mises en commun : il faudra les remettre en commun sur « ${pick.title} ». Les paris de tes ami·es sur l'ancien seront perdus.`, "Changer"))) return;
  clearTimeout(saveT); saveT = null;
  try {
    let det = pick; try { det = await API.tmdbDetails(pick.id); } catch {}
    const row = clean({ ...cur, ...F, tmdb_id: pick.id, drama: { title: det.title, original: det.original, year: det.year, poster: det.poster, episodes: det.episodes, genres: det.genres || [], platforms: det.platforms || [], country: det.country, runtime: det.runtime || null, fetched_at: Date.now() } });
    await act(() => saveNote(row), "Changement impossible");
    if (pubd) dropPub(old);
    await act(() => API.deleteNote(old), "Changement impossible"); S.notes.delete(old);
    const tiers = S.meta.tiers; if (tiers && tiers[old] != null && v2()) { const t2 = { ...tiers, [pick.id]: tiers[old] }; delete t2[old]; try { await API.saveMeta({ tiers: t2 }); S.meta.tiers = t2; } catch {} }
    await loadAll(); render(); openFiche(pick.id); toast(`C'est corrigé : « ${det.title} ».`);
  } catch {}
}
// Les infos TMDB d'un drama pas encore fini sont rafraîchies une fois par semaine (nouveaux épisodes, plateformes).
async function refreshDrama(n) {
  if (n.status === "vu" || n.status === "abandon" || Date.now() - (n.drama?.fetched_at || 0) < 7 * 864e5) return;
  try {
    const d = await API.tmdbDetails(n.tmdb_id);
    const drama = { ...n.drama, title: d.title || n.drama.title, original: d.original, year: d.year, poster: d.poster, episodes: d.episodes, genres: d.genres, platforms: d.platforms, country: d.country, runtime: d.runtime || null, fetched_at: Date.now() };
    const changed = drama.episodes !== totEps(n) || JSON.stringify(drama.platforms) !== JSON.stringify(n.drama?.platforms);
    await saveNote({ ...S.notes.get(n.tmdb_id), drama });
    if (F && F.tmdb_id === n.tmdb_id) { F.drama = drama; if (changed) paintFicheKeep(); }
  } catch {}
}
const dateIn = iso => (iso ? new Date(iso).toISOString().slice(0, 10) : "");
function paintFiche(msg) {
  const d = F.drama || {}, has = !F.isNew, pub = myPub().get(F.tmdb_id), x = F.extra || {}, tot = totEps(F);
  const same = pub && JSON.stringify(pub.crit || {}) === JSON.stringify(F.crit || {}) && (pub.global ?? null) === (F.global ?? null);
  let h = `<div class="grab" aria-hidden="true"></div><div class="fh2">${poster(d, "w342")}<div><h2 id="fT">${esc(d.title)}</h2><small>${[d.year, tot ? tot + " épisodes" : "", (d.platforms || [])[0] ? esc(d.platforms[0]) : ""].filter(Boolean).join(" · ")}${d.original && d.original !== d.title ? `<br>${esc(d.original)}` : ""}</small>${has ? `<button type="button" class="kindchip" data-kindpick aria-expanded="${!!F.kindMenu}">${UNIS[kindOf(F)].tag} ${UNIS[kindOf(F)].sing} · changer</button>${F.kindMenu ? `<span class="kindmenu" role="group" aria-label="Ranger dans">${Object.entries(UNIS).map(([k, u]) => `<button type="button" data-setkind="${k}" aria-pressed="${k === kindOf(F)}">${u.tag} ${u.sing}</button>`).join("")}</span>` : ""}` : ""}</div>${has ? `<button type="button" class="more" data-fmore aria-label="Plus d'actions" aria-expanded="${!!F.menu}">⋯</button>` : ""}<button type="button" class="more x3" data-close aria-label="Fermer">✕</button></div>`;
  if (!has) {
    h += `<p>Pas encore dans tes dramas. Tu en es où ?</p><div class="chips">${STAT.filter(x => x[0] !== "abandon").map(([k, l]) => `<button type="button" class="chip" data-addst="${k}">${l}</button>`).join("")}</div>`;
    $("fiche").innerHTML = h; return;
  }
  if (F.guide != null) { $("fiche").innerHTML = h + guidePanel(); return; }
  const st = F.status || "a_voir";
  // le menu ⋯ se place dans l'en-tête de la fiche (juste sous le bouton)
  if (F.menu) h = h.slice(0, h.lastIndexOf("</div>")) + `<div class="menu2" role="menu"><button type="button" role="menuitem" data-ffav>${x.fav ? "★ Retirer des coups de cœur" : "☆ Coup de cœur"}</button>${st === "vu" && v2() ? `<button type="button" role="menuitem" data-rewatch>▶ Je le revois</button>` : ""}${st === "pause" || st === "abandon" ? `<button type="button" role="menuitem" data-st="en_cours">▶ Reprendre</button>` : ""}${st !== "pause" ? `<button type="button" role="menuitem" data-st="pause">⏸ Mettre en pause</button>` : ""}${st !== "abandon" ? `<button type="button" role="menuitem" data-st="abandon">✕ Abandonné</button>` : ""}<button type="button" role="menuitem" data-rematch>⇄ Pas le bon drama ?</button>${has && v2() ? `<button type="button" role="menuitem" data-eptot>✎ Corriger le nombre d'épisodes</button>` : ""}<button type="button" role="menuitem" class="rd" data-del>🗑 ${v2() ? "Mettre à la corbeille" : "Retirer de mes dramas"}</button></div>` + "</div>";
  const other = st === "pause" ? "En pause" : st === "abandon" ? "Abandonné" : "";
  h += `<div class="segs" role="group" aria-label="Statut">${[["en_cours", "En cours"], ["vu", "Vu"], ["a_voir", "À voir"]].map(([k, l]) => `<button type="button" data-st="${k}" aria-pressed="${st === k}">${l}</button>`).join("")}<button type="button" data-fmore aria-pressed="${!!other}" aria-label="Autres statuts">${other || "⋯"}</button></div>`;
  if (st === "vu") h += `<div class="line"><label for="fSeen">Vu le</label><input type="date" id="fSeen" value="${dateIn(F.seen_at)}" max="${dateIn(new Date().toISOString())}"></div>${(x.rewatches || []).length ? `<p class="hint">Revu ${x.rewatches.length} fois : ${x.rewatches.map(r => new Date(r).toLocaleDateString("fr-FR", { month: "short", year: "numeric" })).join(", ")}</p>` : ""}`;
  if (st === "a_voir") {
    const friends = [...new Set(S.salons.flatMap(memberIds))].filter(u => u !== S.user.id).map(nameOf).filter(Boolean).slice(0, 4);
    const sugg = [...friends.map(f => `Conseillé par ${f}`), "Pour l'acteur·ice", "La bande-annonce", "Tout le monde en parle"];
    h += `<div class="whyb"><label for="fWhy" class="q">Pourquoi je veux le voir <small>(facultatif)</small></label><input id="fWhy" class="search" maxlength="60" value="${esc(x.why || "")}" placeholder="Ex. : conseillé par une amie"><div class="fchips">${sugg.map(w => `<button type="button" class="fchip" data-why="${esc(w)}" aria-pressed="${x.why === w}">${esc(w)}</button>`).join("")}</div>${(d.platforms || []).length ? `<p class="hint">Disponible sur ${d.platforms.map(esc).join(", ")}.</p>` : ""}<button type="button" class="btn gold wide" data-st="en_cours">Je commence</button></div>`;
  }
  if (st === "abandon" && x.abandon_at) h += `<p class="hint">Abandonné le ${new Date(x.abandon_at).toLocaleDateString("fr-FR")}${F.ep ? `, à l'épisode ${F.ep}` : ""}.</p>`;
  if (st === "en_cours" || st === "pause") {
    const na = nextAir(F), cur = x.eps?.[F.ep] || {};
    h += `<div class="epc"><p class="q">${x.rewatching ? "Revisionnage · " : ""}Où j'en suis</p><div class="epr"><button type="button" class="mb" data-epm aria-label="Épisode précédent">−</button><div><b>Épisode ${F.ep || 0}</b><small>${[tot ? `sur ${tot}` : "", na ? `prochain épisode ${na}` : ""].filter(Boolean).join(" · ")}</small></div><button type="button" class="mb plus" data-epp aria-label="Épisode suivant">+</button></div>${tot ? `<div class="prog2"><i style="width:${Math.min(100, (F.ep || 0) / tot * 100)}%"></i></div>` : ""}
      ${v2() && F.ep > 0 ? `<p class="q c">Comment était l'épisode ${F.ep} ?</p><div class="smileys" role="group" aria-label="Ressenti de l'épisode ${F.ep}">${EPS.map(([e, l]) => `<button type="button" data-emo="${e}" aria-pressed="${cur.e === e}" aria-label="${l}"><span>${e}</span><small>${l}</small></button>`).join("")}</div>` : ""}</div>`;
  }
  if (v2()) h += recapHtml(x, st === "vu");
  if (st !== "a_voir") {
    const g = num(F.global) ? F.global : null, ca = critAvgOnly(F), nCrit = Object.keys(F.crit || {}).filter(k => num(F.crit[k])).length, low = F.low || (g != null && g < 5), open = F.critOpen ?? (st === "vu");
    h += `<div class="noteb"><p class="q">Ma moyenne</p><div class="bign" id="fAvg">${ca != null ? fmt(ca) : "–"}</div><p class="cavg">${nCrit ? `Calculée sur ${nCrit} critère${nCrit > 1 ? "s" : ""}. C'est elle qui compte dans les classements.` : "Note au moins un critère : c'est la moyenne des critères qui compte dans les classements."}</p>
      <button type="button" class="crit2" data-critx aria-expanded="${open}"><b>${nCrit ? "Mes critères" : "Noter les critères"}</b><span>${open ? "Replier ▴" : nCrit ? `${nCrit} noté${nCrit > 1 ? "s" : ""} ▾` : "▾"}</span></button>
      ${open ? `<div class="crits">${activeCrit(kindOf(F), F.crit).map(([k, l]) => { const v = F.crit?.[k]; return `<div class="crow"><span>${esc(l)}${num(v) ? ` <b>${fmt(v)}</b>` : ""}</span><div class="mchips" role="group" aria-label="${esc(l)}">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => `<button type="button" data-cv="${k}:${n}" aria-pressed="${v === n}">${n}</button>`).join("")}</div></div>`; }).join("")}<p class="hint c"><button type="button" class="btn link small" data-guide>Noter pas à pas</button></p></div>` : ""}</div>`;
    h += `<div class="noteb perso"><p class="q">♥ Ma note perso <small>(facultatif)</small></p><div class="bign sm">${g != null ? fmt(g) : "–"}</div>
      <div class="nchips" role="group" aria-label="Ma note perso">${NOTES.map(v => `<button type="button" data-gnote="${v}" aria-pressed="${g === v}">${fmt(v)}</button>`).join("")}</div>
      ${low ? `<div class="nchips low">${LOW.map(v => `<button type="button" data-gnote="${v}" aria-pressed="${g === v}">${fmt(v)}</button>`).join("")}</div>` : `<button type="button" class="btn link small" data-low>Moins de 5 ?</button>`}
      <p class="cavg">Ton ressenti, rien que pour toi : elle ne compte ni dans ta moyenne ni dans les classements.</p></div>`;
    h += !salon() ? `<p class="hint">Rejoins un salon pour partager ta note avec tes ami·es.</p>`
      : `<div class="tog"><div><b>Visible dans mes salons</b><small>${pub ? (same ? "Tes ami·es voient ta note (après avoir retourné la carte en mode pari)." : "Tu as changé ta note depuis : touche « Mettre à jour » pour la partager.") : avgOf(F) == null ? "Note au moins un critère pour la partager." : "Ta note reste secrète, rien qu'à toi."}</small>${pub && !same ? `<button type="button" class="btn small jade" data-pub>Mettre à jour</button>` : ""}</div><button type="button" class="sw2" role="switch" aria-checked="${!!pub}" aria-label="Visible dans mes salons" data-share ${!pub && avgOf(F) == null ? "disabled" : ""}><i></i></button></div>`;
  }
  h += `<p class="savest" id="fSave" role="status">${msg || ""}</p>`;
  $("fiche").innerHTML = h;
}
function critRow(k, l, v) {
  const has = num(v);
  return `<div class="cr ${has ? "" : "unset"}"><label for="cr-${k}">${esc(l)}</label><output id="o-${k}" class="${has ? "" : "nc"}">${has ? fmt(v) : "pas noté"}</output><input type="range" id="cr-${k}" data-crit="${k}" min="0" max="10" step="0.5" value="${has ? v : 5}" aria-valuetext="${has ? fmt(v) : "pas noté"}">${has ? `<button type="button" class="clr" data-clr="${k}">Effacer</button>` : ""}</div>`;
}
// Notation pas à pas : un critère à la fois, en grand.
function guidePanel() {
  const list = activeCrit(kindOf(F), F.crit), i = Math.min(F.guide, list.length), done = i >= list.length;
  if (done) return `<div class="guide"><h3>C'est noté !</h3><p class="big">${fmt(avgOf(F))}</p><p class="hint">Ta moyenne sur ${Object.keys(F.crit || {}).length} critère(s).</p><button type="button" class="btn" data-guideend>Revenir à la fiche</button></div>`;
  const [k, l] = list[i], d = [...EXTRA, ...customCrit()].find(x => x[0] === k)?.[2];
  return `<div class="guide"><p class="hint">Critère ${i + 1} sur ${list.length}</p><h3>${esc(l)}</h3>${d ? `<p class="hint">${esc(d)}</p>` : ""}${critRow(k, l, F.crit?.[k])}<div class="row"><button type="button" class="btn ghost small" data-guideprev ${i ? "" : "disabled"}>Précédent</button><button type="button" class="btn ghost small" data-guideskip>Passer</button><button type="button" class="btn small" data-guidenext>Suivant</button></div><button type="button" class="btn link" data-guideend>Arrêter</button></div>`;
}
function setCrit(k, v) {
  if (k === "global") F.global = v;
  else if (k === "epnote") { const x = F.extra.eps = { ...(F.extra.eps || {}) }; const e = { ...(x[F.ep] || {}) }; if (v == null) delete e.n; else e.n = v; if (Object.keys(e).length) x[F.ep] = e; else delete x[F.ep]; }
  else { F.crit = { ...(F.crit || {}) }; if (v == null) delete F.crit[k]; else F.crit[k] = v; }
}
// Enregistrement sûr : chaque changement de fiche est d'abord gardé dans ce navigateur (« dn-unsent »),
// puis envoyé. Si l'appli est fermée ou le réseau coupé avant l'envoi, il repart à la prochaine ouverture.
const UNSENT = "dn-unsent";
function unsentAll() { try { return JSON.parse(localStorage.getItem(UNSENT) || "{}") || {}; } catch { return {}; } }
function unsentPut(row, patch) {
  if (!S.user) return;
  try {
    const u = unsentAll(), k = S.user.id + ":" + row.tmdb_id, old = u[k];
    const pt = patch ? (old?.patch ? mergePatch(old.patch, patch) : old && !old.patch ? null : patch) : null;
    u[k] = { row, patch: pt, at: Date.now() }; localStorage.setItem(UNSENT, JSON.stringify(u));
  } catch {}
}
function mergePatch(a, b) {
  const o = { ...a, ...b };
  if (a.crit || b.crit) o.crit = { ...(a.crit || {}), ...(b.crit || {}) };
  if (a.extra || b.extra) { o.extra = { ...(a.extra || {}), ...(b.extra || {}) }; if (a.extra?.eps || b.extra?.eps) o.extra.eps = { ...(a.extra?.eps || {}), ...(b.extra?.eps || {}) }; }
  return o;
}
function unsentDrop(row, at) { if (!S.user) return; try { const u = unsentAll(), k = S.user.id + ":" + row.tmdb_id; if (u[k] && (!at || u[k].at <= at)) { delete u[k]; localStorage.setItem(UNSENT, JSON.stringify(u)); } } catch {} }
async function flushUnsent() {
  if (!S.user) return 0; const u = unsentAll(), mine = Object.entries(u).filter(([k]) => k.startsWith(S.user.id + ":")); let sent = 0;
  for (const [, { row, patch, at }] of mine) {
    const cur = S.notes.get(row.tmdb_id);
    // Sans liste de changements (ancien format), une fiche plus récente ailleurs l'emporte.
    if ((!cur && !row.drama?.title) || (!patch && cur?.updated_at && new Date(cur.updated_at).getTime() > at)) { unsentDrop(row, at); continue; }
    try { const r = await saveNote(cur ? { ...cur, ...applyPatch(cur, patch) } : row, cur ? patch : undefined); if (r?.queued) break; unsentDrop(row, at); sent++; } catch { break; }
  }
  return sent;
}
// L'appli passe en arrière-plan ou se ferme : on envoie tout de suite ce qui attendait.
function flushNow() { if (saveT) { clearTimeout(saveT); saveT = null; if (F && !F.isNew) saving = doSave(); } }
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") flushNow(); });
window.addEventListener("pagehide", flushNow);
function ficheDiff() { return F?._orig ? noteDiff(F._orig, clean(F)) : undefined; }
function queueSave() {
  if (F && !F.isNew) unsentPut(clean(F), ficheDiff());
  $("fSave") && ($("fSave").textContent = "Enregistrement…", $("fSave").className = "savest");
  clearTimeout(saveT);
  saveT = setTimeout(() => { saveT = null; saving = doSave(); }, 450);
}
async function doSave() {
  const row = clean(F), at = Date.now(), patch = ficheDiff();
  try { const q = await saveNote(row, patch); if (!q?.queued && F && F.tmdb_id === row.tmdb_id) F._orig = row; if (q?.queued) { if ($("fSave")) { $("fSave").textContent = "Gardé sur ce téléphone · envoi au retour du réseau"; $("fSave").className = "savest"; } return; } unsentDrop(row, at); if ($("fSave")) { $("fSave").textContent = "Enregistré ✓"; } if (!$("fiche").open) render(); }
  catch (e) { if ($("fSave")) { $("fSave").innerHTML = `Pas enregistré : ${esc(e.message)} <button type="button" class="btn link" data-resave>Réessayer</button>`; $("fSave").className = "savest bad"; } else toast("Une note n'a pas été enregistrée : " + e.message, () => openFiche(row.tmdb_id), "Ouvrir"); }
}
$("fiche").addEventListener("input", e => {
  const k = e.target.dataset.crit; if (!k) return;
  const v = Number(e.target.value); setCrit(k, v);
  const o = $("o-" + k); o.textContent = fmt(v); o.className = ""; e.target.closest(".cr")?.classList.remove("unset"); e.target.setAttribute("aria-valuetext", fmt(v));
  if ($("fAvg")) $("fAvg").textContent = fmt(avgOf(F));
  queueSave();
});
$("fiche").addEventListener("change", e => {
  if (e.target.dataset.crit && F.guide == null) paintFicheKeep();
  if (e.target.id === "fWhy") { F.extra = { ...F.extra, why: e.target.value.trim() }; queueSave(); }
  if (e.target.id === "fSeen" && e.target.value) { F.seen_at = new Date(e.target.value + "T12:00:00").toISOString(); queueSave(); }
});
function paintFicheKeep() { const st = $("fSave")?.textContent; const y = $("fiche").scrollTop; paintFiche(st); $("fiche").scrollTop = y; }
$("fiche").addEventListener("click", async e => {
  if (F?.menu && !e.target.closest(".menu2,[data-fmore]")) { F.menu = false; paintFicheKeep(); return; }
  const t = e.target.closest("button"); if (!t) return;
  if (t.dataset.addst) {
    const st = t.dataset.addst, d = { ...F.drama, fetched_at: F.drama?.fetched_at || Date.now() };
    F = { tmdb_id: F.tmdb_id, drama: d, crit: {}, status: st, ep: st === "en_cours" ? 0 : null, seen_at: st === "vu" ? new Date().toISOString() : null, extra: { kind: UNI } };
    try { await act(() => saveNote(clean(F)), "Ajout impossible"); F = structuredClone(S.notes.get(F.tmdb_id)); F.extra = F.extra || {}; F._orig = clean(F); paintFiche("Ajouté à ta liste ✓"); } catch {}
    return;
  }
  if (t.hasAttribute("data-ffav")) { F.extra = { ...F.extra, fav: !F.extra?.fav }; F.menu = false; paintFicheKeep(); queueSave(); toast(F.extra.fav ? "★ Ajouté à tes coups de cœur." : "Retiré de tes coups de cœur."); return; }
  if (t.dataset.why != null && "why" in t.dataset) { F.extra = { ...F.extra, why: t.dataset.why }; paintFicheKeep(); queueSave(); return; }
  if (t.hasAttribute("data-fmore")) { F.menu = !F.menu; paintFicheKeep(); return; }
  if (t.dataset.gnote != null && t.dataset.gnote !== "") { const v = Number(t.dataset.gnote); F.global = F.global === v ? null : v; paintFicheKeep(); queueSave(); return; }
  if (t.hasAttribute("data-low")) { F.low = true; paintFicheKeep(); return; }
  if (t.hasAttribute("data-critx")) { F.critOpen = !(F.critOpen ?? (F.status === "vu")); paintFicheKeep(); return; }
  if (t.dataset.cv) { const [k, v] = t.dataset.cv.split(":"); setCrit(k, F.crit?.[k] === Number(v) ? null : Number(v)); paintFicheKeep(); queueSave(); return; }
  if (t.hasAttribute("data-share")) { if (myPub().has(F.tmdb_id)) t.dataset.unpub = ""; else t.dataset.pub = ""; }
  if (t.dataset.st) {
    F.menu = false;
    const st = t.dataset.st, was = F.status; F.status = st;
    if (st === "vu" && was !== "vu") Object.assign(F, finishRow(F));
    if (st === "en_cours" && F.ep == null) F.ep = 0;
    if (st === "abandon" && was !== "abandon") F.extra = { ...F.extra, abandon_at: new Date().toISOString() };
    paintFicheKeep(); queueSave(); return;
  }
  if (t.hasAttribute("data-epp") || t.hasAttribute("data-epm")) {
    const tot = totEps(F); F.ep = Math.max(0, (F.ep || 0) + (t.hasAttribute("data-epp") ? 1 : -1)); if (tot) F.ep = Math.min(F.ep, tot); F.extra = { ...F.extra, ep_at: new Date().toISOString() };
    if (tot && F.ep >= tot && t.hasAttribute("data-epp")) { Object.assign(F, finishRow(F)); toast(`Dernier épisode ! « ${F.drama.title} » est rangé dans tes Vus : donne-lui ta note.`); }
    paintFicheKeep(); queueSave(); return;
  }
  if (t.dataset.emo) { const x = F.extra.eps = { ...(F.extra.eps || {}) }; const cur = { ...(x[F.ep] || {}) }; if (cur.e === t.dataset.emo) delete cur.e; else cur.e = t.dataset.emo; if (Object.keys(cur).length) x[F.ep] = cur; else delete x[F.ep]; paintFicheKeep(); queueSave(); return; }
  if (t.hasAttribute("data-rewatch")) { F.menu = false; F.extra = { ...F.extra, rewatching: true }; F.status = "en_cours"; F.ep = 0; paintFicheKeep(); queueSave(); toast("Bon revisionnage ! Ta note et ta date d'origine sont gardées."); return; }
  if (t.hasAttribute("data-guide")) { F.guide = 0; paintFiche(); return; }
  if (t.hasAttribute("data-guidenext") || t.hasAttribute("data-guideskip")) { F.guide++; paintFiche(); return; }
  if (t.hasAttribute("data-guideprev")) { F.guide = Math.max(0, F.guide - 1); paintFiche(); return; }
  if (t.hasAttribute("data-guideend")) { F.guide = null; paintFiche($("fSave")?.textContent); return; }
  if (t.dataset.clr) { setCrit(t.dataset.clr, null); F.guide == null ? paintFicheKeep() : paintFiche(); queueSave(); return; }
  if (t.hasAttribute("data-resave")) { saving = doSave(); return; }
  if (t.hasAttribute("data-pub") || (t.dataset && "pub" in t.dataset)) {
    clearTimeout(saveT); saveT = null; await doSave();
    try { const r = await act(() => API.publish(clean(F)), "Mise en commun impossible"); S.published = S.published.filter(p => !(p.user_id === S.user.id && p.tmdb_id === F.tmdb_id)).concat({ ...r, global: r.global == null ? null : Number(r.global) }); S.index = S.index.filter(p => !(p.user_id === S.user.id && p.tmdb_id === F.tmdb_id)).concat({ user_id: S.user.id, tmdb_id: F.tmdb_id, drama: F.drama, published_at: r.published_at }); paintFiche("Mis en commun ✓"); } catch {}
    return;
  }
  if (t.hasAttribute("data-unpub") || "unpub" in t.dataset) {
    try { await act(() => API.unpublish(F.tmdb_id), "Retrait impossible"); dropPub(F.tmdb_id); paintFiche("Retiré de la mise en commun"); } catch {}
    return;
  }
  if (t.hasAttribute("data-kindpick")) { F.kindMenu = !F.kindMenu; paintFicheKeep(); return; }
  if (t.dataset.setkind) {
    const k = t.dataset.setkind; F.kindMenu = false; if (k === kindOf(F)) { paintFicheKeep(); return; }
    F.extra = { ...(F.extra || {}), kind: k }; paintFicheKeep(); queueSave();
    toast(k === UNI ? `Rangé dans ${UNIS[k].label}.` : `Rangé dans ${UNIS[k].label} : tu le retrouveras dans cet univers.`, k === UNI ? null : () => { $("fiche").close(); UNI = k; store.set("dn-uni", k); render(); }, k === UNI ? null : "Y aller");
    return;
  }
  if (t.hasAttribute("data-rematch")) return rematch();
  if (t.hasAttribute("data-eptot")) {
    F.menu = false; paintFiche();
    const tmdb = F.drama?.episodes, cur = totEps(F);
    const v = await askText("Nombre d'épisodes", `Le vrai nombre d'épisodes${tmdb ? ` (TMDB en indique ${tmdb})` : ""}. Laisse vide pour revenir à TMDB.`, cur ? String(cur) : "", "Enregistrer", 4);
    if (v == null) return;
    const nb = parseInt(String(v).trim(), 10);
    if (String(v).trim() && !(nb > 0 && nb <= 5000)) { toast("Indique un nombre entre 1 et 5000."); return; }
    F.extra = { ...(F.extra || {}), ep_total: String(v).trim() && nb !== tmdb ? nb : null };
    if (F.extra.ep_total == null) delete F.extra.ep_total;
    const t2 = totEps(F); if (t2 && F.ep > t2) F.ep = t2;
    paintFiche(); queueSave(); render(); toast(`${t2 || "?"} épisodes pour ce drama.`); return;
  }
  if (t.hasAttribute("data-del")) {
    const id = F.tmdb_id, title = F.drama?.title, pubd = myPub().has(id);
    clearTimeout(saveT); saveT = null;
    if (v2()) {
      if (pubd && !(await ask("Mettre à la corbeille ?", `« ${title} » sera aussi retiré de la mise en commun. Tu pourras le récupérer depuis Plus › Corbeille.`, "Mettre à la corbeille"))) return;
      try {
        if (pubd) { await act(() => API.unpublish(id), "Retrait impossible"); dropPub(id); }
        F.extra = { ...F.extra, trashed_at: new Date().toISOString() }; await act(() => saveNote(clean(F)), "Impossible de mettre à la corbeille");
        $("fiche").close(); toast(`« ${title} » est dans la corbeille.`, () => restoreTrash(id), "Annuler");
      } catch {}
      return;
    }
    if (!(await ask("Retirer ce drama ?", `« ${title} » quittera ta liste, avec tes notes${pubd ? " et leur version commune" : ""}.`, "Retirer"))) return;
    try { await act(() => API.deleteNote(id), "Suppression impossible"); S.notes.delete(id); dropPub(id); $("fiche").close(); toast("Retiré de ta liste."); } catch {}
  }
});
function dropPub(id) { S.published = S.published.filter(p => !(p.user_id === S.user.id && p.tmdb_id === id)); S.index = S.index.filter(p => !(p.user_id === S.user.id && p.tmdb_id === id)); }
async function restoreTrash(id) {
  const n = S.notes.get(id); if (!n) return; const x = { ...(n.extra || {}) }; delete x.trashed_at;
  try { await act(() => saveNote({ ...n, extra: x }), "Restauration impossible"); render(); toast(`« ${n.drama?.title} » est de retour dans ta liste.`); } catch {}
}
$("fiche").addEventListener("close", async () => { if (!F) return; if (saveT) { clearTimeout(saveT); saveT = null; if (!F.isNew) { saving = doSave(); } } await saving; F = null; render(); });

// ---------- Ajouter (recherche TMDB) ----------
let qT = null, qSeq = 0;
function openAdd(q = "") { if (typeof q !== "string") q = ""; $("aQ").value = q; $("aRes").innerHTML = ""; $("aMsg").textContent = "Tape au moins deux lettres."; $("addDlg").showModal(); $("aQ").focus(); if (q) $("aQ").dispatchEvent(new Event("input")); }
$("aQ").addEventListener("input", () => {
  clearTimeout(qT); const q = $("aQ").value.trim();
  if (q.length < 2) { $("aRes").innerHTML = ""; $("aMsg").textContent = "Tape au moins deux lettres."; return; }
  $("aMsg").textContent = "Recherche…";
  qT = setTimeout(async () => {
    const my = ++qSeq;
    try {
      const { results } = await API.tmdbSearch(q, UNI); if (my !== qSeq) return;
      $("aMsg").textContent = results.length ? "" : `Aucun${UNI === "serie" ? "e" : ""} ${U().one} trouvé${UNI === "serie" ? "e" : ""} pour « ${q} ». Essaie le titre original ou anglais.`;
      $("aRes").innerHTML = results.map(r => `<li><button type="button" data-pick="${r.id}">${poster(r)}<span><b>${esc(r.title)}</b><span class="sronly"> — </span><span class="hint">${[r.original !== r.title ? esc(r.original) : "", r.year, r.country].filter(Boolean).join(" · ")}</span></span>${S.notes.has(r.id) ? `<span class="have">Dans ta liste</span>` : ""}</button></li>`).join("");
    } catch (e) { if (my === qSeq) $("aMsg").textContent = e.message; }
  }, 350);
});
$("aRes").addEventListener("click", async e => {
  const b = e.target.closest("[data-pick]"); if (!b) return; const id = Number(b.dataset.pick);
  if (S.notes.has(id)) { $("addDlg").close(); openFiche(id); return; }
  b.disabled = true; $("aMsg").textContent = "Récupération des épisodes et des plateformes…";
  try {
    const d = await API.tmdbDetails(id);
    const drama = { title: d.title, original: d.original, year: d.year, poster: d.poster, episodes: d.episodes, genres: d.genres, platforms: d.platforms, country: d.country, runtime: d.runtime || null, fetched_at: Date.now() };
    $("addDlg").close(); F = { tmdb_id: id, drama, crit: {}, status: null, isNew: true }; paintFiche(); $("fiche").showModal();
  } catch (err) { $("aMsg").textContent = err.message; b.disabled = false; }
});

// ---------- Ensemble (jeu à deux) ----------
function partner() {
  const s = salon(); if (!s) return null;
  const others = memberIds(s).filter(u => u !== S.user.id); if (!others.length) return null;
  const saved = store.get("dn-partner-" + s.id); return others.includes(saved) ? saved : others[0];
}
const guessOf = (u, t, id) => S.guesses.find(x => x.user_id === u && x.target_id === t && x.tmdb_id === id);
// Points d'une carte retournée : ceux figés par le serveur à la révélation ; sinon (ancienne base) recalculés.
const ptsOf = (g, fallback) => (num(g?.points) ? g.points : g?.value == null ? 0 : C.points(g.value, num(g.real) ? g.real : fallback));
const realOf = (g, fallback) => (num(g?.real) ? g.real : fallback);
function duoStats(p) {
  const mine = myPub(), idx = idxOf(p), hers = pubOf(p), betOn = betOnWith(p);
  const both = [...mine.keys()].filter(id => idx.has(id));
  let a = 0, b = 0, na = 0, nb = 0, exA = 0, exB = 0;
  const myCards = [];
  for (const id of both) {
    const m = guessOf(S.user.id, p, id);
    if (m?.revealed_at) { const real = realOf(m, avgOf(hers.get(id))); const pts = ptsOf(m, real); myCards.push({ id, g: m.value, real, pts, bet: m.value != null }); if (m.value != null) { a += pts; na++; if (pts === 10) exA++; } }
    const h = guessOf(p, S.user.id, id);
    if (h?.revealed_at && h.value != null) { const pts = ptsOf(h, avgOf(mine.get(id))); b += pts; nb++; if (pts === 10) exB++; }
  }
  // Accord : seulement sur les dramas dont on voit les deux notes.
  const acc = both.filter(id => hers.has(id)).map(id => ({ id, a: accordOf(mine.get(id), hers.get(id)), gap: Math.abs((avgOf(mine.get(id)) ?? 0) - (avgOf(hers.get(id)) ?? 0)) })).filter(x => num(x.a));
  return { p, mine, idx, hers, betOn, both, a, b, na, nb, exA, exB, myCards, acc };
}
const accordOf = (x, y) => C.accord({ c: x?.crit }, { c: y?.crit }, [...ALL, ...customCrit().map(c => c[0])]);

// Badges du duo (les mêmes que dans la version d'Audrey) ; la date où chacun est gagné est gardée sur le compte.
const isGenre = (id, ...gs) => genresOf(dramaOf(id)).some(g => gs.some(x => g.toLowerCase().includes(x)));
const BADGES = [
  ["pari1", "Premier pari", "Parier une première fois sur la note de l'autre", D => [D.myCards.filter(x => x.bet).length, 1]],
  ["devin", "Dans le mille", "Un pronostic à 0,5 point près", D => [D.myCards.filter(x => x.bet && Math.abs(x.g - x.real) <= 0.5).length, 1]],
  ["voyante", "Voyant·e", "5 pronostics à 0,5 point près", D => [D.myCards.filter(x => x.bet && Math.abs(x.g - x.real) <= 0.5).length, 5]],
  ["cartes10", "Dix cartes", "10 cartes retournées", D => [D.myCards.length, 10]],
  ["marathon", "Marathon à deux", "20 dramas mis en commun tous les deux", D => [D.both.length, 20]],
  ["ames", "Âmes sœurs", "Accord parfait (100 %) sur 3 dramas", D => [D.acc.filter(x => x.a >= 99.5).length, 3]],
  ["inverse", "Tout l'inverse", "Un drama avec 4 points d'écart ou plus entre vous", D => [D.acc.filter(x => x.gap >= 4).length, 1]],
  ["soude", "Duo soudé", "Accord moyen d'au moins 85 % sur 10 dramas", D => { const m = D.acc.length ? C.mean(D.acc.map(x => x.a)) : 0; return [D.acc.length >= 10 && m >= 85 ? 1 : 0, 1, D.acc.length < 10 ? `${D.acc.length}/10 dramas` : `accord ${Math.round(m)} %`]; }],
  ["thrill", "Frissons à deux", "10 thrillers ou policiers mis en commun tous les deux", D => [D.both.filter(id => isGenre(id, "crime", "mystère", "thriller")).length, 10]],
  ["explo", "Explorateur·ices", "Des dramas en commun dans 8 genres différents", D => [new Set(D.both.flatMap(id => genresOf(dramaOf(id)))).size, 8]],
  ["onde", "Même longueur d'onde", "3 dramas au même rang dans vos deux tier lists", D => { const a = S.meta?.tiers || {}, b = S.sharedTiers.find(t => t.user_id === D.p)?.tiers || {}; return [Object.keys(a).filter(id => a[id] && a[id] === b[id] && canSee({ user_id: D.p, tmdb_id: Number(id) })).length, 3]; }],
  ["revu", "Encore une fois", "Revoir un drama jusqu'au bout", () => [liveNotes().filter(n => (n.extra?.rewatches || []).length).length, 1]],
];
// Symbole et couleurs de chaque badge (dessinés comme les cartes de la version d'origine).
const BADGE_ART = { pari1: ["dice", ["#d4224c", "#8f1636"]], devin: ["target", ["#ec5577", "#b31b3f"]], voyante: ["moon", ["#7a3fa0", "#3d1d58"]], cartes10: ["fan", ["#d4224c", "#5c1024"]], marathon: ["clock", ["#2f7f6f", "#1f4c44"]], ames: ["rings", ["#f48aa2", "#d4224c"]], inverse: ["sunmoon", ["#4fa392", "#b31b3f"]], soude: ["heart", ["#e0294f", "#8f1636"]], thrill: ["glasses", ["#3a4a5c", "#151d27"]], explo: ["plane", ["#3a8f7e", "#2a5249"]], onde: ["pulse", ["#4fa392", "#2a5f55"]], revu: ["sparkle", ["#f2a33a", "#b5651d"]] };
const badgeTile = k => (window.DNCards ? window.DNCards.tile(...(BADGE_ART[k] || ["star", ["#d4224c", "#8f1636"]]), "", "btile") : "");
function badgeState(D) { return BADGES.map(([k, name, desc, f]) => { const [n, goal, txt] = f(D); return { k, name, desc, n: Math.min(n, goal), goal, txt, won: n >= goal }; }); }
// Enregistre la date des badges tout juste gagnés ; renvoie ceux-là (pour les fêter).
async function claimBadges(D) {
  const have = S.meta?.badges || {}, fresh = badgeState(D).filter(b => b.won && !have[b.k]);
  if (!fresh.length) return [];
  const badges = { ...have, ...Object.fromEntries(fresh.map(b => [b.k, Date.now()])) };
  S.meta = { ...S.meta, badges };
  try { await API.saveMeta({ badges }); } catch {}
  return fresh;
}
function badgePanel(D) {
  const st = badgeState(D), won = st.filter(b => b.won).length, have = S.meta?.badges || {};
  return `<details class="card badges"${won ? "" : " open"}><summary><b>Badges du duo</b> <span class="hint">${won} sur ${st.length}</span></summary><div class="bdg">${st.map(b => `<div class="bd ${b.won ? "won" : ""}">${badgeTile(b.k) || `<i aria-hidden="true">${b.won ? "★" : "☆"}</i>`}<b>${esc(b.name)}</b><small>${esc(b.desc)}</small>${b.won ? `<em>${have[b.k] ? `Gagné le ${new Date(have[b.k]).toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}` : "Gagné"}</em>` : `<span class="bp" aria-hidden="true"><span style="width:${Math.round(b.n / b.goal * 100)}%"></span></span><em>${esc(b.txt || `${b.n}/${b.goal}`)}</em>`}</div>`).join("")}</div></details>`;
}

// Mode pari d'un salon : état, proposition en cours de le couper (il faut l'accord de toutes les membres), boutons.
const votesOf = s => (S.votes || []).filter(v => v.salon_id === s.id);
function betBox(s) {
  const on = s.bet_mode !== false, vs = votesOf(s), mine = vs.some(v => v.user_id === S.user.id), mem = memberIds(s);
  let h = `<div class="betmode ${on ? "on" : ""}"><span>${on ? `🃏 <b>Mode pari activé</b> dans « ${esc(s.name)} » : les notes des autres restent cachées jusqu'à ce que tu retournes la carte.` : `👀 <b>Mode pari coupé</b> dans « ${esc(s.name)} » : les notes mises en commun se voient tout de suite.`}</span>`;
  if (!v2()) return h + `</div>`;
  if (!on) return h + `<button type="button" class="btn link" data-betmode="${s.id}" data-on="1">Activer</button></div>`;
  if (!vs.length) return h + `<button type="button" class="btn link" data-betmode="${s.id}" data-on="0">${v3() && mem.length > 1 ? "Proposer de le couper" : "Couper"}</button></div>`;
  const yes = vs.map(v => nameOf(v.user_id)).join(", "), wait = mem.filter(u => !vs.some(v => v.user_id === u)).map(nameOf).join(", ");
  h += `</div><div class="betvote" role="status"><p><b>${esc(yes)}</b> ${vs.length > 1 ? "proposent" : "propose"} de couper le mode pari. Il sera coupé quand tout le monde aura accepté${wait ? ` (en attente : ${esc(wait)})` : ""}.</p>`;
  return h + (mine ? `<button type="button" class="btn link" data-betno="${s.id}">Retirer ma proposition</button></div>` : `<div class="row"><button type="button" class="btn small jade" data-betyes="${s.id}">J'accepte</button><button type="button" class="btn small ghost" data-betno="${s.id}">Je refuse</button></div></div>`);
}
// Propositions qui attendent ma réponse (pour la pastille sur l'onglet Ensemble et le message à l'ouverture).
const pendingVotes = () => S.salons.filter(s => votesOf(s).length && !votesOf(s).some(v => v.user_id === S.user.id));
// ---------- Ensemble : le jeu (une carte à la fois), entre ami·es (envies, fil, accords), badges ----------
let duoSkip = 0, betSel = {}, duoResult = null, showAllBadges = false;
function betLine(s) {
  const on = s.bet_mode !== false, vs = votesOf(s), mine = vs.some(v => v.user_id === S.user.id), mem = memberIds(s);
  let h = `<div class="betl ${on ? "" : "off"}"><span>${on ? `🃏 <b>Mode pari</b> · notes cachées jusqu'au retournement` : `👀 <b>Mode pari coupé</b> · notes visibles tout de suite`}</span><button type="button" class="qm" data-betinfo aria-label="Comment ça marche ?">?</button>${v2() ? `<button type="button" class="qm" data-betmenu aria-label="Réglages du mode pari" aria-expanded="${!!S.betMenu}">⋯</button>` : ""}</div>`;
  if (S.betMenu && v2()) h += `<div class="betmenu">${on ? (!vs.length ? `<button type="button" class="btn small ghost" data-betmode="${s.id}" data-on="0">${v3() && mem.length > 1 ? "Proposer de couper le mode pari" : "Couper le mode pari"}</button>` : "") : `<button type="button" class="btn small ghost" data-betmode="${s.id}" data-on="1">Activer le mode pari</button>`}</div>`;
  if (on && vs.length) {
    const yes = vs.map(v => nameOf(v.user_id)).join(", "), wait = mem.filter(u => !vs.some(v => v.user_id === u)).map(nameOf).join(", ");
    h += `<div class="betvote" role="status"><p><b>${esc(yes)}</b> ${vs.length > 1 ? "proposent" : "propose"} de couper le mode pari. Il sera coupé quand tout le monde aura accepté${wait ? ` (en attente : ${esc(wait)})` : ""}.</p>${mine ? `<button type="button" class="btn link" data-betno="${s.id}">Retirer ma proposition</button>` : `<div class="row"><button type="button" class="btn small jade" data-betyes="${s.id}">J'accepte</button><button type="button" class="btn small ghost" data-betno="${s.id}">Je refuse</button></div>`}</div>`;
  }
  return h;
}
// Série : paris à 8 points ou plus d'affilée (les plus récents d'abord).
function streakOf(p) {
  const g = S.guesses.filter(x => x.user_id === S.user.id && x.target_id === p && x.revealed_at && x.value != null).sort((a, b) => String(b.revealed_at).localeCompare(String(a.revealed_at)));
  let n = 0; for (const x of g) { if (ptsOf(x, x.real) >= 8) n++; else break; } return { n, last: g[0] };
}
function scoreBoard(D, name) {
  const st = streakOf(D.p), last = st.last;
  return `<div class="sb"><div class="pl ${D.a >= D.b ? "lead" : ""}"><b>${esc(dispName(S.user.id) || "Toi")}</b><span class="n">${D.a}</span></div><div class="mid"><span class="vs">VS</span>${st.n >= 2 ? `<small>🔥 ${st.n} paris réussis d'affilée</small>` : D.na + D.nb ? `<small>${D.a === D.b ? "Égalité" : D.a > D.b ? `Tu mènes de ${D.a - D.b}` : `${esc(name)} mène de ${D.b - D.a}`}</small>` : ""}</div><div class="pl r ${D.b >= D.a ? "lead" : ""}"><b>${esc(name)}</b><span class="n">${D.b}</span></div>
    <p class="last">${last ? `Dernier : <b>${esc(dramaOf(last.tmdb_id)?.title || "")}</b> · tu as parié ${fmt(last.value)}, ${esc(name)} avait ${fmt(last.real)} → <b>+${ptsOf(last, last.real)} pts</b>` : "Pile juste = 10 points, 4 de moins par point d'écart."}</p></div>`;
}
function pileHtml(D, name) {
  const toReveal = D.both.filter(id => !guessOf(S.user.id, D.p, id)?.revealed_at);
  if (duoResult) {
    const r = duoResult, dr = dramaOf(r.id), verdict = r.pts == null ? "Carte retournée" : r.pts === 10 ? "Pile juste !" : r.pts >= 8 ? "Presque !" : r.pts >= 4 ? "Pas loin" : "Raté…", hp = D.hers.get(r.id)?.global;
    return `<div class="pile"><p class="cnt">${toReveal.length ? `Encore <b>${toReveal.length}</b> à retourner` : "Toutes les cartes sont retournées"}</p><div class="rvl ${r.pts === 10 ? "perfect" : ""}"><div class="rcard">${poster(dr, "w342")}</div><div class="rres"><p class="pj">${esc(verdict)}</p><div class="cmp"><div><small>Ton pari</small><b>${r.value == null ? "–" : fmt(r.value)}</b></div><div><small>${esc(name)}</small><b class="r">${fmt(r.real)}</b></div></div>${r.pts != null ? `<p class="pts">+${r.pts} point${r.pts > 1 ? "s" : ""}</p>` : ""}${num(hp) ? `<small>${esc(name)} a mis ♥ ${fmt(hp)} en note perso</small>` : ""}</div></div><p class="hint c">${esc(dr?.title || "")}</p><div class="row center"><button type="button" class="btn gold" data-duonext>${toReveal.length ? "Carte suivante →" : "Terminé"}</button></div></div>`;
  }
  if (!toReveal.length) return D.both.length ? `<div class="pile"><p class="hint c">Toutes les cartes sont retournées. La prochaine arrivera quand vous aurez mis en commun un nouveau drama tous les deux.</p></div>` : "";
  const i = duoSkip % toReveal.length, id = toReveal[i], m = D.mine.get(id), sel = betSel[id];
  return `<div class="pile"><p class="cnt">À retourner · <b>${i + 1}</b> sur ${toReveal.length}</p><div class="stack">${toReveal.length > 2 ? `<div class="bk b2"></div>` : ""}${toReveal.length > 1 ? `<div class="bk b1"></div>` : ""}<div class="front">${window.DNCards ? window.DNCards.back() : poster(m.drama)}<div class="ft"><b>${esc(m.drama?.title)}</b><small>Ta moyenne : ${fmt(avgOf(m))}${num(m.global) ? ` · ♥ ${fmt(m.global)}` : ""}</small></div></div></div>
    <p class="q2">Quelle moyenne a donnée ${esc(name)} ?</p><div class="nchips" role="group" aria-label="Ton pari">${NOTES.map(v => `<button type="button" data-betv="${id}:${v}" aria-pressed="${sel === v}">${fmt(v)}</button>`).join("")}</div>${sel != null && sel < 5 ? "" : `<button type="button" class="btn link small" data-betlow="${id}">Moins de 5 ?</button>`}${betSel["low" + id] ? `<div class="nchips low">${LOW.map(v => `<button type="button" data-betv="${id}:${v}" aria-pressed="${sel === v}">${fmt(v)}</button>`).join("")}</div>` : ""}
    <div class="row center"><button type="button" class="btn gold" data-reveal="${id}" ${sel == null ? "disabled" : ""}>${sel == null ? "Choisis ton pari" : "Retourner la carte"}</button>${toReveal.length > 1 ? `<button type="button" class="btn ghost" data-duoskip>Passer</button>` : ""}</div>${v2() ? `<button type="button" class="btn link small" data-peek="${id}">Voir sa note sans parier</button>` : ""}</div>`;
}
// La course : nos dramas en cours en commun, épisode par épisode.
function courseHtml(p, name) {
  if (!v7()) return "";
  const mineLive = liveNotes().filter(n => n.status === "en_cours");
  if (!shareProg()) return mineLive.length ? `<div class="sec course"><h4>La course</h4><p class="hint">Partage l'épisode où tu en es dans tes dramas en cours : quand vous suivez le même drama, vous voyez qui est en avance.</p><button type="button" class="btn small jade" data-shareprog="1">Partager ma progression</button></div>` : "";
  const hers = new Map(S.progress.filter(r => r.user_id === p).map(r => [r.tmdb_id, r]));
  const both = mineLive.filter(n => hers.has(n.tmdb_id)).sort((a, b) => String(watchedAt(b)).localeCompare(String(watchedAt(a))));
  const onlyHer = [...hers.values()].filter(r => !mineLive.some(n => n.tmdb_id === r.tmdb_id)).slice(0, 4);
  if (!hers.size) return `<div class="sec course"><h4>La course</h4><p class="hint">${esc(name)} ne partage pas encore sa progression. Dès qu'elle l'activera dans Plus, vos dramas en cours en commun apparaîtront ici.</p></div>`;
  const bar = (ep, tot, cls) => `<div class="cbar ${cls}"><i style="width:${tot ? Math.min(100, ep / tot * 100) : 0}%"></i></div>`;
  return `<div class="sec course"><h4>La course</h4>${both.map(n => {
    const me = n.ep || 0, her = hers.get(n.tmdb_id).ep || 0, tot = totEps(n) || hers.get(n.tmdb_id).total, d = me - her;
    const msg = d === 0 ? "À égalité : vous êtes au même épisode !" : d > 0 ? `Tu as ${d} épisode${d > 1 ? "s" : ""} d'avance.` : `Plus que ${-d} épisode${d < -1 ? "s" : ""} pour rattraper ${esc(name)} !`;
    return `<button type="button" class="crs" data-open="${n.tmdb_id}">${poster(n.drama)}<div><b>${esc(n.drama?.title)}</b><div class="crow2"><span>Toi</span>${bar(me, tot, "me")}<em>ép. ${me}</em></div><div class="crow2"><span>${esc(name)}</span>${bar(her, tot, "her")}<em>ép. ${her}</em></div><small class="${d < 0 ? "behind" : ""}">${msg}</small></div></button>`;
  }).join("") || `<p class="hint">Vous ne suivez pas encore le même drama en ce moment.</p>`}${onlyHer.length ? `<p class="q">${esc(name)} regarde aussi</p><div class="also">${onlyHer.map(r => `<span>${esc(r.title || "")} <em>ép. ${r.ep}${r.total ? `/${r.total}` : ""}</em></span>`).join("")}</div>` : ""}</div>`;
}
// Ce que l'autre a vu et pas moi (meilleures notes d'abord quand on les voit).
function recoHtml(D, name) {
  const ids = [...D.idx.keys()].filter(id => !S.notes.has(id) || S.notes.get(id).extra?.trashed_at);
  if (!ids.length) return "";
  const withNote = ids.map(id => ({ id, d: D.idx.get(id).drama, a: avgOf(D.hers.get(id)) })).sort((x, y) => (y.a ?? -1) - (x.a ?? -1)).slice(0, 6);
  const loved = withNote.some(x => x.a != null);
  return `<div class="sec"><h4>${loved ? `${esc(name)} a adoré, tu ne l'as pas vu` : `${esc(name)} l'a vu, pas toi`}</h4><div class="reco">${withNote.map(x => `<div class="rc"><button type="button" class="rcp" data-open="${x.id}" aria-label="${esc(x.d?.title)}">${poster(x.d, "w342")}${x.a != null ? `<span class="rn">${fmt(x.a)}</span>` : ""}</button><small>${esc(x.d?.title)}</small><button type="button" class="plusb" data-wish="${x.id}">+ À voir</button></div>`).join("")}</div></div>`;
}
function accordsHtml(D, name) {
  if (D.acc.length < 2) return "";
  const s = D.acc.slice().sort((a, b) => a.gap - b.gap), best = s[0], worst = s[s.length - 1];
  const cell = (x, cls, lab) => `<button type="button" class="adc ${cls}" data-open="${x.id}"><small>${lab}</small><b>${esc(dramaOf(x.id)?.title || "")}</b><span>Toi <i>${fmt(avgOf(D.mine.get(x.id)))}</i> · ${esc(name)} <i>${fmt(avgOf(D.hers.get(x.id)))}</i></span></button>`;
  return `<div class="sec"><h4>Vos accords et désaccords</h4><div class="ad">${cell(best, "ok", "Le plus d'accord")}${worst.gap > best.gap ? cell(worst, "ko", "Ce qui vous sépare") : ""}</div>${D.acc.length ? `<p class="hint c">Accord moyen sur ${D.acc.length} dramas : <b>${Math.round(C.mean(D.acc.map(x => x.a)))} %</b></p>` : ""}</div>`;
}
// Le fil du salon : mises en commun, cartes retournées, badges ; ce qui est nouveau depuis la dernière visite est marqué.
function feedHtml(s) {
  const mem = new Set(memberIds(s)), me = S.user.id, ev = [];
  for (const x of S.index) if (x.user_id !== me && mem.has(x.user_id) && x.published_at) ev.push({ at: x.published_at, ic: "⇄", t: `<b>${esc(dispName(x.user_id))}</b> a mis <b>${esc(x.drama?.title || "")}</b> en commun`, s: S.notes.has(x.tmdb_id) ? "Une carte de plus à retourner" : "Pas encore dans tes dramas" });
  for (const g of S.guesses) if (g.revealed_at && mem.has(g.user_id) && mem.has(g.target_id)) {
    const dt = esc(dramaOf(g.tmdb_id)?.title || ""), pts = g.value != null ? ptsOf(g, g.real) : null;
    if (g.target_id === me) ev.push({ at: g.revealed_at, ic: "🃏", t: `<b>${esc(dispName(g.user_id))}</b> a retourné ta carte de <b>${dt}</b>`, s: g.value != null ? `pari ${fmt(g.value)} · ta moyenne ${fmt(g.real)} · +${pts} pts` : "sans parier" });
    else if (g.user_id === me) ev.push({ at: g.revealed_at, ic: "🃏", t: `Tu as retourné la carte de <b>${esc(dispName(g.target_id))}</b> sur <b>${dt}</b>`, s: g.value != null ? `pari ${fmt(g.value)} · ${esc(dispName(g.target_id))} ${fmt(g.real)} · +${pts} pts` : "sans parier" });
  }
  for (const [k, at] of Object.entries(S.meta?.badges || {})) { const b = BADGES.find(x => x[0] === k); if (b) ev.push({ at: new Date(at).toISOString(), ic: "🏅", t: `Nouveau badge : <b>${esc(b[1])}</b>`, s: esc(b[2]) }); }
  if (!ev.length) return "";
  ev.sort((a, b) => String(b.at).localeCompare(String(a.at)));
  const seen = store.get("dn-seen-" + s.id) || "", ago = at => { const m = (Date.now() - new Date(at)) / 6e4; return m < 60 ? `il y a ${Math.max(1, Math.round(m))} min` : m < 1440 ? `il y a ${Math.round(m / 60)} h` : m < 2880 ? "hier" : new Date(at).toLocaleDateString("fr-FR", { day: "numeric", month: "short" }); };
  const fresh = ev.filter(e => e.at > seen).length;
  setTimeout(() => store.set("dn-seen-" + s.id, ev[0].at), 1500);
  return `<div class="sec"><h4>Le fil du salon ${fresh ? `<small class="newc">${fresh} nouveau${fresh > 1 ? "x" : ""}</small>` : ""}</h4><div class="feed">${ev.slice(0, 8).map(e => `<div class="fi ${e.at > seen ? "nw" : ""}"><span class="fic" aria-hidden="true">${e.ic}</span><div><p>${e.t}</p><small>${e.s}</small></div><span class="ago">${ago(e.at)}</span></div>`).join("")}</div></div>`;
}
function badgesHtml(D) {
  const st = badgeState(D), won = st.filter(b => b.won).length, have = S.meta?.badges || {};
  const list = showAllBadges ? st : st.filter(b => !b.won).sort((a, b) => b.n / b.goal - a.n / a.goal).slice(0, 3);
  return `<div class="sec badges2"><h4>Badges du duo <small>${won} sur ${st.length}</small></h4>${list.map(b => `<div class="bdg ${b.won ? "won" : ""}">${badgeTile(b.k)}<div><b>${esc(b.name)}</b><small>${esc(b.desc)}${b.won ? "" : ` · ${esc(b.txt || `${b.n}/${b.goal}`)}`}</small>${b.won ? `<small class="wd">${have[b.k] ? `Gagné le ${new Date(have[b.k]).toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}` : "Gagné"}</small>` : `<div class="bar"><i style="width:${Math.round(b.n / b.goal * 100)}%"></i></div>`}</div></div>`).join("")}<button type="button" class="btn link small more2" data-allbadges>${showAllBadges ? "Voir moins" : `Voir les ${st.length} badges`}</button></div>`;
}
function renderDuo() {
  const s = salon(), el = $("v-ensemble");
  if (!s) { el.innerHTML = `<h2 class="vt">Le salon</h2><div class="empty">${emptyArt("dice")}<h3>Le jeu se joue entre ami·es</h3><p>Crée un salon et envoie sa clé à un·e ami·e, ou entre la clé que l'on t'a donnée.</p><div class="row center"><button class="btn gold" data-salons="create">Créer un salon</button><button class="btn" data-salons="join">J'ai une clé</button></div></div>`; return; }
  const p = partner();
  if (!p) { el.innerHTML = `<h2 class="vt">Le salon</h2><div class="empty">${emptyArt("rings")}<h3>Tu es seul·e dans « ${esc(s.name)} »</h3><p>Donne cette clé à ton ami·e : elle l'entre dans l'appli (ou ouvre le lien d'invitation) et vous pouvez jouer.</p>${keyBox(s)}</div>`; return; }
  const D = duoStats(p), name = dispName(p), others = memberIds(s).filter(u => u !== S.user.id);
  let h = `<div class="vthead"><h2 class="vt">Le salon</h2><button type="button" class="btn small ghost" data-salonpg="${s.id}">⚙ Gérer</button></div>`;
  if (others.length > 1 && v8()) { if (!podCache[s.id]) loadPodium(s.id).then(() => { if (view() === "ensemble") renderDuo(); }); else h += `<div class="sec"><h4>Podium du salon</h4>${podiumHtml(s, true)}<button type="button" class="btn link small more2" data-salonpg="${s.id}">Voir le détail</button></div>`; }
  if (others.length > 1) h += `<div class="who" role="group" aria-label="Jouer avec"><span class="lab2">Jouer avec</span>${others.map(u => `<button type="button" data-partner="${u}" aria-pressed="${u === p}">${esc(dispName(u))}</button>`).join("")}</div>`;
  h += betLine(s);
  if (!D.betOn && s.bet_mode !== false) h += `<p class="hint">Vos notes se voient quand même directement : vous partagez aussi un salon où le mode pari est coupé.</p>`;
  if (D.betOn || D.na + D.nb) h += scoreBoard(D, name);
  if (D.betOn) h += pileHtml(D, name);
  else {
    const cmp = D.both.filter(id => D.hers.has(id));
    if (cmp.length) h += `<div class="sec"><h4>Vos notes côte à côte <small>${cmp.length}</small></h4>${cmp.map(id => { const m = D.mine.get(id), hr = D.hers.get(id); return `<button type="button" class="cmprow" data-open="${id}">${poster(m.drama)}<b>${esc(m.drama?.title)}</b><span>Toi <i>${fmt(avgOf(m))}</i></span><span>${esc(name)} <i>${fmt(avgOf(hr))}</i></span></button>`; }).join("")}</div>`;
  }
  h += courseHtml(p, name) + recoHtml(D, name) + accordsHtml(D, name) + feedHtml(s);
  if (!D.both.length && !D.idx.size) h += `<div class="empty">${emptyArt("glasses")}<h3>Pas encore de drama en commun</h3><p>Quand vous aurez tous les deux mis en commun vos notes d'un même drama, sa carte apparaîtra ici.</p></div>`;
  h += badgesHtml(D);
  el.innerHTML = h;
  claimBadges(D).then(f => { if (f.length) toast(f.length > 1 ? `${f.length} nouveaux badges du duo !` : `🏅 Nouveau badge du duo : ${f[0].name}`); });
}
async function addWish(id) {
  const x = S.index.find(i => i.tmdb_id === id); if (!x) return; const p = x.user_id;
  let d = x.drama || {}; try { const t = await API.tmdbDetails(id); d = { title: t.title, original: t.original, year: t.year, poster: t.poster, episodes: t.episodes, genres: t.genres, platforms: t.platforms, country: t.country, runtime: t.runtime || null, fetched_at: Date.now() }; } catch {}
  const old = S.notes.get(id);
  try { await act(() => saveNote({ ...(old || {}), tmdb_id: id, drama: d, crit: old?.crit || {}, global: old?.global ?? null, status: "a_voir", ep: null, seen_at: null, extra: { ...(old?.extra || {}), trashed_at: undefined, why: `Conseillé par ${dispName(p)}` } }), "Ajout impossible"); renderDuo(); toast(`« ${d.title} » est dans tes envies, conseillé par ${dispName(p)}.`, () => { location.hash = "liste"; listSt = "a_voir"; store.set("dn-liststatus", "a_voir"); render(); }, "Voir"); } catch {}
}
function revealCard(c, D, name) {
  const m = D.mine.get(c.id), hr = D.hers.get(c.id), acc = hr ? accordOf(m, hr) : null;
  return `<div class="cardgame" data-open="${c.id}" style="cursor:pointer">${poster(m.drama)}<div><b>${esc(m.drama?.title)}</b><div class="hint">Toi ${fmt(avgOf(m))} · ${esc(name)} ${fmt(c.real)}${num(acc) ? ` · accord ${Math.round(acc)} %` : ""}</div></div><div class="reveal"><div><small>Ton pari</small><b>${c.bet ? fmt(c.g) : "–"}</b></div><div><small>Sa moyenne</small><b>${fmt(c.real)}</b></div><div><small>Points</small><b>${c.bet ? c.pts : "Sans pari"}</b></div></div></div>`;
}
document.addEventListener("input", e => { const k = e.target.dataset?.bet; if (k) $("bv-" + k).textContent = fmt(Number(e.target.value)); });
// Retourner une carte (avec un pari, ou sans : value = null), puis la grande révélation.
async function doReveal(id, value, btn) {
  const p = partner(); if (!p) return; if (btn) btn.disabled = true;
  const before = duoStats(p);
  try {
    const g = await act(() => API.reveal(p, id, value), "La carte n'a pas pu être retournée");
    S.guesses = S.guesses.filter(x => !(x.user_id === g.user_id && x.target_id === g.target_id && x.tmdb_id === g.tmdb_id)).concat({ ...g, value: g.value == null ? null : Number(g.value), real: g.real == null ? null : Number(g.real) });
    try { await loadAll(); } catch {}   // la note devient visible
    const after = duoStats(p), real = realOf(g, avgOf(pubOf(p).get(id))), pts = value == null ? null : ptsOf(g, real);
    const fresh = await claimBadges(after);
    duoResult = { id, value, real, pts }; delete betSel[id]; renderDuo(); document.querySelector(".pile")?.scrollIntoView({ block: "center", behavior: "smooth" });
    if (fresh.length) toast(fresh.length > 1 ? `🏅 ${fresh.length} nouveaux badges du duo !` : `🏅 Nouveau badge : ${fresh[0].name}`);
  } catch { if (btn) btn.disabled = false; }
}
function showReveal(id, p, value, real, pts, fresh) {
  let d = $("revealDlg");
  if (!d) { d = document.createElement("dialog"); d.id = "revealDlg"; d.setAttribute("aria-labelledby", "rvT"); document.body.appendChild(d); d.addEventListener("click", e => { if (e.target === d || e.target.closest("[data-rvclose]")) d.close(); }); }
  const dr = dramaOf(id), name = dispName(p);
  const verdict = pts == null ? "Carte retournée" : pts === 10 ? "Pile juste !" : pts >= 8 ? "Presque !" : pts >= 4 ? "Pas loin" : "Raté…";
  d.innerHTML = `<div class="rv ${pts === 10 ? "perfect" : ""}"><div class="flip"><div class="face back" aria-hidden="true">${window.DNCards ? window.DNCards.back() : "?"}</div><div class="face front">${poster(dr, "w342")}</div></div><h2 id="rvT">${esc(verdict)}</h2><p class="hint">${esc(dr?.title)}</p><div class="reveal big"><div><small>Ton pari</small><b>${value == null ? "–" : fmt(value)}</b></div><div><small>${esc(name)}</small><b>${fmt(real)}</b></div><div><small>Points</small><b>${pts == null ? "–" : "+" + pts}</b></div></div>${fresh.length ? `<div class="newbadges">${fresh.map(b => `<p>${badgeTile(b.k)}<b>Nouveau badge : ${esc(b.name)}</b><br><small>${esc(b.desc)}</small></p>`).join("")}</div>` : ""}<button type="button" class="btn" data-rvclose style="width:100%">Continuer</button></div>`;
  d.showModal();
}

// ---------- Stats (chiffres, radar, comparer, tier list, journal, bilan) ----------
let statTab = ["chiffres", "journal", "bilan"].includes(store.get("dn-stat")) ? store.get("dn-stat") : "chiffres", tierSel = null, tierWho = "moi", bilanY = new Date().getFullYear();
const STABS = [["chiffres", "Chiffres"], ["journal", "Journal"], ["bilan", "Bilan"]];
const TIERS = [["S", "#d4224c"], ["A", "#ec5577"], ["B", "#f2c45a"], ["C", "#4fa392"], ["D", "#7a8a87"]];
const tierFor = a => (a >= 9 ? "S" : a >= 8 ? "A" : a >= 6.5 ? "B" : a >= 5 ? "C" : "D");
const yearOf = iso => (iso ? new Date(iso).getFullYear() : null);
function countBy(list) { const m = new Map(); for (const x of list) m.set(x, (m.get(x) || 0) + 1); return [...m].sort((a, b) => b[1] - a[1]); }
const epsSeen = n => (n.status === "vu" ? (totEps(n) || n.ep || 0) : n.ep || 0) + (n.extra?.rewatches || []).length * (totEps(n) || 0);
// Moyenne de chaque critère de base sur une liste de notations.
function critMeans(list) { return BASES[UNI].map(([k, l]) => { const v = list.map(n => n.crit?.[k]).filter(num); return [l, v.length ? C.mean(v) : null]; }); }
function radar(series) {   // series : [{ label, color, vals: [[label, value]] }]
  const W = 340, cx = 170, cy = 165, R = 120, labels = BASES[UNI].map(b => b[1]), n = labels.length;
  const pt = (i, v) => { const a = -Math.PI / 2 + i * 2 * Math.PI / n, r = R * (v ?? 0) / 10; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; };
  let g = [2.5, 5, 7.5, 10].map(v => `<polygon points="${labels.map((_, i) => pt(i, v).join(",")).join(" ")}" fill="none" stroke="var(--line)"/>`).join("");
  g += labels.map((l, i) => { const [x, y] = pt(i, 11.6); return `<text x="${x}" y="${y}" text-anchor="middle" dominant-baseline="middle" font-size="11" fill="var(--mute)">${esc(l)}</text>`; }).join("");
  g += series.map(s => `<polygon points="${s.vals.map(([, v], i) => pt(i, v).join(",")).join(" ")}" fill="${s.color}" fill-opacity=".18" stroke="${s.color}" stroke-width="2"/>`).join("");
  return `<svg viewBox="0 0 ${W} 330" class="radar" role="img" aria-label="Radar de tes critères">${g}</svg><div class="legend">${series.map(s => `<span><i style="background:${s.color}"></i>${esc(s.label)}</span>`).join("")}</div>`;
}
function renderStats() {
  let h = `<h2 class="vt">Stats</h2><div class="seg" role="group" aria-label="Quelle page">${STABS.map(([k, l]) => `<button type="button" data-stab="${k}" aria-pressed="${statTab === k}">${l}</button>`).join("")}</div>`;
  h += ({ chiffres: statsNumbers, journal: journalView, bilan: bilanView })[statTab]?.() ?? statsNumbers();
  $("v-stats").innerHTML = h;
}
function statsNumbers() {
  const live = uniNotes(), vus = live.filter(n => n.status === "vu"), noted = live.filter(n => avgOf(n) != null);
  if (!live.length) return `<div class="empty">${emptyArt("target")}<h3>Pas encore de chiffres</h3><p>Ajoute et note quelques ${U().many} : tes stats apparaîtront ici.</p><button class="btn gold" data-add>+ Ajouter ${U().un}</button></div>`;
  const eps = live.reduce((t, n) => t + epsSeen(n), 0), avg = noted.length ? C.mean(noted.map(avgOf)) : null;
  const hearts = noted.filter(n => C.badgeKind(n.global, C.critAvg(n.crit)) === "heart").length;
  let h = `<div class="kpis"><div><b>${vus.length}</b><small>${vus.length > 1 ? U().many : U().one} vu${UNI === "serie" ? "e" : ""}${vus.length > 1 ? "s" : ""}</small></div><div><b>${eps}</b><small>épisodes</small></div><div><b>${fmt(avg)}</b><small>note moyenne</small></div><div><b>${live.filter(n => n.status === "en_cours").length}</b><small>en cours</small></div></div>`;
  if (hearts) h += `<p class="hint">💗 ${hearts} coup${hearts > 1 ? "s" : ""} de cœur : des dramas que tu aimes plus que leurs critères ne le disent.</p>`;
  const bars = (title, rows) => rows.length ? `<div class="card"><h3>${title}</h3>${rows.slice(0, 6).map(([k, v]) => `<div class="hbar"><span>${esc(k)}</span><i style="width:${Math.round(v / rows[0][1] * 100)}%"></i><b>${v}</b></div>`).join("")}</div>` : "";
  h += bars("Tes genres", countBy(live.flatMap(n => genresOf(n.drama)))) + bars("Tes plateformes", countBy(live.flatMap(n => n.drama?.platforms || [])));
  const withCrit = noted.filter(n => Object.keys(n.crit || {}).length);
  if (withCrit.length) {
    const p = partner(), hersAll = p ? [...pubOf(p).values()] : [];
    const series = [{ label: "Toi", color: "var(--red)", vals: critMeans(withCrit) }];
    if (p && hersAll.length) series.push({ label: dispName(p), color: "var(--jade)", vals: critMeans(hersAll) });
    h += `<div class="card"><h3>Ce qui compte pour toi</h3><p class="hint">Ta moyenne par critère${series.length > 1 ? `, comparée à celle de ${esc(dispName(p))} sur ses notes visibles` : ""}.</p>${radar(series)}</div>`;
    if (series.length > 1) {
      const diffs = series[0].vals.map(([l, v], i) => [l, v, series[1].vals[i][1]]).filter(([, a, b]) => num(a) && num(b)).sort((x, y) => Math.abs(y[1] - y[2]) - Math.abs(x[1] - x[2])).slice(0, 3);
      if (diffs.length) h += `<div class="card"><h3>Comparer avec ${esc(dispName(p))}</h3>${diffs.map(([l, a, b]) => `<p><b>${esc(l)}</b> : toi ${fmt(a)}, ${esc(dispName(p))} ${fmt(b)} <span class="hint">(${a > b ? "tu es plus généreux·se" : `${esc(dispName(p))} est plus généreux·se`})</span></p>`).join("")}</div>`;
    }
  }
  const top = noted.slice().sort((a, b) => avgOf(b) - avgOf(a)).slice(0, 5);
  if (top.length) h += `<div class="card"><h3>Ton top ${top.length}</h3><ol class="toplist">${top.map(n => `<li><button type="button" class="btn link" data-open="${n.tmdb_id}">${esc(n.drama?.title)}</button> <b>${fmt(avgOf(n))}</b></li>`).join("")}</ol></div>`;
  return h;
}
// Tier list : touche un drama, puis le rang (S à D).
function tierView() {
  if (!v2()) return `<div class="card"><h3>Tier list</h3>${NEED_V2}</div>`;
  const p = partner(), herRaw = p ? S.sharedTiers.find(t => t.user_id === p)?.tiers : null, herT = herRaw ? Object.fromEntries(Object.entries(herRaw).filter(([id]) => canSee({ user_id: p, tmdb_id: Number(id) }))) : null, mine = Object.fromEntries(Object.entries(S.meta?.tiers || {}).filter(([id]) => { const n = S.notes.get(Number(id)); return n && !n.extra?.trashed_at; })), shared = S.sharedTiers.some(t => t.user_id === S.user.id);
  const who = herT && tierWho === "elle" ? "elle" : "moi", T = who === "elle" ? herT : mine, edit = who === "moi";
  const pool = uniNotes().filter(n => n.status === "vu" || avgOf(n) != null);
  const dr = id => dramaOf(Number(id)) || S.index.find(x => x.tmdb_id === Number(id))?.drama;
  let h = herT ? `<div class="seg small" role="group" aria-label="Quelle tier list"><button type="button" data-tierwho="moi" aria-pressed="${who === "moi"}">La mienne</button><button type="button" data-tierwho="elle" aria-pressed="${who === "elle"}">La tier list de ${esc(dispName(p))}</button></div>` : "";
  if (edit && !pool.length) return h + `<div class="empty">${emptyArt("box")}<h3>Rien à ranger</h3><p>Les ${U().many} que tu as vu${UNI === "serie" ? "e" : ""}s ou noté${UNI === "serie" ? "e" : ""}s apparaîtront ici.</p></div>`;
  const tile = id => { const d = dr(id), other = who === "moi" ? herT?.[id] : mine[id]; return `<button type="button" class="tp ${tierSel === String(id) ? "sel" : ""}" ${edit ? `data-tp="${id}"` : `data-open="${id}"`} aria-label="${esc(d?.title)}${T[id] ? ", rang " + T[id] : ""}">${poster(d)}<small>${esc(d?.title)}</small>${other && other !== T[id] ? `<i title="${who === "moi" ? "Son rang" : "Ton rang"}">${other}</i>` : ""}</button>`; };
  h += `<div class="tiers">${TIERS.map(([t, c]) => `<div class="trow"><span class="tl" style="background:${c}">${t}</span><div class="tz" ${edit && tierSel ? `data-tset="${t}" role="button" tabindex="0" aria-label="Mettre dans ${t}"` : ""}>${Object.keys(T).filter(id => kindOfId(id) === UNI).filter(id => T[id] === t).map(tile).join("") || `<span class="hint">${edit && tierSel ? "Touche ici pour ranger" : ""}</span>`}</div></div>`).join("")}</div>`;
  if (edit) {
    const rest = pool.filter(n => !mine[n.tmdb_id]);
    if (tierSel) h += `<div class="tchoose" role="group" aria-label="Choisir le rang">${TIERS.map(([t, c]) => `<button type="button" data-tset="${t}" style="background:${c}">${t}</button>`).join("")}${mine[tierSel] ? `<button type="button" data-tset="">Retirer</button>` : ""}<button type="button" class="btn link" data-tcancel>Annuler</button></div>`;
    h += rest.length ? `<h3 class="group">À ranger · ${rest.length}</h3><div class="tz pool">${rest.map(n => tile(n.tmdb_id)).join("")}</div>` : "";
    h += `<div class="row">${rest.length ? `<button type="button" class="btn small ghost" data-tauto>Ranger d'après mes notes</button>` : ""}${S.salons.length ? `<button type="button" class="btn small ${shared ? "ghost" : "jade"}" data-tshare="${shared ? 0 : 1}">${shared ? "Ne plus montrer à mes salons" : "Montrer à mes salons"}</button>` : ""}</div><p class="hint">Touche un drama, puis le rang où le mettre.</p>`;
  }
  return h;
}
async function saveTiers(tiers) {
  const before = S.meta.tiers; S.meta = { ...S.meta, tiers }; render();
  try { await act(() => API.saveMeta({ tiers }), "Tier list non enregistrée"); if (S.sharedTiers.some(t => t.user_id === S.user.id)) { await API.saveSharedTiers(tiers); S.sharedTiers = S.sharedTiers.map(t => (t.user_id === S.user.id ? { ...t, tiers } : t)); } }
  catch { S.meta = { ...S.meta, tiers: before }; render(); }
}
// Journal : tout ce qui a une date (fini, revu, abandonné), du plus récent au plus ancien.
function journalView() {
  const ev = [];
  for (const n of uniNotes()) {
    if (n.status === "vu" && n.seen_at && !n.extra?.seen_approx) ev.push({ at: n.seen_at, n, w: "Fini" });
    for (const r of n.extra?.rewatches || []) ev.push({ at: r, n, w: "Revu" });
    if (n.status === "abandon" && n.extra?.abandon_at) ev.push({ at: n.extra.abandon_at, n, w: "Abandonné" });
  }
  if (!ev.length) return `<div class="empty">${emptyArt("book")}<h3>Ton journal est vide</h3><p>Chaque drama fini, revu ou abandonné s'y inscrit avec sa date. Tu peux corriger la date « Vu le » dans la fiche.</p></div>`;
  ev.sort((a, b) => String(b.at).localeCompare(String(a.at)));
  let h = "", cur = "";
  for (const e of ev) {
    const m = new Date(e.at).toLocaleDateString("fr-FR", { month: "long", year: "numeric" });
    if (m !== cur) { h += `${cur ? "</ul>" : ""}<h3 class="group">${m}</h3><ul class="list">`; cur = m; }
    const a = avgOf(e.n);
    h += `<li><button type="button" class="item norank" data-open="${e.n.tmdb_id}">${poster(e.n.drama)}<span><span class="t">${esc(e.n.drama?.title)}</span><span class="s">${e.w} le ${new Date(e.at).toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}</span></span><span class="score">${a != null ? fmt(a) : ""}</span></button></li>`;
  }
  return h + "</ul>" + oneYearCard();
}
// Bilan de l'année, et son image à partager.
function bilanData(y) {
  const fin = uniNotes().filter(n => n.status === "vu" && yearOf(n.seen_at) === y);
  const rew = uniNotes().filter(n => (n.extra?.rewatches || []).some(r => yearOf(r) === y));
  const noted = fin.filter(n => avgOf(n) != null), top = noted.slice().sort((a, b) => avgOf(b) - avgOf(a)).slice(0, 3);
  return { y, fin, rew, top, avg: noted.length ? C.mean(noted.map(avgOf)) : null, genre: countBy(fin.flatMap(n => genresOf(n.drama)))[0]?.[0], eps: fin.reduce((t, n) => t + (totEps(n) || 0), 0) };
}
function bilanView() {
  const years = [...new Set(uniNotes().flatMap(n => [yearOf(n.seen_at), ...(n.extra?.rewatches || []).map(yearOf)]).filter(Boolean))].sort((a, b) => b - a);
  if (!years.includes(bilanY)) bilanY = years[0] || new Date().getFullYear();
  const B = bilanData(bilanY);
  let h = years.length > 1 ? `<div class="seg small" role="group" aria-label="Année">${years.slice(0, 5).map(y => `<button type="button" data-by="${y}" aria-pressed="${y === bilanY}">${y}</button>`).join("")}</div>` : "";
  if (!B.fin.length && !B.rew.length) return h + `<div class="empty">${emptyArt("sunmoon")}<h3>Pas encore de bilan pour ${bilanY}</h3><p>Il se remplit avec les dramas que tu marques « Vu » dans l'année.</p></div>`;
  h += `<div class="bilan"><p class="hint">Ton année ${B.y} en dramas</p><div class="kpis"><div><b>${B.fin.length}</b><small>fini${B.fin.length > 1 ? "s" : ""}</small></div><div><b>${B.eps}</b><small>épisodes</small></div><div><b>${fmt(B.avg)}</b><small>moyenne</small></div>${B.rew.length ? `<div><b>${B.rew.length}</b><small>revu${B.rew.length > 1 ? "s" : ""}</small></div>` : ""}</div>${B.top.length ? `<h3>Ton podium</h3><ol class="toplist">${B.top.map(n => `<li>${esc(n.drama?.title)} <b>${fmt(avgOf(n))}</b></li>`).join("")}</ol>` : ""}${B.genre ? `<p>Genre préféré : <b>${esc(B.genre)}</b></p>` : ""}</div><div class="row"><button type="button" class="btn gold" data-bilanimg>Créer l'image à partager</button></div>`;
  return h;
}
// Une carte illustrée dessinée dans l'image du bilan (dégradé, liseré, symbole, 드라마, titre).
function loadImg(src) { return new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; }); }
async function drawCard(x, d, X, Y, W, H, first) {
  const L = window.DNCards?.look(d) || { m: "star", c: ["#d4224c", "#8f1636"] }, rr = (p = 0) => { x.beginPath(); x.roundRect ? x.roundRect(X - p, Y - p, W + 2 * p, H + 2 * p, 22 + p) : x.rect(X - p, Y - p, W + 2 * p, H + 2 * p); };
  x.save(); x.shadowColor = "rgba(40,5,15,.45)"; x.shadowBlur = 40; x.shadowOffsetY = 16;
  if (first) { x.fillStyle = "#f2c45a"; rr(7); x.fill(); }
  const g = x.createLinearGradient(X, Y, X + W * .6, Y + H); g.addColorStop(0, L.c[0]); g.addColorStop(1, L.c[1]); x.fillStyle = g; rr(); x.fill(); x.restore();
  x.save(); rr(); x.clip();
  const sh = x.createLinearGradient(0, Y + H * .55, 0, Y + H); sh.addColorStop(0, "rgba(0,0,0,0)"); sh.addColorStop(1, "rgba(0,0,0,.45)"); x.fillStyle = sh; x.fillRect(X, Y, W, H);
  const gl = x.createRadialGradient(X + W / 2, Y + H * .36, 0, X + W / 2, Y + H * .36, W * .5); gl.addColorStop(0, "rgba(255,255,255,.2)"); gl.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = gl; x.fillRect(X, Y, W, H); x.restore();
  x.strokeStyle = "rgba(255,255,255,.4)"; x.lineWidth = 3; rr(-6); x.stroke();
  const img = window.DNCards && await loadImg("data:image/svg+xml;charset=utf-8," + encodeURIComponent(window.DNCards.motifSvg(L.m)));
  if (img) { const s = W * .56; x.drawImage(img, X + (W - s) / 2, Y + H * .16, s, s); }
  x.fillStyle = "rgba(255,255,255,.65)"; x.font = '400 18px "Bungee", "Black Han Sans", sans-serif'; x.fillText("드라마", X + 20, Y + 34);
  // titre en majuscules, sur 3 lignes au plus, en bas de la carte
  x.fillStyle = "#fff"; x.font = '400 30px "Bungee", "Black Han Sans", "Archivo Black", sans-serif';
  const words = String(d?.title || "").toUpperCase().split(/\s+/), lines = [];
  for (const w of words) { const l = lines.length ? lines[lines.length - 1] + " " + w : w; if (lines.length && x.measureText(l).width <= W - 40) lines[lines.length - 1] = l; else lines.push(w); }
  if (lines.length > 3) { lines.length = 3; lines[2] += "…"; }
  lines.forEach((l, i) => x.fillText(l, X + 20, Y + H - 22 - (lines.length - 1 - i) * 32, W - 40));
}
async function bilanImage() {
  const B = bilanData(bilanY), cv = document.createElement("canvas"); cv.width = 1080; cv.height = 1350;
  const x = cv.getContext("2d"), g = x.createLinearGradient(0, 0, 1080, 1350); g.addColorStop(0, "#d4224c"); g.addColorStop(1, "#8f1636");
  try { await document.fonts.load('64px "Bungee", "Black Han Sans"'); await document.fonts.load('700 40px "Lexend"'); } catch {}
  const title = (t, s, y, c = "#fff") => { x.fillStyle = c; x.font = `${s}px "Bungee", "Black Han Sans", "Archivo Black", sans-serif`; x.fillText(t, 90, y); };
  const text = (t, s, y, c = "#ffe3ea", w = 700) => { x.fillStyle = c; x.font = `${w} ${s}px "Lexend", sans-serif`; x.fillText(t, 90, y); };
  x.fillStyle = g; x.fillRect(0, 0, 1080, 1350);
  if (x.roundRect) { x.fillStyle = "#fff"; x.beginPath(); x.roundRect(60, 60, 960, 1230, 48); x.globalAlpha = .08; x.fill(); x.globalAlpha = 1; }
  text("WATCH & NOTE", 34, 160, "#f2c45a", 800); title(`Mon année ${B.y}`, 96, 270);
  const k = [[B.fin.length, "dramas finis"], [B.eps, "épisodes"], [fmt(B.avg), "de moyenne"]];
  k.forEach(([v, l], i) => { const X = 90 + i * 310; x.fillStyle = "#f2c45a"; x.font = '110px "Bungee", "Black Han Sans", sans-serif'; x.fillText(String(v), X, 470); x.fillStyle = "#ffe3ea"; x.font = '700 34px "Lexend", sans-serif'; x.fillText(l, X, 520); });
  if (B.top.length) {
    text("Mon podium", 44, 690, "#fff", 800);
    const W = 260, H = 365, gap = 45, x0 = (1080 - (B.top.length * W + (B.top.length - 1) * gap)) / 2;
    for (const [i, n] of B.top.entries()) await drawCard(x, n.drama, x0 + i * (W + gap), 730, W, H, i === 0);
    B.top.forEach((n, i) => { const cx = x0 + i * (W + gap) + W / 2; x.textAlign = "center"; x.fillStyle = "#f2c45a"; x.font = '64px "Bungee", "Black Han Sans", sans-serif'; x.fillText(fmt(avgOf(n)), cx, 1165); x.fillStyle = "#ffe3ea"; x.font = '700 28px "Lexend", sans-serif'; x.fillText(`${i + 1}${i ? "e" : "re"} place`, cx, 1205); x.textAlign = "left"; });
  }
  if (B.genre) text(`Genre préféré : ${B.genre}`, 40, B.top.length ? 590 : 1050, "#ffe3ea", 700);
  text("Note tes dramas sur drama-note.vercel.app", 30, 1262, "#ffd6de", 700);
  const blob = await new Promise(r => cv.toBlob(r, "image/png")), file = new File([blob], `watch-and-note-${B.y}.png`, { type: "image/png" });
  if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file], title: `Mon année ${B.y} en dramas` }); return; } catch (e) { if (e.name === "AbortError") return; } }
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = file.name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  toast("Image téléchargée : partage-la où tu veux !");
}
document.addEventListener("click", async e => {
  const t = e.target.closest("[data-stab],[data-tp],[data-tset],[data-tcancel],[data-tauto],[data-tshare],[data-tierwho],[data-by],[data-bilanimg]"); if (!t || !($("v-stats").contains(t) || $("v-classement").contains(t))) return;
  const renderStats = render;   // la tier list vit dans le Classement : on redessine la vue ouverte
  const ds = t.dataset;
  if (ds.stab) { statTab = ds.stab; store.set("dn-stat", statTab); return renderStats(); }
  if (ds.tierwho) { tierWho = ds.tierwho; tierSel = null; return renderStats(); }
  if (ds.by) { bilanY = Number(ds.by); return renderStats(); }
  if ("bilanimg" in ds) return bilanImage();
  if (ds.tp) { tierSel = tierSel === ds.tp ? null : ds.tp; return renderStats(); }
  if ("tcancel" in ds) { tierSel = null; return renderStats(); }
  if ("tset" in ds && tierSel) { const tiers = { ...(S.meta.tiers || {}) }; if (ds.tset) tiers[tierSel] = ds.tset; else delete tiers[tierSel]; tierSel = null; return saveTiers(tiers); }
  if ("tauto" in ds) { const tiers = { ...(S.meta.tiers || {}) }; let n = 0; for (const x of uniNotes()) { const a = avgOf(x); if (a == null || tiers[x.tmdb_id]) continue; tiers[x.tmdb_id] = tierFor(a); n++; } if (!n) { toast("Note d'abord tes dramas pour les ranger automatiquement."); return; } await saveTiers(tiers); toast(`${n} drama${n > 1 ? "s" : ""} rangé${n > 1 ? "s" : ""} d'après tes notes : ajuste à ta façon.`); return; }
  if (ds.tshare) { try { if (ds.tshare === "1") { await act(() => API.saveSharedTiers(S.meta.tiers || {})); S.sharedTiers = S.sharedTiers.filter(x => x.user_id !== S.user.id).concat({ user_id: S.user.id, tiers: S.meta.tiers || {} }); toast("Ta tier list est visible par tes salons."); } else { await act(() => API.unshareTiers()); S.sharedTiers = S.sharedTiers.filter(x => x.user_id !== S.user.id); toast("Ta tier list n'est plus montrée."); } renderStats(); } catch {} }
});
document.addEventListener("keydown", e => { if ((e.key === "Enter" || e.key === " ") && e.target.matches?.(".tz[data-tset]")) { e.preventDefault(); e.target.click(); } });

// ---------- Plus ----------
// Petite fenêtre avec un champ texte (remplace prompt(), qui n'a pas le style de l'appli).
function askText(title, label, value = "", yes = "Enregistrer", max = 40) {
  return new Promise(res => {
    let d = $("txtDlg");
    if (!d) { d = document.createElement("dialog"); d.id = "txtDlg"; d.setAttribute("aria-labelledby", "txtT"); document.body.appendChild(d); }
    d.innerHTML = `<form method="dialog" id="txtF"><h2 id="txtT">${esc(title)}</h2><label for="txtI">${esc(label)}</label><input id="txtI" class="search" maxlength="${max}" value="${esc(value)}" autocomplete="off"><div class="row end"><button type="button" class="btn ghost" id="txtNo">Annuler</button><button class="btn" id="txtYes">${esc(yes)}</button></div></form>`;
    const done = v => { if (d.open) d.close(); res(v); };
    $("txtNo").onclick = () => done(null); d.oncancel = () => res(null);
    $("txtF").onsubmit = e => { e.preventDefault(); const v = $("txtI").value.trim(); done(v || null); };
    d.showModal(); $("txtI").select();
  });
}
const NEED_V2 = `<p class="hint">Disponible dès que la base de données est mise à jour (partie « Version 2 » de supabase/schema.sql).</p>`;
function renderPlus() {
  const ex = S.meta?.extras || [], trash = [...S.notes.values()].filter(n => n.extra?.trashed_at).sort((a, b) => String(b.extra.trashed_at).localeCompare(String(a.extra.trashed_at)));
  let h = `<h2 class="vt">Plus</h2><div class="plus">`;
  if (S.myCode) h += `<div class="card"><h3>Mon code</h3>${myCodeBox()}</div>`;
  if (v7()) h += `<div class="card"><div class="tog"><div><b>Partager ma progression</b><small>Tes ami·es de salon voient l'épisode où tu en es dans tes dramas en cours (pour « La course » dans Le salon). Jamais tes notes.</small></div><button type="button" class="sw2" role="switch" aria-checked="${shareProg()}" aria-label="Partager ma progression" data-shareprog="${shareProg() ? "0" : "1"}"><i></i></button></div></div>`;
  h += `<div class="card"><h3>Mes salons</h3>${S.salons.map(s => `<div class="srow" style="--sc:${s.color || "#d4224c"}"><span class="spdot"></span><div><b>${esc(s.name)}</b><small>${memberIds(s).map(u => esc(nameOf(u))).join(", ")}${s.bet_mode !== false ? " · mode pari" : ""}</small></div>${s.id === salon()?.id ? `<span class="tag">Affiché</span>` : `<button type="button" class="btn link small" data-usesalon="${s.id}">Afficher</button>`}<button type="button" class="btn small" data-salonpg="${s.id}">Gérer</button></div>`).join("") || `<p class="hint">Aucun salon pour l'instant. Tu peux très bien noter seul·e : les salons servent seulement à comparer avec des ami·es.</p>`}
    <form class="field" id="createF"><label for="cName">Créer un salon</label><div class="row"><input id="cName" maxlength="40" placeholder="Ex. : Les accros du lundi" style="flex:1"><button class="btn small">Créer</button></div></form>
    <form class="field" id="joinF"><label for="jCode">Rejoindre avec une clé</label><div class="row"><input id="jCode" maxlength="12" placeholder="Ex. : K7PQ2MX" autocapitalize="characters" style="flex:1;text-transform:uppercase"><button class="btn small">Rejoindre</button></div></form></div>`;
  h += `<div class="card"><h3>Mon prénom</h3><form class="field" id="nameF"><label for="pName">Ce que voient les personnes de tes salons</label><div class="row"><input id="pName" maxlength="40" value="${esc(S.profile?.name)}" style="flex:1" required><button class="btn small">Enregistrer</button></div></form></div>`;
  const cust = customCrit();
  h += `<details class="card xdet" id="xDet" ${xOpen ? "open" : ""}><summary><h3>Critères en plus</h3><span class="hint">${ex.length ? `${ex.length} choisi${ex.length > 1 ? "s" : ""}` : "Aucun pour l'instant"} · toucher pour ${xOpen ? "replier" : "voir"}</span></summary><p class="hint">Les dix critères de base sont toujours là. Coche ceux que tu veux noter en plus.</p><div class="xtr">${[...EXTRA, ...cust].map(([k, l, d]) => `<label><input type="checkbox" data-extra="${k}" ${ex.includes(k) ? "checked" : ""}><b>${esc(l)}${k.startsWith("c_") ? ` <span class="tag">perso</span>` : ""}</b><small>${esc(d)}</small>${k.startsWith("c_") ? `<button type="button" class="btn link small" data-cdel="${k}">Supprimer</button>` : ""}</label>`).join("")}</div>`
    + (v2() ? (cust.length < 6 ? `<form class="field" id="critF"><label for="critN">Créer ton propre critère</label><div class="row"><input id="critN" maxlength="24" placeholder="Ex. : Bromance" style="flex:1"><button class="btn small">Créer</button></div><input id="critD" maxlength="80" placeholder="En une phrase, ce que tu notes (facultatif)" class="search" style="margin-top:6px"></form>` : `<p class="hint">Tu as déjà 6 critères à toi.</p>`) : NEED_V2) + `</details>`;
  h += `<div class="card"><h3>Ma clé de récupération</h3><p class="hint">C'est elle qui permet de retrouver ton compte sur un autre appareil. Perdue ? Crée-en une nouvelle : l'ancienne ne marchera plus.</p><button type="button" class="btn small gold" data-newkey>Créer une nouvelle clé</button></div>`;
  h += `<div class="card"><h3>Mes données</h3><p class="hint">Tes notes t'appartiennent : télécharge-les quand tu veux (JSON pour les restaurer, CSV pour un tableur).</p><div class="row"><button type="button" class="btn small ghost" data-export>Sauvegarde (JSON)</button><button type="button" class="btn small ghost" data-csv>Tableau (CSV)</button><button type="button" class="btn small ghost" data-restore>Restaurer une sauvegarde</button></div><input type="file" id="restoreF" accept=".json,application/json" hidden></div>`;
  h += `<div class="card"><h3>Importer des dramas</h3><p class="hint">Depuis un tableau CSV (avec une colonne « Titre »), une simple liste de titres (un par ligne) ou une ancienne sauvegarde Drama notes. Tu vérifies chaque drama retrouvé avant l'import.</p><button type="button" class="btn small gold" data-import>Choisir un fichier</button><input type="file" id="importF" accept=".json,.csv,.txt,application/json,text/csv,text/plain" hidden></div>`;
  if (v2()) h += `<div class="card"><h3>Corbeille${trash.length ? ` · ${trash.length}` : ""}</h3>${trash.length ? `<ul class="list">${trash.map(n => `<li><div class="item norank">${poster(n.drama)}<span><span class="t">${esc(n.drama?.title)}</span><span class="s">Mis à la corbeille le ${new Date(n.extra.trashed_at).toLocaleDateString("fr-FR")}</span></span><span class="row" style="gap:4px"><button type="button" class="btn small ghost" data-untrash="${n.tmdb_id}">Restaurer</button><button type="button" class="btn link small" data-purge="${n.tmdb_id}">Supprimer</button></span></div></li>`).join("")}</ul>` : `<p class="hint">Vide. Un drama retiré de ta liste y reste jusqu'à ce que tu le supprimes pour de bon.</p>`}</div>`;
  if (secureOn()) h += `<div class="card" id="secCard"><h3>Sécuriser mon compte</h3>${secureBody("plus")}</div>`;
  h += `<div class="card"><h3>Mon compte</h3><div class="row"><button type="button" class="btn small ghost" data-logout>Quitter ce compte sur cet appareil</button></div><div class="row" style="margin-top:10px"><button type="button" class="btn link" data-delacc>Supprimer mon compte</button></div></div>`;
  h += `<div class="card"><h3>À propos</h3><p><a href="#accueil">Voir la page d'accueil</a></p><div class="tmdb"><img src="/icons/tmdb.svg" alt="TMDB" data-tmdblogo><p class="hint">This product uses the TMDB API but is not endorsed or certified by TMDB. Titres, affiches, épisodes et plateformes viennent de The Movie Database.</p></div><p class="hint"><a href="/confidentialite.html">Confidentialité</a> · <a href="/mentions-legales.html">Mentions légales</a></p></div></div>`;
  $("v-plus").innerHTML = h;
  const lg = document.querySelector("[data-tmdblogo]"); if (lg) lg.addEventListener("error", () => lg.remove());
}
async function invite(id) {
  const s = S.salons.find(x => x.id === id); if (!s) return;
  const url = `${location.origin}/?invite=${encodeURIComponent(s.invite_code)}`;
  const text = `Rejoins mon salon « ${s.name} » sur Watch & Note pour comparer nos notes de dramas et de séries ! Ouvre le lien, ou entre la clé ${s.invite_code} dans l'appli.`;
  if (navigator.share) { try { await navigator.share({ title: "Watch & Note", text, url }); return; } catch (e) { if (e.name === "AbortError") return; } }
  try { await navigator.clipboard.writeText(`${text} ${url}`); toast("Lien d'invitation copié : colle-le dans un message."); }
  catch { await ask("Ton lien d'invitation", `${url} (code ${s.invite_code})`, "OK"); }
}
async function joinCode(code) {
  const s = await act(() => API.joinSalon(code), "Impossible de rejoindre le salon");
  if (!s) { toast("Clé inconnue : vérifie-la avec la personne qui te l'a envoyée."); return false; }
  store.set("dn-salon", s.id); await loadAll(); render(); toast(`Bienvenue dans « ${s.name} » !`); return true;
}
document.addEventListener("submit", async e => {
  const f = e.target; if (!["createF", "joinF", "nameF", "critF"].includes(f.id)) return; e.preventDefault();
  try {
    if (f.id === "createF") { const s = await act(() => API.createSalon($("cName").value), "Création impossible"); store.set("dn-salon", s.id); await loadAll(); render(); openSalons("ready", s.id); }
    if (f.id === "joinF") { const c = $("jCode").value.trim(); if (c) await joinCode(c); }
    if (f.id === "nameF") { const n = $("pName").value.trim().slice(0, 40); if (!n) return; S.profile = await act(() => API.saveProfile({ name: n })); S.names.set(S.user.id, n); toast("Prénom enregistré."); }
    if (f.id === "critF") {
      const l = $("critN").value.trim().slice(0, 24); if (!l) return;
      if ([...ALLCRIT, ...customCrit()].some(c => foldT(c[1]) === foldT(l))) { toast("Ce critère existe déjà."); return; }
      const k = "c_" + Math.random().toString(36).slice(2, 8), custom = [...(S.meta.custom || []), { k, l, d: $("critD").value.trim().slice(0, 80) }], extras = [...(S.meta.extras || []), k];
      S.meta = await act(() => API.saveMeta({ custom, extras }), "Création impossible"); renderPlus(); toast(`Critère « ${l} » créé et activé.`);
    }
  } catch {}
});
document.addEventListener("change", async e => {
  const k = e.target.dataset?.extra; if (!k) return;
  const before = S.meta.extras || [], next = e.target.checked ? [...new Set([...before, k])] : before.filter(x => x !== k);
  S.meta = { ...S.meta, extras: next };
  try { await act(() => API.saveMeta({ extras: next })); } catch { S.meta = { ...S.meta, extras: before }; e.target.checked = !e.target.checked; }
});
function download(name, text, type) {
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
const today = () => new Date().toISOString().slice(0, 10);
function exportData() {
  const me = S.user.id;
  const data = { app: "Watch & Note", format: 2, exporte_le: new Date().toISOString(), compte: { prenom: S.profile?.name }, criteres_en_plus: S.meta?.extras || [], criteres_perso: S.meta?.custom || [], tier_list: S.meta?.tiers || {},
    notes: [...S.notes.values()], mis_en_commun: S.published.filter(p => p.user_id === me), paris: S.guesses.filter(g => g.user_id === me),
    salons: S.salons.map(s => ({ nom: s.name, code: s.invite_code })) };
  download(`watch-and-note-${today()}.json`, JSON.stringify(data, null, 2), "application/json");
}
function exportCsv() {
  const crit = [...ALLCRIT, ...customCrit()], q = v => { const s = v == null ? "" : String(v); return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const n2 = v => (num(v) ? String(v).replace(".", ",") : "");
  const head = ["Titre", "Titre original", "Année", "Statut", "Épisode", "Épisodes", "Vu le", "Moyenne", "Note d'ensemble", ...crit.map(c => c[1]), "Genres", "Plateformes", "Revisionnages"];
  const rows = liveNotes().map(n => [n.drama?.title, n.drama?.original, n.drama?.year, statLabel(n.status), n.ep, totEps(n), n.seen_at ? n.seen_at.slice(0, 10) : "", n2(avgOf(n)), n2(n.global), ...crit.map(c => n2(n.crit?.[c[0]])), (n.drama?.genres || []).join(", "), (n.drama?.platforms || []).join(", "), (n.extra?.rewatches || []).length || ""]);
  download(`watch-and-note-${today()}.csv`, "\ufeff" + [head, ...rows].map(r => r.map(q).join(";")).join("\r\n"), "text/csv");
}
// Restaurer une sauvegarde JSON : les dramas du fichier remplacent ceux du même titre dans ta liste.
async function restoreFile(file) {
  let data; try { data = JSON.parse(await file.text()); } catch { toast("Ce fichier n'est pas une sauvegarde Watch & Note."); return; }
  const rows = (Array.isArray(data?.notes) ? data.notes : []).filter(n => Number.isInteger(Number(n?.tmdb_id)) && n.drama?.title).map(n => clean({ ...n, tmdb_id: Number(n.tmdb_id), extra: n.extra || {} }));
  if (!rows.length) { toast("Aucun drama trouvé dans ce fichier."); return; }
  const same = rows.filter(r => S.notes.has(r.tmdb_id)).length;
  if (!(await ask("Restaurer cette sauvegarde ?", `${rows.length} drama${rows.length > 1 ? "s" : ""} dans le fichier${same ? `, dont ${same} déjà dans ta liste : leurs notes seront remplacées par celles de la sauvegarde` : ""}. Les autres dramas de ta liste ne bougent pas.`, "Restaurer"))) return;
  try {
    await act(() => API.importNotes(rows), "Restauration impossible");
    if (v2() && data.criteres_perso?.length && !S.meta.custom?.length) await API.saveMeta({ custom: data.criteres_perso.slice(0, 6), extras: [...new Set([...(S.meta.extras || []), ...(data.criteres_en_plus || [])])] }).catch(() => {});
    await loadAll(); render(); toast(`${rows.length} drama${rows.length > 1 ? "s" : ""} restauré${rows.length > 1 ? "s" : ""}.`);
  } catch {}
}
document.addEventListener("change", e => { if (e.target.id === "restoreF" && e.target.files?.[0]) { restoreFile(e.target.files[0]); e.target.value = ""; } });

// ---------- Importer des dramas ----------
// Accepte : la sauvegarde de la version d'Audrey (JSON), une sauvegarde Drama notes (JSON), un tableau CSV
// (une colonne « Titre », et si possible Statut, Vu le, notes…) ou une simple liste de titres (un par ligne).
// Chaque titre est retrouvé sur TMDB ; on montre les correspondances avant d'enregistrer quoi que ce soit.
const STAT_BY_LABEL = Object.fromEntries(STAT.map(([k, l]) => [foldT(l), k]));
const numFr = v => { const x = Number(String(v ?? "").replace(",", ".").trim()); return String(v ?? "").trim() !== "" && isFinite(x) && x >= 0 && x <= 10 ? Math.round(x * 2) / 2 : null; };
const isoOf = v => { if (v == null || v === "") return null; if (typeof v === "number") return new Date(v).toISOString(); const m = String(v).match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/); const d = m ? new Date(+m[3], +m[2] - 1, +m[1], 12) : new Date(v); return isNaN(d) ? null : d.toISOString(); };
function parseCsv(text) {
  const t = text.replace(/^\ufeff/, ""), sep = (t.split("\n")[0].match(/;/g) || []).length >= (t.split("\n")[0].match(/,/g) || []).length ? ";" : ",";
  const rows = []; let row = [], cell = "", q = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) { if (c === '"' && t[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') q = false; else cell += c; }
    else if (c === '"') q = true; else if (c === sep) { row.push(cell); cell = ""; } else if (c === "\n" || c === "\r") { if (c === "\r" && t[i + 1] === "\n") i++; row.push(cell); rows.push(row); row = []; cell = ""; } else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter(r => r.some(x => x.trim()));
}
// Transforme le fichier en éléments { title, year?, row (note à enregistrer, sans drama), custom? }.
function importItems(name, text) {
  let data = null; try { data = JSON.parse(text); } catch {}
  const critKeys = new Map([...ALLCRIT, ...customCrit()].map(([k, l]) => [foldT(l), k]));
  if (data && data.dramas && data.mesNotes) {   // version d'Audrey
    const custom = (data.criteres?.personnalises || []).map(c => ({ old: c.k, k: c.k?.startsWith("c_") ? c.k : "c_" + String(c.k || "").replace(/[^a-z0-9]/gi, "").slice(0, 10), l: c.l, d: c.d }));
    const ck = new Map(custom.map(c => [c.old, c.k]));
    const items = Object.entries(data.mesNotes).filter(([id]) => data.dramas[id]?.title).map(([id, m]) => {
      const d = data.dramas[id], crit = {}; m = m || {};
      for (const [k, v] of Object.entries(m.c || {})) { const kk = C.KEYS.includes(k) ? k : ck.get(k); if (kk && num(v)) crit[kk] = v; }
      const extra = {}; if (Array.isArray(m.rewatches) && m.rewatches.length) extra.rewatches = m.rewatches.filter(r => r?.at).map(r => isoOf(r.at)); if (m.droppedAt) extra.abandon_at = isoOf(m.droppedAt);
      return { title: d.title, year: d.year || null, row: { crit, global: num(m.global) ? m.global : null, status: STAT.some(s => s[0] === m.status) ? m.status : "a_voir", ep: num(m.ep) ? m.ep : null, seen_at: isoOf(m.seenAt), extra } };
    });
    return { kind: "une ancienne sauvegarde Drama notes", items, custom };
  }
  if (data && Array.isArray(data.notes)) return { kind: "une sauvegarde Watch & Note", backup: data, items: [] };
  const rows = /\.(csv|tsv)$/i.test(name) || /[;,]/.test(text.split("\n")[0]) ? parseCsv(text) : null;
  if (rows && rows.length > 1 && rows[0].some(h => /^titre$|^title$/i.test(h.trim()))) {
    const head = rows[0].map(h => foldT(h.trim())), col = n => head.findIndex(h => h === n);
    const iT = Math.max(col("titre"), col("title")), iY = Math.max(col("annee"), col("year")), iS = Math.max(col("statut"), col("status")), iE = Math.max(col("episode"), col("episode en cours")), iV = Math.max(col("vu le"), col("date de fin")), iG = Math.max(col("note d'ensemble"), col("ma note globale"), col("note"));
    const items = rows.slice(1).filter(r => (r[iT] || "").trim()).map(r => {
      const crit = {}; head.forEach((h, i) => { const k = critKeys.get(h); const v = numFr(r[i]); if (k && v != null) crit[k] = v; });
      const st = STAT_BY_LABEL[foldT((r[iS] || "").trim())] || ((r[iV] || "").trim() ? "vu" : "a_voir");
      return { title: r[iT].trim(), year: Number(r[iY]) || null, row: { crit, global: iG >= 0 ? numFr(r[iG]) : null, status: st, ep: iE >= 0 && Number(r[iE]) ? Number(r[iE]) : null, seen_at: iV >= 0 ? isoOf((r[iV] || "").trim()) : null, extra: {} } };
    });
    return { kind: "un tableau", items };
  }
  const titles = text.split(/\r?\n/).map(l => l.replace(/^[-*•\d.)\s]+/, "").trim()).filter(l => l && l.length <= 120);
  return { kind: "une liste de titres", items: [...new Set(titles)].map(title => ({ title, row: { crit: {}, global: null, status: "a_voir", ep: null, seen_at: null, extra: {} } })) };
}
let IMP = null;
function impDlg() {
  let d = $("impDlg");
  if (!d) { d = document.createElement("dialog"); d.id = "impDlg"; d.setAttribute("aria-labelledby", "impT"); document.body.appendChild(d); d.addEventListener("click", impClick); d.addEventListener("change", e => { const i = e.target.dataset?.imp, a = e.target.dataset?.impalt; if (i != null && IMP) IMP.items[i].on = e.target.checked, paintImp(); if (a != null && IMP) { const x = IMP.items[a]; x.match = x.alts[Number(e.target.value)]; x.have = S.notes.has(x.match.id) && !S.notes.get(x.match.id).extra?.trashed_at; x.on = !x.have; paintImp(); } }); d.addEventListener("cancel", () => { if (IMP) IMP.stop = true; }); }
  return d;
}
function paintImp() {
  const d = impDlg(), it = IMP.items, found = it.filter(x => x.match), on = it.filter(x => x.on).length, todo = it.filter(x => x.match === undefined).length;
  d.innerHTML = `<div class="row" style="justify-content:space-between"><h2 id="impT">Importer des dramas</h2><button type="button" class="x" data-impclose aria-label="Fermer">✕</button></div>
    <p class="hint">Fichier lu : ${esc(IMP.kind)} · ${it.length} drama${it.length > 1 ? "s" : ""}. ${todo ? `Recherche sur TMDB… (${it.length - todo}/${it.length})` : `${found.length} retrouvé${found.length > 1 ? "s" : ""} sur TMDB. Vérifie les correspondances, décoche celles qui sont fausses.`}</p>
    <ul class="implist">${it.map((x, i) => x.match ? `<li><input type="checkbox" data-imp="${i}" ${x.on ? "checked" : ""} ${x.have ? "disabled" : ""} aria-label="Importer ${esc(x.title)}">${poster(x.match)}<span><b>${esc(x.match.title)}</b> <small>${[x.match.year, x.match.country].filter(Boolean).join(" · ")}${foldT(x.match.title) !== foldT(x.title) ? ` · ton titre : « ${esc(x.title)} »` : ""}${x.have ? " · déjà dans ta liste" : ""}${x.row.status !== "a_voir" ? ` · ${statLabel(x.row.status)}` : ""}${avgOf(x.row) != null ? ` · note ${fmt(avgOf(x.row))}` : ""}</small>${(x.alts || []).length > 1 ? `<select class="impalt" data-impalt="${i}" aria-label="Choisir le bon drama pour « ${esc(x.title)} »">${x.alts.map((m, j) => `<option value="${j}" ${m.id === x.match.id ? "selected" : ""}>${esc(m.title)}${m.year ? ` (${m.year}` : " ("}${m.country ? `${m.year ? ", " : ""}${m.country}` : ""})${m.anim ? " · animé" : ""}</option>`).join("")}</select>` : ""}</span></li>` : x.match === null ? `<li class="none"><span aria-hidden="true">—</span><span>« ${esc(x.title)} » <small>pas trouvé sur TMDB : ajoute-le à la main avec un autre titre</small></span></li>` : `<li class="none"><span aria-hidden="true">…</span><span>${esc(x.title)}</span></li>`).join("")}</ul>
    <p class="hint" id="impMsg" role="status">${IMP.msg || ""}</p>
    <div class="row end"><button type="button" class="btn ghost" data-impclose>Annuler</button><button type="button" class="btn" data-impgo ${todo || !on || IMP.busy ? "disabled" : ""}>Importer ${on} drama${on > 1 ? "s" : ""}</button></div>`;
}
async function startImport(file) {
  const text = await file.text(), r = importItems(file.name, text);
  if (r.backup) return restoreFile(file);
  if (!r.items.length) { toast("Aucun drama trouvé dans ce fichier."); return; }
  if (r.items.length > 300) r.items = r.items.slice(0, 300);
  IMP = { kind: r.kind, custom: r.custom || [], items: r.items.map(x => ({ ...x, match: undefined, on: false })), stop: false };
  paintImp(); impDlg().showModal();
  let next = 0;
  const work = async () => {
    while (next < IMP.items.length && !IMP.stop) {
      const x = IMP.items[next++];
      try { const { results } = await API.tmdbSearch(x.title); const pick = (x.year && results.find(m => m.year === x.year)) || results[0]; x.match = pick || null; x.alts = results.slice(0, 8); }
      catch { x.match = null; }
      if (x.match) { x.have = S.notes.has(x.match.id) && !S.notes.get(x.match.id).extra?.trashed_at; x.on = !x.have; }
      if (!IMP.stop) paintImp();
    }
  };
  await Promise.all([work(), work(), work()]);
}
async function impClick(e) {
  const t = e.target.closest("[data-impclose],[data-impgo]"); if (!t) return;
  if ("impclose" in t.dataset) { IMP.stop = true; impDlg().close(); return; }
  const pick = IMP.items.filter(x => x.on && x.match), seen = new Set(); IMP.busy = true; IMP.msg = "Récupération des épisodes et des plateformes…"; paintImp();
  const rows = [];
  for (const x of pick) {
    if (seen.has(x.match.id)) continue; seen.add(x.match.id);
    let d = x.match; try { d = await API.tmdbDetails(x.match.id); } catch {}
    rows.push(clean({ tmdb_id: x.match.id, drama: { title: d.title, original: d.original, year: d.year, poster: d.poster, episodes: d.episodes, genres: d.genres || [], platforms: d.platforms || [], country: d.country, runtime: d.runtime || null, fetched_at: Date.now() }, ...x.row }));
    IMP.msg = `Préparation : ${rows.length}/${pick.length}`; $("impMsg").textContent = IMP.msg;
  }
  try {
    if (v2() && IMP.custom.length) { const have = new Set((S.meta.custom || []).map(c => c.k)), add = IMP.custom.filter(c => !have.has(c.k)).map(({ k, l, d }) => ({ k, l, d })); if (add.length) await API.saveMeta({ custom: [...(S.meta.custom || []), ...add].slice(0, 6), extras: [...new Set([...(S.meta.extras || []), ...add.map(c => c.k)])] }); }
    await act(() => API.importNotes(rows), "Import impossible");
    impDlg().close(); IMP = null; await loadAll(); render(); toast(`${rows.length} drama${rows.length > 1 ? "s" : ""} importé${rows.length > 1 ? "s" : ""}.`);
  } catch { IMP.busy = false; IMP.msg = ""; paintImp(); }
}
document.addEventListener("change", e => { if (e.target.id === "importF" && e.target.files?.[0]) { startImport(e.target.files[0]); e.target.value = ""; } });

// ---------- clics globaux ----------
document.addEventListener("click", async e => {
  if (e.target.closest("[data-start],[data-epq],[data-stale],[data-addq]") || !e.target.isConnected) return;
  const t = e.target.closest("[data-salonpg],[data-shareprog],[data-betv],[data-betlow],[data-duoskip],[data-duonext],[data-wish],[data-allbadges],[data-betinfo],[data-betmenu],[data-salons],[data-copykey],[data-sharecode],[data-addcode],[data-open],[data-add],[data-go],[data-ep1],[data-rank],[data-partner],[data-reveal],[data-peek],[data-betmode],[data-betyes],[data-betno],[data-oyclose],[data-invite],[data-renew],[data-rename],[data-leave],[data-usesalon],[data-export],[data-csv],[data-restore],[data-import],[data-untrash],[data-purge],[data-cdel],[data-logout],[data-delacc],[data-newkey],[data-keyok],[data-close]");
  if (!t) return;
  const ds = t.dataset;
  if (ds.ep1) { e.stopPropagation(); nextEp(Number(ds.ep1)); return; }
  if ("close" in ds) { t.closest("dialog").close(); return; }
  if (ds.open && !e.target.closest("[data-ep1]")) { openFiche(ds.open); return; }
  if ("add" in ds) return openAdd();
  if (ds.go) { location.hash = ds.go; return; }
  if (ds.rank) { rankMode = ds.rank; store.set("dn-rank", rankMode); return renderRank(); }
  if (ds.partner) { store.set("dn-partner-" + salon().id, ds.partner); duoResult = null; duoSkip = 0; return renderDuo(); }
  if (ds.reveal) { const v = betSel[ds.reveal]; if (v == null) return; return doReveal(Number(ds.reveal), v, t); }
  if (ds.peek) { if (!(await ask("Voir sa note sans parier ?", "Tu ne gagneras pas de points sur ce drama, et tu ne pourras plus parier dessus.", "Voir sa note"))) return; return doReveal(Number(ds.peek), null, t); }
  if (ds.betmode) { S.betMenu = false;
    const on = ds.on === "1", sl = S.salons.find(x => x.id === ds.betmode), alone = memberIds(sl).length < 2;
    if (!on && !(await ask(v3() && !alone ? "Proposer de couper le mode pari ?" : "Couper le mode pari ?", v3() && !alone ? `Les autres membres de « ${sl.name} » verront ta proposition. Le mode pari ne sera coupé que lorsque tout le monde aura accepté ; alors toutes les notes mises en commun deviendront visibles.` : "Toutes les notes mises en commun deviendront visibles tout de suite. Tu pourras le réactiver.", v3() && !alone ? "Proposer" : "Couper"))) return;
    try { await act(() => API.setBetMode(ds.betmode, on)); await loadAll(); render(); S.repaintSalonPg?.(); const now = S.salons.find(x => x.id === ds.betmode); toast(on ? "Mode pari activé." : now?.bet_mode === false ? "Mode pari coupé : les notes se voient directement." : "Proposition envoyée : elle apparaît chez les autres membres."); } catch {} return; }
  if ("oyclose" in ds) { store.set("dn-oy", new Date().toDateString()); return render(); }
  if (ds.betyes || ds.betno) { const id = ds.betyes || ds.betno; try { await act(() => API.answerBetOff(id, !!ds.betyes)); await loadAll(); render(); const now = S.salons.find(x => x.id === id); toast(ds.betno ? "Proposition retirée : le mode pari reste activé." : now?.bet_mode === false ? "Tout le monde a accepté : le mode pari est coupé." : "Accord enregistré. On attend les autres membres."); } catch {} return; }
  if (ds.invite) return invite(ds.invite);
  if (ds.salonpg) { $("salonDlg")?.open && $("salonDlg").close(); return openSalonPage(ds.salonpg); }
  if (ds.shareprog) return setShareProg(ds.shareprog === "1");
  if (ds.betv) { const [id, v] = ds.betv.split(":"); betSel[id] = betSel[id] === Number(v) ? null : Number(v); return renderDuo(); }
  if (ds.betlow) { betSel["low" + ds.betlow] = true; return renderDuo(); }
  if ("duoskip" in ds) { duoSkip++; return renderDuo(); }
  if ("duonext" in ds) { duoResult = null; duoSkip = 0; return renderDuo(); }
  if (ds.wish) return addWish(Number(ds.wish));
  if ("allbadges" in ds) { showAllBadges = !showAllBadges; return renderDuo(); }
  if ("betinfo" in ds) return ask("Le mode pari", "Quand il est activé, les notes de tes ami·es restent cachées. Pour voir celle d'un drama que vous avez tous les deux mis en commun, tu paries sur sa moyenne puis tu retournes la carte : pile juste = 10 points, 4 de moins par point d'écart. Pour le couper, il faut l'accord de tout le salon.", "Compris");
  if ("betmenu" in ds) { S.betMenu = !S.betMenu; return renderDuo(); }
  if (ds.salons) return openSalons(ds.salons);
  if ("sharecode" in ds) return shareCode();
  if (ds.addcode) return addByCode(ds.addcode);
  if (ds.copykey) { try { await navigator.clipboard.writeText(ds.copykey); toast("Clé copiée : colle-la dans un message."); } catch { toast(`La clé : ${ds.copykey}`); } return; }
  if (ds.usesalon) { store.set("dn-salon", ds.usesalon); return render(); }
  if (ds.renew) { if (!(await ask("Changer la clé ?", "L'ancienne clé et l'ancien lien ne marcheront plus. Les membres actuel·les restent.", "Changer"))) return; try { await act(() => API.renewCode(ds.renew)); await loadAll(); render(); S.repaintSalonPg?.(); toast("Nouveau code créé."); } catch {} return; }
  if (ds.rename) { const s = S.salons.find(x => x.id === ds.rename); const n = await askText("Renommer le salon", "Nouveau nom", s.name); if (!n) return; try { await act(() => API.renameSalon(s.id, n.trim().slice(0, 40))); await loadAll(); render(); S.repaintSalonPg?.(); } catch {} return; }
  if (ds.leave) { const s = S.salons.find(x => x.id === ds.leave); if (!(await ask(`Quitter « ${s.name} » ?`, "Tu ne verras plus les notes de ce salon et ses membres ne verront plus les tiennes. Tes notes restent dans ta liste.", "Quitter"))) return; try { await act(() => API.leaveSalon(s.id)); $("salonPg")?.open && $("salonPg").close(); await loadAll(); render(); toast("Tu as quitté le salon."); } catch {} return; }
  if ("export" in ds) return exportData();
  if ("csv" in ds) return exportCsv();
  if ("restore" in ds) return $("restoreF").click();
  if ("import" in ds) return $("importF").click();
  if (ds.untrash) { await restoreTrash(Number(ds.untrash)); return renderPlus(); }
  if (ds.purge) { const id = Number(ds.purge), n = S.notes.get(id); if (!(await ask("Supprimer pour de bon ?", `« ${n?.drama?.title} » et ses notes seront effacés définitivement.`, "Supprimer"))) return; try { await act(() => API.deleteNote(id), "Suppression impossible"); S.notes.delete(id); dropPub(id); if (S.meta?.tiers?.[id]) { const tiers = { ...S.meta.tiers }; delete tiers[id]; S.meta = { ...S.meta, tiers }; API.saveMeta({ tiers }).catch(() => {}); } renderPlus(); toast("Supprimé."); } catch {} return; }
  if (ds.cdel) { e.preventDefault(); const c = customCrit().find(x => x[0] === ds.cdel); if (!(await ask(`Supprimer « ${c?.[1]} » ?`, "Le critère disparaît de tes fiches. Les notes déjà données dessus restent dans tes moyennes.", "Supprimer"))) return;
    try { const custom = (S.meta.custom || []).filter(x => x.k !== ds.cdel), extras = (S.meta.extras || []).filter(x => x !== ds.cdel); S.meta = await act(() => API.saveMeta({ custom, extras })); renderPlus(); } catch {} return; }
  if ("logout" in ds) {
    { const id = ident(); const linked = id.email || id.google; if (!(await ask("Quitter ce compte ici ?", linked ? `Pour revenir, touche « J'ai déjà un compte » puis ${id.google ? "« Continuer avec Google »" : `« Recevoir un lien » avec ${id.email}`}. Ta clé de récupération marche aussi.` : "Ton compte n'est relié à aucun e-mail : pour le retrouver ensuite, il te faudra ta clé de récupération. Sans elle, il sera perdu.", linked ? "Quitter" : "J'ai ma clé, quitter"))) return; }
    await API.signOut(); return;
  }
  if ("keyok" in ds) { store.set("dn-keyok-" + S.user.id, "1"); return renderList(); }
  if ("newkey" in ds) {
    if (!(await ask("Créer une nouvelle clé ?", "L'ancienne clé ne marchera plus. La nouvelle s'affichera une seule fois.", "Créer"))) return;
    try { const k = await act(() => API.newKey(), "Création impossible"); showKey(k, () => { store.set("dn-keyok-" + S.user.id, "1"); $("app").hidden = false; render(); }); } catch {}
    return;
  }
  if ("delacc" in ds) {
    if (!(await ask("Supprimer ton compte ?", "Toutes tes notes, tes paris et ta place dans tes salons seront effacés pour de bon. Pense à télécharger tes données avant.", "Continuer"))) return;
    if (!(await ask("Dernière confirmation", "C'est définitif : on ne pourra rien récupérer.", "Tout supprimer"))) return;
    try { await act(() => API.deleteAccount(), "Suppression impossible"); } catch {}
    return;
  }
});
$("addBtn").addEventListener("click", () => openAdd());
document.addEventListener("keydown", e => { if ((e.key === "Enter" || e.key === " ") && e.target.matches?.("div.item[data-open]")) { e.preventDefault(); openFiche(e.target.dataset.open); } });
// Code public : 8 caractères, affichés en deux blocs (XXXX-XXXX).
const fmtCode = c => (c ? `${c.slice(0, 4)}-${c.slice(4)}` : "");
function myCodeBox() {
  if (!S.myCode) return "";
  return `<div class="slkey mine"><small>Mon code</small><b class="code">${esc(fmtCode(S.myCode))}</b><p class="hint">Donne-le à tes ami·es : elles et ils pourront t'ajouter à leurs salons.</p><div class="row center"><button type="button" class="btn gold" data-sharecode>Partager mon code</button><button type="button" class="btn ghost" data-copykey="${esc(fmtCode(S.myCode))}">Copier</button></div></div>`;
}
async function shareCode() {
  const text = `Ajoute-moi à ton salon Watch & Note avec mon code : ${fmtCode(S.myCode)}`;
  if (navigator.share) { try { await navigator.share({ title: "Watch & Note", text }); return; } catch (e) { if (e.name === "AbortError") return; } }
  try { await navigator.clipboard.writeText(text); toast("Code copié : colle-le dans un message."); } catch { toast(`Ton code : ${fmtCode(S.myCode)}`); }
}
// Ajouter quelqu'un à un salon avec son code public.
async function addByCode(sid) {
  const s = S.salons.find(x => x.id === sid); if (!s) return;
  const c = await askText(`Ajouter à « ${s.name} »`, "Le code de ton ami·e (8 lettres et chiffres, dans son onglet Plus)", "", "Ajouter", 12); if (!c) return;
  const k = c.replace(/[^A-Za-z0-9]/g, "");
  if (k.length === 7) { toast("Ça, c'est une clé de salon (7 caractères) : il faut le code de la personne, 8 caractères."); return; }
  try {
    const n = await act(() => API.addByCode(sid, c), "Ajout impossible");
    if (!n) { toast("Code inconnu : vérifie-le avec ton ami·e."); return; }
    await loadAll(); render(); if ($("salonDlg")?.open) $("salonDlg").close(); toast(`${n} fait maintenant partie de « ${s.name} ».`);
  } catch {}
}
// ---------- Page d'un salon : couleur, podium, membres, clé, mode pari, quitter ----------
const SCOLORS = ["#d4224c", "#e0559a", "#7a3fa0", "#3a5f8f", "#0e9a70", "#c0851d"];
const podCache = {};
async function loadPodium(id) { try { podCache[id] = await API.salonPodium(id); } catch { podCache[id] = []; } }
function podiumHtml(s, compact) {
  const rows = (podCache[s.id] || []).slice().sort((a, b) => b.points - a.points || b.perfect - a.perfect || b.shared - a.shared);
  if (!rows.length) return `<p class="hint">Chargement du podium…</p>`;
  const top = rows.slice(0, 3), order = [top[1], top[0], top[2]].filter(Boolean), medal = ["🥇", "🥈", "🥉"];
  return `<div class="spod">${order.map(r => { const i = top.indexOf(r); return `<div class="sp p${i + 1}"><span class="md">${medal[i]}</span><b>${esc(dispName(r.user_id))}${r.user_id === S.user.id ? " (toi)" : ""}</b><span class="pt">${r.points}</span><small>points</small><i></i></div>`; }).join("")}</div>
    ${compact ? "" : `<table class="stab"><thead><tr><th></th><th>Points</th><th>Cartes</th><th>Pile juste</th><th>Partagés</th></tr></thead><tbody>${rows.map((r, i) => `<tr class="${r.user_id === S.user.id ? "me" : ""}"><td>${i + 1}. ${esc(dispName(r.user_id))}</td><td>${r.points}</td><td>${r.cards}</td><td>${r.perfect}</td><td>${r.shared}</td></tr>`).join("")}</tbody></table>`}`;
}
async function openSalonPage(id) {
  const s = S.salons.find(x => x.id === id); if (!s) return;
  let d = $("salonPg"); if (!d) { d = document.createElement("dialog"); d.id = "salonPg"; d.className = "sheetdlg"; d.setAttribute("aria-labelledby", "spT"); document.body.appendChild(d); }
  const paint = () => {
    const x = S.salons.find(y => y.id === id); if (!x) { d.close(); return; }
    const own = x.owner_id === S.user.id, mem = (x.members || []).slice().sort((a, b) => String(a.joined_at).localeCompare(String(b.joined_at))), col = x.color || "#d4224c";
    d.innerHTML = `<div class="grab" aria-hidden="true"></div><div class="sphead" style="--sc:${col}"><span class="spdot"></span><div><h2 id="spT">${esc(x.name)}</h2><small>${mem.length} membre${mem.length > 1 ? "s" : ""}${x.owner_id ? ` · créé par ${esc(x.owner_id === S.user.id ? "toi" : dispName(x.owner_id))}` : ""}</small></div>${own ? `<button type="button" class="btn small ghost" data-rename="${x.id}">Renommer</button>` : ""}<button type="button" class="more x3" data-spclose aria-label="Fermer">✕</button></div>
      ${own && v8() ? `<p class="q">Couleur du salon</p><div class="scols">${SCOLORS.map(c => `<button type="button" data-scolor="${x.id}:${c}" style="--c:${c}" aria-pressed="${col === c}" aria-label="Couleur ${c}"></button>`).join("")}</div>` : ""}
      ${v8() ? `<p class="q">Podium du salon</p>${podiumHtml(x)}` : ""}
      <p class="q">Membres</p><ul class="mems">${mem.map(m => `<li><span class="av" style="--sc:${col}">${esc((dispName(m.user_id) || "?").slice(0, 1).toUpperCase())}</span><div><b>${esc(dispName(m.user_id))}${m.user_id === S.user.id ? " (toi)" : ""}</b><small>${m.user_id === x.owner_id ? "A créé le salon · " : ""}${m.joined_at ? `arrivée le ${new Date(m.joined_at).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })}` : ""}</small></div>${own && m.user_id !== S.user.id && v8() ? `<button type="button" class="btn link small danger" data-rmmem="${x.id}:${m.user_id}">Retirer</button>` : ""}</li>`).join("")}</ul>
      <p class="q">Inviter</p>${keyBox(x)}${own ? `<button type="button" class="btn link small" data-renew="${x.id}">Changer la clé</button>` : ""}
      <p class="q">Mode pari</p>${betBox(x)}
      <div class="row center"><button type="button" class="btn ghost danger" data-leave="${x.id}">Quitter le salon</button></div>`;
  };
  paint(); if (!d.open) d.showModal();
  d.onclick = async e => {
    if (e.target.closest("[data-spclose]")) return d.close();
    const c = e.target.closest("[data-scolor]"); if (c) { const [sid, col] = c.dataset.scolor.split(":"); try { await act(() => API.setSalonColor(sid, col), "Couleur non enregistrée"); await loadAll(); render(); paint(); } catch {} return; }
    const r = e.target.closest("[data-rmmem]"); if (r) { const [sid, u] = r.dataset.rmmem.split(":"); const who = dispName(u); if (!(await ask(`Retirer ${dispName(u)} ?`, `${dispName(u)} ne fera plus partie du salon : vous ne verrez plus vos notes mises en commun. Ses notes à elle restent dans son compte, et elle pourra revenir avec la clé.`, "Retirer"))) return; try { await act(() => API.removeMember(sid, u), "Impossible de retirer cette personne"); await loadAll(); await loadPodium(sid); render(); paint(); toast(`${who} ne fait plus partie du salon.`); } catch {} return; }
  };
  d.onclose = () => { d.onclick = null; };
  if (v8()) { await loadPodium(id); if (d.open) paint(); }
  S.repaintSalonPg = () => { if (d.open) paint(); };
}
// Fenêtre « Salons » : choisir le salon affiché, en créer un, en rejoindre un avec sa clé ; après une création, la clé à donner.
function keyBox(s) { return `<div class="slkey"><small>Clé du salon</small><b class="code">${esc(s.invite_code)}</b><div class="row center"><button type="button" class="btn gold" data-invite="${s.id}">Envoyer l'invitation</button><button type="button" class="btn ghost" data-copykey="${esc(s.invite_code)}">Copier la clé</button></div>${v4() ? `<button type="button" class="btn link" data-addcode="${s.id}">Ou ajoute directement quelqu'un avec son code</button>` : ""}</div>`; }
function openSalons(mode = "", id = "") {
  let d = $("salonDlg");
  if (!d) { d = document.createElement("dialog"); d.id = "salonDlg"; d.setAttribute("aria-labelledby", "slT"); document.body.appendChild(d);
    d.addEventListener("click", e => { const b = e.target.closest("[data-pick-salon]"); if (b) { store.set("dn-salon", b.dataset.pickSalon); d.close(); render(); } else if (e.target === d || e.target.closest("[data-slclose]")) d.close(); });
    d.addEventListener("submit", async e => { e.preventDefault(); const f = e.target;
      try {
        if (f.id === "slCreate") { const s = await act(() => API.createSalon($("slName").value), "Création impossible"); store.set("dn-salon", s.id); await loadAll(); render(); openSalons("ready", s.id); }
        if (f.id === "slJoin") { const c = $("slCode").value.trim(); if (!c) return; if (c.replace(/[^A-Za-z0-9]/g, "").length === 8) { toast("Ça, c'est le code d'une personne : pour l'ajouter, crée ou ouvre un salon puis « Ajouter avec un code »."); return; } if (await joinCode(c)) d.close(); }
      } catch {} }); }
  const ready = mode === "ready" && S.salons.find(x => x.id === id);
  if (ready) d.innerHTML = `<h2 id="slT">Ton salon est prêt !</h2><p class="hint">« ${esc(ready.name)} ». Donne cette clé à tes ami·es : elles et ils l'entrent dans l'appli avec « J'ai une clé ». Le lien d'invitation fait la même chose en un clic.</p>${keyBox(ready)}<div class="row end"><button type="button" class="btn ghost" data-slclose>Terminé</button></div>`;
  else d.innerHTML = `<h2 id="slT">Salons</h2>${S.salons.length ? `<div class="slist">${S.salons.map(s => `<button type="button" class="chip" data-pick-salon="${s.id}" aria-pressed="${s.id === salon()?.id}">${esc(s.name)} <small>${memberIds(s).length} membre${memberIds(s).length > 1 ? "s" : ""}</small></button>`).join("")}</div>` : `<p class="hint">Un salon, c'est un groupe d'ami·es avec un classement commun et le jeu des cartes à retourner.</p>`}
    ${myCodeBox()}<form id="slJoin" class="slbox${mode === "join" ? " hl" : ""}"><label for="slCode"><b>J'ai une clé</b><small>La clé de 7 lettres et chiffres que ton ami·e t'a donnée</small></label><div class="row"><input id="slCode" class="search" maxlength="12" placeholder="Ex. : K7PQ2MX" autocapitalize="characters" autocomplete="off" style="text-transform:uppercase"><button class="btn">Rejoindre</button></div></form>
    <form id="slCreate" class="slbox${mode === "create" ? " hl" : ""}"><label for="slName"><b>Créer un salon</b><small>Tu recevras une clé à donner à tes ami·es</small></label><div class="row"><input id="slName" class="search" maxlength="40" placeholder="Ex. : Les accros du lundi"><button class="btn gold">Créer</button></div></form>
    <div class="row end">${salon() ? `<button type="button" class="btn link" data-slclose data-salonpg="${salon().id}">Gérer « ${esc(salon().name)} »</button>` : ""}<button type="button" class="btn ghost" data-slclose>Fermer</button></div>`;
  if (!d.open) d.showModal();
  if (!ready) (mode === "create" ? $("slName") : mode === "join" ? $("slCode") : null)?.focus();
}
$("salonPick").addEventListener("click", () => openSalons());
// En-tête : grand en haut de page, plus compact dès qu'on fait défiler.
// Deux seuils différents (on se resserre après 120 px, on s'agrandit seulement tout en haut) : sinon, l'en-tête qui
// change de hauteur fait bouger la page, repasse le seuil, et clignote sans fin.
{ let on = false, lock = 0; addEventListener("scroll", () => { if (Date.now() < lock) return; const c = on ? scrollY > 4 : scrollY > 120; if (c !== on) { on = c; lock = Date.now() + 350; document.querySelector("#app .top")?.classList.toggle("compact", c); } }, { passive: true }); }

// ---------- connexion et premier lancement ----------
// Page d'accueil : second bouton « Commencer », ouverture de la récupération, score du duo qui défile.
document.querySelectorAll(".js-start").forEach(b => b.addEventListener("click", () => $("startBtn").click()));
$("keyOpen")?.addEventListener("click", () => { $("kMsg").className = "hint"; $("kMsg").textContent = "Tu crées ensuite ton compte (ton prénom suffit) et tu arrives directement dans le salon."; $("keyDlg").showModal(); $("kCode").focus(); });
$("kForm")?.addEventListener("submit", e => {
  e.preventDefault(); const c = $("kCode").value.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
  if (c.length === 8) { $("kMsg").textContent = "Ça, c'est le code d'une personne (8 caractères). Donne-lui plutôt le tien une fois ton compte créé, ou demande-lui la clé de son salon (7 caractères)."; $("kMsg").className = "hint bad"; return; }
  if (c.length === 16) { $("keyDlg").close(); $("recKey").value = $("kCode").value; $("recDlg").showModal(); $("recMsg").textContent = "Ça, c'est une clé de récupération de compte : touche « Retrouver »."; return; }
  if (c.length < 5 || c.length > 12) { $("kMsg").textContent = "Une clé de salon fait 7 lettres et chiffres, par exemple K7PQ2MX."; $("kMsg").className = "hint bad"; return; }
  store.set("dn-pending-code", c); $("keyDlg").close(); $("loginMsg").textContent = `Clé ${c} enregistrée : crée ton compte pour rejoindre le salon.`; $("startBtn").click();
});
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
  if (S.user && S.loaded) { if (!S.profile?.consent_at) { showOnboard(); return; } location.hash = "classement"; return; }
  const b = $("startBtn"), m = $("loginMsg"); b.disabled = true; m.textContent = "Création de ton compte…"; m.className = "hint";
  busy = true;
  try {
    if (!(await API.user())) await API.start();   // un compte déjà créé dans ce navigateur est réutilisé
    // Clé de salon : on la vérifie avant d'aller plus loin, pour ne pas finir dans l'appli sans le salon.
    const code = store.get("dn-pending-code");
    if (code) {
      let name; try { name = await API.checkSalon(code); } catch (e) { name = /essais/i.test(e.message) ? e : undefined; }
      if (name === null || name instanceof Error) {
        busy = false; b.disabled = false; store.set("dn-pending-code", null); m.textContent = "Ni e-mail ni mot de passe. Ton prénom suffit."; m.className = "";
        $("kCode").value = code; $("kMsg").textContent = name instanceof Error ? name.message : `La clé ${code} ne correspond à aucun salon : vérifie-la avec la personne qui te l'a envoyée.`; $("kMsg").className = "hint bad";
        $("keyDlg").showModal(); $("kCode").focus(); return;
      }
      if (name) store.set("dn-pending-name", name);
    }
    busy = false; await onUser(await API.user(), true);
  }
  catch (err) { busy = false; m.textContent = err.message; m.className = "hint bad"; }
  b.disabled = false;
});
$("recForm").addEventListener("submit", e => recoverFrom(e, "recKey", "recMsg"));
async function recoverFrom(e, inp, msg) {
  e.preventDefault(); const k = $(inp).value.trim(), m = $(msg);
  const kl = k.replace(/[^A-Za-z0-9]/g, "").length;
  if (kl >= 5 && kl <= 12 && inp === "recKey") { m.textContent = "Ça ressemble à une clé de salon (7 caractères). Pour rejoindre un salon, ferme cette fenêtre et touche « J'ai une clé de salon »."; m.className = "hint bad"; return; }
  if (kl !== 16) { m.textContent = "Une clé fait 16 lettres et chiffres, par exemple K7PQ-2MXA-9RTB-HW4C."; m.className = "hint bad"; return; }
  const b = e.target.querySelector("button"); b.disabled = true; m.textContent = "Recherche de ton compte…"; m.className = "hint";
  busy = true;
  try { await API.recover(k); busy = false; store.set("dn-recovered", "1"); if ($("recDlg").open) $("recDlg").close(); await onUser(await API.user(), true); }
  catch (err) { busy = false; m.textContent = err.message; m.className = "hint bad"; }
  b.disabled = false;
}
// Écran de la clé de récupération : affichée une seule fois, à recopier ou télécharger.
function showKey(key, then) {
  const o = $("onboard"); o.hidden = false; $("landing").hidden = true; $("app").hidden = true;
  o.innerHTML = `<div class="card"><h2>Ta clé de récupération</h2><p>Ton compte vit dans ce navigateur. Cette clé est le <b>seul moyen</b> de le retrouver sur un autre téléphone, après avoir vidé ton navigateur, ou depuis l'appli installée sur l'écran d'accueil.</p><div class="slkey" id="keyTxt">${esc(key)}</div><div class="row"><button type="button" class="btn small gold" id="keyCopy">Copier</button><button type="button" class="btn small ghost" id="keyDl">Télécharger</button></div><p class="hint">Garde-la dans tes notes ou en capture d'écran, et ne la donne à personne : elle ouvre ton compte.</p><label class="ok"><input type="checkbox" id="keyOk"><span>Je l'ai mise en lieu sûr.</span></label><p class="hint bad" id="keyMsg" role="status"></p><button type="button" class="btn" id="keyGo" style="width:100%">Continuer</button></div>`;
  $("keyCopy").onclick = async () => { try { await navigator.clipboard.writeText(key); toast("Clé copiée."); } catch { toast("Sélectionne la clé et copie-la à la main."); } };
  $("keyDl").onclick = () => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([`Watch & Note · clé de récupération\n\n${key}\n\nPour retrouver ton compte : page d'accueil › « J'ai déjà un compte ».\nNe la donne à personne.\n`], { type: "text/plain" })); a.download = "drama-notes-cle.txt"; document.body.appendChild(a); a.click(); a.remove(); };
  $("keyGo").onclick = () => { if (!$("keyOk").checked) { $("keyMsg").textContent = "Coche la case une fois ta clé mise de côté."; return; } o.hidden = true; then(); };
}
function unboot() { document.documentElement.classList.remove("booting"); }
function showOnboard() {
  unboot(); const o = $("onboard"); o.hidden = false; $("landing").hidden = true; $("app").hidden = true;
  o.innerHTML = `<button type="button" class="btn link obBack" id="obBack">← Retour à l'accueil</button><form class="card" id="obF"><h2>Bienvenue !</h2><label for="obName"><b>Ton prénom</b> (c'est ce que verront tes ami·es)</label><input id="obName" class="search" maxlength="40" value="${esc(S.profile?.name)}" autocomplete="given-name"><label class="ok"><input type="checkbox" id="obOk"><span>J'ai lu la <a href="/confidentialite.html" target="_blank">politique de confidentialité</a> et j'accepte que mes notes soient enregistrées pour faire marcher l'appli.</span></label><p class="hint bad" id="obMsg" role="status"></p><button class="btn" style="width:100%">C'est parti</button></form><form class="card" id="obRec" novalidate><details><summary><b>J'ai déjà un compte (clé de récupération)</b></summary><label for="obKey" class="hint">Ta clé, par exemple K7PQ-2MXA-9RTB-HW4C</label><div class="row"><input id="obKey" class="search" style="flex:1;min-width:0;margin:0" autocomplete="off" autocapitalize="characters" spellcheck="false"><button class="btn small">Retrouver</button></div><p class="hint" id="obKeyMsg" role="status"></p></details></form>`;
  const sn = store.get("dn-pending-name"); if (sn && store.get("dn-pending-code")) $("obF").querySelector("h2").insertAdjacentHTML("afterend", `<p class="hint">Tu vas rejoindre le salon « ${esc(sn)} ».</p>`);
  $("obRec").addEventListener("submit", e => recoverFrom(e, "obKey", "obKeyMsg"));
  $("obBack").onclick = () => { o.hidden = true; $("landing").hidden = false; const b = $("startBtn"), m = $("loginMsg"); b.disabled = false; m.textContent = "Ni e-mail ni mot de passe. Ton prénom suffit."; m.className = ""; scrollTo(0, 0); };
  if (secureOn()) $("obRec").insertAdjacentHTML("afterend", signInOptions());
  $("obF").addEventListener("submit", async e => {
    e.preventDefault(); const n = $("obName").value.trim();
    if (!n || !$("obOk").checked) { $("obMsg").textContent = !n ? "Indique ton prénom." : "Coche la case pour continuer."; return; }
    try { S.profile = await API.saveProfile({ name: n.slice(0, 40), consent_at: new Date().toISOString() }); S.names.set(S.user.id, S.profile.name); const key = await API.newKey(); showKey(key, () => offerSecure(startApp)); }
    catch (err) { $("obMsg").textContent = err.message; }
  });
}
async function startApp() {
  unboot(); store.set("dn-pending-name", null); $("landing").hidden = true; if ($("recDlg").open) $("recDlg").close(); $("onboard").hidden = true; $("app").hidden = false;
  const code = store.get("dn-pending-code");
  if (code) { store.set("dn-pending-code", null); try { await joinCode(code); } catch {} }
  render();
  // Comptage anonyme de l'usage : une fois par jour et par personne (version 10).
  try { const d = new Date().toISOString().slice(0, 10); if (S.version >= 10 && store.get("dn-open-day") !== d + S.user.id) API.markOpen().then(() => store.set("dn-open-day", d + S.user.id)).catch(() => {}); } catch {}
  if (await flushUnsent()) { render(); toast("Des notes pas encore envoyées viennent d'être enregistrées."); }
  const ret = sessionStorage.getItem("dn-authret");
  if (ret) {
    sessionStorage.removeItem("dn-authret");
    const err = /error_description=([^&]+)/.exec(ret);
    if (err) toast("Le lien n'a pas marché : " + decodeURIComponent(err[1].replace(/\+/g, " ")) + ". Réessaie depuis Plus.");
    else { try { const u = await API.refreshUser(); if (u) S.user = u; } catch {} const id = ident(); if (id.email || id.google) { toast("Ton compte est maintenant sécurisé ✓"); render(); } }
    if (/access_token|error/.test(location.hash)) history.replaceState(null, "", location.pathname + location.search.replace(/[?&]code=[^&]*/, "") + "#" + view());
  }
}
// Après « Quitter ce compte » ou « Supprimer mon compte » : rien de l'ancien compte ne reste à l'écran.
function resetSignedOut() {
  unboot();
  S.notes = new Map(); S.published = []; S.guesses = []; S.index = []; S.salons = []; S.meta = { extras: [] }; S.profile = null;
  for (const d of document.querySelectorAll("dialog[open]")) d.close();
  $("app").hidden = true; $("onboard").hidden = true; $("onboard").innerHTML = ""; $("landing").hidden = false;
  $("recKey").value = ""; $("recMsg").textContent = "C'est la clé de 16 caractères affichée quand tu as créé ton compte."; $("recMsg").className = "hint";
  $("loginMsg").textContent = "Ni e-mail ni mot de passe. Ton prénom suffit."; $("loginMsg").className = ""; $("startBtn").disabled = false;
  for (const v of VIEWS) $("v-" + v).innerHTML = "";
  if (location.hash) history.replaceState(null, "", location.pathname + location.search);
  window.scrollTo(0, 0);
}
async function onUser(u, force) {
  if (busy) return;
  if (!force && u?.id === S.user?.id && S.loaded) { if (u) S.user = { ...S.user, ...u }; if (view() === "plus" || view() === "liste") render(); return; }
  S.user = u; S.loaded = false;
  if (!u) { resetSignedOut(); return; }
  try { await loadAll(); }
  catch (e) { unboot(); $("app").hidden = true; $("onboard").hidden = true; $("landing").hidden = false; $("loginMsg").textContent = "Impossible de charger tes données : " + e.message; $("loginMsg").className = "hint bad"; return; }
  if (!S.profile?.consent_at) showOnboard(); else { if (store.get("dn-recovered")) { store.set("dn-recovered", null); setTimeout(() => toast(`Bon retour, ${firstName(S.profile.name)} ! Ton compte est retrouvé.`), 300); } startApp(); }
}

// ---------- Sécuriser son compte (facultatif) : e-mail ou Google ----------
// On le propose (c'est le moyen le plus sûr de retrouver son compte), sans jamais l'imposer : la clé suffit.
const GICON = `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.7z"/><path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24z"/><path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6h-4a12 12 0 0 0 0 10.8l4-3.1z"/><path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.9 3.6-4.9 6.7-4.9z"/></svg>`;
// Plus › Critères en plus : replié par défaut pour garder la page courte.
let xOpen = false;
document.addEventListener("toggle", e => { if (e.target.id === "xDet") { xOpen = e.target.open; const s = e.target.querySelector("summary .hint"); if (s) s.textContent = s.textContent.replace(/toucher pour \S+/, "toucher pour " + (xOpen ? "replier" : "voir")); } }, true);
function secureOn() { const m = API.authMethods(); return m.email || m.google; }
function ident() { try { return API.identity(S.user); } catch { return { anon: true }; } }
function secureBody(ctx) {
  const m = API.authMethods(), id = ident();
  if (id.email || id.google) return `<p class="secok">✓ Ton compte est relié ${[id.google ? "à Google" : "", id.email ? `à <b>${esc(id.email)}</b>` : ""].filter(Boolean).join(" et ")}. Sur un autre téléphone : « J'ai déjà un compte », puis ${id.google ? "« Continuer avec Google »" : "« Recevoir un lien »"}.</p>`
    + (m.google && !id.google ? `<div class="row"><button type="button" class="btn small ghost gbtn" data-linkgoogle>${GICON}Relier aussi Google</button></div>` : "");
  return `<p>${ctx === "onboard" ? "" : "Aujourd'hui, seule ta clé de récupération permet de retrouver ton compte. "}<b>Le moyen le plus sûr</b> de le retrouver si tu changes de téléphone ou perds ta clé : le relier à ${m.google && m.email ? "ton e-mail ou à Google" : m.google ? "Google" : "ton e-mail"}. C'est facultatif, et tes notes restent secrètes.</p>`
    + (id.pending ? `<p class="hint">Lien envoyé à <b>${esc(id.pending)}</b> : ouvre-le pour terminer.</p>` : "")
    + (m.google ? `<button type="button" class="btn gbtn" data-linkgoogle>${GICON}Continuer avec Google</button>` : "")
    + (m.email ? `<form class="secF lrow" novalidate><input type="email" class="search" name="secEmail" autocomplete="email" placeholder="ton.adresse@mail.com" aria-label="Ton adresse e-mail"><button class="btn">Relier</button></form>` : "")
    + `<p class="hint secMsg" role="status"></p>`
    + (ctx === "onboard" ? `<button type="button" class="btn link" data-seclater>Plus tard, ma clé me suffit</button>` : "");
}
// Après la clé de récupération, à l'inscription : une seule proposition, qu'on peut passer.
function offerSecure(then) {
  if (!secureOn()) return then();
  const o = $("onboard"); o.hidden = false; $("landing").hidden = true; $("app").hidden = true;
  o.innerHTML = `<div class="card" id="secCard"><h2>Sécurise ton compte</h2>${secureBody("onboard")}</div>`;
  const later = o.querySelector("[data-seclater]"); if (!later) { o.hidden = true; return then(); }
  later.onclick = () => { store.set("dn-secure-later", Date.now()); o.hidden = true; then(); };
}
// Rappel discret dans Mes dramas pour les comptes non reliés (au plus une fois par mois, à partir de 3 dramas).
function secureNudge() {
  if (!secureOn() || API.demo && !S.user) return "";
  const id = ident(); if (id.email || id.google || S.notes.size < 3) return "";
  if (Date.now() - Number(store.get("dn-secure-later") || 0) < 30 * 864e5) return "";
  return `<div class="card nudge" id="secNudge"><b>Ne perds jamais tes notes</b><p>Relie ton compte à ${API.authMethods().google ? "Google ou à ton e-mail" : "ton e-mail"} : c'est le moyen le plus sûr de le retrouver. Facultatif.</p><div class="row"><button type="button" class="btn small" data-gosecure>Sécuriser</button><button type="button" class="btn small ghost" data-seclater>Plus tard</button></div></div>`;
}
async function secAct(btn, fn, okMsg) {
  const msg = btn.closest(".altsign, #secCard")?.querySelector(".secMsg");
  btn.disabled = true; if (msg) { msg.textContent = "Un instant…"; msg.className = (msg.className.replace(/\bbad\b/, "")).trim(); }
  try { await fn(); if (msg && okMsg) msg.textContent = okMsg; }
  catch (e) { if (msg) { msg.textContent = e.message; msg.classList.add("bad"); } else toast(e.message); }
  btn.disabled = false;
}
document.addEventListener("click", e => {
  const t = e.target.closest("[data-linkgoogle],[data-signgoogle],[data-gosecure],[data-seclater]"); if (!t) return;
  if ("linkgoogle" in t.dataset) secAct(t, () => API.linkGoogle(), API.demo ? "Démo : Google relié." : "Ouverture de Google…").then(() => { if (API.demo) { S.user = { ...S.user }; render(); } });
  if ("signgoogle" in t.dataset) { busy = false; secAct(t, () => API.signInGoogle(), "Ouverture de Google…"); }
  if ("gosecure" in t.dataset) { location.hash = "plus"; setTimeout(() => $("secCard")?.scrollIntoView({ behavior: "smooth", block: "center" }), 150); }
  if ("seclater" in t.dataset && t.closest("#secNudge")) { store.set("dn-secure-later", Date.now()); $("secNudge")?.remove(); }
});
document.addEventListener("submit", e => {
  const f = e.target;
  if (f.classList.contains("secF")) {
    e.preventDefault(); const v = f.elements.secEmail.value.trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) { const m = f.parentElement.querySelector(".secMsg"); m.textContent = "Cette adresse e-mail n'est pas valide."; m.classList.add("bad"); return; }
    secAct(f.querySelector("button"), () => API.linkEmail(v), API.demo ? "Démo : e-mail relié." : `C'est presque fini : ouvre le lien envoyé à ${v} (pense aux spams). Tu peux continuer en attendant.`).then(async () => { if (API.demo) { render(); return; } try { const u = await API.refreshUser(); if (u) S.user = u; } catch {} });
  }
  if (f.classList.contains("mailF")) {
    e.preventDefault(); const v = f.elements.mailIn.value.trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) { const m = f.parentElement.querySelector(".secMsg"); m.textContent = "Cette adresse e-mail n'est pas valide."; m.classList.add("bad"); return; }
    secAct(f.querySelector("button"), () => API.signInEmail(v), API.demo ? "" : `Lien envoyé à ${v} : ouvre-le sur ce téléphone pour retrouver ton compte (pense aux spams).`);
  }
});
// Connexion sur un autre appareil : options ajoutées sous la clé de récupération.
function signInOptions() {
  const m = API.authMethods(); if (!m.email && !m.google) return "";
  return `<div class="altsign"><p class="hint">Ou, si ton compte est relié :</p>`
    + (m.google ? `<button type="button" class="btn gbtn" data-signgoogle>${GICON}Continuer avec Google</button>` : "")
    + (m.email ? `<form class="mailF lrow" novalidate><input type="email" class="search" name="mailIn" autocomplete="email" placeholder="ton.adresse@mail.com" aria-label="Ton adresse e-mail"><button class="btn">Recevoir un lien</button></form>` : "")
    + `<p class="hint secMsg" role="status"></p></div>`;
}
if (secureOn()) { $("recForm").insertAdjacentHTML("afterend", signInOptions()); }

// ---------- journal des erreurs (version 9) ----------
// Les plantages de l'appli sont envoyés (message, endroit, navigateur) pour être corrigés avant qu'on nous les signale.
{
  const seen = new Set(); let n = 0;
  const report = (msg, src) => {
    try {
      msg = String(msg || "Erreur inconnue").slice(0, 500); if (!S.user || S.version < 9 || seen.has(msg) || n >= 10) return;
      seen.add(msg); n++;
      API.logError({ msg, src: String(src || "").slice(0, 300), ua: navigator.userAgent.slice(0, 200), ver: "v9" }).catch(() => {});
    } catch {}
  };
  window.addEventListener("error", e => report(e.message, `${e.filename || ""}:${e.lineno || ""}:${e.colno || ""} ${location.hash}`));
  window.addEventListener("unhandledrejection", e => report(e.reason?.message || e.reason, (e.reason?.stack || "").split("\n").slice(0, 3).join(" | ") + " " + location.hash));
}

// ---------- démarrage ----------
(async function boot() {
  const qs = new URLSearchParams(location.search), code = qs.get("invite");
  if (code) { store.set("dn-pending-code", code.replace(/[^A-Za-z0-9]/g, "").slice(0, 12)); qs.delete("invite"); history.replaceState(null, "", location.pathname + (qs.toString() ? "?" + qs : "") + location.hash); $("loginMsg").textContent = "Tu as été invité·e dans un salon : commence (ou retrouve ton compte) pour le rejoindre."; }
  if (API.demo) { const bar = document.createElement("div"); bar.className = "demobar"; bar.innerHTML = `Mode démo : tout reste dans ce navigateur. <a href="/" data-quitdemo style="color:inherit">Quitter la démo</a>`; document.body.prepend(bar); bar.querySelector("[data-quitdemo]").onclick = () => { API.__reset(); }; $("loginMsg").textContent = "Démo : tout reste dans ce navigateur."; }
  API.onAuth(u => onUser(u));
  onUser(await API.user());
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") refresh(); });
  setInterval(() => { if (document.visibilityState === "visible" && view() === "ensemble") refresh(); }, 60000);
  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) navigator.serviceWorker.register("/sw.js").catch(() => {});
})();
})();

// Toucher à côté d'une fenêtre la ferme (sauf les questions qui attendent une réponse, et la fenêtre de clé de récupération).
document.addEventListener("click", e => {
  const d = e.target; if (!(d instanceof HTMLDialogElement) || !d.open || ["askDlg", "txtDlg", "recDlg"].includes(d.id) || d.closest("#onboard")) return;
  const r = d.getBoundingClientRect(); if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) return;
  if (d.id === "impDlg" && typeof IMP !== "undefined" && IMP) IMP.stop = true;
  d.close();
});

// Fenêtres qui montent du bas : on les ferme aussi en les faisant glisser vers le bas (depuis la poignée ou le haut).
{
  let d = null, y0 = 0, dy = 0;
  document.addEventListener("pointerdown", e => { const dl = e.target.closest("dialog#fiche,dialog.sheetdlg"); if (!dl || !dl.open) return; const r = dl.getBoundingClientRect(); if (e.clientY - r.top > 64 || e.target.closest("button,input,select,a")) return; d = dl; y0 = e.clientY; dy = 0; d.style.transition = "none"; });
  document.addEventListener("pointermove", e => { if (!d) return; dy = Math.max(0, e.clientY - y0); d.style.transform = `translateY(${dy}px)`; }, { passive: true });
  const end = () => { if (!d) return; const dl = d; d = null; dl.style.transition = ""; dl.style.transform = ""; if (dy > 90) dl.close(); };
  document.addEventListener("pointerup", end); document.addEventListener("pointercancel", end);
}
