// Drama notes · accès aux données (Supabase).
// L'appli ne parle qu'à cet objet DN_API ; js/api-demo.js offre la même chose en local, pour la démo et les tests.
"use strict";
(function () {
  const cfg = window.DN_CONFIG || {};
  const sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: "pkce" },
  });
  let uid = null;
  // Toute erreur devient un message lisible en français.
  function fail(error, fallback = "L'enregistrement a échoué. Vérifie ta connexion et réessaie.") {
    if (!error) return;
    const m = String(error.message || "");
    const known = /[àéèêç]/.test(m) && m.length < 160 ? m : null;   // messages écrits en français dans schema.sql
    const e = new Error(known || (/rate limit|429/i.test(m) ? "Trop de demandes d'un coup : patiente une minute." : /fetch|network/i.test(m) ? "Pas de connexion internet pour le moment." : fallback));
    e.cause = error; throw e;
  }
  // Récupère toutes les lignes, au-delà de la limite de 1000 par requête.
  async function all(make) {
    const out = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await make().range(from, from + 999); fail(error, "Impossible de charger tes données.");
      out.push(...data); if (data.length < 1000) return out;
    }
  }
  const one = async q => { const { data, error } = await q; fail(error); return data; };

  window.DN_API = {
    demo: false,
    async user() { const { data } = await sb.auth.getSession(); uid = data.session?.user?.id || null; return data.session?.user || null; },
    onAuth(cb) { sb.auth.onAuthStateChange((_e, s) => { uid = s?.user?.id || null; cb(s?.user || null); }); },
    // Compte sans e-mail (connexion « anonyme » de Supabase) : il vit dans ce navigateur ;
    // la clé de récupération permet de le retrouver ailleurs.
    async start() {
      const { data, error } = await sb.auth.signInAnonymously();
      if (error && /anonymous/i.test(error.message || "")) throw new Error("Les comptes sans e-mail ne sont pas encore activés dans Supabase (voir le guide, étape 5).");
      fail(error, "Impossible de créer ton compte pour le moment. Réessaie dans un instant.");
      uid = data.user.id; return data.user;
    },
    async recover(key) {
      if (!uid) await this.start();
      const ok = await one(sb.rpc("recover_account", { p_key: key }));
      if (!ok) throw new Error("Cette clé ne correspond à aucun compte. Vérifie-la (16 lettres et chiffres).");
    },
    async newKey() { return one(sb.rpc("new_recovery_key")); },
    async hasKey() { return one(sb.rpc("has_recovery_key")); },
    async signOut() { await sb.auth.signOut(); uid = null; },

    async loadAll() {
      const [profile, meta, notes, salons, profiles, published, guesses] = await Promise.all([
        one(sb.from("profiles").select("*").eq("id", uid).maybeSingle()),
        one(sb.from("user_meta").select("*").eq("user_id", uid).maybeSingle()),
        all(() => sb.from("notes").select("*").eq("user_id", uid)),
        one(sb.from("salons").select("*, members(user_id, joined_at)").order("created_at")),
        all(() => sb.from("profiles").select("id, name")),
        all(() => sb.from("published").select("*")),
        all(() => sb.from("guesses").select("*")),
      ]);
      return { profile, meta, notes, salons, profiles, published, guesses };
    },
    async saveProfile(patch) { return one(sb.from("profiles").upsert({ id: uid, ...patch }).select().single()); },
    async saveMeta(patch) { return one(sb.from("user_meta").upsert({ user_id: uid, ...patch }).select().single()); },
    async saveNote(row) { return one(sb.from("notes").upsert({ ...row, user_id: uid }).select().single()); },
    async deleteNote(tmdbId) {
      fail((await sb.from("published").delete().eq("user_id", uid).eq("tmdb_id", tmdbId)).error);
      fail((await sb.from("notes").delete().eq("user_id", uid).eq("tmdb_id", tmdbId)).error);
    },
    async publish(row) { return one(sb.from("published").upsert({ user_id: uid, tmdb_id: row.tmdb_id, drama: row.drama, crit: row.crit, global: row.global, published_at: new Date().toISOString() }).select().single()); },
    async unpublish(tmdbId) { fail((await sb.from("published").delete().eq("user_id", uid).eq("tmdb_id", tmdbId)).error); },
    async saveGuess({ target_id, tmdb_id, value, reveal }) {
      const row = { user_id: uid, target_id, tmdb_id, value };
      if (reveal) row.revealed_at = new Date().toISOString();
      return one(sb.from("guesses").upsert(row).select().single());
    },
    async createSalon(name) { return one(sb.rpc("create_salon", { p_name: name })); },
    async joinSalon(code) { const s = await one(sb.rpc("join_salon", { p_code: code })); return s && s.id ? s : null; },
    async leaveSalon(id) { fail((await sb.from("members").delete().eq("salon_id", id).eq("user_id", uid)).error); },
    async renewCode(id) { return one(sb.rpc("renew_invite_code", { p_salon: id })); },
    async renameSalon(id, name) { fail((await sb.from("salons").update({ name }).eq("id", id)).error); },
    async deleteAccount() { fail((await sb.rpc("delete_my_account")).error, "La suppression a échoué, réessaie."); await sb.auth.signOut(); },

    async tmdbSearch(q) { return tmdbGet("?q=" + encodeURIComponent(q)); },
    async tmdbDetails(id) { return tmdbGet("?id=" + encodeURIComponent(id)); },
  };
  async function tmdbGet(qs) {
    let r;
    try { r = await fetch("/api/tmdb" + qs); } catch { throw new Error("Pas de connexion internet pour le moment."); }
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || "La recherche ne répond pas, réessaie.");
    return j;
  }
})();
