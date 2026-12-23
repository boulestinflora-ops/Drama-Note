"""Deux téléphones, nombre d'épisodes corrigé, Plus plus court, retour depuis Bienvenue, textes (mode démo).
python3 -m http.server 8770 &  puis : python3 tests/phase3.py"""
import asyncio, sys
from playwright.async_api import async_playwright
U = "http://localhost:8770"; fails = []
def ok(c, m):
    print(("✓ " if c else "✗ ") + m)
    if not c: fails.append(m)
ST = "DN_API.__store()"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width': 390, 'height': 844})
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(U + "/?demo=1"); await pg.evaluate("localStorage.clear()"); await pg.goto(U + "/?demo=1"); await pg.wait_for_timeout(400)
        await pg.click("#startBtn"); await pg.wait_for_timeout(400)
        ok(await pg.is_visible("#obBack"), "« Bienvenue ! » : bouton retour")
        await pg.click("#obBack"); await pg.wait_for_timeout(300)
        ok(await pg.is_visible("#landing") and not await pg.is_visible("#onboard"), "retour à l'accueil")
        await pg.click("#startBtn"); await pg.wait_for_timeout(500)
        ok(await pg.is_visible("#obF"), "on peut reprendre l'inscription")
        await pg.fill("#obName", "F"); await pg.check("#obOk"); await pg.click("#obF button"); await pg.wait_for_timeout(500)
        await pg.check("#keyOk"); await pg.click("#keyGo"); await pg.wait_for_timeout(500)
        if await pg.is_visible("[data-seclater]"): await pg.click("[data-seclater]"); await pg.wait_for_timeout(500)
        ok(Object.keys if False else await pg.evaluate("Object.keys(" + ST + ".users).length") <= 3, "un seul compte malgré le retour")
        await pg.click("#addBtn"); await pg.fill("#aQ", "signal"); await pg.wait_for_timeout(700); await pg.click("#aRes [data-pick]"); await pg.wait_for_timeout(300); await pg.click("[data-addst=vu]"); await pg.wait_for_timeout(500)
        await pg.click("#fiche .crow:nth-child(3) [data-cv$=':8']"); await pg.wait_for_timeout(900)
        # Deux téléphones : l'autre appareil ajoute « Drame 7 » et un smiley pendant que la fiche est ouverte ici
        await pg.evaluate("(()=>{const s=" + ST + ", n=s.notes.find(x=>x.user_id===s.session); n.crit.drame=7; n.extra={...(n.extra||{}),eps:{1:{e:'🤩'}}}; localStorage.setItem('dn-demo-v1', JSON.stringify(s)); })()")
        await pg.click("#fiche .crow:nth-child(5) [data-cv$=':9']"); await pg.wait_for_timeout(900)
        n = await pg.evaluate(ST + ".notes.find(x=>x.user_id===" + ST + ".session)")
        ok(n["crit"].get("drame") == 7 and n["crit"].get("humour") == 9 and n["crit"].get("romance") == 8, f"deux téléphones : rien d'écrasé {n['crit']}")
        ok((n.get("extra") or {}).get("eps", {}).get("1", {}).get("e") == "🤩", "smiley de l'autre téléphone gardé")
        # Nombre d'épisodes corrigé
        await pg.click("#fiche [data-fmore]"); await pg.wait_for_timeout(200); await pg.click("[data-eptot]"); await pg.wait_for_timeout(300)
        await pg.fill("#txtI", "18"); await pg.click("#txtYes"); await pg.wait_for_timeout(900)
        ok("18 épisodes" in await pg.text_content("#fiche"), "fiche : 18 épisodes")
        await pg.click("#fiche [data-close]"); await pg.wait_for_timeout(300)
        await pg.goto(U + "/?demo=1#liste"); await pg.wait_for_timeout(800)
        kpi = await pg.text_content("#v-liste .kpis, #v-liste")
        ok("18" in kpi and "épisodes vus" in kpi, "Mes dramas : épisodes vus recalculés")
        n = await pg.evaluate(ST + ".notes.find(x=>x.user_id===" + ST + ".session)")
        ok(n["extra"].get("ep_total") == 18, f"correction enregistrée {n['extra']}")
        # Plus : critères en plus repliés
        await pg.goto(U + "/?demo=1#plus"); await pg.wait_for_timeout(700)
        ok(not await pg.is_visible("[data-extra=ost]"), "Plus : critères en plus repliés")
        await pg.click("#xDet summary"); await pg.wait_for_timeout(200)
        ok(await pg.is_visible("[data-extra=ost]"), "ils s'ouvrent au toucher")
        ok("Entourage" in await pg.text_content("#xDet"), "« Seconds rôles » devient « Entourage »")
        await pg.check("[data-extra=ost]"); await pg.wait_for_timeout(600)
        ok(await pg.is_visible("[data-extra=ost]"), "reste ouvert après avoir coché")
        # Salon vide
        await pg.goto(U + "/?demo=1"); await pg.evaluate("localStorage.clear()"); await pg.goto(U + "/?demo=1"); await pg.wait_for_timeout(400)
        await pg.click("#startBtn"); await pg.wait_for_timeout(400); await pg.fill("#obName", "G"); await pg.check("#obOk"); await pg.click("#obF button"); await pg.wait_for_timeout(500)
        await pg.check("#keyOk"); await pg.click("#keyGo"); await pg.wait_for_timeout(500)
        if await pg.is_visible("[data-seclater]"): await pg.click("[data-seclater]"); await pg.wait_for_timeout(500)
        await pg.goto(U + "/?demo=1#ensemble"); await pg.wait_for_timeout(700)
        t = await pg.text_content("#v-ensemble")
        ok("entre ami·es" in t and "à deux" not in t, "salon vide : « Le jeu se joue entre ami·es »")
        ok(not errs, "aucune erreur JavaScript " + "; ".join(errs[:3]))
        await b.close()
    print("ÉCHECS :", len(fails)); sys.exit(1 if fails else 0)
asyncio.run(main())
