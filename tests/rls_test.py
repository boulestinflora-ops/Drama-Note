import subprocess,uuid,sys
P=["psql","-h","/tmp","-p","5433","-U","postgres","-d","dn","-qAt","-v","ON_ERROR_STOP=1"]
def sh(sql):return subprocess.run(P+["-c",sql],capture_output=True,text=True)
def as_(u,sql):
    r=subprocess.run(P,input=f"set role {'authenticated' if u else 'anon'}; select set_config('request.jwt.claim.sub','{u or ''}',false) \\g /dev/null\n{sql}\n",capture_output=True,text=True)
    return r
fails=0
def check(name,cond,extra=""):
    global fails
    print(("✓ " if cond else "✗ ")+name+("" if cond else "  "+extra));fails+=0 if cond else 1
subprocess.run(["psql","-h","/tmp","-p","5433","-U","postgres","-qc","drop database if exists dn"]);subprocess.run(["psql","-h","/tmp","-p","5433","-U","postgres","-qc","create database dn"])
for f in ["/home/claude/pubtests/shim.sql","/home/claude/pub/supabase/schema.sql","/home/claude/pub/supabase/schema.sql","/home/claude/pubtests/grants.sql"]:
    r=subprocess.run(P+["-f",f],capture_output=True,text=True);check("chargement "+f.split('/')[-1],r.returncode==0,r.stderr[-400:])
A,B,C=[str(uuid.uuid4()) for _ in range(3)]
sh(f"insert into auth.users values('{A}','a@x'),('{B}','b@x'),('{C}','c@x')")
check("profil créé à l'inscription",sh("select count(*) from profiles").stdout.strip()=="3")
r=as_(A,"select invite_code from create_salon('Nous deux')");code=r.stdout.strip().splitlines()[-1];check("A crée un salon",len(code)==7,r.stderr)
r=as_(B,f"select name from join_salon('{code.lower()[:3]}-{code.lower()[3:]}')");check("B rejoint avec le code (minuscules, tiret)","Nous deux" in r.stdout,r.stderr)
r=as_(C,"select name from join_salon('ZZZZZZZ')");check("code faux : rien",r.returncode==0 and r.stdout.strip()=='')
as_(A,"insert into notes(tmdb_id,crit,status) values(100,'{\"fem\":8}','vu'); insert into published(tmdb_id,crit) values(100,'{\"fem\":8}')")
as_(B,"insert into notes(tmdb_id,crit) values(100,'{\"fem\":6}'); insert into published(tmdb_id,crit) values(100,'{\"fem\":6}')")
as_(C,"insert into notes(tmdb_id,crit) values(100,'{\"fem\":2}')")
check("B ne voit pas les notes privées de A",as_(B,"select count(*) from notes").stdout.strip()=="1")
check("B voit ce que A a mis en commun",as_(B,f"select count(*) from published where user_id='{A}'").stdout.strip()=="1")
check("C (autre salon) ne voit rien de A",as_(C,"select count(*) from published").stdout.strip()=="0" and as_(C,"select count(*) from profiles").stdout.strip()=="1" and as_(C,"select count(*) from salons").stdout.strip()=="0")
check("anonyme ne voit rien",as_(None,"select count(*) from published").stdout.strip()=="0" and as_(None,"select count(*) from profiles").stdout.strip()=="0")
r=as_(B,f"update notes set crit='{{}}' where user_id='{A}'; select crit from notes where user_id='{A}'");check("B ne peut pas modifier les notes de A",sh(f"select crit->>'fem' from notes where user_id='{A}'").stdout.strip()=="8")
as_(B,f"update published set crit='{{\"fem\":1}}' where user_id='{A}'");check("B ne peut pas modifier la mise en commun de A",sh(f"select crit->>'fem' from published where user_id='{A}'").stdout.strip()=="8")
r=as_(C,f"insert into guesses(target_id,tmdb_id,value) values('{A}',100,5)");check("C ne peut pas parier sur A (pas de salon commun)",r.returncode!=0)
r=as_(B,f"insert into guesses(target_id,tmdb_id,value) values('{A}',100,7.5)");check("B parie sur A",r.returncode==0,r.stderr)
check("A voit le pari de B",as_(A,"select value from guesses").stdout.strip()=="7.5")
check("C ne voit pas le pari",as_(C,"select count(*) from guesses").stdout.strip()=="0")
as_(B,f"update guesses set revealed_at=now() where target_id='{A}'")
r=as_(B,f"update guesses set value=8 where target_id='{A}'");check("pari figé après révélation",r.returncode!=0 and sh("select value from guesses").stdout.strip()=="7.5")
r=as_(B,f"update guesses set revealed_at=null where target_id='{A}'");check("pas de « dé-retournement »",r.returncode!=0)
r=as_(C,f"insert into members(salon_id,user_id) select id,'{C}' from salons");check("impossible d'entrer dans un salon sans code",r.returncode!=0 or sh(f"select count(*) from members where user_id='{C}'").stdout.strip()=="0")
r=as_(C,"select count(*) from join_attempts");check("table des tentatives inaccessible",r.returncode!=0)
for i in range(15):as_(C,"select join_salon('XXXXXXX')")
r=as_(C,f"select join_salon('{code}')");check("limite de 15 essais par heure","Trop d'essais" in r.stderr)
r=as_(A,"select count(*) from salons; select renew_invite_code(id) from salons");check("la créatrice renouvelle le code",r.returncode==0,r.stderr)
r=as_(B,"select renew_invite_code(id) from salons");check("une membre ne peut pas renouveler le code",r.returncode!=0)
as_(A,"delete from members where user_id=auth.uid()");check("A quitte : B hérite du salon",sh(f"select owner_id from salons").stdout.strip()==B)
check("après départ, B ne voit plus A",as_(B,f"select count(*) from published where user_id='{A}'").stdout.strip()=="0")
as_(B,"delete from members where user_id=auth.uid()");check("salon vide supprimé",sh("select count(*) from salons").stdout.strip()=="0")
r=as_(B,"select delete_my_account()");check("suppression de compte",r.returncode==0 and sh(f"select (select count(*) from notes where user_id='{B}')+(select count(*) from published where user_id='{B}')+(select count(*) from guesses where user_id='{B}')+(select count(*) from auth.users where id='{B}')").stdout.strip()=="0",r.stderr)
r=as_(None,"select create_salon('x')");check("anonyme ne peut pas créer de salon",r.returncode!=0)
r=as_(A,"insert into notes(tmdb_id,global) values(5,11)");check("note hors 0–10 refusée",r.returncode!=0)
print("ÉCHECS:",fails);sys.exit(1 if fails else 0)
