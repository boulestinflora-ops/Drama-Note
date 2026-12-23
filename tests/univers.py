"""Univers Dramas / Animés / Séries (mode démo).  python3 -m http.server 8770 &  puis : python3 tests/univers.py"""
import asyncio, sys, os
from playwright.async_api import async_playwright
U = "http://localhost:8770"; fails = []
def ok(c, m):
    print(("✓ " if c else "✗ ") + m)
    if not c: fails.append(m)
async def add(pg, uni, q, note):
    await pg.click(f"#uniSw [data-uni={uni}]"); await pg.wait_for_timeout(300)
    await pg.click("#addBtn"); await pg.fill("#aQ", q); await pg.wait_for_timeout(600); await pg.click("#aRes [data-pick]"); await pg.wait_for_timeout(300)
    await pg.click("[data-addst=vu]"); await pg.wait_for_timeout(400)
    await pg.click(f"#fiche .crow:nth-child(1) [data-cv$=':{note}']"); await pg.wait_for_timeout(600)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width': 390, 'height': 844})
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(U + "/?demo=1"); await pg.evaluate("localStorage.clear()"); await pg.goto(U + "/?demo=1"); await pg.wait_for_timeout(400)
        await pg.click("#startBtn"); await pg.wait_for_timeout(400); await pg.fill("#obName", "F"); await pg.check("#obOk"); await pg.click("#obF button"); await pg.wait_for_timeout(500)
        await pg.check("#keyOk"); await pg.click("#keyGo"); await pg.wait_for_timeout(500)
        if await pg.is_visible("[data-seclater]"): await pg.click("[data-seclater]"); await pg.wait_for_timeout(500)
        ok(await pg.locator("#uniSw [data-uni]").count() == 3 and await pg.is_visible("#uniSw"), "sélecteur d'univers toujours visible")
        await add(pg, "drama", "crash", 9); await pg.click("#fiche [data-close]"); await pg.wait_for_timeout(300)
        await add(pg, "anime", "frie", 8)
        t = await pg.text_content("#fiche")
        ok("Histoire" in t and "Animation" in t and "Héroïne" not in t, "fiche animé : critères des animés")
        ok("8" in (await pg.text_content("#fiche .avg, #fiche")), "moyenne calculée avec les critères animés")
        await pg.click("#fiche [data-close]"); await pg.wait_for_timeout(300)
        await add(pg, "serie", "dark", 7)
        ok("Scénario" in await pg.text_content("#fiche") and "Jeu d'acteur" in await pg.text_content("#fiche"), "fiche série : critères des séries")
        await pg.click("#fiche [data-close]"); await pg.wait_for_timeout(300)
        for uni, mine, title, others in [("drama", "Mes dramas", "Crash Landing", ["Frieren", "Dark"]), ("anime", "Mes animés", "Frieren", ["Crash Landing", "Dark"]), ("serie", "Mes séries", "Dark", ["Crash Landing", "Frieren"])]:
            await pg.goto(U + "/?demo=1#liste"); await pg.wait_for_timeout(500); await pg.click(f"#uniSw [data-uni={uni}]"); await pg.wait_for_timeout(500)
            t = await pg.text_content("#v-liste")
            ok(mine in t and title in t and not any(o in t for o in others), f"{mine} : seulement son univers")
            ok(await pg.evaluate("document.documentElement.dataset.uni") == uni, f"{uni} : couleurs de l'univers")
            await pg.click('.tabs a[data-tab="classement"]'); await pg.wait_for_timeout(500)
            await pg.click("[data-rank=moi]") if await pg.locator("[data-rank=moi]").count() else None; await pg.wait_for_timeout(300)
            t = await pg.text_content("#v-classement")
            ok(title in t and not any(o in t for o in others), f"classement {uni} : seulement son univers")
        ok((await pg.text_content('.tabs a[data-tab="liste"]')).strip().endswith("Mes séries"), "menu du bas : « Mes séries »")
        bg = await pg.evaluate("getComputedStyle(document.querySelector('#app .top')).backgroundImage")
        ok("31, 95, 153" in bg or "rgb(31" in bg, "en-tête bleu nuit dans Séries")
        # changer le type
        await pg.goto(U + "/?demo=1#liste"); await pg.wait_for_timeout(400); await pg.click("#uniSw [data-uni=drama]"); await pg.wait_for_timeout(400)
        await pg.click("#v-liste .item"); await pg.wait_for_timeout(400)
        await pg.click("#fiche [data-kindpick]"); await pg.wait_for_timeout(200); await pg.click("#fiche [data-setkind=serie]"); await pg.wait_for_timeout(900)
        await pg.click("#fiche [data-close]"); await pg.wait_for_timeout(400)
        ok("Crash Landing" not in await pg.text_content("#v-liste"), "drama rangé dans Séries : quitte Mes dramas")
        await pg.click("#uniSw [data-uni=serie]"); await pg.wait_for_timeout(400)
        ok("Crash Landing" in await pg.text_content("#v-liste"), "… et apparaît dans Mes séries")
        await pg.reload(); await pg.wait_for_timeout(900)
        ok(await pg.evaluate("document.documentElement.dataset.uni") == "serie", "l'univers choisi est gardé à la réouverture")
        await pg.click('.tabs a[data-tab="ensemble"]'); await pg.wait_for_timeout(600)
        ok(await pg.is_visible("#v-ensemble"), "Le salon : un seul jeu pour tous les univers")
        if os.path.exists('/tmp/ax/node_modules/axe-core/axe.min.js'):
            AXE = open('/tmp/ax/node_modules/axe-core/axe.min.js').read(); bad = {}
            for uni in ["anime", "serie"]:
                await pg.click(f"#uniSw [data-uni={uni}]"); await pg.wait_for_timeout(300)
                for v in ["liste", "classement", "stats"]:
                    await pg.click(f'.tabs a[data-tab="{v}"]'); await pg.wait_for_timeout(500); await pg.add_script_tag(content=AXE)
                    r = await pg.evaluate("axe.run(document,{resultTypes:['violations']}).then(r=>r.violations.filter(v=>['serious','critical'].includes(v.impact)).map(v=>v.id+':'+v.nodes.length))")
                    if r: bad[uni + "/" + v] = r
            ok(not bad, f"accessibilité des univers {bad}")
        ok(not errs, "aucune erreur JavaScript " + "; ".join(errs[:3]))
        await b.close()
    print("ÉCHECS :", len(fails)); sys.exit(1 if fails else 0)
asyncio.run(main())
