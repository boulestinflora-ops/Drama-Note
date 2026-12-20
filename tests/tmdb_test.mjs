process.env.TMDB_TOKEN = "x";
let calls = [];
globalThis.fetch = async (url, opt) => { calls.push(String(url)); const u = new URL(url);
  if (u.pathname === "/3/search/tv") return { ok: true, json: async () => ({ results: [
    { id: 1, name: "Crash Landing", original_name: "Crash", first_air_date: "2019-12-14", poster_path: "/a.jpg", origin_country: ["US"] },
    { id: 94796, name: "Crash Landing on You", original_name: "사랑의 불시착", first_air_date: "2019-12-14", poster_path: "/b.jpg", origin_country: ["KR"] }] }) };
  if (u.pathname === "/3/tv/94796") return { ok: true, json: async () => ({ id: 94796, name: "Crash Landing on You", original_name: "사랑의 불시착", first_air_date: "2019-12-14", number_of_episodes: 16, poster_path: "/b.jpg", origin_country: ["KR"], genres: [{ name: "Drame" }],
    "watch/providers": { results: { FR: { flatrate: [{ provider_name: "Netflix" }, { provider_name: "Netflix basic with Ads" }] } } } }) };
  return { ok: false, status: 404, json: async () => ({}) }; };
const { default: h } = await import("/home/claude/pub/api/tmdb.js");
const run = async q => { let st = 200, body, hd = {}; await h({ query: q }, { status(s) { st = s; return this; }, json(b) { body = b; return this; }, setHeader(k, v) { hd[k] = v; } }); return { st, body, hd }; };
let r = await run({ q: "crash" }); console.log(r.st, r.body.results.map(x => x.id + x.country).join(","), r.hd["Cache-Control"] ? "cache✓" : "", calls[0].includes("language=fr-FR") ? "fr✓" : "");
r = await run({ id: "94796" }); console.log(r.st, JSON.stringify(r.body));
r = await run({ id: "1;drop" }); console.log(r.st, r.body.error);
r = await run({ q: "a" }); console.log(r.st, r.body.error);
r = await run({ id: "5" }); console.log(r.st, r.body.error);
