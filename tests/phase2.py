"""Phase 2 (mode démo) : noms des critères, moyenne fragile, notes gardées sans réseau, accessibilité.
python3 -m http.server 8770 &  puis : python3 tests/phase2.py   (axe-core attendu dans /tmp/ax, sinon le contrôle est sauté)"""
import asyncio, sys, os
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
        await pg.click("#startBtn"); await pg.wait_for_timeout(400); await pg.fill("#obName", "F"); await pg.check("#obOk"); await pg.click("#obF button"); await pg.wait_for_timeout(500)
        await pg.check("#keyOk"); await pg.click("#keyGo"); await pg.wait_for_timeout(500)
        if await pg.is_visible("[data-seclater]"): await pg.click("[data-seclater]"); await pg.wait_for_timeout(500)
        await pg.click("#addBtn"); await pg.fill("#aQ", "crash"); await pg.wait_for_timeout(700); await pg.click("#aRes [data-pick]"); await pg.wait_for_timeout(300); await pg.click("[data-addst=vu]"); await pg.wait_for_timeout(500)
        t = await pg.text_content("#fiche")
        ok("Héroïne" in t and "Héros" in t and "Second rôle" in t and "Perso ♀" not in t, "critères : Héroïne, Héros, Second rôle")
        await pg.click("#fiche .crow:nth-child(1) [data-cv$=':8']"); await pg.wait_for_timeout(700)
        await pg.click("#fiche [data-close]"); await pg.wait_for_timeout(300)
        await pg.goto(U + "/?demo=1#classement"); await pg.wait_for_timeout(700)
        ok("noté sur 1 critère" in await pg.text_content("#v-classement"), "classement : « noté sur 1 critère » signalé")
        # Sans réseau : la note reste, et part au retour de la connexion
        await pg.goto(U + "/?demo=1#liste"); await pg.wait_for_timeout(700)
        await pg.evaluate("window.__save = DN_API.saveNote; window.__patch = DN_API.patchNote; DN_API.saveNote = DN_API.patchNote = async () => { throw new TypeError('Failed to fetch'); }; 0")
        await pg.click("#v-liste .item"); await pg.wait_for_timeout(400)
        await pg.click("#fiche .crow:nth-child(3) [data-cv$=':6']"); await pg.wait_for_timeout(900)
        ok("Gardé sur ce téléphone" in (await pg.text_content("#fSave") or ""), "sans réseau : « gardé sur ce téléphone »")
        ok(await pg.is_visible("#netbar"), "bandeau hors ligne affiché")
        crit_local = await pg.evaluate("Object.values(JSON.parse(localStorage.getItem('dn-unsent')||'{}')).map(x=>x.row.crit)")
        ok(any(c.get("romance") == 6 for c in crit_local), "note gardée dans le téléphone")
        await pg.click("#fiche [data-close]"); await pg.wait_for_timeout(300)
        await pg.evaluate("DN_API.saveNote = window.__save; DN_API.patchNote = window.__patch; window.dispatchEvent(new Event('online')); 0"); await pg.wait_for_timeout(2000)
        srv = await pg.evaluate(ST + ".notes.find(n=>n.user_id===" + ST + ".session).crit")
        ok(srv.get("romance") == 6, f"retour du réseau : note envoyée ({srv})")
        ok(await pg.evaluate("Object.keys(JSON.parse(localStorage.getItem('dn-unsent')||'{}')).length") == 0, "plus rien en attente")
        # Accessibilité
        if os.path.exists('/tmp/ax/node_modules/axe-core/axe.min.js'):
            AXE = open('/tmp/ax/node_modules/axe-core/axe.min.js').read(); bad = {}
            for v in ["liste", "classement", "stats", "plus", "ensemble"]:
                await pg.goto(U + "/?demo=1#" + v); await pg.wait_for_timeout(700); await pg.add_script_tag(content=AXE)
                r = await pg.evaluate("axe.run(document,{resultTypes:['violations']}).then(r=>r.violations.filter(v=>['serious','critical'].includes(v.impact)).map(v=>v.id))")
                if r: bad[v] = r
            ok(not bad, f"aucune erreur d'accessibilité grave {bad}")
        await pg.goto(U + "/?demo=1#liste"); await pg.wait_for_timeout(600)
        small = await pg.evaluate("[...document.querySelectorAll('.stpills button,.vtog button')].filter(e=>e.getBoundingClientRect().height<44).length")
        ok(small == 0, "onglets de statut et Liste/Grille : 44 px au moins")
        ok(not errs, "aucune erreur JavaScript " + "; ".join(errs[:3]))
        await b.close()
    print("ÉCHECS :", len(fails)); sys.exit(1 if fails else 0)
asyncio.run(main())
