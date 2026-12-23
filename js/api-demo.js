// Drama notes · mode démo : mêmes fonctions que js/api.js, mais tout reste dans ce navigateur.
// Sert à essayer l'appli avant de brancher Supabase (?demo=1) et aux tests automatiques.
// Les règles d'accès de schema.sql sont imitées ici (notes privées, mise en commun visible par les salons communs…).
"use strict";
(function () {
  const KEY = "dn-demo-v1";
  const ME = localStorage.getItem("dn-demo-as") || "u-toi";
  const CATALOG = [
    [9001, "Crash Landing on You", 2019, 16, ["Drame", "Comédie"], ["Netflix"]],
    [9002, "Goblin", 2016, 16, ["Drame", "Science-Fiction & Fantastique"], ["Viki"]],
    [9003, "Reply 1988", 2015, 20, ["Comédie", "Drame", "Familial"], ["Netflix"]],
    [9004, "Extraordinary Attorney Woo", 2022, 16, ["Drame", "Comédie"], ["Netflix"]],
    [9005, "Signal", 2016, 16, ["Crime", "Mystère"], ["Viki"]],
    [9006, "Hometown Cha-Cha-Cha", 2021, 16, ["Comédie", "Drame"], ["Netflix"]],
    [9007, "Vincenzo", 2021, 20, ["Crime", "Comédie"], ["Netflix"]],
    [9008, "Twenty-Five Twenty-One", 2022, 16, ["Drame"], ["Netflix"]],
    [9009, "Mr. Queen", 2020, 20, ["Comédie", "Science-Fiction & Fantastique"], ["Viki"]],
    [9010, "Business Proposal", 2022, 12, ["Comédie", "Drame"], ["Netflix"]],
    [9101, "Frieren", 2023, 28, ["Animation", "Action & Aventure"], ["Crunchyroll"], "JP"],
    [9102, "Spy x Family", 2022, 37, ["Animation", "Comédie"], ["Crunchyroll"], "JP"],
    [9201, "Dark", 2017, 26, ["Crime", "Drame", "Mystère"], ["Netflix"], "DE"],
    [9202, "Lupin", 2021, 17, ["Crime", "Drame"], ["Netflix"], "FR"],
  ].map(([id, title, year, episodes, genres, platforms, country = "KR"]) => ({ id, title, original: title, year, episodes, genres, platforms, poster: null, country }));
  const drama = c => ({ title: c.title, original: c.original, year: c.year, poster: c.poster, episodes: c.episodes, genres: c.genres, platforms: c.platforms, country: c.country });
  const now = () => new Date().toISOString();

  function seed() {
    const d = id => drama(CATALOG.find(c => c.id === id));
    return {
      users: { "u-toi": { email: "toi@demo" }, "u-lea": { email: "lea@demo" }, "u-camille": { email: "camille@demo" } },
      session: null,
      profiles: { "u-toi": { id: "u-toi", name: "", consent_at: null }, "u-lea": { id: "u-lea", name: "Léa" }, "u-camille": { id: "u-camille", name: "Camille" } },
      meta: { "u-toi": { user_id: "u-toi", extras: [], badges: {} } },
      salons: [{ id: "s-demo", name: "Les accros du K-drama", invite_code: "DEMO123", owner_id: "u-lea", bet_mode: true, created_at: now() }],
      sharedTiers: [],
      members: [{ salon_id: "s-demo", user_id: "u-lea", joined_at: now() }],
      notes: [],
      published: [
        { user_id: "u-lea", tmdb_id: 9001, drama: d(9001), crit: { fem: 9, masc: 9.5, romance: 10, drame: 8, humour: 8.5, alchimie: 10, fin: 8 }, global: 9.5, published_at: now() },
        { user_id: "u-lea", tmdb_id: 9002, drama: d(9002), crit: { fem: 8, masc: 9, romance: 8, drame: 9, humour: 7, alchimie: 8.5, fin: 6 }, global: 8, published_at: now() },
        { user_id: "u-lea", tmdb_id: 9005, drama: d(9005), crit: { fem: 8, masc: 8.5, drame: 9.5, action: 8, fin: 9 }, global: 9, published_at: now() },
      ],
      guesses: [],
    };
  }
  let S; try { S = JSON.parse(localStorage.getItem(KEY)) || seed(); } catch { S = seed(); }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} };
  const me = () => S.session;
  // Code public (fixe) de chaque compte de la démo.
  function myCode(u) { S.codes = S.codes || {}; if (!S.codes[u]) { const a = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; S.codes[u] = Array.from({ length: 8 }, () => a[Math.floor(Math.random() * a.length)]).join(""); save(); } return S.codes[u]; }
  const mySalons = u => S.members.filter(m => m.user_id === u).map(m => m.salon_id);
  const shares = (a, b) => a === b || mySalons(a).some(s => mySalons(b).includes(s));
  const need = () => { if (!me()) throw new Error("Connexion requise."); };
  const wait = (v, ms = 60) => new Promise(r => setTimeout(() => r(structuredClone(v)), ms));
  // Même règle que can_see_pub() dans schema.sql.
  const canSee = (u, p) => p.user_id === u || (shares(u, p.user_id) && (
    S.salons.some(s => s.bet_mode === false && mySalons(u).includes(s.id) && mySalons(p.user_id).includes(s.id))
    || S.guesses.some(g => g.user_id === u && g.target_id === p.user_id && g.tmdb_id === p.tmdb_id && g.revealed_at)));
  const critAvg = c => { const v = Object.entries(c || {}).filter(([k, x]) => typeof x === "number" && (window.DNCalc.KEYS.includes(k) || k.startsWith("c_"))).map(([, x]) => x); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
  const flaky = () => { if (window.__dnFail) { window.__dnFail--; throw new Error("Pas de connexion internet pour le moment."); } };
  const code = () => Array.from({ length: 7 }, () => "ABCDEFGHJKMNPQRSTUVWXYZ23456789"[Math.floor(Math.random() * 31)]).join("");
  let authCb = () => {};

  window.DN_API = {
    demo: true, __store: () => S, __reset: () => { S = seed(); save(); },
    async user() { return me() ? { id: me(), email: S.users[me()]?.email } : null; },
    onAuth(cb) { authCb = cb; },
    async start() {
      S.users[ME] = S.users[ME] || {}; S.profiles[ME] = S.profiles[ME] || { id: ME, name: "", consent_at: null };
      S.meta[ME] = S.meta[ME] || { user_id: ME, extras: [], badges: {} };
      S.session = ME; save(); setTimeout(() => authCb({ id: ME }), 30); return wait({ id: ME });
    },
    async recover(key) {
      if (!me()) await this.start();
      const k = String(key || "").toUpperCase().replace(/[^A-Z0-9]/g, ""), old = (S.keys || {})[k];
      if (!old) throw new Error("Cette clé ne correspond à aucun compte. Vérifie-la (16 lettres et chiffres).");
      if (old === me()) return;
      if (S.notes.some(n => n.user_id === me()) || S.members.some(m => m.user_id === me())) throw new Error("Ce navigateur a déjà son propre compte avec des notes : la clé ne peut s'utiliser que sur un compte tout neuf.");
      const u = me(), sw = x => (x === old ? u : x);
      S.profiles[u] = { ...S.profiles[old], id: u }; delete S.profiles[old]; S.meta[u] = { ...S.meta[old], user_id: u }; delete S.meta[old];
      for (const k2 of ["notes", "published", "members"]) S[k2].forEach(r => (r.user_id = sw(r.user_id)));
      S.guesses.forEach(g => { g.user_id = sw(g.user_id); g.target_id = sw(g.target_id); }); S.salons.forEach(s => (s.owner_id = sw(s.owner_id)));
      S.keys[k] = u; delete S.users[old]; save(); return wait(null);
    },
    async newKey() {
      need(); S.keys = Object.fromEntries(Object.entries(S.keys || {}).filter(([, u]) => u !== me()));
      const k = Array.from({ length: 16 }, () => "ABCDEFGHJKMNPQRSTUVWXYZ23456789"[Math.floor(Math.random() * 31)]).join("");
      S.keys[k] = me(); save(); return wait(k.match(/.{4}/g).join("-"));
    },
    async hasKey() { need(); return wait(Object.values(S.keys || {}).includes(me())); },
    async signOut() { S.session = null; save(); setTimeout(() => authCb(null), 10); },

    async loadAll() {
      need(); const u = me();
      const salons = S.salons.filter(s => mySalons(u).includes(s.id)).map(s => ({ ...s, members: S.members.filter(m => m.salon_id === s.id).map(m => ({ user_id: m.user_id, joined_at: m.joined_at, added_by: m.added_by || null })) }));
      return wait({
        profile: S.profiles[u] || null, meta: S.meta[u] || null,
        notes: S.notes.filter(n => n.user_id === u), salons,
        profiles: Object.values(S.profiles).filter(p => shares(u, p.id)).map(p => ({ id: p.id, name: p.name })),
        published: S.published.filter(p => canSee(u, p)),
        guesses: S.guesses.filter(g => g.user_id === u || g.target_id === u),
        index: S.published.filter(p => shares(u, p.user_id)).map(p => ({ user_id: p.user_id, tmdb_id: p.tmdb_id, drama: p.drama, published_at: p.published_at })),
        sharedTiers: (S.sharedTiers || []).filter(t => shares(u, t.user_id)).map(t => t.user_id === u ? t : { ...t, tiers: Object.fromEntries(Object.entries(t.tiers || {}).filter(([k]) => canSee(u, { user_id: t.user_id, tmdb_id: Number(k) }))) }), version: ({ "1": 1, "2": 2, "3": 3 })[localStorage.getItem("dn-demo-base")] || 12, progress: (S.progress || []).filter(r => r.user_id === u || S.members.some(m => m.user_id === r.user_id && S.members.some(x => x.salon_id === m.salon_id && x.user_id === u))), myCode: myCode(u), votes: (S.votes || []).filter(v => mySalons(u).includes(v.salon_id)),
      });
    },
    async saveProfile(patch) { need(); flaky(); S.profiles[me()] = { ...S.profiles[me()], ...patch, id: me() }; save(); return wait(S.profiles[me()]); },
    async saveMeta(patch) { need(); flaky(); S.meta[me()] = { ...(S.meta[me()] || { user_id: me() }), ...patch }; save(); return wait(S.meta[me()]); },
    async saveNote(row) {
      need(); flaky();
      for (const k of ["global"]) if (row[k] != null && (row[k] < 0 || row[k] > 10)) throw new Error("Note hors de 0 à 10.");
      const i = S.notes.findIndex(n => n.user_id === me() && n.tmdb_id === row.tmdb_id);
      const r = { ...(i >= 0 ? S.notes[i] : {}), ...row, user_id: me(), updated_at: now() };
      if (i >= 0) S.notes[i] = r; else S.notes.push(r); save(); return wait(r);
    },
    async deleteNote(id) { need(); flaky(); S.notes = S.notes.filter(n => !(n.user_id === me() && n.tmdb_id === id)); S.published = S.published.filter(n => !(n.user_id === me() && n.tmdb_id === id)); save(); return wait(null); },
    async publish(row) {
      need(); flaky(); const r = { user_id: me(), tmdb_id: row.tmdb_id, drama: row.drama, crit: row.crit, global: row.global, published_at: now() };
      S.published = S.published.filter(n => !(n.user_id === me() && n.tmdb_id === row.tmdb_id)).concat(r); save(); return wait(r);
    },
    async unpublish(id) { need(); flaky(); S.published = S.published.filter(n => !(n.user_id === me() && n.tmdb_id === id)); save(); return wait(null); },
    async saveGuess({ target_id, tmdb_id, value, reveal }) {
      need(); flaky();
      if (!shares(me(), target_id) || target_id === me()) throw new Error("Pari impossible.");
      const i = S.guesses.findIndex(g => g.user_id === me() && g.target_id === target_id && g.tmdb_id === tmdb_id);
      const old = i >= 0 ? S.guesses[i] : null;
      if (old?.revealed_at) throw new Error("Ce pari est déjà révélé : il ne peut plus changer.");
      const r = { user_id: me(), target_id, tmdb_id, value, revealed_at: reveal ? now() : null, created_at: old?.created_at || now() };
      if (i >= 0) S.guesses[i] = r; else S.guesses.push(r); save(); return wait(r);
    },
    async version() { return 2; },
    async reveal(target_id, tmdb_id, value) {
      need(); flaky();
      if (!shares(me(), target_id) || target_id === me()) throw new Error("Pari invalide.");
      const old = S.guesses.find(g => g.user_id === me() && g.target_id === target_id && g.tmdb_id === tmdb_id);
      if (old?.revealed_at) return wait(old);
      const p = S.published.find(x => x.user_id === target_id && x.tmdb_id === tmdb_id);
      const real = p ? (critAvg(p.crit) ?? null) : null;
      if (real == null) throw new Error("Cette note n'est plus en commun.");
      if (value != null && !S.published.some(x => x.user_id === me() && x.tmdb_id === tmdb_id)) throw new Error("Mets d'abord tes propres notes en commun pour parier.");
      const r = { user_id: me(), target_id, tmdb_id, value, revealed_at: now(), real: Math.round(real * 100) / 100, points: value == null ? 0 : Math.max(0, Math.round(10 - Math.abs(value - real) * 4)), created_at: now() };
      S.guesses = S.guesses.filter(g => g !== old).concat(r); save(); return wait(r);
    },
    async setBetMode(id, on) { need(); const s = S.salons.find(x => x.id === id); if (!s || !mySalons(me()).includes(id)) throw new Error("Salon introuvable."); if (!on) return this.requestBetOff(id); s.bet_mode = true; S.votes = (S.votes || []).filter(v => v.salon_id !== id); save(); return wait(s); },
    // Couper le mode pari : il faut l'accord de toutes les membres (même règle que request_bet_off() dans schema.sql).
    async requestBetOff(id) {
      need(); const s = S.salons.find(x => x.id === id); if (!s || !mySalons(me()).includes(id)) throw new Error("Salon introuvable.");
      S.votes = (S.votes || []).filter(v => !(v.salon_id === id && v.user_id === me())).concat({ salon_id: id, user_id: me(), voted_at: now() });
      const mem = S.members.filter(m => m.salon_id === id).map(m => m.user_id);
      if (mem.every(u => S.votes.some(v => v.salon_id === id && v.user_id === u))) { s.bet_mode = false; S.votes = S.votes.filter(v => v.salon_id !== id); }
      save(); return wait(s);
    },
    async answerBetOff(id, yes) { if (yes) return this.requestBetOff(id); need(); S.votes = (S.votes || []).filter(v => v.salon_id !== id); save(); return wait(S.salons.find(x => x.id === id)); },
    async saveSharedTiers(tiers) { need(); S.sharedTiers = (S.sharedTiers || []).filter(t => t.user_id !== me()).concat({ user_id: me(), tiers, updated_at: now() }); save(); return wait(null); },
    async unshareTiers() { need(); S.sharedTiers = (S.sharedTiers || []).filter(t => t.user_id !== me()); save(); return wait(null); },
    async importNotes(rows) { need(); for (const r of rows) await this.saveNote(r); },
    async putProgress(rows) { need(); S.progress = (S.progress || []).filter(r => !(r.user_id === me() && rows.some(x => x.tmdb_id === r.tmdb_id))).concat(rows.map(r => ({ ...r, user_id: me(), updated_at: now() }))); save(); return wait(rows); },
    async dropProgress(ids) { need(); S.progress = (S.progress || []).filter(r => !(r.user_id === me() && (!ids || ids.includes(r.tmdb_id)))); save(); return wait(null); },
    async setSalonColor(id, color) { need(); const x = S.salons.find(s => s.id === id); if (x) x.color = color; save(); return wait(null); },
    async removeMember(sid, u) { need(); const x = S.salons.find(s => s.id === sid); if (x?.owner_id !== me()) throw new Error("Seule la personne qui a créé le salon peut retirer quelqu'un."); S.members = S.members.filter(m => !(m.salon_id === sid && m.user_id === u)); save(); return wait(null); },
    async salonPodium(sid) { need(); const mem = S.members.filter(m => m.salon_id === sid).map(m => m.user_id); return wait(mem.map(u => { const g = (S.guesses || []).filter(x => x.user_id === u && x.revealed_at && mem.includes(x.target_id)); return { user_id: u, points: g.filter(x => x.value != null).reduce((t, x) => t + (x.points || 0), 0), cards: g.length, perfect: g.filter(x => x.value != null && x.points === 10).length, shared: (S.published || []).filter(p => p.user_id === u).length }; })); },
    async addByCode(sid, c) {
      need(); flaky(); if (!S.members.some(m => m.salon_id === sid && m.user_id === me())) throw new Error("Tu ne fais pas partie de ce salon.");
      const k = String(c || "").toUpperCase().replace(/[^A-Z0-9]/g, ""), who = Object.keys(S.codes || {}).find(u => S.codes[u] === k) || ({ LEA4DEMO: "u-lea", CAMI4DEM: "u-camille" })[k];
      if (!who) return wait(null);
      if (!S.members.some(m => m.salon_id === sid && m.user_id === who)) S.members.push({ salon_id: sid, user_id: who, joined_at: now(), added_by: me() });
      save(); return wait(S.profiles[who]?.name || "Ton ami·e");
    },
    authMethods() { return { email: true, google: true }; },
    identity() { const u = S.users[me()] || {}; return { anon: !u.linkedEmail && !u.google, email: u.linkedEmail || null, pending: null, google: !!u.google }; },
    async linkEmail(email) { need(); const e = String(email).trim().toLowerCase(); if (Object.entries(S.users).some(([id, x]) => id !== me() && x.linkedEmail === e)) throw new Error("Cet e-mail ou ce compte Google est déjà relié à un autre compte Watch & Note. Pour l'ouvrir : « J'ai déjà un compte »."); S.users[me()] = { ...S.users[me()], linkedEmail: e }; save(); return wait(); },
    async linkGoogle() { need(); S.users[me()] = { ...S.users[me()], google: true }; save(); setTimeout(() => authCb({ id: me() }), 30); return wait(); },
    async signInEmail(email) { const e = String(email).trim().toLowerCase(), id = Object.keys(S.users).find(k => S.users[k].linkedEmail === e); if (!id) throw new Error("Aucun compte n'est relié à cet e-mail. Utilise ta clé de récupération."); S.session = id; save(); setTimeout(() => authCb({ id }), 30); return wait(); },
    async signInGoogle() { const id = Object.keys(S.users).find(k => S.users[k].google); if (!id) throw new Error("Aucun compte n'est relié à ce compte Google."); S.session = id; save(); setTimeout(() => authCb({ id }), 30); return wait(); },
    async refreshUser() { return me() ? { id: me() } : null; },
    async patchNote(id, p) {
      need(); flaky(); const i = S.notes.findIndex(n => n.user_id === me() && n.tmdb_id === id); if (i < 0) return wait(null);
      const n = structuredClone(S.notes[i]), strip = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v != null));
      if (p.global != null && (p.global < 0 || p.global > 10)) throw new Error("Note hors de 0 à 10.");
      if (p.crit) n.crit = strip({ ...n.crit, ...p.crit });
      for (const k of ["drama", "global", "status", "ep", "seen_at"]) if (k in p) n[k] = p[k];
      if (p.extra) { const { eps, ...rest } = p.extra; n.extra = strip({ ...(n.extra || {}), ...rest }); if (eps) n.extra.eps = strip({ ...(S.notes[i].extra?.eps || {}), ...eps }); }
      n.updated_at = now(); S.notes[i] = n; save(); return wait(n);
    },
    async markOpen() { return wait(); },
    async checkSalon(c) { need(); const s = S.salons.find(x => x.invite_code === String(c || "").toUpperCase().replace(/[^A-Z0-9]/g, "")); return wait(s ? s.name : null); },
    async logError(e) { S.errors = [...(S.errors || []), { ...e, at: now() }].slice(-50); save(); },
    async createSalon(name) {
      need(); flaky(); const s = { id: "s-" + Math.random().toString(36).slice(2, 9), name: (name || "Mon salon").trim().slice(0, 40) || "Mon salon", invite_code: code(), owner_id: me(), bet_mode: true, created_at: now() };
      S.salons.push(s); S.members.push({ salon_id: s.id, user_id: me(), joined_at: now() }); save(); return wait(s);
    },
    async joinSalon(c) {
      need(); flaky(); const s = S.salons.find(x => x.invite_code === String(c || "").toUpperCase().replace(/[^A-Z0-9]/g, ""));
      if (!s) return wait(null);
      if (!S.members.some(m => m.salon_id === s.id && m.user_id === me())) S.members.push({ salon_id: s.id, user_id: me(), joined_at: now() });
      save(); return wait(s);
    },
    async leaveSalon(id) {
      need(); flaky(); S.members = S.members.filter(m => !(m.salon_id === id && m.user_id === me()));
      const rest = S.members.filter(m => m.salon_id === id);
      if (!rest.length) S.salons = S.salons.filter(s => s.id !== id);
      else { const s = S.salons.find(x => x.id === id); if (s.owner_id === me()) s.owner_id = rest[0].user_id; }
      save(); return wait(null);
    },
    async renewCode(id) { need(); const s = S.salons.find(x => x.id === id); if (s?.owner_id !== me()) throw new Error("Seule la créatrice du salon peut changer le code."); s.invite_code = code(); save(); return wait(s.invite_code); },
    async renameSalon(id, name) { need(); const s = S.salons.find(x => x.id === id); if (s?.owner_id !== me()) throw new Error("Seule la créatrice du salon peut le renommer."); s.name = name.slice(0, 40); save(); return wait(null); },
    async deleteAccount() {
      need(); const u = me();
      for (const k of ["notes", "published", "members"]) S[k] = S[k].filter(x => x.user_id !== u);
      S.guesses = S.guesses.filter(g => g.user_id !== u && g.target_id !== u);
      delete S.profiles[u]; delete S.meta[u]; delete S.users[u]; S.session = null; save(); setTimeout(() => authCb(null), 10); return wait(null);
    },
    async tmdbSearch(q, u = "drama") {
      const f = s => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
      const anim = c => c.genres.includes("Animation"), rank = c => u === "anime" ? (anim(c) ? 0 : 1) : u === "serie" ? (c.country !== "KR" && !anim(c) ? 0 : 1) : (c.country === "KR" ? 0 : 1);
      return wait({ results: CATALOG.filter(c => f(c.title).includes(f(q))).sort((a, b) => rank(a) - rank(b)).map(c => ({ id: c.id, title: c.title, original: c.original, year: c.year, poster: null, country: c.country, anim: anim(c) || undefined })) }, 120);
    },
    async tmdbDetails(id) { const c = CATALOG.find(x => x.id === Number(id)); if (!c) throw new Error("Introuvable."); return wait(c, 120); },
  };
})();
