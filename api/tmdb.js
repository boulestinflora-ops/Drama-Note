// Drama notes · passerelle vers TMDB (fonction Vercel).
// La clé TMDB reste secrète côté serveur (variable d'environnement TMDB_TOKEN, le « jeton d'accès en lecture »).
//   GET /api/tmdb?q=crash landing   → recherche de séries
//   GET /api/tmdb?id=94796          → détails : épisodes, genres, plateformes en France
const BASE = "https://api.themoviedb.org/3";
const ASIA = ["KR", "CN", "JP", "TW", "TH", "HK", "PH"];
const PLAT = { "Netflix": "Netflix", "Netflix basic with Ads": "Netflix", "Disney Plus": "Disney+", "Amazon Prime Video": "Prime Video",
  "Amazon Prime Video with Ads": "Prime Video", "Apple TV Plus": "Apple TV+", "Apple TV+": "Apple TV+", "Canal+": "Canal+", "Rakuten Viki": "Viki",
  "Viki": "Viki", "iQIYI": "iQIYI", "WeTV": "WeTV", "Kocowa": "Kocowa", "Viu": "Viu", "Crunchyroll": "Crunchyroll", "ADN": "ADN" };

async function tmdb(path, params = {}) {
  const url = new URL(BASE + path);
  for (const [k, v] of Object.entries({ language: "fr-FR", ...params })) url.searchParams.set(k, v);
  const r = await fetch(url, { headers: { Authorization: "Bearer " + process.env.TMDB_TOKEN, Accept: "application/json" } });
  if (!r.ok) throw Object.assign(new Error("TMDB " + r.status), { status: r.status });
  return r.json();
}
const year = d => (d && /^\d{4}/.test(d) ? Number(d.slice(0, 4)) : null);

export default async function handler(req, res) {
  if (!process.env.TMDB_TOKEN) return res.status(500).json({ error: "TMDB_TOKEN manquant dans Vercel" });
  const { q, id } = req.query || {};
  const u = ["anime", "serie"].includes(req.query?.u) ? req.query.u : "drama";   // univers : change l'ordre des résultats
  try {
    if (id) {
      if (!/^\d{1,9}$/.test(String(id))) return res.status(400).json({ error: "id invalide" });
      const d = await tmdb("/tv/" + id, { append_to_response: "watch/providers" });
      const fr = d["watch/providers"]?.results?.FR || {};
      // « Netflix Standard with Ads », « Viki Amazon Channel »… : ramenés au nom de la plateforme.
      const base = n => String(n).replace(/\s+(Standard|Basic)?\s*with Ads$/i, "").replace(/\s+(Amazon|Apple TV) Channel$/i, "").trim();
      const plats = [...new Set([...(fr.flatrate || []), ...(fr.free || []), ...(fr.ads || [])].map(p => PLAT[p.provider_name] || base(p.provider_name)))].slice(0, 6);
      res.setHeader("Cache-Control", "public, s-maxage=21600, stale-while-revalidate=86400");
      return res.json({
        id: d.id, title: d.name || d.original_name, original: d.original_name, year: year(d.first_air_date),
        poster: d.poster_path || null, episodes: d.number_of_episodes || null, country: d.origin_country?.[0] || null,
        genres: (d.genres || []).map(g => g.name).slice(0, 6), platforms: plats,
        // Épisodes déjà diffusés (toutes saisons, hors épisodes spéciaux) et date du prochain : pour « nouvel épisode ».
        aired: (() => { const l = d.last_episode_to_air; if (!l) return null; return (d.seasons || []).filter(x => x.season_number > 0 && x.season_number < l.season_number).reduce((t, x) => t + (x.episode_count || 0), 0) + (l.episode_number || 0); })(),
        next_air: d.next_episode_to_air?.air_date || null,
        runtime: d.episode_run_time?.[0] || d.last_episode_to_air?.runtime || null,
      });
    }
    const query = String(q || "").trim().slice(0, 80);
    if (query.length < 2) return res.status(400).json({ error: "recherche trop courte" });
    // Recherche sur plusieurs pages : TMDB classe par popularité mondiale, et un drama coréen au titre court
    // (« Black », « Signal »…) peut se trouver loin derrière des séries américaines ou des animés japonais.
    const norm = t => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9가-힣]+/g, " ").trim().replace(/^(the|a|an|le|la|les) /, "");
    const nq = norm(query);
    const first = await tmdb("/search/tv", { query, include_adult: "false" });
    let raw = first.results || [];
    const exactKR = r => r.origin_country?.includes("KR") && [r.name, r.original_name].some(t => norm(t) === nq);
    if (u === "drama" && !raw.some(exactKR) && (first.total_pages || 1) > 1) {
      const more = await Promise.all([2, 3, 4, 5].filter(n => n <= first.total_pages).map(n => tmdb("/search/tv", { query, include_adult: "false", page: String(n) }).catch(() => ({ results: [] }))));
      raw = raw.concat(...more.map(m => (m.results || []).filter(r => r.origin_country?.includes("KR"))));
    }
    const score = (r, i) => {
      const c = r.origin_country?.[0], exact = [r.name, r.original_name].some(t => norm(t) === nq), anim = (r.genre_ids || []).includes(16);
      if (u === "anime") return (exact ? 40 : 0) + (anim ? 60 : -30) + (c === "JP" ? 15 : 0) - i * 0.5;
      if (u === "serie") return (exact ? 40 : 0) + (!anim && !ASIA.includes(c) ? 30 : 0) - (anim ? 45 : 0) - i * 0.5;
      return (exact ? 40 : 0) + (c === "KR" ? 60 : ASIA.includes(c) ? 15 : 0) - (anim ? 45 : 0) - i * 0.5;
    };
    const seen = new Set();
    const results = raw.map((r, i) => ({ r, sc: score(r, i) })).filter(({ r }) => !seen.has(r.id) && seen.add(r.id)).sort((a, b) => b.sc - a.sc).slice(0, 12).map(({ r }) => ({
      id: r.id, title: r.name || r.original_name, original: r.original_name, year: year(r.first_air_date),
      poster: r.poster_path || null, country: r.origin_country?.[0] || null, anim: (r.genre_ids || []).includes(16) || undefined,
    }));
    res.setHeader("Cache-Control", "public, s-maxage=3600, stale-while-revalidate=86400");
    return res.json({ results: results.slice(0, 12) });
  } catch (e) {
    return res.status(e.status === 404 ? 404 : 502).json({ error: e.status === 404 ? "Drama introuvable sur TMDB." : "TMDB ne répond pas, réessaie dans un instant." });
  }
}
