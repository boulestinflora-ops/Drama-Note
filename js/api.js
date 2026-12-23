// Drama notes · accès aux données (Supabase).
// L'appli ne parle qu'à cet objet DN_API ; js/api-demo.js offre la même chose en local, pour la démo et les tests.
"use strict";
(function () {
  const cfg = window.DN_CONFIG || {};
  const sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: "pkce" },
  });
  let uid = null, ver = 0;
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
  // Messages clairs pour les erreurs de connexion par e-mail ou Google.
  function authFail(error, signIn) {
    if (!error) return; const m = String(error.message || "") + " " + (error.code || "");
    if (/already|exists|registered/i.test(m)) throw new Error(signIn ? "Impossible d'envoyer le lien pour le moment." : "Cet e-mail ou ce compte Google est déjà relié à un autre compte Watch & Note. Pour l'ouvrir : « J'ai déjà un compte ».");
    if (/signups not allowed|not found|otp_disabled/i.test(m)) throw new Error("Aucun compte n'est relié à cet e-mail. Utilise ta clé de récupération.");
    if (/invalid.*email|email.*invalid|validate email/i.test(m)) throw new Error("Cette adresse e-mail n'est pas valide.");
    if (/rate|too many|seconds/i.test(m)) throw new Error("Trop de demandes : réessaie dans quelques minutes.");
    if (/not enabled|unsupported provider|manual linking/i.test(m)) throw new Error("Ce moyen de connexion n'est pas encore disponible.");
    throw new Error("Ça n'a pas marché : " + (error.message || "erreur inconnue") + ".");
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
    // Relier le compte (facultatif) à un e-mail ou à Google, et se reconnecter ainsi sur un autre appareil.
    authMethods() { const a = (window.DN_CONFIG && window.DN_CONFIG.auth) || {}; return { email: !!a.email, google: !!a.google }; },
    identity(u) {
      const ids = (u && u.identities) || [];
      return { anon: !!(u && u.is_anonymous), email: (u && !u.is_anonymous && u.email) || null, pending: (u && u.new_email) || null, google: ids.some(i => i.provider === "google") };
    },
    async linkEmail(email) { const { error } = await sb.auth.updateUser({ email }, { emailRedirectTo: location.origin + "/" }); authFail(error); },
    async linkGoogle() { const { error } = await sb.auth.linkIdentity({ provider: "google", options: { redirectTo: location.origin + "/#plus" } }); authFail(error); },
    async signInEmail(email) { const { error } = await sb.auth.signInWithOtp({ email, options: { shouldCreateUser: false, emailRedirectTo: location.origin + "/" } }); authFail(error, true); },
    async signInGoogle() { const { error } = await sb.auth.signInWithOAuth({ provider: "google", options: { redirectTo: location.origin + "/" } }); authFail(error); },
    async refreshUser() { const { data } = await sb.auth.getUser(); return data.user || null; },
    async newKey() { return one(sb.rpc("new_recovery_key")); },
    async hasKey() { return one(sb.rpc("has_recovery_key")); },
    async signOut() { await sb.auth.signOut(); uid = null; ver = 0; },

    // Version de la base : 2 si supabase/schema.sql (partie « Version 2 ») a été recollé, sinon 1.
    async version() {
      if (ver) return ver;
      const { data, error } = await sb.rpc("dn_version");
      ver = !error && data >= 2 ? Number(data) : 1; return ver;
    },
    async loadAll() {
      const v = await this.version();
      const [profile, meta, notes, salons, profiles, published, guesses, index, tiers, votes, myCode, progress] = await Promise.all([
        one(sb.from("profiles").select("*").eq("id", uid).maybeSingle()),
        one(sb.from("user_meta").select("*").eq("user_id", uid).maybeSingle()),
        all(() => sb.from("notes").select("*").eq("user_id", uid).order("tmdb_id")),
        one(sb.from("salons").select(v >= 4 ? "*, members(user_id, joined_at, added_by)" : "*, members(user_id, joined_at)").order("created_at")),
        all(() => sb.from("profiles").select("id, name").order("id")),
        all(() => sb.from("published").select("*").order("user_id").order("tmdb_id")),
        all(() => sb.from("guesses").select("*").order("user_id").order("target_id").order("tmdb_id")),
        v >= 2 ? one(sb.rpc("published_index")) : Promise.resolve(null),
        v >= 3 ? one(sb.rpc("visible_tiers")) : v >= 2 ? one(sb.from("shared_tiers").select("*")) : Promise.resolve([]),
        v >= 3 ? one(sb.from("bet_votes").select("*")) : Promise.resolve([]),
        v >= 4 ? one(sb.rpc("my_code")) : Promise.resolve(null),
        v >= 7 ? one(sb.from("progress").select("*")) : Promise.resolve([]),
      ]);
      return { version: v, profile, meta, notes, salons, profiles, published, guesses, index, sharedTiers: tiers, votes, myCode, progress };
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
    // Retourner une carte : pari (ou null = « voir sans parier »), points calculés et figés par le serveur.
    async reveal(target_id, tmdb_id, value) {
      if ((await this.version()) >= 2) return one(sb.rpc("reveal", { p_target: target_id, p_tmdb: tmdb_id, p_value: value }));
      return this.saveGuess({ target_id, tmdb_id, value: value ?? 0, reveal: true });
    },
    async setBetMode(salonId, on) { return one(sb.rpc("set_bet_mode", { p_salon: salonId, p_on: on })); },
    async requestBetOff(salonId) { return one(sb.rpc("request_bet_off", { p_salon: salonId })); },
    async answerBetOff(salonId, yes) { return one(sb.rpc("answer_bet_off", { p_salon: salonId, p_yes: yes })); },
    async saveSharedTiers(tiers) { return one(sb.from("shared_tiers").upsert({ user_id: uid, tiers, updated_at: new Date().toISOString() }).select().single()); },
    async unshareTiers() { fail((await sb.from("shared_tiers").delete().eq("user_id", uid)).error); },
    async importNotes(rows) {
      for (let i = 0; i < rows.length; i += 200) fail((await sb.from("notes").upsert(rows.slice(i, i + 200).map(r => ({ ...r, user_id: uid })))).error, "La restauration a échoué.");
    },
    // La course : ma progression partagée (rows : [{ tmdb_id, ep, total, title, poster }]).
    async putProgress(rows) { if (!rows.length) return []; return one(sb.from("progress").upsert(rows.map(r => ({ ...r, user_id: uid, updated_at: new Date().toISOString() }))).select()); },
    async dropProgress(ids) { let q = sb.from("progress").delete().eq("user_id", uid); if (ids) q = q.in("tmdb_id", ids); fail((await q).error); },
    async addByCode(salon, code) { return one(sb.rpc("add_member_by_code", { p_salon: salon, p_code: code })); },
    // Version 9 : vérifier une clé de salon sans rejoindre (nom du salon ou null) ; journal des erreurs.
    async patchNote(id, p) { const r = await one(sb.rpc("patch_note", { p_tmdb: id, p })); return r && r.tmdb_id != null ? r : null; },
    async markOpen() { await sb.rpc("mark_open"); },
    async checkSalon(code) { return one(sb.rpc("check_salon", { p_code: code })); },
    async logError(e) { await sb.from("client_errors").insert({ msg: e.msg, src: e.src || null, ua: e.ua || null, ver: e.ver || null }); },
    async createSalon(name) { return one(sb.rpc("create_salon", { p_name: name })); },
    async joinSalon(code) { const s = await one(sb.rpc("join_salon", { p_code: code })); return s && s.id ? s : null; },
    async leaveSalon(id) { fail((await sb.from("members").delete().eq("salon_id", id).eq("user_id", uid)).error); },
    async renewCode(id) { return one(sb.rpc("renew_invite_code", { p_salon: id })); },
    async setSalonColor(id, color) { fail((await sb.from("salons").update({ color }).eq("id", id)).error); },
    async removeMember(sid, u) { return one(sb.rpc("remove_member", { p_salon: sid, p_user: u })); },
    async salonPodium(sid) { return one(sb.rpc("salon_podium", { p_salon: sid })); },
    async renameSalon(id, name) { fail((await sb.from("salons").update({ name }).eq("id", id)).error); },
    async deleteAccount() { fail((await sb.rpc("delete_my_account")).error, "La suppression a échoué, réessaie."); await sb.auth.signOut(); },

    async tmdbSearch(q, u) { return tmdbGet("?q=" + encodeURIComponent(q) + (u && u !== "drama" ? "&u=" + u : "")); },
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
