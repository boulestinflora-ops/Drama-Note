// Calculs de Drama notes : fonctions pures, sans écran ni base de données.
// Utilisées par l'appli (window.DNCalc) et par les tests (require).
(function (root) {
  const num = x => typeof x === "number" && isFinite(x);
  const mean = arr => (arr.length ? arr.reduce((s, x) => s + x, 0) / arr.length : null);
  // Deux moyennes sont ex æquo si elles sont égales au centième près.
  const key2 = x => Math.round(x * 100);

  // Moyenne des critères notés parmi `keys` ; un critère vide ou « n/c » ne compte pas.
  function average(c, keys) {
    if (!c) return null;
    const v = keys.map(k => c[k]).filter(num);
    return v.length ? mean(v) : null;
  }

  // Points d'un pronostic : 10 si c'est pile juste, 4 de moins par point d'écart, jamais négatif.
  function points(guess, real) {
    return num(guess) && num(real) ? Math.max(0, Math.round(10 - Math.abs(guess - real) * 4)) : 0;
  }

  // Accord entre deux notations : 100 % moins 10 points par point d'écart moyen,
  // sur les seuls critères notés par les deux.
  function accord(a, b, keys) {
    const d = keys
      .map(k => [a?.c?.[k], b?.c?.[k]])
      .filter(([x, y]) => num(x) && num(y))
      .map(([x, y]) => Math.abs(x - y));
    return d.length ? Math.max(0, 100 - mean(d) * 10) : null;
  }

  // Moyenne, critère par critère, de plusieurs notations.
  function combine(notes, keys) {
    const c = {};
    for (const k of keys) {
      const v = notes.map(n => n?.c?.[k]).filter(num);
      c[k] = v.length ? mean(v) : null;
    }
    return { c, global: mean(notes.map(n => n?.global).filter(num)) };
  }

  // Note commune : la moyenne des notes partagées dès qu'il y en a au moins deux,
  // sinon les notes de l'ancien carnet, sinon rien.
  function commonScore(shared, legacy, keys) {
    const p = (shared || []).filter(n => average(n?.c, keys) != null);
    if (p.length >= 2) return { ...combine(p, keys), from: p.length + " avis" };
    if (legacy?.c && average(legacy.c, keys) != null) return { c: legacy.c, global: num(legacy.global) ? legacy.global : null, from: "carnet" };
    return null;
  }

  // Classement : moyenne décroissante, puis note globale, puis titre.
  // Deux moyennes égales (au centième) partagent le même rang ; le rang suivant saute (1, 1, 3).
  function rankWithTies(items) {
    const r = [...items].sort((a, b) => b.avg - a.avg || (b.global ?? -1) - (a.global ?? -1) || String(a.title).localeCompare(String(b.title)));
    for (const x of r) {
      x.rank = 1 + r.filter(y => key2(y.avg) > key2(x.avg)).length;
      x.tie = r.filter(y => key2(y.avg) === key2(x.avg)).length > 1;
    }
    return r;
  }

  // Badge : « coup de cœur » si la note globale dépasse la moyenne d'au moins 1,5 point, « surcoté » dans l'autre sens.
  function badgeKind(global, avg) {
    if (!num(global) || avg == null) return null;
    const g = global - avg;
    return g >= 1.5 ? "heart" : g <= -1.5 ? "over" : null;
  }

  // Titre comparable : minuscules, sans espaces ni ponctuation (sert à repérer les doublons).
  const normTitle = t => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/g, "");

  // Titre « de base », pour repérer les doublons probables : sans saison, partie, numéro final ni « the ».
  // « Squid Game 2 », « Squid game saison 1 », « Squid Game: Season 2 » → « squidgame ».
  function baseTitle(t) {
    let s = String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    s = s.replace(/\b(saison|season|partie|part|chapitre|chapter|s)\s*\d+\b/g, " ")
         .replace(/\b(ii|iii|iv|\d+)\s*$/g, " ").replace(/^the\s+/, "").replace(/[^a-z0-9]/g, "");
    return s;
  }
  // Distance d'édition (nombre de lettres à changer), pour les fautes de frappe : « Squid Gaem ».
  function lev(a, b) {
    const m = a.length, n = b.length; if (!m) return n; if (!n) return m;
    let prev = Array.from({ length: n + 1 }, (_, j) => j);
    for (let i = 1; i <= m; i++) { const cur = [i]; for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = cur; }
    return prev[n];
  }
  // "same" = même titre ; "near" = probablement le même drama (autre saison, faute de frappe) ; null = différent.
  function nearTitle(a, b) {
    const na = normTitle(a), nb = normTitle(b); if (!na || !nb) return null;
    if (na === nb) return "same";
    const ba = baseTitle(a), bb = baseTitle(b);
    if (ba.length >= 3 && ba === bb) return "near";
    const L = Math.max(na.length, nb.length);
    if (L >= 6 && lev(na, nb) <= Math.max(1, Math.floor(L * 0.15))) return "near";
    return null;
  }

  // ---- écritures partielles ----
  // La base fusionne les objets imbriqués lors d'un « update » : on n'envoie que les champs qui changent.
  // Pour retirer une clé d'un objet imbriqué, on envoie null à sa place (une « pierre tombale »).
  const isObj = v => v !== null && typeof v === "object" && !Array.isArray(v);
  // Copie sans les valeurs null : ce que l'appli lit, une fois les pierres tombales retirées.
  function stripNulls(o) {
    if (!isObj(o)) return o;
    const r = {};
    for (const [k, v] of Object.entries(o)) if (v !== null) r[k] = isObj(v) ? stripNulls(v) : v;
    return r;
  }
  // Applique un patch comme le fait la base (fusion récursive, tableaux remplacés) ; keepNulls garde les pierres tombales.
  function mergePatch(base, patch, keepNulls = false) {
    const r = isObj(base) ? { ...base } : {};
    for (const [k, v] of Object.entries(patch || {})) {
      if (v === null) { if (keepNulls) r[k] = null; else delete r[k]; }
      else if (isObj(v)) r[k] = mergePatch(isObj(r[k]) ? r[k] : {}, v, keepNulls);
      else r[k] = Array.isArray(v) ? [...v] : v;
    }
    return r;
  }
  // Patch qui transforme l'objet « avant » en « après » : les clés disparues deviennent null.
  function diffMap(before, after) {
    const p = {};
    for (const k of Object.keys(before || {})) if (!(k in (after || {}))) p[k] = null;
    for (const [k, v] of Object.entries(after || {})) if (JSON.stringify(v) !== JSON.stringify((before || {})[k])) p[k] = v;
    return p;
  }

  // Tous les critères connus (de base et « en plus ») ; les critères créés par soi commencent par « c_ ».
  const KEYS = ["fem", "masc", "romance", "drame", "humour", "perso2", "alchimie", "action", "longueur", "fin",
    "ost", "mechant", "seconds", "couple2", "scenario", "rythme", "accroche", "suspense", "emotion", "realisation", "decors", "rewatch",
    // Univers Animés et Séries
    "histoire", "persos", "animation", "combats", "musique", "univers", "jeu", "dialogues"];
  // Note qui compte (même règle que reveal() côté serveur, v6) : la moyenne des critères, rien d'autre. La note perso reste à part.
  function critAvg(c, global) {
    const v = Object.entries(c || {}).filter(([k, x]) => num(x) && (KEYS.includes(k) || k.startsWith("c_"))).map(([, x]) => x);
    return v.length ? mean(v) : null;   // la note perso (global) ne compte jamais (v6)
  }
  const api = { KEYS, critAvg, num, mean, key2, average, points, accord, combine, commonScore, rankWithTies, badgeKind, normTitle, baseTitle, nearTitle, stripNulls, mergePatch, diffMap };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.DNCalc = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
