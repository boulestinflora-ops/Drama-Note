"""Parcours essentiels, à lancer AVANT chaque mise en ligne (mode démo, aucun compte réel touché).
Dans le dossier du site : python3 -m http.server 8770 &  puis : python3 tests/parcours.py
Sort avec le code 1 si un parcours casse."""
import asyncio, sys
from playwright.async_api import async_playwright
U = "http://localhost:8770"
fails = []
def ok(c, m):
    print(("✓ " if c else "✗ ") + m)
    if not c: fails.append(m)
STORE = "DN_API.__store()"

async def inscription(pg, invite=""):
    await pg.goto(U + "/?demo=1"); await pg.evaluate("localStorage.clear()"); await pg.goto(U + "/?demo=1" + invite); await pg.wait_for_timeout(500)
    await pg.click("#startBtn"); await pg.wait_for_timeout(500)
    await pg.fill("#obName", "Test"); await pg.check("#obOk"); await pg.click("#obF button"); await pg.wait_for_timeout(600)
    await pg.check("#keyOk"); await pg.click("#keyGo"); await pg.wait_for_timeout(500)
    if await pg.is_visible("[data-seclater]"): await pg.click("[data-seclater]"); await pg.wait_for_timeout(500)   # sécuriser : facultatif

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx = await b.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True); pg = await ctx.new_page()
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await inscription(pg)

        # 1. Ajouter un drama depuis le bouton de l'en-tête
        await pg.click("#addBtn"); await pg.wait_for_timeout(300)
        ok(await pg.input_value("#aQ") == "", "« + Ajouter » ouvre une recherche vide")
        await pg.fill("#aQ", "crash"); await pg.wait_for_timeout(700)
        ok(await pg.locator("#aRes [data-pick]").count() > 0, "la recherche trouve des dramas")
        await pg.click("#aRes [data-pick]"); await pg.wait_for_timeout(300); await pg.click("[data-addst=vu]"); await pg.wait_for_timeout(500)
        title = await pg.evaluate(STORE + ".notes.filter(n=>n.user_id===" + STORE + ".session).map(n=>n.drama.title)[0]")
        ok(bool(title), f"drama ajouté : {title}")

        # 2. Noter puis quitter tout de suite : rien ne doit se perdre
        await pg.click("#fiche [data-cv$=':7']"); await pg.wait_for_timeout(80)
        await pg.goto("about:blank")
        await pg.goto(U + "/?demo=1#liste"); await pg.wait_for_timeout(1200)
        crit = await pg.evaluate(STORE + ".notes.find(n=>n.drama.title===" + repr(title) + ").crit")
        ok(7 in [v for v in (crit or {}).values()], f"note gardée après fermeture immédiate : {crit}")

        # 3. Recharger : écran de chargement au lieu de l'accueil public, puis la note est là
        await pg.goto(U + "/?demo=1#liste", wait_until="commit"); await pg.wait_for_timeout(30)
        ok(await pg.evaluate("document.documentElement.classList.contains('booting') || !document.getElementById('app').hidden"), "pas d'accueil public à la réouverture")
        await pg.wait_for_timeout(900)
        ok(await pg.is_visible("#app") and not await pg.is_visible("#landing"), "l'appli s'ouvre directement")
        ok(title in (await pg.text_content("#v-liste") or ""), "le drama est dans Mes dramas")
        await pg.goto(U + "/?demo=1#plus"); await pg.wait_for_timeout(700)
        ok("Audrey" not in (await pg.text_content("#v-plus") or ""), "aucun nom privé dans Plus")

        # 4. Clé de salon fausse sur l'accueil : refusée avant le prénom
        await pg.goto(U + "/?demo=1"); await pg.evaluate("localStorage.clear()"); await pg.goto(U + "/?demo=1"); await pg.wait_for_timeout(500)
        await pg.click("#keyOpen"); await pg.fill("#kCode", "ZZZZ999"); await pg.click("#kForm button[type=submit], #kForm button"); await pg.wait_for_timeout(900)
        ok(await pg.is_visible("#keyDlg") and "aucun salon" in (await pg.text_content("#kMsg")), "clé fausse refusée, fenêtre gardée ouverte")
        ok(not await pg.is_visible("#obF"), "pas d'inscription avec une clé fausse")
        await pg.fill("#kCode", "DEMO123"); await pg.click("#kForm button"); await pg.wait_for_timeout(900)
        ok(await pg.is_visible("#obF") and "rejoindre le salon" in (await pg.text_content("#onboard")), "bonne clé : inscription avec le nom du salon")
        n_users = await pg.evaluate("Object.keys(" + STORE + ".users).length")
        ok(n_users <= 3, f"un seul compte créé malgré deux essais ({n_users} comptes démo)")

        ok(not errs, "aucune erreur JavaScript " + "; ".join(errs[:3]))
        await b.close()
    print("ÉCHECS :", len(fails)); sys.exit(1 if fails else 0)
asyncio.run(main())
