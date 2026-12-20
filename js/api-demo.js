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
  ].map(([id, title, year, episodes, genres, platforms]) => ({ id, title, original: title, year, episodes, genres, platforms, poster: null, country: "KR" }));
  const drama = c => ({ title: c.title, original: c.original, year: c.year, poster: c.poster, episodes: c.episodes, genres: c.genres, platforms: c.platforms, country: c.country });
  const now = () => new Date().toISOString();

  function seed() {
    const d = id => drama(CATALOG.find(c => c.id === id));
    return {
      users: { "u-toi": { email: "toi@demo" }, "u-lea": { email: "lea@demo" }, "u-camille": { email: "camille@demo" } },
      session: null,
      profiles: { "u-toi": { id: "u-toi", name: "", consent_at: null }, "u-lea": { id: "u-lea", name: "Léa" }, "u-camille": { id: "u-camille", name: "Camille" } },
      meta: { "u-toi": { user_id: "u-toi", extras: [], badges: {} } },
      salons: [{ id: "s-demo", name: "Les accros du K-drama", invite_code: "DEMO123", owner_id: "u-lea", created_at: now() }],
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
  const mySalons = u => S.members.filter(m => m.user_id === u).map(m => m.salon_id);
  const shares = (a, b) => a === b || mySalons(a).some(s => mySalons(b).includes(s));
  const need = () => { if (!me()) throw new Error("Connexion requise."); };
  const wait = (v, ms = 60) => new Promise(r => setTimeout(() => r(structuredClone(v)), ms));
  const flaky = () => { if (window.__dnFail) { window.__dnFail--; throw new Error("Pas de connexion internet pour le moment."); } };
  const code = () => Array.from({ length: 7 }, () => "ABCDEFGHJKMNPQRSTUVWXYZ23456789"[Math.floor(Math.random() * 31)]).join("");
  let authCb = () => {};

  window.DN_API = {
    demo: true, __store: () => S, __reset: () => { S = seed(); save(); },
    async user() { return me() ? { id: me(), email: S.users[me()]?.email } : null; },
    onAuth(cb) { authCb = cb; },
    async signIn(email) {
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error("Adresse e-mail invalide.");
      // En démo, pas d'e-mail : on est connectée tout de suite.
      S.users[ME] = S.users[ME] || { email }; S.profiles[ME] = S.profiles[ME] || { id: ME, name: "", consent_at: null };
      S.meta[ME] = S.meta[ME] || { user_id: ME, extras: [], badges: {} };
      S.session = ME; save(); setTimeout(() => authCb({ id: ME, email }), 30);
    },
    async signOut() { S.session = null; save(); setTimeout(() => authCb(null), 10); },

    async loadAll() {
      need(); const u = me();
      const salons = S.salons.filter(s => mySalons(u).includes(s.id)).map(s => ({ ...s, members: S.members.filter(m => m.salon_id === s.id).map(m => ({ user_id: m.user_id, joined_at: m.joined_at })) }));
      return wait({
        profile: S.profiles[u] || null, meta: S.meta[u] || null,
        notes: S.notes.filter(n => n.user_id === u), salons,
        profiles: Object.values(S.profiles).filter(p => shares(u, p.id)).map(p => ({ id: p.id, name: p.name })),
        published: S.published.filter(p => shares(u, p.user_id)),
        guesses: S.guesses.filter(g => g.user_id === u || g.target_id === u),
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
    async createSalon(name) {
      need(); flaky(); const s = { id: "s-" + Math.random().toString(36).slice(2, 9), name: (name || "Mon salon").trim().slice(0, 40) || "Mon salon", invite_code: code(), owner_id: me(), created_at: now() };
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
    async tmdbSearch(q) {
      const f = s => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
      return wait({ results: CATALOG.filter(c => f(c.title).includes(f(q))).map(c => ({ id: c.id, title: c.title, original: c.original, year: c.year, poster: null, country: "KR" })) }, 120);
    },
    async tmdbDetails(id) { const c = CATALOG.find(x => x.id === Number(id)); if (!c) throw new Error("Introuvable."); return wait(c, 120); },
  };
})();
