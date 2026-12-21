"""Tests version 3 (mode démo) : accord de toutes pour couper le pari, tier list filtrée, bugs « Il y a un an » et corbeille, import.
python3 -m http.server 8770 dans le dossier du site, puis : python3 tests/ui3.py"""
import asyncio, json
from playwright.async_api import async_playwright
U = "http://localhost:8770"
fails = []
def ok(c, m):
    print(("✓ " if c else "✗ ") + m)
    if not c: fails.append(m)
SET = "(([id,v])=>{const i=document.getElementById(id);i.value=v;i.dispatchEvent(new Event('input',{bubbles:true}));i.dispatchEvent(new Event('change',{bubbles:true}))})"
SAVE = "(()=>localStorage.setItem('dn-demo-v1',JSON.stringify(DN_API.__store())))()"

async def add(pg, q, st, note=None):
    await pg.click("#addBtn"); await pg.fill("#aQ", q); await pg.wait_for_timeout(600)
    await pg.click("#aRes [data-pick]"); await pg.wait_for_timeout(400); await pg.click(f"[data-addst={st}]"); await pg.wait_for_timeout(400)
    if note: await pg.evaluate(SET, ["cr-global", note]); await pg.wait_for_timeout(700)
    await pg.click("#fiche [data-close]"); await pg.wait_for_timeout(300)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width': 390, 'height': 844}); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(U + "/?demo=1"); await pg.evaluate("localStorage.clear()"); await pg.goto(U + "/?demo=1&invite=DEMO123")
        await pg.click("#startBtn"); await pg.wait_for_timeout(400); await pg.fill("#obName", "Moi"); await pg.check("#obOk"); await pg.click("#obF button"); await pg.wait_for_timeout(500)
        await pg.check("#keyOk"); await pg.click("#keyGo"); await pg.wait_for_timeout(700)

        # 1. Couper le pari : il faut l'accord de toutes
        await pg.goto(U + "/?demo=1#ensemble"); await pg.wait_for_timeout(500)
        await pg.click("[data-betmode]"); ok("Proposer" in await pg.text_content("#askYes"), "couper = proposer aux autres"); await pg.click("#askYes"); await pg.wait_for_timeout(600)
        ok(await pg.evaluate("DN_API.__store().salons[0].bet_mode") is True, "proposition seule : le pari reste actif")
        ok("en attente : Léa" in await pg.text_content("#v-ensemble"), "on voit qui doit encore accepter")
        await pg.click("[data-betno]"); await pg.wait_for_timeout(500); ok(len(await pg.evaluate("DN_API.__store().votes")) == 0, "retirer sa proposition")
        # Léa propose : notification + réponse
        await pg.evaluate("(()=>{const S=DN_API.__store();S.votes=[{salon_id:'s-demo',user_id:'u-lea',voted_at:new Date().toISOString()}]})()"); await pg.evaluate(SAVE)
        await pg.goto(U + "/?demo=1#classement"); await pg.reload(); await pg.wait_for_timeout(1300)
        ok(await pg.locator('.tabs a[data-tab="ensemble"].dot').count() == 1, "pastille sur l'onglet Ensemble")
        ok("Ta réponse" in (await pg.text_content("#toastMsg") or ""), "message : proposition à laquelle répondre")
        await pg.click("#toastAct"); await pg.wait_for_timeout(500)
        ok("Léa" in await pg.text_content(".betvote") and await pg.locator("[data-betyes]").count() == 1, "Ensemble : boutons accepter / refuser")
        await pg.screenshot(path="/home/claude/pubtests/v3-vote.png")
        await pg.click("[data-betyes]"); await pg.wait_for_timeout(600)
        ok(await pg.evaluate("DN_API.__store().salons[0].bet_mode") is False, "tout le monde a accepté : pari coupé")
        await pg.click("[data-betmode]"); await pg.wait_for_timeout(500); ok(await pg.evaluate("DN_API.__store().salons[0].bet_mode") is True, "réactiver : immédiat")

        # 2. Tier list de Léa filtrée par le mode pari
        await pg.evaluate("(()=>{const S=DN_API.__store();S.sharedTiers=[{user_id:'u-lea',tiers:{'9001':'S','9002':'A','9005':'B'}}]})()"); await pg.evaluate(SAVE)
        await add(pg, "crash", "vu", "8")   # pour avoir une tier list à soi (sinon l'onglet est vide)
        await pg.reload(); await pg.wait_for_timeout(900)
        await pg.goto(U + "/?demo=1#stats"); await pg.wait_for_timeout(400); await pg.click("[data-stab=tier]"); await pg.wait_for_timeout(300)
        n0 = await pg.locator("[data-tierwho=elle]").count()
        if n0: await pg.click("[data-tierwho=elle]"); await pg.wait_for_timeout(300)
        ok(n0 == 0 or await pg.locator(".tiers [data-open]").count() == 0, "pari actif : aucun drama de Léa visible avant révélation")
        # retourne la carte CLOY
        await pg.goto(U + "/?demo=1#liste"); await pg.wait_for_timeout(300); await pg.click("#v-liste [data-open='9001']"); await pg.wait_for_timeout(300)
        await pg.click("[data-pub]"); await pg.wait_for_timeout(500); await pg.click("#fiche [data-close]")
        await pg.goto(U + "/?demo=1#ensemble"); await pg.wait_for_timeout(500); await pg.click("[data-reveal]"); await pg.wait_for_timeout(900); await pg.click("[data-rvclose]")
        await pg.goto(U + "/?demo=1#stats"); await pg.wait_for_timeout(400); await pg.click("[data-tierwho=elle]"); await pg.wait_for_timeout(300)
        ok(await pg.locator(".tiers [data-open]").count() == 1, "après la révélation : CLOY visible dans la tier list de Léa, les autres cachés")

        # 3. Bug « Il y a un an »
        await pg.evaluate("(()=>{const S=DN_API.__store();const d=new Date();d.setFullYear(d.getFullYear()-1);S.notes[0].seen_at=d.toISOString()})()"); await pg.evaluate(SAVE)
        await pg.goto(U + "/?demo=1#classement"); await pg.reload(); await pg.wait_for_timeout(900)
        ok(await pg.locator(".card.oy").count() == 1, "carte « Il y a un an » affichée")
        await pg.click("[data-oyclose]"); await pg.wait_for_timeout(300); ok(await pg.locator(".card.oy").count() == 0, "la croix masque la carte")

        # 4. Corbeille et tier list
        await pg.goto(U + "/?demo=1#stats"); await pg.wait_for_timeout(300); await pg.click("[data-tierwho=moi]") if await pg.locator("[data-tierwho=moi]").count() else None
        await pg.click("[data-tauto]") if await pg.locator("[data-tauto]").count() else None; await pg.wait_for_timeout(400)
        before = await pg.locator(".tiers [data-tp]").count()
        await pg.goto(U + "/?demo=1#liste"); await pg.wait_for_timeout(300); await pg.click("#v-liste [data-open='9001']"); await pg.wait_for_timeout(300); await pg.click("[data-del]"); await pg.click("#askYes"); await pg.wait_for_timeout(700)
        await pg.goto(U + "/?demo=1#stats"); await pg.wait_for_timeout(400)
        ok(before >= 1 and await pg.locator(".tiers [data-tp]").count() == before - 1, "drama à la corbeille retiré de la tier list")

        # 5. Import
        audrey = {"appli": "Drama notes", "format": 1, "criteres": {"personnalises": [{"k": "bromance", "l": "Bromance", "d": "Amitié"}]},
                  "dramas": {"d1": {"title": "Goblin"}, "d2": {"title": "Reply 1988"}, "d3": {"title": "Drama inconnu xyz"}, "d4": {"title": "Signal"}},
                  "mesNotes": {"d1": {"c": {"fem": 9, "romance": 10, "bromance": 8}, "global": 9.5, "status": "vu", "seenAt": 1700000000000, "rewatches": [{"at": 1710000000000}]},
                               "d2": {"status": "en_cours", "ep": 5}, "d3": {"status": "vu"}}}
        await pg.goto(U + "/?demo=1#plus"); await pg.wait_for_timeout(400)
        await pg.set_input_files("#importF", files=[{"name": "audrey.json", "mimeType": "application/json", "buffer": json.dumps(audrey).encode()}]); await pg.wait_for_timeout(2500)
        txt = await pg.text_content("#impDlg")
        ok("version d'Audrey" in txt and "pas trouvé" in txt and "Signal" not in txt, "import Audrey : correspondances proposées (dramas d'Audrey seulement, inconnu signalé)")
        await pg.screenshot(path="/home/claude/pubtests/v3-import.png")
        await pg.click("[data-impgo]"); await pg.wait_for_timeout(1500)
        g = await pg.evaluate("DN_API.__store().notes.find(n=>n.tmdb_id===9002)"); r = await pg.evaluate("DN_API.__store().notes.find(n=>n.tmdb_id===9003)")
        m = await pg.evaluate("DN_API.__store().meta['u-toi']")
        ok(g and g['crit'].get('fem') == 9 and g['global'] == 9.5 and g['status'] == 'vu' and g['seen_at'].startswith('2023') and len(g['extra'].get('rewatches', [])) == 1, "notes, date et revisionnage importés")
        ok(r and r['status'] == 'en_cours' and r['ep'] == 5, "drama en cours importé")
        ok(any(c['l'] == 'Bromance' for c in m.get('custom', [])) and any(k.startswith('c_') and v == 8 for k, v in g['crit'].items()), "critère perso d'Audrey repris")
        csv = "Titre;Statut;Vu le;Note d'ensemble;Romance\r\nVincenzo;Vu;03/02/2024;8,5;7\r\nBusiness Proposal;À voir;;;\r\n"
        await pg.set_input_files("#importF", files=[{"name": "liste.csv", "mimeType": "text/csv", "buffer": csv.encode()}]); await pg.wait_for_timeout(2000)
        await pg.click("[data-impgo]"); await pg.wait_for_timeout(1500)
        v = await pg.evaluate("DN_API.__store().notes.find(n=>n.tmdb_id===9007)")
        ok(v and v['global'] == 8.5 and v['crit'].get('romance') == 7 and v['seen_at'].startswith('2024-02-03'), "import CSV (notes, date française)")
        await pg.set_input_files("#importF", files=[{"name": "titres.txt", "mimeType": "text/plain", "buffer": "Mr. Queen\nTwenty-Five Twenty-One\n".encode()}]); await pg.wait_for_timeout(2000)
        ok("2 retrouvés" in await pg.text_content("#impDlg"), "import d'une liste de titres")
        await pg.click("[data-impgo]"); await pg.wait_for_timeout(1500)
        ok(await pg.evaluate("DN_API.__store().notes.filter(n=>[9009,9008].includes(n.tmdb_id)).length") == 2, "dramas de la liste ajoutés « À voir »")
        ok(not errs, "aucune erreur JS " + str(errs[:3]))
        await b.close()
asyncio.run(main()); print("ÉCHECS:", len(fails))
