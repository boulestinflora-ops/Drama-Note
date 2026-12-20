import asyncio,sys
from playwright.async_api import async_playwright
U="http://localhost:8770"
fails=[]
def ok(c,m):
    print(("✓ " if c else "✗ ")+m)
    if not c: fails.append(m)
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch();ctx=await b.new_context(viewport={'width':390,'height':844});pg=await ctx.new_page()
        errs=[];pg.on('pageerror',lambda e:errs.append(str(e)));pg.on('console',lambda m:m.type=='error' and errs.append(m.text))
        await pg.goto(U+"/?demo=1");await pg.evaluate("localStorage.clear()");await pg.goto(U+"/?demo=1&invite=DEMO123");await pg.wait_for_timeout(500)
        ok(await pg.is_visible("#landing"),"accueil public visible")
        await pg.screenshot(path="/home/claude/pubtests/s1-landing.png")
        await pg.fill("#email","toi@exemple.fr");await pg.click("#loginForm button");await pg.wait_for_timeout(600)
        ok(await pg.is_visible("#obF"),"premier lancement : prénom + consentement")
        await pg.click("#obF button");ok("Indique" in await pg.text_content("#obMsg"),"prénom obligatoire")
        await pg.fill("#obName","Audrey");await pg.click("#obF button");ok("Coche" in await pg.text_content("#obMsg"),"consentement obligatoire")
        await pg.check("#obOk");await pg.click("#obF button");await pg.wait_for_timeout(900)
        ok(await pg.is_visible("#app"),"appli ouverte")
        ok("Les accros" in await pg.text_content("#salonPick"),"lien d'invitation : salon rejoint automatiquement")
        await pg.screenshot(path="/home/claude/pubtests/s2-classement.png")
        # ajout d'un drama
        await pg.click("#addBtn");await pg.fill("#aQ","crash");await pg.wait_for_timeout(700)
        ok(await pg.locator("#aRes li").count()==1,"recherche : 1 résultat pour « crash »")
        await pg.click("#aRes [data-pick]");await pg.wait_for_timeout(500)
        ok(await pg.is_visible("#fiche"),"fiche ouverte pour un nouveau drama")
        await pg.click("[data-addst=vu]");await pg.wait_for_timeout(400)
        ok("Ajouté" in await pg.text_content("#fSave"),"ajouté comme vu")
        for k,v in [("fem","9"),("masc","8"),("romance","10")]:
            await pg.evaluate(f"(()=>{{const i=document.getElementById('cr-{k}');i.value='{v}';i.dispatchEvent(new Event('input',{{bubbles:true}}));i.dispatchEvent(new Event('change',{{bubbles:true}}))}})()")
        await pg.wait_for_timeout(900)
        ok(await pg.text_content("#fAvg")=="9","moyenne live = 9");ok("Enregistré" in await pg.text_content("#fSave"),"sauvegarde automatique")
        st=await pg.evaluate("DN_API.__store().notes[0]");ok(st['crit']=={'fem':9,'masc':8,'romance':10} and st['status']=='vu' and st['ep']==16,"note stockée correctement")
        await pg.screenshot(path="/home/claude/pubtests/s3-fiche.png")
        await pg.click("[data-pub]");await pg.wait_for_timeout(500)
        ok("En commun" in await pg.text_content(".share"),"mis en commun")
        await pg.evaluate("(()=>{const i=document.getElementById('cr-fin');i.value='4';i.dispatchEvent(new Event('input',{bubbles:true}));i.dispatchEvent(new Event('change',{bubbles:true}))})()");await pg.wait_for_timeout(700)
        ok("changé tes notes" in await pg.text_content(".share"),"modification après mise en commun signalée")
        await pg.click("#fiche [data-close]");await pg.wait_for_timeout(500)
        # classement salon
        txt=await pg.text_content("#v-classement");ok("2 avis" in txt,"classement du salon : 2 avis pour CLOY")
        # ensemble
        await pg.goto(U+"/?demo=1#ensemble");await pg.wait_for_timeout(900)
        ok(await pg.locator("[data-reveal]").count()==1,"une carte à retourner")
        await pg.evaluate("(()=>{const i=document.querySelector('[data-bet]');i.value='8';i.dispatchEvent(new Event('input',{bubbles:true}))})()")
        await pg.screenshot(path="/home/claude/pubtests/s4-ensemble.png")
        await pg.click("[data-reveal]");await pg.wait_for_timeout(600)
        sc=await pg.text_content(".duo");print("   score:",sc.strip())
        # Léa (démo) : moyenne 9,5/9 sur ses critères -> fem9 masc9.5 romance10 drame8 humour8.5 alchimie10 fin8 = 63/7=9 ; pari 8 -> 10-4=6
        ok("Toi6" in sc.replace(" ",""),"points : pari 8 contre 9 → 6 points")
        ok(await pg.locator(".reveal").count()==1,"carte retournée affichée")
        g=await pg.evaluate("DN_API.__store().guesses");ok(len(g)==1 and g[0]['revealed_at'],"pari enregistré et figé")
        ok(await pg.locator("text=l'a noté, pas encore toi").count()==1,"suggestions : dramas notés par Léa seulement")
        await pg.screenshot(path="/home/claude/pubtests/s5-revealed.png",full_page=True)
        # ma liste +1
        await pg.goto(U+"/?demo=1#liste");await pg.wait_for_timeout(700)
        await pg.click("#addBtn");await pg.fill("#aQ","goblin");await pg.wait_for_timeout(700);await pg.click("#aRes [data-pick]");await pg.wait_for_timeout(500);await pg.click("[data-addst=en_cours]");await pg.wait_for_timeout(400);await pg.click("#fiche [data-close]");await pg.wait_for_timeout(500)
        await pg.click("[data-ep1]");await pg.wait_for_timeout(400);await pg.click("[data-ep1]");await pg.wait_for_timeout(400)
        ok("Ép. 2/16" in await pg.text_content("#v-liste"),"+1 épisode depuis la liste")
        await pg.fill("#listQ","gob");await pg.wait_for_timeout(200);ok(await pg.locator("#v-liste .item").count()==1,"filtre de la liste")
        await pg.screenshot(path="/home/claude/pubtests/s6-liste.png")
        # échec réseau + réessayer
        await pg.fill("#listQ","");await pg.evaluate("window.__dnFail=1");await pg.click("[data-ep1]");await pg.wait_for_timeout(400)
        ok(await pg.is_visible("#toastAct") and "Ép. 2/16" in await pg.text_content("#v-liste"),"échec : message + retour en arrière")
        await pg.click("#toastAct");await pg.wait_for_timeout(500);ok("Ép. 3/16" in await pg.text_content("#v-liste"),"Réessayer fonctionne")
        # plus : salon, critères, export
        await pg.goto(U+"/?demo=1#plus");await pg.wait_for_timeout(700)
        await pg.fill("#cName","Mon duo");await pg.click("#createF button");await pg.wait_for_timeout(600)
        ok("Mon duo" in await pg.text_content("#salonPick"),"création d'un salon")
        await pg.check("[data-extra=ost]");await pg.wait_for_timeout(300);ok(await pg.evaluate("DN_API.__store().meta['u-toi'].extras")==["ost"],"critère OST ajouté")
        async with pg.expect_download() as dl: await pg.click("[data-export]")
        d=await dl.value;ok(d.suggested_filename.startswith("drama-notes-"),"export des données")
        await pg.screenshot(path="/home/claude/pubtests/s7-plus.png",full_page=True)
        await pg.fill("#jCode","nope");await pg.click("#joinF button");await pg.wait_for_timeout(500);ok("Code inconnu" in await pg.text_content("#toastMsg"),"code inconnu signalé")
        # suppression compte
        await pg.click("[data-delacc]");await pg.click("#askYes");await pg.wait_for_timeout(200);await pg.click("#askYes");await pg.wait_for_timeout(700)
        ok(await pg.is_visible("#landing") and await pg.evaluate("DN_API.__store().notes.length")==0,"suppression du compte : retour à l'accueil, notes effacées")
        # bureau
        await pg.set_viewport_size({'width':1280,'height':800});await pg.screenshot(path="/home/claude/pubtests/s8-desktop.png")
        errs=[e for e in errs if "404" not in e];ok(not errs,"aucune erreur JS "+str(errs[:3]))
        await b.close()
asyncio.run(main());print("ÉCHECS:",len(fails))
