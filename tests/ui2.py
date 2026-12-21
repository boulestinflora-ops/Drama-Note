"""Tests des fonctions de la version 2 (mode démo) : notation rapide, ressenti, pari, stats, tier list, corbeille…
Lancer un serveur dans le dossier du site (python3 -m http.server 8770), puis : python3 tests/ui2.py"""
import asyncio, json
from playwright.async_api import async_playwright
U = "http://localhost:8770"
fails = []
def ok(c, m):
    print(("✓ " if c else "✗ ") + m)
    if not c: fails.append(m)
SET = "(([id,v])=>{const i=document.getElementById(id);i.value=v;i.dispatchEvent(new Event('input',{bubbles:true}));i.dispatchEvent(new Event('change',{bubbles:true}))})"

async def add(pg, q, st):
    await pg.click("#addBtn"); await pg.fill("#aQ", q); await pg.wait_for_timeout(600)
    await pg.click("#aRes [data-pick]"); await pg.wait_for_timeout(400); await pg.click(f"[data-addst={st}]"); await pg.wait_for_timeout(400)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); ctx = await b.new_context(viewport={'width': 390, 'height': 844}, accept_downloads=True); pg = await ctx.new_page()
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: m.type == 'error' and errs.append(m.text))
        await pg.goto(U + "/?demo=1"); await pg.evaluate("localStorage.clear()"); await pg.goto(U + "/?demo=1&invite=DEMO123"); await pg.wait_for_timeout(400)
        await pg.click("#startBtn"); await pg.wait_for_timeout(500); await pg.fill("#obName", "Audrey Philippe"); await pg.check("#obOk"); await pg.click("#obF button"); await pg.wait_for_timeout(600)
        await pg.check("#keyOk"); await pg.click("#keyGo"); await pg.wait_for_timeout(800)

        # 1. Note d'ensemble seule : elle compte et permet la mise en commun
        await add(pg, "goblin", "vu")
        ok(await pg.locator("details.refine[open]").count() == 0, "critères repliés par défaut")
        await pg.evaluate(SET, ["cr-global", "7"]); await pg.wait_for_timeout(800)
        ok(await pg.text_content("#fAvg") == "7", "note d'ensemble seule = moyenne")
        ok(await pg.is_enabled("[data-pub]"), "mise en commun possible avec la note d'ensemble seule")
        await pg.click("[data-pub]"); await pg.wait_for_timeout(500); await pg.click("#fiche [data-close]"); await pg.wait_for_timeout(400)

        # 2. Voir sans parier
        await pg.goto(U + "/?demo=1#ensemble"); await pg.wait_for_timeout(800)
        ok(await pg.locator("[data-peek]").count() >= 1, "bouton « voir sans parier »")
        await pg.click(".cardgame [data-peek]"); await pg.click("#askYes"); await pg.wait_for_timeout(900)
        ok(await pg.is_visible("#revealDlg") and "Carte retournée" in await pg.text_content("#revealDlg"), "révélation sans pari")
        await pg.click("[data-rvclose]")
        g = await pg.evaluate("DN_API.__store().guesses"); ok(len(g) == 1 and g[0]['value'] is None and g[0]['points'] == 0, "sans pari : 0 point, pas de valeur")
        ok("Sans pari" in await pg.text_content("#v-ensemble"), "carte « sans pari » dans l'historique")

        # 3. Mode pari coupé : notes visibles
        await pg.click("[data-betmode]"); await pg.click("#askYes"); await pg.wait_for_timeout(700)
        await pg.evaluate("(()=>{const S=DN_API.__store();S.votes.push({salon_id:'s-demo',user_id:'u-lea'});S.salons[0].bet_mode=false;S.votes=[];localStorage.setItem('dn-demo-v1',JSON.stringify(S))})()"); await pg.reload(); await pg.wait_for_timeout(900)
        ok(await pg.evaluate("DN_API.__store().salons[0].bet_mode") is False, "mode pari coupé dans le salon")
        txt = await pg.text_content("#v-ensemble"); ok("côte à côte" in txt or "Mode pari coupé" in txt, "écran Ensemble sans pari")
        await pg.goto(U + "/?demo=1#classement"); await pg.wait_for_timeout(600)
        ok("carte à retourner" not in await pg.text_content("#v-classement") and "Signal" in await pg.text_content("#v-classement"), "pari coupé : toutes les notes du salon visibles")
        await pg.goto(U + "/?demo=1#ensemble"); await pg.wait_for_timeout(600); await pg.click("[data-betmode]"); await pg.wait_for_timeout(600)
        ok(await pg.evaluate("DN_API.__store().salons[0].bet_mode") is True, "mode pari réactivé")

        # 4. Ressenti par épisode + revisionnage
        await pg.goto(U + "/?demo=1#liste"); await pg.wait_for_timeout(500)
        await add(pg, "reply", "en_cours"); await pg.click("[data-epp]"); await pg.wait_for_timeout(300)
        await pg.click("[data-emo='😂']"); await pg.wait_for_timeout(800)
        n = await pg.evaluate("DN_API.__store().notes.find(n=>n.tmdb_id===9003)")
        ok(n['extra'].get('eps', {}).get('1', {}).get('e') == '😂', "ressenti de l'épisode 1 enregistré")
        await pg.click("#fiche [data-close]"); await pg.wait_for_timeout(300)

        # 5. Rappel de la clé après 5 dramas
        for q in ["signal", "vincenzo", "queen"]:
            await add(pg, q, "vu"); await pg.evaluate(SET, ["cr-global", "8"]); await pg.wait_for_timeout(700); await pg.click("#fiche [data-close]"); await pg.wait_for_timeout(300)
        await pg.goto(U + "/?demo=1#liste"); await pg.wait_for_timeout(500)
        ok(await pg.is_visible(".keyrem"), "rappel de la clé après 5 dramas")
        await pg.click("[data-keyok]"); await pg.wait_for_timeout(200); ok(not await pg.is_visible(".keyrem"), "rappel masqué une fois confirmé")

        # 6. Stats, tier list, journal, bilan
        await pg.goto(U + "/?demo=1#stats"); await pg.wait_for_timeout(600)
        ok("dramas vus" in await pg.text_content("#v-stats"), "onglet Stats : chiffres")
        await pg.screenshot(path="/home/claude/pubtests/v2-stats.png", full_page=True)
        await pg.click("[data-stab=tier]"); await pg.wait_for_timeout(300); await pg.click("[data-tauto]"); await pg.wait_for_timeout(500)
        t = await pg.evaluate("DN_API.__store().meta['u-toi'].tiers"); ok(t and len(t) >= 4, "tier list rangée d'après les notes")
        await pg.click(".tiers [data-tp]"); await pg.click(".tchoose [data-tset=S]"); await pg.wait_for_timeout(400)
        ok("S" in (await pg.evaluate("Object.values(DN_API.__store().meta['u-toi'].tiers)")), "drama déplacé en S")
        await pg.click("[data-tshare]"); await pg.wait_for_timeout(400); ok(len(await pg.evaluate("DN_API.__store().sharedTiers")) == 1, "tier list montrée aux salons")
        await pg.screenshot(path="/home/claude/pubtests/v2-tier.png", full_page=True)
        await pg.click("[data-stab=journal]"); await pg.wait_for_timeout(300); ok("Fini le" in await pg.text_content("#v-stats"), "journal daté")
        await pg.click("[data-stab=bilan]"); await pg.wait_for_timeout(300); ok("Ton podium" in await pg.text_content("#v-stats"), "bilan de l'année")
        async with pg.expect_download() as dl: await pg.click("[data-bilanimg]")
        d = await dl.value; ok(d.suggested_filename.endswith(".png"), "image du bilan créée")
        await d.save_as("/home/claude/pubtests/v2-bilan.png")

        # 7. Corbeille, critère perso, CSV, restauration
        await pg.goto(U + "/?demo=1#liste"); await pg.wait_for_timeout(400)
        await pg.click("#v-liste [data-open='9007']"); await pg.wait_for_timeout(300); await pg.click("[data-del]"); await pg.wait_for_timeout(600)
        ok("Vincenzo" not in await pg.text_content("#v-liste"), "drama mis à la corbeille")
        await pg.goto(U + "/?demo=1#plus"); await pg.wait_for_timeout(500); ok("Vincenzo" in await pg.text_content("#v-plus"), "corbeille listée dans Plus")
        await pg.click("[data-untrash='9007']"); await pg.wait_for_timeout(500)
        await pg.goto(U + "/?demo=1#liste"); await pg.wait_for_timeout(400); ok("Vincenzo" in await pg.text_content("#v-liste"), "restauré depuis la corbeille")
        await pg.goto(U + "/?demo=1#plus"); await pg.wait_for_timeout(400)
        await pg.fill("#critN", "Bromance"); await pg.click("#critF button"); await pg.wait_for_timeout(500)
        m = await pg.evaluate("DN_API.__store().meta['u-toi']"); ok(m['custom'][0]['l'] == "Bromance" and m['custom'][0]['k'] in m['extras'], "critère perso créé et activé")
        async with pg.expect_download() as dl: await pg.click("[data-csv]")
        d = await dl.value; path = await d.path(); csv = open(path, encoding="utf-8-sig").read()
        ok(csv.startswith("Titre;") and "Goblin" in csv and "Bromance" in csv, "export CSV")
        async with pg.expect_download() as dl: await pg.click("[data-export]")
        backup = json.load(open(await (await dl.value).path()))
        await pg.evaluate("(()=>{const S=DN_API.__store();S.notes=S.notes.filter(n=>n.tmdb_id!==9005)})()")
        await pg.set_input_files("#restoreF", files=[{"name": "s.json", "mimeType": "application/json", "buffer": json.dumps(backup).encode()}]); await pg.wait_for_timeout(400)
        await pg.click("#askYes"); await pg.wait_for_timeout(900)
        ok(await pg.evaluate("DN_API.__store().notes.some(n=>n.tmdb_id===9005)"), "restauration d'une sauvegarde")
        await pg.click("[data-cdel]"); await pg.click("#askYes"); await pg.wait_for_timeout(400)
        ok(await pg.evaluate("DN_API.__store().meta['u-toi'].custom.length") == 0, "critère perso supprimé")

        # 8. Salons : menu, renommer, noms complets
        await pg.fill("#cName", "Duo"); await pg.click("#createF button"); await pg.wait_for_timeout(500)
        await pg.click("#salonPick"); ok(await pg.is_visible("#salonDlg"), "menu des salons")
        await pg.click("#salonDlg [data-pick-salon]"); await pg.wait_for_timeout(200)
        await pg.goto(U + "/?demo=1#plus"); await pg.wait_for_timeout(400)
        await pg.click("[data-rename]"); ok(await pg.is_visible("#txtDlg"), "renommer : fenêtre de l'appli (plus de prompt)")
        await pg.fill("#txtI", "Nouveau nom"); await pg.click("#txtYes"); await pg.wait_for_timeout(500)
        ok("Nouveau nom" in await pg.text_content("#v-plus"), "salon renommé")

        # 9. Quitter : la clé saisie et les messages ne restent pas
        await pg.click("[data-logout]"); await pg.click("#askYes"); await pg.wait_for_timeout(500)
        ok(await pg.is_visible("#landing") and await pg.evaluate("scrollY") == 0, "retour en haut de l'accueil")
        ok("Création" not in await pg.text_content("#loginMsg") and await pg.input_value("#recKey") == "", "aucune trace de l'ancien compte")

        # 10. Bureau : onglets toujours visibles
        pg2 = await ctx.new_page(); await pg2.set_viewport_size({'width': 1440, 'height': 900}); await pg2.goto(U + "/?demo=1"); await pg2.evaluate("localStorage.clear()"); await pg2.goto(U + "/?demo=1")
        await pg2.click("#startBtn"); await pg2.wait_for_timeout(400); await pg2.fill("#obName", "Bureau"); await pg2.check("#obOk"); await pg2.click("#obF button"); await pg2.wait_for_timeout(500); await pg2.check("#keyOk"); await pg2.click("#keyGo"); await pg2.wait_for_timeout(600)
        box = await pg2.locator("#app .tabs").bounding_box(); ok(box and box['y'] + box['height'] <= 900 and box['y'] > 700, "bureau : onglets fixés en bas de l'écran")
        await pg2.screenshot(path="/home/claude/pubtests/v2-desktop.png")
        errs2 = [e for e in errs if "404" not in e]; ok(not errs2, "aucune erreur JS " + str(errs2[:3]))
        await b.close()
asyncio.run(main()); print("ÉCHECS:", len(fails))
