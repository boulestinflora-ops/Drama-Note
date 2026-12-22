# Watch & Note (anciennement Drama notes) — version publique

Appli web installable (PWA) pour noter ses K-dramas et jouer à deux.
Sans étape de compilation : des fichiers statiques + une petite fonction Vercel.

| Dossier / fichier | Rôle |
|---|---|
| `index.html`, `styles.css`, `js/app.js` | L'interface |
| `js/config.js` | **À remplir** : adresse et clé publique Supabase |
| `js/api.js` | Accès aux données Supabase |
| `js/api-demo.js` | Mode démo (`/?demo=1`) : tout reste dans le navigateur |
| `api/tmdb.js` | Fonction Vercel qui interroge TMDB (variable `TMDB_TOKEN`) |
| `supabase/schema.sql` | Tables et règles de sécurité, à lancer une fois dans Supabase |
| `sw.js`, `manifest.webmanifest`, `icons/` | Installation sur téléphone |
| `confidentialite.html`, `mentions-legales.html` | Pages légales (**à compléter** : passages surlignés) |
| `tests/` | Tests de sécurité de la base et de l'interface |

Le guide de mise en ligne pas à pas est fourni à part.

Licences : supabase-js (MIT, `vendor/LICENSE-supabase.txt`), polices sous SIL OFL (`fonts/LICENSE-OFL.txt`).
Données et images de séries : TMDB. This product uses the TMDB API but is not endorsed or certified by TMDB.

## Mise à jour « Version 2 » (décembre 2026)

Mode pari par salon, points figés à la révélation, ressenti par épisode, corbeille, revisionnage, critères perso, tier list, stats, journal, bilan.
L'appli marche avant et après la mise à jour de la base : tant que la base n'est pas à jour, les fonctions qui ont besoin des nouvelles colonnes
sont masquées ou signalées.

Pour activer tout : Supabase › SQL Editor › New query › coller **tout** `supabase/schema.sql` › Run (sans risque, il peut être relancé).

Version 3 : couper le mode pari demande l'accord de toutes les membres ; les tier lists des autres ne montrent que les dramas déjà retournés ; import de dramas (version d'Audrey, CSV, liste de titres).

Tests : `python3 -m http.server 8770` dans ce dossier, puis `python3 tests/ui.py`, `python3 tests/ui2.py` et `python3 tests/ui3.py` (mode démo) ;
`python3 tests/rls_test.py` (règles de sécurité, sur un Postgres local).

## Relier son compte (e-mail ou Google) — facultatif pour les personnes

L'appli propose de relier son compte à un e-mail ou à Google (« le moyen le plus sûr de le retrouver »), sans l'imposer.
Tant que `auth` vaut `false` dans `js/config.js`, rien n'apparaît. À régler une fois, dans cet ordre :

1. **Supabase › Authentication › Sign In / Providers** : activer « Allow manual linking » (nécessaire pour relier un compte sans e-mail).
2. **Supabase › Authentication › URL Configuration** : Site URL = `https://drama-note.vercel.app`, et ajouter `https://drama-note.vercel.app/**` aux Redirect URLs.
3. **E-mail** : le serveur d'e-mails inclus dans Supabase n'envoie qu'aux membres de l'équipe. Il faut un service d'envoi (ex. Brevo, gratuit jusqu'à 300 e-mails par jour) et ses réglages SMTP dans Supabase › Authentication › Emails › SMTP Settings.
4. **Google** : créer un « ID client OAuth » (type Application Web) dans Google Cloud Console, avec comme URI de redirection autorisée `https://kfvxohbmgkkjvkqzuhog.supabase.co/auth/v1/callback`, puis coller l'ID et le secret dans Supabase › Authentication › Providers › Google.
5. Passer `auth: { email: true, google: true }` (ou seulement celui qui est prêt) dans `js/config.js`, et compléter la page de confidentialité.
